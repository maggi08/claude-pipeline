import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { CONFIRMED_LINE, CRITIC_MODEL_LINE, MODE_WORD, NO_GATE_COMMAND } from '../markers.mjs'
import { denyTool } from './firing.mjs'
import { AGENTS_DIR, EFFORT_LEVELS, namesRepo, openForceBlock, pluginDataDir, readHookInput, readPipelineState, reviewEffort, reviewModel, securityModel, splitAgentType, squashAgentName } from './pipeline-state.mjs'

/**
 * Rules for launching subagents that the orchestrator keeps only in memory — and loses
 * on a long run:
 *
 * - the security review, ds-parity, api-verify and contract-compare run as their own agents, pinned to sonnet. A general-purpose
 *   agent inherits the session's model: of 173 general-purpose calls in the transcripts of
 *   2026-10-01…11-09, 52 were security reviews and 40 ds-parity passes, almost all on opus, a median
 *   of 9 min each, and the final rounds ran them again.
 * - whole-branch pro-review runs on `review_model` (stage-check, Step 3.3). The model is passed
 *   as a parameter on the call, and of 13 live whole-branch reviews 5 went to sonnet from the
 *   agent's frontmatter: the first review of a run ran on opus, the second one, on a neighbouring
 *   branch or after a catch-up, did not.
 * - those calls (whole-branch, delta, the fresh pass) and the security review on `security_model` also carry `effort: <review_effort>` (VT-21;
 *   xhigh by default, `off` / `inherit` turn it off): an Agent call's effort overrides the session's level, and the
 *   opus subagents of a session on `high` run the reviews on `high`. The rule reads the call's own `tool_input.effort`, not the session's `effort.level`.
 * - the plan critic (`plan-critic`, once per task at the force interview, VT-21) is held to `review_model` and `review_effort` the same way;
 *   a `Critic model:` line in the header of the task's STAGES.md names another model for that one task.
 * - a stage-mode pro-review (not whole-branch, not delta) runs on the agent's own model: a call with an explicit
 *   `model` other than it is denied, unless the prompt names a fresh-pass report `checks/pro-review-<stage>-fresh*.md`
 *   (the fresh pass is held to `review_model`). 147 stage-mode reviews on opus on two machines, 2026-10-16…11-26, each with an
 *   explicit `model: "opus"` that nothing asked for: median $3.5–4.9 and 12–20 min against $0.28–0.37 and 1–2 min on sonnet.
 * - the security review runs on `security_model` when the config sets it (no key: the agent's own
 *   model, as before). The model is passed as a parameter on the call; a repo whose security review
 *   must stay on a stronger model (hook or permission code) pins it there.
 * - `stage-implement` starts only after the run interview (stage-force, Step 0): the orchestrator
 *   clarifies ambiguous free-form answers in the batch itself and writes a `Confirmed:` line into the
 *   "Force run" block. Without the interview a free-form answer "current branch" quietly turned into a
 *   branch off release instead of dev, and "return it to the webview" into "do not touch master".
 *   The hook does not require a separate "yes" after the answers: the answers to the batch are the
 *   start, and a second question is an extra stop.
 *   Blocks opened before 0.12 (a date in the heading earlier than CONFIRM_SINCE) are left alone: a run
 *   in progress does not have to rewrite its block, even one opened on the release day on 0.11.
 */
