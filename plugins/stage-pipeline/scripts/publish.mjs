#!/usr/bin/env node
/**
 * The publication of a force run (VT-22): what to check at the interview, which commands to run when the Force block is closed, what to record afterwards.
 *
 * The script publishes NOTHING itself (D5): it reads (`git`, `gh pr view`, `gh auth status`, `glab mr list`, `glab auth status`) and prints the commands.
 * The orchestrator runs them as ordinary Bash calls, under the user's permissions and the force-guard hook — a `node publish.mjs` that pushed would walk round
 * the ask rule on `git push *` of a user without the `pr` permission group. Every command the script spawns goes through `forceNever` first and must not be a publication.
 *
 *   node publish.mjs --check  <task_dir>/<TICKET>                      one line for the `Publication:` field of the Force block; exit 0 — something will be published, 1 — nothing will (or a question is due)
 *   node publish.mjs --plan   <task_dir>/<TICKET> --title "<title>"    after the block is closed: the commands in order, each on a line starting `$ `; exit 0, or 1 when nothing will be published
 *   node publish.mjs --record <task_dir>/<TICKET>                      after the commands: checks `origin/<branch>` = HEAD, reads the PR, writes the record, prints the line for the final message
 *
 * The branch is the one checked out in the worktree of the TASK (`taskState`: the `Branch:` header of STAGES.md, not the directory the script was started in); a branch that is not
 * the task's is refused, and every printed command starts with `cd <worktree> &&`.
 * The mode is `force_publish` of the config (`pr` | `push` | `off`, no line = `pr`); `--plan` and `--record` take it from the `Publication:` field of the last closed Force block
 * (a block with no such field was opened before this version and publishes nothing, D9). The PR body is PR.md plus a hidden marker with the hash of the rest, so the next run
 * replaces it only when nobody edited it (D7). The record lives in the plugin data directory (`publications.json`, key — the real path of the task folder, D20).
 * The lines are in the task language; console errors are English.
 */
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { isMain } from './main-guard.mjs'
import { shellWord, taskWorktree } from './ci-gates.mjs'
import { withFileLock, writeJsonAtomic } from './file-state.mjs'
import { lastForceBlock } from './journal-check.mjs'
import { blockPublication } from './markers.mjs'
import { collectDigest, taskRepo } from './run-digest.mjs'
import { bashRulePattern, forceNever, permissionRules, settingsFiles } from './hooks/permission-rules.mjs'
import { configuredMain, forcePublish, forcePublishRaw, integrationRefs, isCurrentTask, mainRoot, pluginDataDir, readPipelineState, readTaskFile, realOr, taskBranches, taskLanguage } from './hooks/pipeline-state.mjs'

