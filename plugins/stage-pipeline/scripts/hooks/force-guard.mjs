import { denyTool } from './firing.mjs'
import { askMatch, askRules, forceNever, nameKill } from './permission-rules.mjs'
import { dataDirReason, pluginAgentNames, pluginDataDir, readHookInput, readPipelineState, splitAgentType, squashAgentName, writesDataDir } from './pipeline-state.mjs'

/**
 * In a force run the user is not at the screen, and a call that waits for confirmation costs the run as
 * long as the user is not looking at the terminal. In one run (2026-10-03) two `pkill` calls in subagents
 * stood for 22 and 37 minutes: `Bash(pkill *)` is in the ask list of the permission profile, and ask beats
 * allow — even in auto mode. The whole run waited, although the agents had started both processes
 * themselves and could have stopped them by PID.
 *
 * The hook turns such a stop into a denial with an explanation in the same turn:
 * - `pkill`/`killall` — always: they kill by name, including processes that are not yours. Your own
 *   process is stopped by PID;
 * - a subcommand under `ask` in the user's or project's settings (`git push`, `reset --hard`, `gh`…) — force
 *   either does not do it at all (stage-force, Step 3), or the user does it: the command goes into the run's blockers.
 * - a push, or a `gh` / `glab` call that is not a read (0.27.0) — always, whatever the settings allow. Until 0.27.0 this ban
 *   rested on `Bash(git push *)` and `Bash(gh *)` in ask; the profile now lets gh reads through for everyone, and its
 *   optional `pr` group lets the user's own sessions push a branch and open a PR, so force keeps the ban by itself.
 *   It holds for a run already going too: with the old profile the same calls were denied as ask rules.
 * - a command that WRITES into the plugin's data directory (K11a.1, VT-5 S-1a; narrowed to write forms in K11b.2): the maker records, the plan snapshots and the receipts under it are
 *   written by the hooks only, and a record the orchestrator appends there is a proof of its own code. A redirect, `tee`, `cp`/`mv`/`rsync`/`install`/`ln` into it, `rm`/`truncate`/`sed -i`/`dd of=`
 *   on a path in it and an inline `node -e` / `python -c` that names it are denied; the bare word, reads, a copy out and a scan with `CLAUDE_PLUGIN_DATA=<temp dir>` pass. Only in a run
 *   that is new by the first look: a run already going keeps the rules it started with (D7). The guard catches the habit, not a determined workaround: a path built at run time still reaches the files,
 *   and a rejection is not a reason to look for one (stage-force, Step 2). The plugin's own scripts are run by `${CLAUDE_PLUGIN_ROOT}`, which is not the data directory.
 * An Edit / Write / MultiEdit of a file there is denied the same way by journal-gate's PreToolUse run (R-2).
 * - a push, or a `gh` / `glab` call that is not a read, from a subagent that is one of the plugin's agents (0.29.3) — in and out of force: a checker or the maker never
 *   publishes, push and PR are the orchestrator's or the user's. The whole-branch pro-review of the 0.29.1 fix pushed its branch by itself (2026-11-18), and only its
 *   prompt stood in the way. The host marks a call from a subagent with `agent_id` and names the agent in `agent_type`; the main thread and other agents are not touched.
 * Outside force and outside a repo with the pipeline the hook stays silent (but for the plugin's agents, which run in repos without a config too): the user is nearby there, and a
 * question is a normal part of the work.
 * The task is only the current branch's, as in git-guard.
 */
const input = await readHookInput()
const command = input.tool_input?.command ?? ''
if (!command) process.exit(0)

const cwd = input.cwd ?? process.cwd()
const killer = nameKill(command)
const asked = killer ? null : askMatch(command, askRules(process.env.CLAUDE_PROJECT_DIR ?? cwd))
const published = killer || asked ? null : forceNever(command)
const dataDir = !killer && !asked && !published && writesDataDir(command)
const agent = pluginAgent(input)
const agentPublishes = agent ? forceNever(command) : null
if (!killer && !asked && !published && !dataDir && !agentPublishes) process.exit(0)