const CONFIRM_SINCE = '2026-10-03'
const WHOLE_BRANCH = new RegExp(`whole[-\\s]branch\\s+mode|(?:${MODE_WORD})\\s*(?::\\s*)?\\**whole[-\\s]branch`, 'i')
// The delta mode of pro-review (`--delta <full report>`, VT-7) reviews the whole-branch lenses over a fix round: held to review_model too.
// Also `Mode: delta`, `delta review`, the Russian forms, and a prompt naming a `-branch-delta-` report; a stage prompt that only mentions "the delta of the round" stays allowed.
const DELTA_MODE = new RegExp(`--delta\\b|\\bdelta[-\\s](?:mode|review)\\b|(?:${MODE_WORD})\\s*(?::\\s*)?\\**delta\\b|дельта[-\\s]?(?:режим|ревью)|(?:${MODE_WORD})\\s*:?\\s*\\**дельта|-branch-delta-`, 'i')
// No subagent_type is a general-purpose agent too; `claude` is the catch-all type of some hosts.
const GENERIC_AGENTS = new Set(['', 'generalpurpose', 'claude'])
// Told by the call's description or, for ds-parity, api-verify and contract-compare, by a prompt that points at the skill. In the transcripts since 2026-10-01 most calls named the check in the
// description; a combined sweep ("Delta sweep final 9": dead-code, i18n, security and ds-parity in one call) is caught by the ds-parity skill path only, so the message
// sends every other check of the prompt to its own agent. "security" alone is not enough: an interview probe of "the account security page" is not a review; it counts
// next to a review word (whole words: "password" is not "pass") or next to another checker's name ("ds-parity security i18n final 7").
const SECURITY_JOB = /\bsecurity\b[^\n]*\b(?:review|re-review|audit|check|pass|sweep)(?:s|es|ed|ing)?\b|\b(?:review|audit|check|pass|sweep)(?:s|es|ed|ing)?\b[^\n]*\bsecurity\b|\bsecurity\b[^\n]*\b(?:ds[-\s]?parity|i18n|dead[-\s]code|deps[-\s]audit)\b|\b(?:ds[-\s]?parity|i18n|dead[-\s]code|deps[-\s]audit)\b[^\n]*\bsecurity\b|(?:ревью|провер\S*|аудит)\s+безопасност|безопасност\S*\s+(?:ревью|провер|аудит)/i
const CHECKER_JOBS = [
  { agent: 'security-review', job: 'the security review', matches: (description) => SECURITY_JOB.test(description) },
  { agent: 'api-verify', job: 'the api-verify check', matches: (description, prompt) => /\bapi[-\s]?verify\b/i.test(description) || /skills\/api-verify\b/.test(prompt) },
  { agent: 'contract-compare', job: 'the contract-compare check', matches: (description, prompt) => /\bcontract[-\s]?compare\b/i.test(description) || /skills\/contract-compare\b/.test(prompt) },
  {
    agent: 'ds-parity',
    job: 'the ds-parity pass',
    matches: (description, prompt) => /\bds[-\s]?parity\b|design[-\s]system parity|дубл\S* с дизайн-систем/i.test(description) || /skills\/ds-parity\b/.test(prompt),
  },
  // VT-21: the plan critic is held to review_model and review_effort on its own agent; a general-purpose call doing its job (by the description, or a prompt that points at its agent file) goes around both
  {
    agent: 'plan-critic',
    job: 'the plan critique',
    matches: (description, prompt) => /\bplan[-\s]?critic\b|\bplan critique\b|критик\S* план/i.test(description) || /agents\/plan-critic\b/.test(prompt),
  },
]

// the spawn the pending line was written for (K11b.1); a deny closes it with a `denied` line
let spawned = null
// the task of a maker spawn (`spawnTask`): the deny log names it too
let makerTask = null
const input = await readHookInput()
const toolInput = input.tool_input ?? {}
const type = String(toolInput.subagent_type ?? '')
// The host normalizes `subagent_type` after PreToolUse (NFKC, lowercase, strip white space, dashes and `_`), so `security_review`, `Security-Review` or an en-dash spelling reach the real agent:
// every comparison below is made on the same form, and the canonical name is mapped back where a file is read.
const squash = squashAgentName
const CANONICAL = Object.fromEntries(['pro-review', 'stage-implement', 'security-review', 'plan-critic'].map((name) => [squash(name), name]))
// NFKC before the split (VT-16 delta M-6): a fullwidth colon (`stage-pipeline：security_review`, U+FF1A) is a plain colon to the host, and the plugin prefix stayed on the name
const rawAgent = splitAgentType(type).name
const agent = CANONICAL[squash(rawAgent)] ?? rawAgent
const generic = GENERIC_AGENTS.has(squash(rawAgent))
if (!generic && !Object.values(CANONICAL).includes(agent)) process.exit(0)

const state = readPipelineState(input.cwd ?? process.cwd())
if (!state) process.exit(0)