// Lines for the user. Russian is the default task language; the Russian lines are allowlisted in scripts/cyrillic-allowlist.json.
const TEXT = {
  en: {
    off: (why) => `no publication — ${why}`,
    keyOff: 'force_publish is off',
    keyUnknown: (raw) => `force_publish: ${raw} is not pr, push or off — read as off`,
    noOrigin: 'the repo has no origin remote',
    detached: 'HEAD is detached, there is no branch to publish',
    integration: (branch) => `${branch} is an integration branch, it is not published from`,
    noTarget: (ref) => `${ref} does not exist`,
    wrongBranch: (branch, worktree, ticket) => `${branch} (checked out in ${worktree}) is not a branch of ${ticket}: it is not in the Branch: header of STAGES.md and has no ticket in its name`,
    notAllowed: (command) => `\`${command}\` has no allow rule in the settings and the permission mode is not permissive (the pr group of permissions.mjs allows it)`,
    glabNotAllowed: (host) => `push and a link to a new MR (${host}; glab mr create is not allowed in your settings)`,
    noPrFile: (file) => `${file} does not exist — write the description first (/task-wrapup); only the push is printed`,
    noCli: (cli) => `${cli} is not installed`,
    noAuth: (cli) => `${cli} is not logged in (${cli} auth status fails)`,
    blocked: (command, rule, kind, source) => `\`${command}\` falls under the ${kind} rule \`${rule}\` of ${source}`,
    willPr: (cli, main, host, pr) => `PR into ${main} through ${cli} (${host}, ${cli} logged in; ${pr})`,
    willMr: (cli, main, host, pr) => `MR into ${main} through ${cli} (${host}, ${cli} logged in; ${pr})`,
    willPushLink: (host) => `push and a link (${host})`,
    willPushLinkNoCli: (host, cli) => `push and a link to a new MR (${host}, ${cli} is not available)`,
    willPushOnly: (host) => `push only (${host} is neither GitHub nor GitLab, no link)`,
    prNone: 'no open PR',
    prOpen: (n) => `open PR ${n}`,
    needMode: 'the Force block has no Publication field — it was opened before this version',
    manual: (pr) => `publish by hand: push the branch and open a PR/MR with the description from ${pr}`,
    blockOpen: 'the Force block is still open — publication starts after it is closed',
    noBlock: 'the task has no Force block',
    edited: (pr) => `the body of ${pr} was edited by hand — only pushing, the body stays`,
    linkNote: (url) => `link: ${url}`,
    descNote: (file) => `description: ${file}`,
    plan: (mode, draft, branch, main) => `plan: ${mode}, ${draft ? 'draft' : 'ready'}, ${branch} -> ${main}`,
    label: 'Publication:',
    published: (url, draft) => `${url}${draft ? ' (draft)' : ''}`,
    pushed: (link) => (link ? `push — ${link}` : 'push — the branch is on origin'),
    notPublished: (why) => `not published — ${why}`,
    pushMissed: 'the push did not reach origin',
  },
  ru: {
    off: (why) => `без публикации — ${why}`,
    keyOff: 'force_publish: off',
    keyUnknown: (raw) => `force_publish: ${raw} — не pr, push и не off, читается как off`,
    noOrigin: 'у репо нет remote origin',
    detached: 'HEAD не на ветке (detached), публиковать нечего',
    integration: (branch) => `${branch} — интеграционная ветка, из неё не публикуют`,
    noTarget: (ref) => `нет ${ref}`,
    wrongBranch: (branch, worktree, ticket) => `${branch} (в ${worktree}) — не ветка задачи ${ticket}: её нет в заголовке Ветка: файла STAGES.md и в имени нет тикета`,
    notAllowed: (command) => `у команды \`${command}\` нет allow-правила в настройках, а режим разрешений не разрешающий (её разрешает группа pr в permissions.mjs)`,
    glabNotAllowed: (host) => `push и ссылка на новый MR (${host}; glab mr create не разрешён в ваших настройках)`,
    noPrFile: (file) => `нет ${file} — сначала напишите описание (/task-wrapup); печатаю только push`,
    noCli: (cli) => `${cli} не установлен`,
    noAuth: (cli) => `${cli} не авторизован (${cli} auth status не проходит)`,
    blocked: (command, rule, kind, source) => `команда \`${command}\` под правилом ${kind} \`${rule}\` из ${source}`,
    willPr: (cli, main, host, pr) => `PR в ${main} через ${cli} (${host}, ${cli} авторизован; ${pr})`,
    willMr: (cli, main, host, pr) => `MR в ${main} через ${cli} (${host}, ${cli} авторизован; ${pr})`,
    willPushLink: (host) => `push и ссылка (${host})`,
    willPushLinkNoCli: (host, cli) => `push и ссылка на новый MR (${host}, ${cli} недоступен)`,
    willPushOnly: (host) => `только push (${host} — не GitHub и не GitLab, ссылки нет)`,
    prNone: 'открытого PR нет',
    prOpen: (n) => `открытый PR ${n}`,
    needMode: 'в блоке Force нет поля Публикация — он открыт до этой версии',
    manual: (pr) => `опубликуйте вручную: push ветки и создание PR/MR с описанием из ${pr}`,
    blockOpen: 'блок Force ещё открыт — публикация идёт после закрытия',
    noBlock: 'у задачи нет блока Force',
    edited: (pr) => `тело ${pr} правили руками — только push, тело не трогаю`,
    linkNote: (url) => `ссылка: ${url}`,
    descNote: (file) => `описание: ${file}`,
    plan: (mode, draft, branch, main) => `план: ${mode}, ${draft ? 'draft' : 'готовый'}, ${branch} -> ${main}`,
    label: 'Публикация:',
    published: (url, draft) => `${url}${draft ? ' (draft)' : ''}`,
    pushed: (link) => (link ? `push — ${link}` : 'push — ветка на origin'),
    notPublished: (why) => `не опубликовано — ${why}`,
    pushMissed: 'push не дошёл',
  },
}
const USAGE = 'Usage: node publish.mjs --check|--plan|--record <task_dir>/<TICKET> [--title "<title>"]'