const READS_PASS = 'Reads (`gh pr view`, `gh pr checks`, `gh run view`, a GET `gh api`, a graphql query) pass. '
// the plugin's agents run in repos without a pipeline config too (pro-review, docs-lookup): this rule does not wait for one
const state = agentPublishes ? null : readPipelineState(cwd)
let task = null
if (agentPublishes) {
  deny(
    'force-guard/agent-publish',
    `stage-pipeline: \`${agentPublishes}\` publishes outside the repo (a push, a PR or MR, a GitHub / GitLab write), and the call comes from the subagent \`${agent}\`: ` +
      "an agent of the pipeline never publishes, in a force run or not — push and PR are the orchestrator's or the user's. " +
      READS_PASS +
      'Do not look for another command that does the same: name what should be published in your report or summary and go on with your own job.',
  )
}
if (!state) process.exit(0)
task = state.tasks.find((candidate) => candidate.current)
if (!task?.forceActive) process.exit(0)

// K11b.2: only a run that is new by the first look is denied — a run already going when this version came keeps the rules it started with (D7), as the maker rules do
if (dataDir && (await runIsNew(task))) deny('force-guard/data-dir-write', dataDirReason(task.ticket, dataDir))
const blockerHint =
  'record it as a blocker: the orchestrator as a line in `Blockers:` of the Force run block, a subagent in the `Not done / blocker:` line of its summary (the command and why), ' +
  'and carry on with what does not depend on it (/stage-force, Step 2).'
if (published) {
  deny(
    'force-guard/never-in-force',
    `stage-pipeline: force run ${task.ticket} — \`${published}\` publishes outside the repo (a push, a PR or MR, a GitHub / GitLab write): ` +
      "while the Force block is open force never does that, whatever the permissions allow — publication comes after the block is closed, per the `Publication:` field of the block (/stage-force, Output). " +
      READS_PASS +
      'Do not look for a way around it by doing the same action with another command. If a criterion cannot be closed without it — ' +
      blockerHint,
  )
}
if (!killer && !asked) process.exit(0)
if (killer) {
  deny(
    'force-guard/kill-by-name',
    `stage-pipeline: force run ${task.ticket} — \`${killer}\` kills processes by name, including ones that are not yours (the user's dev server, a neighbouring session), ` +
      'and is in ask: the run would wait for confirmation until the user comes back. Stop only what you started yourself, and by PID: ' +
      'at launch `<command> > <log> 2>&1 & echo $!`, at the end `kill <PID>`; a background Bash task by its id. If you did not save the PID — ' +
      '`lsof -ti :<port>` only for a port you took yourself, and `kill` by number. Do not touch a process that you did not start — name it in the summary.',
  )
}
deny(
  'force-guard/ask-rule',
  `stage-pipeline: force run ${task.ticket} — \`${asked.command}\` falls under the ask rule \`${asked.rule}\` (${asked.source}): ` +
    'the call would wait for confirmation, and in force the user is not at the screen. Do not look for a way around it by doing the same action with another command. ' +
    'Skip an action that force does not do (push, PR, reset --hard, clean — /stage-force, Step 3). If a criterion cannot be closed without it — ' +
    blockerHint,
)

/** The first-look gate of the maker rules (maker.mjs, `makerRun`): the Force block is new, not one the plan snapshot saw at the first look. An error is "old" — no deny. */
async function runIsNew(task) {
  try {
    const { makerRun } = await import('../maker.mjs')
    return Boolean(makerRun(pluginDataDir(), task.dir))
  } catch {
    return false
  }
}

/**
 * The plugin's agent a call comes from (`agent_type` as the host names it, e.g. `stage-pipeline:pro-review`), or null: the main thread has no `agent_id`, and a built-in agent
 * or another plugin's is not ours. A prefixed name counts only under this plugin's prefix (another plugin may have its own `pro-review`); a bare name is the host's short form.
 */
function pluginAgent(hookInput) {
  if (!hookInput.agent_id || typeof hookInput.agent_type !== 'string') return null
  const { plugin, name } = splitAgentType(hookInput.agent_type)
  if (plugin !== null && squashAgentName(plugin) !== 'stagepipeline') return null
  return pluginAgentNames().some((ours) => squashAgentName(ours) === squashAgentName(name)) ? hookInput.agent_type : null
}

function deny(rule, reason) {
  denyTool(rule, reason, { input, task: task?.ticket, repo: state?.worktree ?? cwd })
}