if (generic) {
  const jobs = CHECKER_JOBS.filter((job) => job.matches(String(toolInput.description ?? ''), String(toolInput.prompt ?? '')))
  if (jobs.length) {
    const how =
      jobs.length === 1
        ? `Repeat the call with subagent_type: "stage-pipeline:${jobs[0].agent}" and the same prompt.`
        : `Split the call: one agent each, ${jobs.map((job) => `subagent_type: "stage-pipeline:${job.agent}"`).join(' and ')}, each with its own report.`
    const runsOn = toolInput.model ? `runs on ${toolInput.model} without the check's method` : "inherits the session's model (opus)"
    deny(
      'agent-guard/checker-agent',
      `stage-pipeline: ${jobs.map((job) => job.job).join(' and ')} ${jobs.length > 1 ? 'have their own agents' : 'has its own agent'} on sonnet; a general-purpose agent ${runsOn}. ${how} ` +
        'If the prompt also asks for other checks, give each its own agent: the security review stage-pipeline:security-review, dead-code, i18n-sweep, deps-audit their own. ' +
        `To keep opus on purpose, pass model: "opus" on the stage-pipeline:${jobs[0].agent} call. ` +
        'If this call is not that check, word its description without it ("security" with review/audit/check/pass, "ds-parity") and call again.',
    )
  }
  process.exit(0)
}

// An alias and a full id name one model: `opus` and `claude-opus-5-5` match by substring in both directions.
const sameModel = (got, want) => got.includes(want) || want.includes(got)

// VT-21: the effort the call carries against `review_effort`; a text for the refusal, or null when the call passes or the rule is off.
// A level above the required one passes (`max` at `xhigh`); a word that is not a level counts as missing.
function effortShortfall(cap = null) {
  const required = reviewEffort(state.config)
  const need = required && cap && EFFORT_LEVELS.indexOf(cap) < EFFORT_LEVELS.indexOf(required) ? cap : required
  if (!need) return null
  const got = String(toolInput.effort ?? '').toLowerCase()
  if (EFFORT_LEVELS.indexOf(got) >= EFFORT_LEVELS.indexOf(need)) return null
  return (
    `The call must also carry effort: "${need}" (${need === required ? 'review_effort in pipeline.config.md; no key means `xhigh`' : `review_effort, \`${need}\` is enough on this model`}; the call has ${got ? `effort "${got}"` : 'no effort'}): ` +
    (need === 'xhigh' ? 'an Agent call\'s effort overrides the session\'s level, and a session on `high` would run the review on `high`. ' : 'a call without it runs on the session\'s level. ') +
    `Repeat the same call with effort: "${need}". If this Claude Code has no \`effort\` parameter on the Agent tool, set \`review_effort: off\` in pipeline.config.md.`
  )
}

// The calls held to a model and `review_effort` (VT-21): one refusal tells the model and the effort together, and a call that is right on the model but low on effort is refused on `effortRule`.
// `got` is the call's model, or the agent's own when the call has none; `want` null (no `security_model`) leaves the call alone.
function holdToModel(want, got, modelRule, modelText, effortRule, effortText, effortCap = null) {
  if (!want) return
  const lowEffort = effortShortfall(effortCap)
  if (!sameModel(got, want)) deny(modelRule, modelText + (lowEffort ? ` ${lowEffort}` : ''))
  if (lowEffort) deny(effortRule, `${effortText} ${lowEffort}`)
}

if (agent === 'pro-review' && (WHOLE_BRANCH.test(toolInput.prompt ?? '') || DELTA_MODE.test(toolInput.prompt ?? ''))) {
  const want = reviewModel(state.config)
  const got = String(toolInput.model || agentModel('pro-review')).toLowerCase()
  const delta = WHOLE_BRANCH.test(toolInput.prompt ?? '') ? '' : ' (a delta review in `--delta` mode is held to it as well)'
  holdToModel(
    want,
    got,
    'agent-guard/review-model',
    `stage-pipeline: whole-branch pro-review runs on review_model${delta} — \`${want}\` (pipeline.config.md, opus by default), but the call goes to \`${got}\`. ` + `Repeat the same call with model: "${want}" (stage-check, Step 3.3).`,
    'agent-guard/review-effort',
    'stage-pipeline: whole-branch and delta pro-review run on review_model with review_effort (stage-check, Step 3.3).',
  )
}