/** Shell word of a command shown to the user (titles and branch names come from outside). */
export const quote = shellWord

/**
 * Runs a READ. Every command passes `forceNever` first: one that counts as a publication (a push, a PR created or edited) is a bug of this script and stops it.
 * `missing` — the program is not installed.
 */
function read(cmd, args, cwd) {
  const line = [cmd, ...args].map(quote).join(' ')
  if (forceNever(line)) throw new Error(`publish.mjs refuses to run a publication command: ${line}`)
  const run = spawnSync(cmd, args, { cwd, encoding: 'utf8', timeout: 30000 })
  return { ok: run.status === 0, missing: run.error?.code === 'ENOENT', out: (run.stdout ?? '').trim() }
}

/** `{ host, path, kind }` of an origin URL: `https://h/p.git`, `git@h:p.git`, `ssh://git@h[:port]/p`. `kind`: github | gitlab | other. */
export function parseRemote(url) {
  const match = url.match(/^[a-z+]+:\/\/(?:[^@/]+@)?([^/:]+)(?::\d+)?\/(.+?)(?:\.git)?\/?$/i) ?? url.match(/^(?:[^@/]+@)?([^:/]+):(.+?)(?:\.git)?\/?$/)
  if (!match) return null
  const host = match[1].toLowerCase()
  return { host, path: match[2], kind: host === 'github.com' ? 'github' : /(?:^|\.)gitlab\b|^gitlab/.test(host) ? 'gitlab' : 'other' }
}

const sha256 = (text) => createHash('sha256').update(text).digest('hex')
const normal = (text) => String(text ?? '').replace(/\r\n/g, '\n').trimEnd()
const markerRe = /\n*<!-- stage-pipeline (\S+) sha256:([0-9a-f]{64}) -->\s*$/

/** The PR body: PR.md plus the hidden marker with the hash of the rest (D7). */
export const bodyWithMarker = (ticket, text) => {
  const rest = normal(text)
  return `${rest}\n\n<!-- stage-pipeline ${ticket} sha256:${sha256(rest)} -->\n`
}

/** Whether the body of an open PR is still ours, untouched since our publication: the marker is at the end, names the ticket, and the hash of the rest matches. */
export function bodyIsOurs(ticket, body) {
  const text = normal(body)
  const match = text.match(markerRe)
  return Boolean(match) && match[1] === ticket && sha256(normal(text.slice(0, match.index))) === match[2]
}

/** The `Publication:` field of the freshest Force block: `{ closed, mode }`; `mode` null when the block has no such field. Null when the task has no block. */
export const publicationField = (stages) => blockPublication(lastForceBlock(stages))

/**
 * The state of the repo the TASK lives in: the worktree where its branch is checked out (`taskWorktree`, the `Branch:` header), not the one the script was started from.
 * `mismatch` is the checked-out branch when it is not the task's (not in the header, no ticket in its name) — nothing is published from it.
 */
export function taskState(taskDir, state) {
  const stages = readTaskFile(taskDir, 'STAGES.md') ?? ''
  const ticket = basename(taskDir)
  const branches = taskBranches(stages)
  const worktree = taskWorktree(state.worktree, { ticket, stages, branches, current: false })
  // another worktree: its own state, with the branch read there (a worktree without a config of its own falls back to the caller's config)
  const own = realOr(worktree) === realOr(state.worktree) ? state : { ...(readPipelineState(worktree) ?? state), worktree, branch: read('git', ['symbolic-ref', '--short', '-q', 'HEAD'], worktree).out || null }
  // the session runs on the settings of ITS project (the main tree; `settings.local.json` is not in a linked worktree): permissions are read from the caller's root, the main tree and the task's root
  const settingsRoots = [...new Set([state.root, mainRoot(state.worktree), own.root].filter(Boolean).map(realOr))]
  return { ...own, settingsRoots, ticket, mismatch: own.branch && !isCurrentTask(ticket, branches, own.branch) ? own.branch : null }
}