// A fresh-pass report: `checks/pro-review-3-fresh.md`, `-5a-fresh.md`, `-3.1-fresh.md` (a stage id is `[\w.]+`), `-fresh-2.md`, also by an absolute path (`/Users/me/repo/.claude/tasks/T-7/checks/...`, `~/.claude/x-tasks/KC-1/checks/...`); the directory before `checks/` is not this rule's business. A fix-round report (`-fix<n>`) is an ordinary stage review.
const FRESH_REPORT = /(?:^|[\s`'"(/])checks\/pro-review-[\w.]+?-fresh(?:-\d+)?\.md(?![\w-]|\.\w)/i

if (agent === 'pro-review' && !WHOLE_BRANCH.test(toolInput.prompt ?? '') && !DELTA_MODE.test(toolInput.prompt ?? '')) {
  const own = agentModel('pro-review').toLowerCase()
  // A call without `model` goes to the agent's own (sonnet): a fresh pass without one is refused like one on sonnet. A stage review that only mentions a `-fresh` report cannot be told from a fresh pass: it is held too.
  const got = String(toolInput.model || own).toLowerCase()
  const want = reviewModel(state.config)
  if (FRESH_REPORT.test(toolInput.prompt ?? '')) {
    holdToModel(
      want,
      got,
      'agent-guard/stage-review-model',
      `stage-pipeline: a stage-mode pro-review runs on the agent's own model; its fresh pass (its \`checks/pro-review-<stage>-fresh.md\` report is named) is held to review_model — \`${want}\` (pipeline.config.md, opus by default), but the call goes to \`${got}\`. ` + `Repeat the same call with model: "${want}" (stage-check, Step 3).`,
      'agent-guard/review-effort',
      'stage-pipeline: the fresh pass of a stage-mode pro-review runs on review_model with review_effort (stage-check, Step 3).',
    )
  } else if (toolInput.model && own !== 'inherit' && !sameModel(got, own)) {
    // `inherit` = the agent file has no readable `model:` — there is no own model to hold the call to, so the rule stays silent
    deny(
      'agent-guard/stage-review-model',
      `stage-pipeline: a stage-mode pro-review runs on the agent's own model (\`${own}\`), but the call goes to \`${got}\`. ` +
        `Repeat the same call without \`model\`: review_model is for whole-branch, delta and the fresh pass (name its \`checks/pro-review-<stage>-fresh.md\` report in the prompt) (stage-check, Step 3).`,
    )
  }
}

if (agent === 'security-review') {
  const want = securityModel(state.config)
  const got = String(toolInput.model || agentModel('security-review')).toLowerCase()
  holdToModel(
    want,
    got,
    'agent-guard/security-model',
    `stage-pipeline: the security review runs on security_model — \`${want}\` (pipeline.config.md), but the call goes to \`${got}\`. ` + `Repeat the same call with model: "${want}".`,
    'agent-guard/review-effort',
    'stage-pipeline: the security review on security_model carries review_effort too.',
  )
}

// VT-21 stage 3: the plan critic runs once per task, before the interview is confirmed, on review_model with review_effort — held like a whole-branch review.
// A call without `model` goes to the agent's own (sonnet), so it is denied the same way. Rules of their own: the messages must not read as the `Confirmed:` refusal.
if (agent === 'plan-critic') {
  const named = criticModel(state, toolInput.prompt ?? '')
  const want = named ?? reviewModel(state.config)
  const got = String(toolInput.model || agentModel('plan-critic')).toLowerCase()
  holdToModel(
    want,
    got,
    'agent-guard/plan-critic-model',
    `stage-pipeline: the model of the plan critic is \`${want}\` (${named ? 'the `Critic model:` line of the task\'s STAGES.md' : 'review_model in pipeline.config.md, opus by default'}), but the call goes to \`${got}\`. ` + `Repeat the same call with model: "${want}" (stage-force, the plan critique).`,
    'agent-guard/plan-critic-effort',
    'stage-pipeline: the plan critic carries review_effort like the reviews on review_model (stage-force, the plan critique).',
    // Fable was measured on `high` (VT-21 stage 1); a higher level costs more and was never compared
    want.includes('fable') ? 'high' : null,
  )
}

// One block for the maker spawn (K11a.8 m-3): the task and the stage are looked up once and passed down; the order is the code's — deny first, record only an allowed spawn.
if (agent === 'stage-implement') {
  const prompt = toolInput.prompt ?? ''
  const task = (makerTask = spawnTask(state, prompt))
  // VT-16: a session in the main tree runs a task whose code is in a linked worktree — the maker's tree is that worktree, so the snapshot and the plan refs are read there
  const tree = task && !task.current ? await taskTree(state.worktree, task) : state.worktree
  const cwd = tree === state.worktree ? input.cwd ?? process.cwd() : tree
  const session = typeof input.session_id === 'string' && input.session_id ? input.session_id : null
  // K11b.1 (B2): the `pending` line of this spawn goes first, before any check: a hook killed from here on leaves a spawn with no `done` line, and the commit rule fails open
  spawned = session ? await startSpawn(state, task, session, cwd) : null
  const block = task && openForceBlock(task.stages)
  if (block && (block.date ? block.date >= CONFIRM_SINCE : block.unreadDate) && !CONFIRMED_LINE.test(block.body)) {
    deny(
      'agent-guard/no-confirmed',
      `stage-pipeline: block "${block.heading.replace(/^## /, '')}" of task ${task.ticket} has no \`Confirmed:\` line (stage-force, Step 0). ` +
        'The interview is done — add `Confirmed: <date> — interview answers` to the block (if there were no questions, `— no questions`) and launch again. ' +
        'Do not ask the user for a separate confirmation: the answers to the batch are the start of the run.',
    )
  }
  // M-2: the one stage parser (plan-check's `stageForSpawn`, the Russian form included) is read once, for the plan check and for the snapshot alike
  const stage = task ? await stageOfSpawn(task, prompt) : null
  const verdict = task && !task.unreadable ? await planVerdict(state, task, stage, prompt, tree) : null
  if (verdict) deny('agent-guard/plan-problems', verdict)
  // K11.1 (VT-1 stage 11): the spawn is allowed — the tree is recorded for the stop hook to compare the hand-back with. A denied spawn records nothing.
  if (session) await recordSpawn(state, task, stage, session, cwd)
}
process.exit(0)

/**
 * The task of a maker spawn: the session's current task; else the one task with an open Force block whose ticket the prompt names as a word of its own (VT-16, 2026-11-17).
 * A run orchestrated from a session in the main tree, with the code in the task's linked worktree, has no current task: its spawns were recorded under no ticket,
 * and git-guard's maker rule then refused all the maker's code. Two named tasks, or none: no task, as before.
 */
function spawnTask(state, prompt) {
  const current = state.tasks.find((candidate) => candidate.current)
  if (current) return current
  const named = state.tasks.filter((candidate) => candidate.forceActive && !candidate.unreadable && namesRepo(prompt, candidate.ticket))
  return named.length === 1 ? named[0] : undefined
}

/**
 * The model the header of the critic's task names (`Critic model: fable`), or null. The critic runs at the interview, before the Force block exists, often from the main tree:
 * so the task is the one whose ticket the prompt names, open run or not, else the current one.
 */