/** What the repo and the host allow, from reads only. `stop` — the reason nothing will be published, else null. */
function situation(state, main, mode, lang) {
  const t = TEXT[lang]
  const cwd = state.worktree
  const facts = { stop: null, ticket: state.ticket, branch: state.branch, main, remote: null, cli: null, cliReady: false, cliProblem: null, glabNotAllowed: false, pr: null }
  // The URL as configured first (it names the host); the expanded one (`insteadOf` aliases) when the configured text is not a URL.
  const configured = read('git', ['config', '--get', 'remote.origin.url'], cwd)
  const origin = configured.ok && configured.out ? configured : read('git', ['remote', 'get-url', 'origin'], cwd)
  if (!origin.ok || !origin.out) return { ...facts, stop: t.noOrigin }
  facts.remote = parseRemote(origin.out) ?? parseRemote(read('git', ['remote', 'get-url', 'origin'], cwd).out)
  if (!state.branch) return { ...facts, stop: t.detached }
  const integration = new Set([...integrationRefs(cwd, state.config).map((ref) => ref.replace(/^origin\//, '')), configuredMain(state.config)].filter(Boolean))
  if (integration.has(state.branch)) return { ...facts, stop: t.integration(state.branch) }
  if (state.mismatch) return { ...facts, stop: t.wrongBranch(state.mismatch, state.worktree, state.ticket) }
  if (!read('git', ['rev-parse', '--verify', '-q', `origin/${main}^{commit}`], cwd).ok) return { ...facts, stop: t.noTarget(`origin/${main}`) }
  const kind = facts.remote?.kind
  facts.cli = mode === 'pr' ? (kind === 'github' ? 'gh' : kind === 'gitlab' ? 'glab' : null) : null
  if (facts.cli) {
    const auth = read(facts.cli, ['auth', 'status'], cwd)
    facts.cliReady = auth.ok
    facts.cliProblem = auth.missing ? t.noCli(facts.cli) : auth.ok ? null : t.noAuth(facts.cli)
    if (auth.ok) facts.pr = openPr(facts.cli, state.branch, main, cwd)
    // glab is not covered by the user's allow rules: the MR is not opened through it, the plan ends with the link (the push itself is checked on its own)
    if (auth.ok && facts.cli === 'glab' && permitProblem(cliCommands({ ...facts, cliReady: true }), state)) Object.assign(facts, { cliReady: false, glabNotAllowed: true })
  }
  return facts
}

/**
 * The open PR/MR of a branch by reading, `{ number, url, draft, body }`, or null. Only one that is OURS: from this repo (not a fork with the same branch name)
 * and into the main branch of the run — an MR/PR of someone else must never get our body or be named as our publication.
 */
function openPr(cli, branch, main, cwd) {
  if (cli === 'gh') {
    const view = read('gh', ['pr', 'view', branch, '--json', 'number,url,isDraft,state,body,isCrossRepository,baseRefName'], cwd)
    const data = view.ok ? parseJson(view.out) : null
    const ours = data && data.isCrossRepository !== true && (!data.baseRefName || data.baseRefName === main)
    return ours && (!data.state || /^open/i.test(data.state)) ? { number: data.number, url: data.url, draft: Boolean(data.isDraft), body: data.body ?? '' } : null
  }
  const list = read('glab', ['mr', 'list', '--source-branch', branch, '--output', 'json'], cwd)
  const sameRepo = (mr) => mr.source_project_id === undefined || mr.target_project_id === undefined || mr.source_project_id === mr.target_project_id
  const first = (list.ok ? parseJson(list.out) : null)?.find?.((mr) => (!mr.state || /^open/i.test(mr.state)) && sameRepo(mr) && (!mr.target_branch || mr.target_branch === main))
  return first ? { number: first.iid, url: first.web_url, draft: Boolean(first.draft ?? first.work_in_progress), body: first.description ?? '' } : null
}

function parseJson(text) {
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

/** The commands whose permission matters: the exact ones the plan prints, with placeholders for the title and the file. */
const pushCommand = (facts) => `git push -u origin ${quote(facts.branch)}`
/** The PR/MR commands (without the push): the creation, and the ones of an open PR. */
const cliCommands = (facts) => [
  ...(facts.cliReady
    ? [facts.cli === 'gh' ? `gh pr create --base ${quote(facts.main)} --head ${quote(facts.branch)} --title title --body-file body.md` : `glab mr create --source-branch ${quote(facts.branch)} --target-branch ${quote(facts.main)} --title title --description body`]
    : []),
  // the open-PR commands the plan prints instead of the creation: the edit only when the body is ours, the ready only for a draft (as `--plan` does)
  ...(facts.cliReady && facts.pr
    ? [
        ...(bodyIsOurs(facts.ticket, facts.pr.body)
          ? [facts.cli === 'gh' ? `gh pr edit ${facts.pr.number} --body-file body.md` : `glab mr update ${facts.pr.number} --description body`]
          : []),
        ...(facts.pr.draft ? [facts.cli === 'gh' ? `gh pr ready ${facts.pr.number}` : `glab mr update ${facts.pr.number} --ready`] : []),
      ]
    : []),
]
const publicationCommands = (facts, withCli) => [pushCommand(facts), ...(withCli ? cliCommands(facts) : [])]

/** Whether the permission mode of the settings lets every command through (`auto`, `bypassPermissions`). */
const permissiveMode = (files) =>
  files.some((file) => {
    try {
      return ['auto', 'bypassPermissions'].includes(JSON.parse(readFileSync(file, 'utf8'))?.permissions?.defaultMode)
    } catch {
      return false
    }
  })

/**
 * What stops one of the commands: the first deny or ask rule of the settings (`{ command, rule, kind, source }`), or a command that no allow rule covers
 * while the permission mode is not permissive (`{ command, kind: 'unallowed' }`: in the default mode it asks like an ask rule does). Null when every command goes through.
 */
function permitProblem(commands, state) {
  const files = [...new Set((state.settingsRoots ?? [state.root]).flatMap((root) => settingsFiles(root)))]
  const bashRules = (kind) => permissionRules(kind, files).filter(({ rule }) => rule.startsWith('Bash'))
  const rules = [...bashRules('deny').map((r) => ({ ...r, kind: 'deny' })), ...bashRules('ask').map((r) => ({ ...r, kind: 'ask' }))]
  for (const command of commands) {
    const hit = rules.find(({ rule }) => bashRulePattern(rule)?.test(command))
    if (hit) return { command, rule: hit.rule, kind: hit.kind, source: hit.source }
  }
  if (permissiveMode(files)) return null
  const allow = permissionRules('allow', files).filter(({ rule }) => /^Bash(?:\(\*?\))?$/.test(rule) || rule.startsWith('Bash('))
  const covered = (command) => allow.some(({ rule }) => /^Bash(?:\(\*?\))?$/.test(rule) || bashRulePattern(rule)?.test(command))
  const missing = commands.find((command) => !covered(command))
  return missing ? { command: missing, kind: 'unallowed' } : null
}

const problemText = (t, problem) => (problem.kind === 'unallowed' ? t.notAllowed(problem.command) : t.blocked(problem.command, problem.rule, problem.kind, problem.source))

/** The new-MR / compare link of a host, or null for an unknown host. */
export function newRequestLink(remote, branch, main) {
  if (!remote) return null
  const slashed = (name) => name.split('/').map(encodeURIComponent).join('/')
  const param = (name) => encodeURIComponent(name).replace(/%2F/g, '/')
  if (remote.kind === 'gitlab') return `https://${remote.host}/${remote.path}/-/merge_requests/new?merge_request[source_branch]=${param(branch)}&merge_request[target_branch]=${param(main)}`
  if (remote.kind === 'github') return `https://${remote.host}/${remote.path}/compare/${slashed(main)}...${slashed(branch)}?expand=1`
  return null
}

/** `{ line, exit }` of `--check`. */
export function check(state, lang) {
  const t = TEXT[lang]
  const mode = forcePublish(state.config)
  if (mode === 'off') {
    const raw = forcePublishRaw(state.config)
    return { line: `off — ${t.off(raw && !/^off$/i.test(raw) ? t.keyUnknown(raw) : t.keyOff)}`, exit: 1 }
  }
  const main = configuredMain(state.config) ?? 'main'
  const facts = situation(state, main, mode, lang)
  // A refusal starts with `off`: the line goes into the `Publication:` field as it is, and a mode word there would read as a publication that will happen.
  const no = (why) => ({ line: `off — ${t.off(`${mode}: ${why}`)}`, exit: 1 })
  if (facts.stop) return no(facts.stop)
  const kind = facts.remote?.kind
  const host = facts.remote?.host ?? '?'
  let what
  if (mode === 'push') what = kind === 'github' || kind === 'gitlab' ? t.willPushLink(host) : t.willPushOnly(host)
  else if (facts.cli && facts.cliReady) {
    const pr = facts.pr ? t.prOpen(`#${facts.pr.number}`) : t.prNone
    what = facts.cli === 'gh' ? t.willPr('gh', main, host, pr) : t.willMr('glab', main, host, pr)
  } else if (facts.glabNotAllowed) what = t.glabNotAllowed(host)
  else if (kind === 'gitlab') what = t.willPushLinkNoCli(host, 'glab')
  else if (facts.cli) return no(facts.cliProblem)
  else what = t.willPushOnly(host)
  const problem = permitProblem(publicationCommands(facts, mode === 'pr'), state)
  if (problem) return no(problemText(t, problem))
  return { line: `${mode} — ${what}`, exit: 0 }
}

const dataFile = (dataDir) => join(dataDir, 'publications.json')

/** The last record of a task's publication from the plugin data directory, or null. Stage 3 reads it for the task's card. */
export function publicationOf(taskDir, dataDir = pluginDataDir()) {
  const all = existsSync(dataFile(dataDir)) ? parseJson(readFileSync(dataFile(dataDir), 'utf8')) : null
  return all?.[realOr(taskDir)] ?? null
}

/** Two tasks of one repo end in two sessions at once: the read-modify-write of the shared file goes under a short lock. */
function writeRecord(dataDir, taskDir, entry) {
  const path = dataFile(dataDir)
  withFileLock(path, () => {
    const all = (existsSync(path) && parseJson(readFileSync(path, 'utf8'))) || {}
    all[taskDir] = entry
    writeJsonAtomic(path, all)
  })
}

/** What a closed block says about publishing: `{ mode }`, or `{ stop }` — a reason, nothing to run (`manual`: the block has no field, D9). */
function blockMode(stages, t) {
  const field = publicationField(stages)
  if (!field) return { stop: t.noBlock }
  if (!field.closed) return { stop: t.blockOpen }
  if (field.mode === null) return { stop: t.needMode, manual: true }
  if (field.mode === 'off') return { stop: t.keyOff }
  return { mode: field.mode }
}

/** `{ lines, exit }` of `--plan`. */
export function plan(state, taskDir, title, dataDir = pluginDataDir()) {
  const stages = readTaskFile(taskDir, 'STAGES.md') ?? ''
  const lang = taskLanguage(stages) ?? 'ru'
  const t = TEXT[lang]
  const ticket = basename(taskDir)
  const prFile = join(taskDir, 'PR.md')
  const picked = blockMode(stages, t)
  if (!picked.mode) return { lines: [t.off(picked.stop), ...(picked.manual ? [t.manual(prFile)] : [])], exit: 1 }
  const mode = picked.mode
  const main = configuredMain(state.config) ?? 'main'
  const facts = situation(state, main, mode, lang)
  if (facts.stop) return { lines: [t.off(facts.stop)], exit: 1 }
  const kind = facts.remote?.kind
  if (facts.cli && !facts.cliReady && kind === 'github') return { lines: [t.off(facts.cliProblem)], exit: 1 }
  // the gates are the ones of the task's worktree, the one the branch is published from
  const digest = collectDigest(taskDir, dataDir, { ...taskRepo(taskDir, state), worktree: state.worktree })
  const draft = digest.blockers.length > 0 || digest.notReady.length > 0 || digest.gates.some((gate) => !gate.ok)
  const branch = state.branch
  // Every command runs in the worktree of the task: the orchestrator's session may stand in another tree.
  const there = `cd ${quote(state.worktree)} && `
  const lines = [t.plan(mode, draft, branch, main), `$ ${there}git push -u origin ${quote(branch)}`]
  const link = newRequestLink(facts.remote, branch, main)
  if (mode === 'push') {
    if (link) lines.push(t.linkNote(link))
    return { lines, exit: 0 }
  }
  // No description — no PR with an empty body: the push only, and why.
  if (!existsSync(prFile)) return { lines: [...lines, t.noPrFile(prFile)], exit: 0 }
  const bodyFile = join(dataDir, 'publish', `${ticket}-body.md`)
  mkdirSync(dirname(bodyFile), { recursive: true })
  writeFileSync(bodyFile, bodyWithMarker(ticket, readFileSync(prFile, 'utf8')))
  if (facts.cli && facts.cliReady) {
    const pr = facts.pr
    if (pr && !bodyIsOurs(ticket, pr.body)) lines.push(t.edited(pr.url))
    else if (pr) {
      lines.push(facts.cli === 'gh' ? `$ ${there}gh pr edit ${pr.number} --body-file ${quote(bodyFile)}` : `$ ${there}glab mr update ${pr.number} --description "$(cat ${quote(bodyFile)})"`)
      if (pr.draft && !draft) lines.push(facts.cli === 'gh' ? `$ ${there}gh pr ready ${pr.number}` : `$ ${there}glab mr update ${pr.number} --ready`)
    } else if (facts.cli === 'gh') {
      lines.push(`$ ${there}gh pr create --base ${quote(main)} --head ${quote(branch)} --title ${quote(title)} --body-file ${quote(bodyFile)}${draft ? ' --draft' : ''}`)
    } else {
      lines.push(`$ ${there}glab mr create --source-branch ${quote(branch)} --target-branch ${quote(main)} --title ${quote(title)} --description "$(cat ${quote(bodyFile)})" --yes${draft ? ' --draft' : ''}`)
    }
  } else if (kind === 'gitlab') {
    lines.push(t.linkNote(link), t.descNote(prFile))
  }
  return { lines, exit: 0 }
}

/** `{ line, exit }` of `--record`; writes the record. */
export function record(state, taskDir, dataDir = pluginDataDir()) {
  const stages = readTaskFile(taskDir, 'STAGES.md') ?? ''
  const lang = taskLanguage(stages) ?? 'ru'
  const t = TEXT[lang]
  const picked = blockMode(stages, t)
  const main = configuredMain(state.config) ?? 'main'
  const cwd = state.worktree
  const head = read('git', ['rev-parse', 'HEAD'], cwd).out
  const entry = { ticket: basename(taskDir), branch: state.branch, host: null, mode: picked.mode ?? 'off', head, url: null, number: null, draft: null, link: null, outcome: 'not_published', reason: null, at: new Date().toISOString() }
  const finish = (reason) => {
    entry.reason = reason
    writeRecord(dataDir, taskDir, entry)
    const text = entry.outcome === 'published' ? t.published(entry.url, entry.draft) : entry.outcome === 'pushed' ? t.pushed(entry.link) : t.notPublished(reason)
    return { line: `${t.label} ${text}`, exit: entry.outcome === 'not_published' ? 1 : 0 }
  }
  if (!picked.mode) return finish(picked.stop)
  const facts = situation(state, main, picked.mode, lang)
  entry.host = facts.remote?.host ?? null
  if (facts.stop) return finish(facts.stop)
  const remoteHead = read('git', ['ls-remote', 'origin', `refs/heads/${state.branch}`], cwd).out.split(/\s+/)[0]
  if (!head || remoteHead !== head) return finish(t.pushMissed)
  entry.link = newRequestLink(facts.remote, state.branch, main)
  if (picked.mode === 'pr' && facts.cli && facts.cliReady && facts.pr) Object.assign(entry, { url: facts.pr.url, number: facts.pr.number, draft: facts.pr.draft, outcome: 'published' })
  else entry.outcome = 'pushed'
  return finish(null)
}

if (isMain(import.meta.url)) {
  const args = process.argv.slice(2)
  const mode = ['--check', '--plan', '--record'].find((flag) => args.includes(flag))
  const titleAt = args.indexOf('--title')
  const title = titleAt === -1 ? null : args[titleAt + 1]?.replace(/[\r\n]+/g, ' ')
  const target = args.find((arg, index) => !arg.startsWith('--') && index !== (titleAt === -1 ? -2 : titleAt + 1))
  if (!mode || !target || !existsSync(target)) {
    console.error(USAGE)
    process.exit(2)
  }
  const taskDir = realOr(target)
  const here = readPipelineState(process.cwd())
  if (!here) {
    console.error('publish.mjs: no pipeline config found from the working directory')
    process.exit(2)
  }
  const state = taskState(taskDir, here)
  if (mode === '--plan' && !title) {
    console.error('publish.mjs --plan needs --title "<title>"')
    process.exit(2)
  }
  const lang = taskLanguage(readTaskFile(taskDir, 'STAGES.md') ?? '') ?? 'ru'
  try {
    const result = mode === '--check' ? check(state, lang) : mode === '--plan' ? plan(state, taskDir, title) : record(state, taskDir)
    console.log(result.line ?? result.lines.join('\n'))
    process.exit(result.exit)
  } catch (error) {
    console.error(`publish.mjs: ${error.message}`)
    process.exit(2)
  }
}