function criticModel(state, prompt) {
  const named = state.tasks.filter((candidate) => !candidate.unreadable && namesRepo(prompt, candidate.ticket))
  const task = named.length === 1 ? named[0] : state.tasks.find((candidate) => candidate.current)
  return task?.stages?.split(/^## /m)[0].match(CRITIC_MODEL_LINE)?.[1].toLowerCase() ?? null
}

/** The worktree that holds the code of a task that is not current here (ci-gates' `taskWorktree`: the `Branch:` header, a worktree STAGES.md names, the ticket in a branch); `worktree` when none or on a failure. */
async function taskTree(worktree, task) {
  try {
    const { taskWorktree } = await import('../ci-gates.mjs')
    return taskWorktree(worktree, task)
  } catch {
    return worktree
  }
}

/** The first line of the spawn (maker.mjs, `startSpawn`): `{ spawn, close }` — `close` writes the `denied` line, null when none was written. Never throws. */
async function startSpawn(state, task, session, cwd) {
  try {
    const { startSpawn: start } = await import('../maker.mjs')
    const dataDir = pluginDataDir()
    const spawn = start(dataDir, { session, cwd, ticket: task?.ticket ?? null, config: state.config ?? null })
    const { denySpawn } = await import('../maker.mjs')
    return spawn ? { spawn, close: () => denySpawn(dataDir, { spawn, session, ticket: task?.ticket ?? null }) } : null
  } catch {
    return null
  }
}

/** The spawn snapshot (maker.mjs, `takeSnapshot`): never throws and never denies. The import is lazy, like plan-check's. */
async function recordSpawn(state, task, stage, session, cwd) {
  try {
    const { takeSnapshot } = await import('../maker.mjs')
    // the config's own words for "no command" (markers.mjs `NO_GATE_COMMAND`, the Russian one included), a trailing comment after them too; `off` is the old spelling
    const command = (/^[ \t]*-[ \t]*type_check:[ \t]*[`*]*([^\n]*)$/im.exec(state.config ?? '')?.[1] ?? '').trim()
    const typeCheck = Boolean(command) && !NO_GATE_COMMAND.test(command) && !/^off(?![a-z])/i.test(command)
    takeSnapshot(pluginDataDir(), { session, cwd, ticket: task?.ticket ?? null, stage, taskDir: task?.dir ?? null, typeCheck, config: state.config ?? null, spawn: spawned?.spawn ?? null })
  } catch {
    // no snapshot: the stop hook does not judge this maker
  }
}

/** The stage of a spawn prompt, by the plan's own stage ids (plan-check's `stageForSpawn`); null when none, or when the plan cannot be read. */
async function stageOfSpawn(task, prompt) {
  try {
    const { stageForSpawn } = await import('../plan-check.mjs')
    return stageForSpawn(task.stages, prompt)
  } catch {
    return null
  }
}

/**
 * plan-check at the spawn of `stage-implement` in implement mode (VT-5 stage 10, K10.3): the stage's problems plus the Force block items.
 * The stage comes from the prompt (`Stage N`, `stage number: N`), else the first stage that is not done. Fix-mode spawns are not checked,
 * and a crash or an unreadable file never denies. The import is lazy: pro-review spawns do not pay for it.
 */
async function planVerdict(state, task, stage, prompt, tree = state.worktree) {
  try {
    if (stage === null || /(?:\bmode|режим)\s*(?::\s*)?\**fix\b|\bfix\s+mode\b/i.test(prompt)) return null
    const { checkPlan, format } = await import('../plan-check.mjs')
    // M-1: the worktree where the code is first, then the repo that holds the config (a linked worktree usually has no config of its own)
    const result = checkPlan(task.stages, { taskDir: task.dir, dataDir: pluginDataDir(), roots: [...new Set([tree, state.root].filter(Boolean))], config: state.config, stage })
    if (!result.problems.length) return null
    const lines = result.problems.map(format)
    return (
      `stage-pipeline: plan-check finds ${result.problems.length} problem(s) for stage ${stage} of task ${task.ticket} (stage-force, Step 0):\n${lines.join('\n')}\n` +
      'Fix the lines in STAGES.md and log what you decided alone under "⚠ Awaiting user confirmation", or mark the criteria `[blocked: B<n>]`, then launch again. ' +
      `Check it yourself: node \${CLAUDE_PLUGIN_ROOT}/scripts/plan-check.mjs <STAGES.md> --stage ${stage}.`
    )
  } catch {
    return null
  }
}

function agentModel(name) {
  try {
    const file = readFileSync(join(AGENTS_DIR, `${name}.md`), 'utf8')
    return file.match(/^model:\s*(\S+)/m)?.[1] ?? 'inherit'
  } catch {
    return 'inherit'
  }
}

function deny(rule, reason) {
  // K11b.1: a spawn that was denied never counts as an unfinished one
  if (spawned) spawned.close()
  const task = makerTask ?? state.tasks.find((candidate) => candidate.current)
  denyTool(rule, reason, { input, task: task?.ticket, repo: state.worktree })
}
