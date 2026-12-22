# Changelog

The `stage-pipeline` plugin. The version is in `plugins/stage-pipeline/.claude-plugin/plugin.json`, dates follow the commits.
Each entry records what changes for the person who runs the pipeline, not a list of touched files.

Update: `claude plugin update stage-pipeline` + restart Claude Code.

## 0.36.0 — 2026-12-22

### Safari and the iOS simulator for criteria that name them

What changes against 0.35.0: the plugin's `.mcp.json` gains two servers, `safari` and `ios-simulator`; devtools-verify gains the reference `references/webkit-engines.md`. No hook, script, report line or verifier tag changes.

- **Why.** Some criteria hold only in WebKit or inside the mobile app's webview: safe area, the native header over the page, a bridge call that opens a native screen, a modal that must not show in the app. Chrome at 393 px does not show them, and until now such a criterion had no checker and went to the user.
- **`safari`** — Apple's built-in server, `/usr/bin/safaridriver --mcp` (Safari 27+, macOS). Desktop WebKit: tabs, page text with node uids and rects, clicks and input, JavaScript, console, network, screenshots to a path. The user turns on Safari → Settings → Developer → **Allow remote automation and external agents** once. One automation session per machine: a busy one sends the criterion to "Could not verify", the run does not wait.
- **`ios-simulator`** — `npx mobilebuildmcp@2.7.1` (Sentry's XcodeBuildMCP under its new name), workflows `simulator`, `simulator-management`, `ui-automation`, telemetry off. It installs and launches a simulator build `.app`, taps by the accessibility tree, takes screenshots, switches the theme and captures the app log. It does not see the webview's DOM, console or network: those stay with Chrome or go to "Could not verify" with the manual Web Inspector route. The `.app` comes from the prompt or the config line `- ios_app:` in `## Checkers`.
- **How a criterion asks for them.** The tag stays `[verify: devtools-verify]`; the criterion names the engine in its text (`in Safari`, `in the iOS app on the simulator`), `/stage-plan` says so. The PASS line names the engine (`PASS (safari 27.2)`); a criterion its engine could not run is "Could not verify", never closed by the Chrome run.
- **Cost.** Both servers start in every session like `chrome-devtools`: `safaridriver` is a native binary, `mobilebuildmcp` is one more Node process. On another OS both show as failed in `/mcp` and nothing calls them.
- **Texts.** `.mcp.json`; `skills/devtools-verify/SKILL.md` (section "Other engines", the description) and `references/webkit-engines.md`; `skills/stage-plan/SKILL.md` (the verifier-tag bullet); `skills/pipeline-doctor/SKILL.md` (item 1); the README, ROLLOUT.md. The agent file is unchanged: it reads the skill. To keep devtools-verify under its size budget, the hand check of the persistent Chrome profile (AC-4.5 of VT-1) moved from its "Auth gate" to `/pipeline-doctor` item 4a, word for word. The permission profile picks the two servers up from `.mcp.json` by itself: run `node "$PERMS" --apply` again after the update.
- eval: skipped — the devtools-verify procedure for Chrome is unchanged; the new engines run only on a criterion that names them, and no eval case names one.

## 0.35.0 — 2026-12-18

### The questions of a force run are asked at the end of planning

What changes against 0.34.1: `/stage-plan` gains Step 6 and a STAGES.md section `## Plan interview <date>` (the Russian heading is in `references/language.md`); `/stage-force` Step 0 reads it and asks only what is new. No hook, script or field changes.

- **Why.** The force interview came at the start of the run, when the plan was already fixed: a critic finding or a product answer could only become an assumption or a blocker, not a change to a stage or a criterion. Asked right after the split is agreed, the same answer edits the plan.
- **`/stage-plan` Step 6.** After the agreement: the plan critic (the same agent, model, effort, `Critic model:` line and report as in force), then the taxonomy and the batch of `/stage-force` Step 0 (the 12 categories, the "state × action" tables, the files the plan deletes, a recommendation and a fallback per question, dependent questions folded). An answer that changes the plan goes into it; the rest goes into the section with the Force field names, ending in `Confirmed:`. The auth probe, the publication check, the probe pass and the environment stay with the run: they depend on its moment. The word `no-interview` skips the step.
- **`/stage-force` Step 0.** With the section in place it copies its fields into the Force block (the hooks and `plan-check` read only that block, so the assumptions there still need `Rollback:` and `Basis:`), names the existing critic report in `Plan critique:`, runs again the checks of the moment of the run and asks only what they found and what changed in the plan after the interview date. Files the plan deletes are named in one question again, since the consent must be visible in the session that deletes them. With nothing new: `Confirmed: <date> — plan interview <date>, no new questions`. `--interview-only` follows the same rule.
- **Safe for open runs.** The section opens no force run: every hook reads only `## Force run` blocks. A plan without the section goes through Step 0 as before.
- **Texts.** `skills/stage-plan/SKILL.md` (Step 6, the `no-interview` input, the intro), `skills/stage-force/SKILL.md` Step 0 (one line), `skills/stage-force/references/interview.md` section 10, `references/language.md` (the heading), the README (quick start, night run, section 2b, the agents table).
- eval: skipped — no agent or checker skill changed; the two orchestrator skills have no eval case.

## 0.34.1 — 2026-12-15

### The night run from the README works in zsh as written

- **README.** The command blocks carried `# …` comments. An interactive zsh on macOS does not treat `#` as a comment, so `force-queue.mjs add` and `check` got the words as arguments and only printed the usage, and `disown` failed: the queue died with the terminal. The comments are now plain text next to the blocks, in the quick start, in section 2c and in the permissions section. If you started a night run by the 0.34.0 text, start it again by the new one.
- **The critic line.** `Critic model:` in the STAGES.md header takes only `fable` or `opus`. `sonnet` and `haiku` used to pass and put the critic on a weaker model than `review_model`; now they are ignored like any other unknown model.

## 0.34.0 — 2026-12-15

### A plan critic runs once before the force interview is confirmed

What changes against 0.33.0: `/stage-force` Step 0 gains one more step, a new agent `plan-critic`, a new Force block field `Plan critique:` and a new `plan-check` rule `force-no-critique`. The config key `plan_critic: off` turns it all off; no key means on.

- **Why.** The probe pass checks facts the orchestrator thinks of; it does not read the plan against the code. Past force runs ended in blockers that were readable before the start: a component the plan kept rendering that was not imported where it is used, a role in an external service that only the contract named, a bundle budget the change nearly filled. The critic reads exactly that.
- **What it does.** After the probe pass and before the batch one `plan-critic` run reads STAGES.md, the task's `FEATURE-MAP.md` and `CONTRACT.md` and the code at HEAD, edits nothing and writes only `checks/plan-critic.md` (severities, evidence per finding, a question for the user). It does not read `checks/`, earlier journals or transcripts. Every critical or major finding becomes a batch question (a recommendation and a fallback) or an assumption with `Rollback:` and `Basis:`; minor findings stay in the report. `--interview-only` runs it too. A second force run of the task points at the report that is there, unless stages were added after it.
- **The fresh pass without a model.** A stage-mode `pro-review` that names a `checks/pro-review-<stage>-fresh.md` report and carries no `model` (or an empty one) is now refused like one on sonnet: the missing model reads as the agent's own. A stage review that only mentions an existing `-fresh` report as context cannot be told from a fresh pass and is held the same way: repeat it with `model: <review_model>` and `effort: <review_effort>`.
- **The model.** The call carries `model: <review_model>` and `effort: <review_effort>`; agent-guard holds `plan-critic` to both like a whole-branch review (rules `agent-guard/plan-critic-model` and `agent-guard/plan-critic-effort`); a general-purpose call that does the critic's job goes to the same refusal as the other checkers (`agent-guard/checker-agent`); a call without `model` goes to the agent's own sonnet and is refused. There is no `critic_model` key.
- **Fable for one task.** `/stage-plan <TICKET> fable` writes `Critic model: fable` into the STAGES.md header; the critic of that task then runs on Fable with `effort: high` (the level it was measured on), and agent-guard holds the call to the line. No line: `review_model`, as above. In a plan that already exists, add the line by hand. The other reviews do not read it.
- **README.** A short «Quick start» at the top: a task by day, the critic on Fable, the night run with the commands in order.
- **The field.** `Plan critique: checks/plan-critic.md — <model>`, or `not run — <reason>` (the Russian forms are in `references/language.md`) when the critic could not run (a spending limit, a refusal): that does not stop the task. `plan-check` raises `force-no-critique`, a problem for a new block and a warning for a block opened before 0.34.0 (a block there at the first look is told apart by a `critiqueSeen` counter in the journal snapshot, the way `force-no-publication` is told by `publicationSeen`; both counters share one reader), when the field is missing, names a report that is not in `checks/`, says `not run` with no reason or is neither form. A problem closes the `stage-implement` spawn through `agent-guard/plan-problems`. With `plan_critic: off` the field is not required.
- **The key.** `plan_critic: off` in `## Models`: only the word `off` turns it off; any other value, a typo too, leaves it on. `/pipeline-init` and the config template of `backend-detect.mjs` list it as `on`.
- **What it caught on past plans.** It ran on three past plans restored to the moment of their confirmation (VT-21 stage 1, Fable and Opus): of four blockers that those runs later met it named one, a guest in a webview getting the native login on a 401; no false finding among the graded ones; about half of its findings were weak guesses, so the agent states that weak findings are not written. It misses causes that lie outside the plan, the contract and the code, so it narrows the blind spot of the interview and does not close it. The agent also checks what the replay missed: an import of every component the plan keeps rendering, a prerequisite named only in the contract, a budget with a small margin read from the config.
- **Texts.** `/stage-force` Step 0 and its Force block template, `references/interview.md` sections 8 and 9 (the critic; the dependent-questions detail moved there to keep `SKILL.md` under its limit), `references/precedents.md`, the README (Step 0, the agents table, «Models», the agent-guard paragraph), `/pipeline-init`; the agent count is 18 in the README, ROLLOUT, the cheatsheet and the deck.
- **Where.** `agents/plan-critic.md`, `planCriticOn` in `scripts/hooks/pipeline-state.mjs`, the rule in `scripts/hooks/agent-guard.mjs`, `planCritique` and the field in `scripts/markers.mjs`, `force-no-critique` in `scripts/plan-check.mjs`, `critiqueSeen` in `scripts/journal-check.mjs` and `scripts/baseline-file.mjs`; fixtures in `scripts/hooks-test.mjs` (unit `vt21s3`), `scripts/hook-rules.json`.
- eval: skipped plan-critic — measured by hand on three past plans in VT-21 stage 1 (one known blocker of four named, no false findings among the graded ones, the prompt of the agent is that measured one plus three general checks); there is no eval case, because the three plans belong to other repos and cannot enter this one.

### Reviews on `review_model` keep their effort: a new key `review_effort`, `xhigh` by default

What changes against 0.33.0: a new hook rule `agent-guard/review-effort` and a new config key `review_effort`. A repo with no key gets `xhigh`, the level the opus reviews ran on until 2026-12-14 on the machine this was measured on.

- **Why.** In a session on `high` (the case on the machine this was found on, 2026-12-14) an opus subagent follows the session's level: the whole-branch and delta `pro-review`, the fresh pass and the security review ran on `high` with nothing in the call to say otherwise. The `effort` of an Agent call overrides the session's level (probe of 2026-12-14), so the call carries it.
- **The rule.** A call that the hook already holds to `review_model` (whole-branch and delta `pro-review`, the fresh pass that names its `-fresh` report) or to `security_model` (only when the key is set) must carry `effort` at or above `review_effort` (low < medium < high < xhigh < max; a higher level passes). No `effort` or a lower one: the call is denied, the message names `review_effort` and how to repeat it. A call wrong on the model as well gets one refusal that tells both. The rule reads the call's own `effort`, not the session's level: a session on `xhigh` still has to pass it. It follows the call the hook holds, so it applies when `review_model` is another model too.
- **The key.** `review_effort: <low | medium | high | xhigh | max>`; `inherit`, `off` and the no-value words (`none`, `-`, `—`) turn the rule off; an unknown word (a typo) reads as `xhigh`, it does not turn the rule off. For a Claude Code whose Agent tool has no `effort` parameter the way out is `review_effort: off` (the refusal says so).
- **Texts.** `/stage-check` Step 3, `/stage-force` Step 4, `/stage-plan` template, `/task-wrapup`, `/pipeline-init`, `references/checker-report.md`, the README and ROLLOUT name `effort: <review_effort>` next to the model; the config template of `backend-detect.mjs` lists the key. The effort is set in the call, not in the agent's frontmatter: a frontmatter `effort` would raise the stage review on sonnet too.
- **Where.** `reviewEffort` in `scripts/hooks/pipeline-state.mjs`, the rule in `scripts/hooks/agent-guard.mjs`, fixtures in `scripts/hooks-test.mjs`, `scripts/hook-rules.json`.
- eval: skipped pro-review, security-review — the effort rule changes no agent file; the variant of `stage-force-final-checks` follows the new text, the case's own expectations are not touched (its `provenFailing` hash would need a paid re-record), the live check is AC-2.7 (the first whole-branch review after the merge carries `output_config.effort: xhigh` in the transcript).

## 0.33.0 — 2026-12-14

### The default changes: a force run now pushes the branch and opens a PR when its Force block closes

What changes against 0.32.0: until now force never pushed and never opened a PR. From 0.33.0, with no config line, a force run does both after the block is closed. `force_publish: off` in `.claude/pipeline.config.md` restores the old behaviour (nothing leaves the machine); `force_publish: push` pushes and prints a link to a new PR but opens none.

- **What the run does.** After the Force block is renamed `— completed …` the run writes `PR.md` (the short form: the idea, what changed, how to test), pushes the branch and opens a PR into `main_branch` through `gh`, a draft when there are open blockers or red gates, and puts the link into the run summary. On GitLab it pushes and prints the new-MR link and the path to `PR.md`; an MR through `glab` only if your own settings allow `glab mr create` / `glab mr update` (the `pr` group keeps `glab` asked as a whole). `force_publish: off` also skips the wrapup and `PR.md`. While the block is open `git push` and the PR commands stay forbidden (the `force-guard` hook). Merging and PR comments are never part of it. An integration branch, no `origin`, or no logged-in CLI means no publication, with the reason in the summary.
- **The interview checks it.** `publish.mjs --check` verifies the permissions (`git push` and `gh pr create` not under an `ask` or deny rule and covered by an allow rule or an `auto` mode, the CLI logged in, the branch is the one of the task's worktree) and writes the result into a new `Publication:` field of the Force block; a block without the field (opened before 0.33.0) publishes nothing and prints how to publish by hand.
- **`/task-wrapup` outside force does not publish**, and writes the short form of `PR.md`; a force run follows its steps by path.
- **The night queue and the limits.** A session that ended on a limit or a short failure after the block was closed, with the publication not recorded, gets exactly one more session after the reset (or at once) for the publication only; if that fails too, the run ends `completed` with the publication "not done". The morning summary has a `publication:` field per task: the PR URL (with `(draft)`), `push — <link>`, or `not published — <reason>`.
- **Where.** New `scripts/publish.mjs` (`--check`, `--plan`, `--record`: it prints commands, the orchestrator runs them), `skills/stage-force/references/publication.md`, `force-run.mjs`, `force-queue.mjs`, `plan-check` (`force-no-publication`), the `pr` permission group, `/pipeline-init` (`force_publish: pr`), the README, the cheatsheet and the deck.

## 0.32.0 — 2026-11-26

### A stage review runs on the agent's own model, not on opus

What changes against 0.31.2: a new hook rule `agent-guard/stage-review-model`. No config key; `review_model` keeps its meaning.

- **A stage-mode `pro-review` with an explicit `model` is refused.** A call that is neither whole-branch nor delta and names a `model` other than the agent's own (`sonnet`) is denied; an alias and a full id match as for `review_model` (`opus`, `Opus`, `claude-opus-5-5`, `opus[1m]` all count as opus). A call with no `model` passes, a fix-round review (`checks/pro-review-<stage>-fix<n>.md`) is an ordinary stage review. The way out is the fresh pass: a prompt that names `checks/pro-review-<stage>-fresh.md` (or `-fresh-2.md`) may carry `model: <review_model>`, and a fresh pass on any other model is refused under the same rule. Whole-branch and delta keep `agent-guard/review-model`.
- **Why.** 147 stage-mode reviews on opus on two machines, 2026-10-16…11-26, every one with an explicit `model: "opus"` that neither the skill nor the config asked for: median $3.5–4.9 and 12–20 min against $0.28–0.37 and 1–2 min on sonnet.
- Texts: `/stage-check` Step 3 and the README (agent-guard, the model table) say the stage and fix-round reviews are spawned without `model`, and `review_model` is for whole-branch, delta and the fresh pass.

### A delta review counts after a rebase

- **The bound measures the task's own diff after a rebase.** Until now a delta whose base (the full report's `head:`) was not an ancestor of HEAD was refused and a full whole-branch review was asked. Now the hook compares the task's diff outside the task directory before the rebase (the base against its fork point from `origin/<main_branch>`, the PR target) with the one after it (HEAD against its own fork point) and counts the lines found in only one of the two; upstream code the rebase brought in adds nothing. Within 400 lines the delta counts; over it the message names the rebase, the count and the bound, and a full review is asked. Read-only git; an unknown base commit, no `origin/<main_branch>` (or one that already contains HEAD) or a git failure still ask a full review.
- **Why.** 11 product sessions since 0.24.0 were refused a delta after a rebase onto a moved base and ran a full opus review each time; the 400-line bound never fired there.
- `pro-review` delta mode: after a rebase the scope is `git range-diff` of the task's own diff, the conflict files in full, and the uncommitted.

## 0.31.2 — 2026-11-26

### A session shows under the task of the folder it works in now, not the folder its window opened in

Fixes the tracker (0.31) for several sessions in one VS Code window, each in the worktree of its own task: all of them sat in the lane of the repo root, with one priority and one pause for the lot, because the `claude` process of a VS Code window always stays in the window's folder.

- **The task of a session comes from its transcript.** The tracker reads the folders the session's transcript names (the newest lines of its tail, cached until the file changes) and puts the session under the task of the newest folder that has one. A session that stepped back into the main tree for one command stays in the lane of its task. A tab opened without `--resume` is placed the same way as soon as it has an id from the session-wait hook state; a guessed id deliberately does not place the session.
- **One rule for three places.** The snapshot, the pause of a task's browsers and the `browser-admit` hook pick a session's task by one function (`pickSessionTask` in `heavy-queue.mjs`): of the transcript's folder and the last `run-check` pair the newer one wins, a source without a task never covers one with a task, and the process's own folder decides only when neither has a task. The pause stops the browsers of the sessions the page shows under the task, including the new tabs, and no other browser of the window.
- **The lane's label is the repo.** For a task whose directory lies outside the repo (`~/.claude/mycar-tasks/`) the lane carries the name of the key's root (`new-cor`), not the parent of the task directory.
- **A task outside the repo with no live session keeps its place.** Its lane takes the key from `priorities.json` that has the same task directory and ticket (the highest place if there are several), so dragging it changes that key's place; a live session's key is stronger.
- The folders and times are read from the top-level `cwd` and `timestamp` of a transcript line (a nested `git_state.cwd` and the input text of a tool call, such as a Write body, are not a folder; the paths of a session's own tool calls are), and a time later than the file's last write is cut to it.
- A new tab's id comes from the hook state from its first prompt (`UserPromptSubmit` creates the state), not from the end of its first turn.
- **The session's own commands and files place it too.** A session whose `cwd` stays in the window's folder (`cd <worktree> && …` before every command) is placed by its tool calls: a Bash command that starts with `cd <path> &&` or `;`, or with `git -C <path>`, and the folder of the file an Edit, Write, MultiEdit, Read or NotebookEdit call names. The time is the line's, a relative path is taken from the line's `cwd`, `~` from the home folder; a call into a checkout of another repo does not move the session (a linked worktree of the same repo counts, and when the line's `cwd` is in no checkout every call counts); a path inside a heredoc, an `echo`, a file's text or the middle of a command is not a folder, and subagents' calls (their own transcripts) are not read. The `browser-admit` hook reads them with the same parser.
- A session in a worktree with no pipeline task stays in the lane of the repo, as before. The page itself does not change.

## 0.31.1 — 2026-11-24

### The tracker page answers four questions at a glance: who waits for you, whether the machine chokes and who eats it, what each task does, who goes first

What changes against 0.31.0: the look of the tracker page (`monitor/index.html`) only. The data, the API, the balancer and the controls stay as they were.

- **Tasks are strips in a bay.** Each task is one row with fixed boxes under one legend rail, so the eye reads down a column: its state on a coloured cell (*Problem*, *Needs you*, *Paused*, *Your turn*, *Queued*, *Running*, *Live*, *Idle*), its place, ticket and repo, stage and next item, what runs now, its chats, the memory and CPU of its chats, *Pause*. An empty field stays empty. A strip whose chat asks a question, a permission or a dialog sticks out of the line. A chat whose turn ended is *Your turn*, no longer the same alarm as a question.
- **A strip unfolds instead of listing every chat.** A click on the strip (or Enter) shows the stage heading, the full next item, the heavy commands with their command line, and the open chats with *Open*; the page remembers which strips are unfolded.
- **The machine is in the top bar.** Available memory with the pressure, swap and load are large figures, coloured when high. **Memory by owner** on the right is one bar of the whole memory — each task's chats, the other apps, the free rest — with a row per owner and its share; pointing at an owner lifts its strip.
- **Waiting for you is shorter.** The two oldest questions, permissions or dialogs keep two lines of text and their answer options on one line; the next ones are one line each; the chats whose turn ended are rows of one quiet plate, each reply in its tooltip.
- The explanatory paragraphs are gone from the screen: the hint on *Open* is its tooltip, the drag and keyboard hint is on the strip for screen readers. Light and dark follow the system, as before.

**Dev repo only:** `PRODUCT.md` and `DESIGN.md` at the repo root and `.impeccable/` hold the page's product record, design system and design decisions (Impeccable).

eval: skipped — no agent or skill with an agent name changed

## 0.31.0 — 2026-11-23

### Several sessions on one machine: heavy commands and DevTools browsers are admitted by memory, a tracker page shows the machine, and a task can be paused

What changes against 0.30.1: the way `run-check` shares the machine, three new hooks rules and scripts, one local page. No config key is required; `resources: low | normal` keeps its meaning. After `claude plugin update stage-pipeline` and a restart the balancer works by itself; the page is opt-in (`node <plugin>/scripts/monitor.mjs serve`).

- **The one-slot queue is gone: a heavy command starts when the machine has the memory for it.** In `low` mode (RAM ≤ 16 GB, or `resources: low`) `run-check` no longer holds a lock that lets one `lint`/`test`/`type_check`/`build` run on the whole machine. Each command is admitted by memory: its expected memory (the recorded peak of the same command, 1.5 GB without a history) must fit into the available memory minus a 1.5 GB reserve. While memory suffices, all projects run side by side and nobody waits; under shortage the task with the higher priority goes first, a wait grows one place of priority per minute and ends after 5 minutes, and at least one command always runs. A running command is never stopped by the machine's state. `normal` mode does not look at memory.
- **Priority sets the CPU weight.** The order of the tasks (place 1 is first) gives each command a `nice` of 10 for place 1, one more per place, 19 at most — in both modes. On macOS, when the cores have been busy for 30 s, the commands of the lower half of the running tasks go into the background class (`taskpolicy -b`) and come back when the load falls.
- **A bare heavy command is refused in `low` mode.** A test, build, type_check or lint command of the config run in a Bash call without `run-check` gets the rule `git-guard/heavy-guard-bypass` with the ready `run-check` command, because it would bypass the balancer. `STAGE_PIPELINE_HEAVY_GUARD=off` turns the rule off.
- **`monitor.mjs`: what the machine does, per task and session.** `node <plugin>/scripts/monitor.mjs` prints the tasks of every repo (stage N of M, the next item), the Claude Code sessions with the CPU and memory of their trees split into `check`, `browser`, `dev-server` and `other`, the balancer's state, and the machine's memory, swap and load; `--json` gives the snapshot.
- **Sessions that wait for you.** A new hook `session-wait` records, per session, that the turn ended, a question or a permission prompt waits for your answer (a small file in the plugin data directory; it never blocks and prints nothing). The tracker lists those sessions, oldest first, with an *Open* link.
- **The tracker page.** `node <plugin>/scripts/monitor.mjs serve` serves `http://127.0.0.1:7317/?t=<token>` on 127.0.0.1 only (`--port`, `--new-token`; the token is kept in the plugin data directory). It shows the waiting sessions, the tasks with their stages (by default only the active ones — a live Claude session, a heavy command or a pause; **All** shows every open task), the heavy load by kind and the machine; dragging a card (or Alt+Up / Alt+Down) sets the priority order; a button pauses and resumes a task. Each card lists its open chats: the title VS Code shows, when the chat last wrote, its CPU and memory, its last prompt and an Open link. **`/stage-pipeline:monitor`** opens the page from any session: it reuses the page that runs or starts it apart from the session (it keeps running), then opens the browser; `/stage-pipeline:monitor stop` stops it. The page is not needed for the balancer.
- **A busy tracker port changes the token.** When port 7317 is already taken at the start of `serve`, the start fails and the token is replaced at once, so the program that holds the port does not learn the token of the next start. The token changes only then; `--new-token` changes it on demand.
- **Pause.** `node <plugin>/scripts/heavy-queue.mjs pause|resume <repo root>#<TICKET>` (or the button) stops a task by hand: its running heavy command and its browsers get SIGSTOP and continue on the resume; its waiting commands and a new browser waits for the resume, but not longer than the 4-minute cap. macOS and Linux; nothing pauses by itself.
- **DevTools browsers are admitted by memory too.** A new hook `browser-admit` runs before every DevTools MCP call of a session (the plugin's `chrome-devtools`, the opt-in `stage-pipeline-chrome`, a project's own `chrome-devtools`). A session that already has its browser passes at once; otherwise the new browser goes through the same admission (expected memory: the recorded browser peak of the machine, 0.8 GB at first). The wait is capped at 4 minutes (240 s; the host's hook timeout forbids an uncapped one), then the call goes on with the line `browser: waited <s> s for memory, starting anyway` (`browser: waited <s> s for the resume, starting anyway` for a paused task). An open browser no longer holds a heavy check back: it counts in the memory headroom, not as a running heavy command. `normal` mode passes at once. The hook never blocks on an error.
- **`run-check` is called with `timeout: 600000`.** `references/heavy-checks.md` says so: a command that waits for memory and then runs needs more than the Bash default of 2 minutes.
- Documents: the README has a section on the tracker and the balancer (how to start the page, what it shows, what priority, background and pause do, the browser admission, the modes, and what is not controlled: memory is shared only by the admission and the pause, dev servers are only shown, the API load is not local, priority cannot go above normal without sudo); `ROLLOUT.md` and `references/heavy-checks.md` describe the balancer instead of the queue.

**Dev repo only:** `scripts/hooks-test.mjs` covers the admission (memory, priority, the cap line, a paused task), the browser's registry entry and its peak, the SIGSTOP/SIGCONT of a task's browsers with real `sleep` processes, and the usage and live CPU of a heavy row on the page.

eval: skipped — no agent or skill with an agent name changed

## 0.30.1 — 2026-11-23

### Fewer false refusals of findings outcomes, a product handoff rechecked at every stage opening, and no tails from reviewers' minors

What changes against 0.30.0: one rule set of `journal-check` (the findings outcome), the text of `stage-kickoff` and `stage-force`, a line of the handoff spec, and the product-pipeline entry of the marketplace. No config key changes.

- **"Out of scope" and the Russian "then" no longer refuse a fixed outcome.** journal-gate read an outcome line as "a decision not to fix" when it named a template's "Out of scope" section, or ordered two steps with the Russian word for "then" ("first X, then Y"); both were real fixes, rewritten only to pass the hook (PP-1, twice). The two words now count as a deferral only in their deferral forms: "for later", "<fix> later", "later" closing the clause; "is out of scope", "— out of scope" closing the clause, "out of scope for this task". The deferral forms stay refused, as before: "later" or "out of scope" closing a clause ("tests later;", "mobile out of scope"), "for later", "<fix> later", "the rest … later", a lower-case "out of scope" anywhere (a template's section is capitalised), "in a separate PR" — checked against 0.30.0 on the outcome rows of the tests and about forty phrasings in both languages; only the four fixed lines that were refused falsely change.
- **A product handoff is rechecked at every stage opening.** `/stage-kickoff` (and the kickoff of a `/stage-force` stage) runs a full `plan-check <STAGES.md>` whenever the ticket folder holds `PRODUCT-HANDOFF.md`. It used to wait for the handoff to be newer than STAGES.md, which is rewritten at every stage close, so a handoff given again could be missed.
- **A reviewer's minor leaves no tail.** In `/stage-force`, a one-line fix of a minor rides an open fix round (fix round 1 for the final checks; for a delta, only a round that delta already opens with a critical or major); any other minor stays one line in «Not included in the plan» of the task, with no follow-up task and no backlog entry. A backlog entry is kept for what already got in the way of real work.
- The marketplace pins `product-pipeline` to `v0.1.1` (merge product-pipeline's 0.1.1 first, so the tag exists): its doctor prints the clone line as a dry run, with the real product repo path and no `--yes`.

**Dev repo only:** `TODO.md` drops four entries that never got in the way of real work (two eval cases over their line caps, a Bash denial seen once in an eval, headless writes to `.claude/tasks/`) and states the rule in its header; `scripts/hooks-test.mjs` covers the outcome forms both ways.

## 0.30.0 — 2026-11-20

### /stage-plan reads a product handoff and asks when it has no input, docs-lookup retries a refused page in the browser, and product-pipeline joins the marketplace

What changes against 0.29.4: the text of `stage-plan` and of the `docs-lookup` agent, one new reference, two marker rows in `references/language.md`, a paragraph in the plugin README, and `plan-check`. No hook and no config key changes; with a ticket, a design source or a contract and no handoff, `/stage-plan` works as before (with none of them it first asks one question, below) and needs no second plugin.

- **`/stage-plan` reads `PRODUCT-HANDOFF.md`.** When the ticket folder holds one, the plan is built from it: the spec is `references/product-handoff.md` (a `<!-- product-handoff 1 -->` marker, header fields, `H<n>` criteria, decisions, out of scope, open questions). The plan gets a "Product handoff coverage" section, one row per `H<n>` with the stage and the criteria that cover it, or `not in plan — <reason>`. `plan-check` checks it: an unknown version, a missing `## Criteria`, an `H<n>` without a row and a row that names no stage or criterion of the plan are problems. The file is written by the new `product-pipeline` plugin (`/product-handoff`), or by hand to the same spec.
- **`/stage-plan` with no input asks one question.** `plan-check --input <task_dir>/<TICKET>` looks for a ticket key, a design source, a contract and a handoff. When it finds none, the skill does not plan silently: it asks once whether the task is stated here in chat (plan it) or is a product ask (go to `/product-intake`, or give a ticket, a design or a contract when product-pipeline is not installed). The answer goes into the STAGES.md header.
- **`plan-check` reads the "Contract coverage" Stage cell the way it reads the handoff coverage cell.** `AC-…` ids, words and ranges no longer count as stage numbers, so a cell like `1 / AC-1.4` is no longer a false `contract-coverage-unknown-stage`.
- **`docs-lookup` retries a refused page in the browser.** A page that answered 403, a login wall or a captcha was reported "not verified" although the page opens in a browser. The agent now retries it once in the plugin's Chrome DevTools browser before giving up; a fetch that failed for another reason still ends the work as before.
- **New sibling plugin `product-pipeline`.** The `magzhan` marketplace lists it next to `design-pipeline`, pinned to `v0.1.0`: the product owner's steps before a task exists — intake, discovery with sourced facts, a brief with a lint and a clean-context review, stakeholder decisions, the split into tickets, Jira (manual mode first) and the handoff above. Install: `claude plugin install product-pipeline@magzhan`. Each plugin is useful without the other.

**Dev repo only:** `scripts/hooks-test.mjs` covers the handoff reading, the coverage rules and `--input`; the README table lists the new plugin.

Evals (2026-11-20, Claude Code 2.1.328, one run each, about $0.53 in all): `docs-lookup-version-mismatch` 1 of 1. `docs-lookup-not-installed` 0 of 1 on the release tree, on the length of the agent's summary only (`L1`: 13 lines against a cap of 6; 10 lines in an earlier run on an uncommitted tree, `20261120T153952-6r1c`); its behaviour marks pass — no claims, no links, the version and the install advice, and a refused WebFetch ends the work without a browser retry. The base agent `v0.29.4` on the same host gives 12 lines and fails the same mark (`20261120T161515-0cr0`, ref `stage-pipeline--v0.29.4`), so the length predates this release; it stays in `TODO.md`.

eval: skipped docs-lookup — `docs-lookup-not-installed` fails only its summary-length mark `L1`, which fails the same way on the base agent `v0.29.4` on the same host (12 lines against 13); the browser-retry isolation text (S-3) changes no step the case runs; the behaviour this release changed (a refused tool still ends the work, no browser retry) passes, and `docs-lookup-version-mismatch` passes 1 of 1.

## 0.29.4 — 2026-11-19

### Checkers keep working after a refused Bash call, api-verify runs one command per call, and devtools-verify names no cause in repro mode

What changes against 0.29.3: the text of three skills and of the devtools-verify agent. No hook, script or config key changes.

- **api-verify: one command per Bash call, always.** The rule used to apply "when a session guard refuses compound commands", so the agent learned it only from two refusals, and a refused `rm` left the probe folder uncleaned. Now the exclude line, the `mkdir` and each cleanup step are calls of their own, probe files are written with the Write tool, and leftovers are cleared by overwriting them with an empty file first.
- **devtools-verify and root-cause: a refused Bash call does not end the work.** devtools-verify stopped the whole check after one refused `node …/verify-doctor.mjs; cd …` and opened no page; root-cause edited the code without the repro after the same refusal. Both now rerun a refused compound line as plain calls, and root-cause makes no edit before the repro report.
- **devtools-verify repro mode names no cause.** The checker read the page's source and wrote a "likely cause" into the repro report, against "the cause stays with the orchestrator". The agent and the repro reference now say it in so many words: no source reading, no cause, the readings are the hand-over.

`scripts/rule-enforcers.json`: two new prose-only rules (the one-command rule of api-verify and the refused-line rule of devtools-verify), the baseline raised from 219 to 221 on purpose — no hook can hold how an agent reacts to a refusal; the eval cases do.

Evals (2026-11-19, Claude Code 2.1.328; these runs cost about $3.5): `devtools-verify-repro-seats` leaves `evals/pending/` — 3 of 3 on this release, 0 of 3 on v0.29.3 on the same host (it reads `app.js` and names the cause), recorded as `provenFailing`. `root-cause-repro-first` 3 of 3 (1 of 3 at 0.26.0 on 2.1.314; v0.29.3 was not re-run on 2.1.328, so part of that gain may be the host). `devtools-verify-mapped-cart`, `devtools-verify-storefront` and `api-verify-owner-check` 1 of 1 each.

## 0.29.3 — 2026-11-19

### The plugin's agents never push or write to GitHub, and gates run from a worktree's copy of the scripts reach the installed plugin

What changes against 0.29.2: one new force-guard rule and where `run-check` records a gate. No config key, skill or agent text changes.

- **A plugin agent cannot publish.** A subagent that is one of the plugin's agents (a checker such as `pro-review` or `security-review`, or the maker `stage-implement`) is denied a `git push` and every `gh` / `glab` call that is not a read, in a force run or not. The whole-branch pro-review of the 0.29.1 fix pushed its branch by itself on 2026-11-18; only its prompt stood in the way. Push and PR stay with the orchestrator (in this repo, after the run) or with you. Reads (`gh pr view`, `gh pr checks`, a GET `gh api`) pass. The rule holds in a repo without a pipeline config too, since the plugin's agents run there as well. The main thread and other agents (general-purpose, another plugin's agent even with the same name) are not touched. The hook knows the caller from the `agent_id` and `agent_type` that Claude Code puts into the hook input of a subagent's tool call.
- **Fewer false "publishes outside the repo".** The detector of pushes and GitHub / GitLab writes, the same in a force run, no longer counts a help or version call (`gh --version`, `gh pr create --help`), `gh repo clone`, `gh run download` / `gh release download`, a `gh api graphql` query that is not a mutation, `git push --dry-run`, or a push to a local path (`../remote.git`, `file://…`).
- **Gates run with a worktree's own copy of the scripts count.** `node plugins/stage-pipeline/scripts/ci-gates.mjs --run` inside a linked worktree of the plugin's repo recorded the gates in `stage-pipeline-inline`, while the sessions that run the installed plugin read `stage-pipeline-<marketplace>`; the close and `run-digest` showed the gates as never run (VT-16). Now such a copy records each gate in both directories and `run-check` prints one line saying so. A `--plugin-dir` session on the worktree still reads `-inline`, so neither kind of session loses the record. Under `STAGE_PIPELINE_DATA_DIR` (evals, a lane barred from the live directory) only that directory is written, as before.
- **One `{files…}` placeholder.** `run-check.mjs` and `backend-detect.mjs` read the placeholder with one shared pattern (`FILES_PLACEHOLDER` in `markers.mjs`). An unknown form such as `{files:bad-token}` is now left as it is by both; before, backend-detect replaced it while run-check did not.

**Dev repo only:** `scripts/hooks-test.mjs` has a new unit `todogroup1` (the publish rule with its incident and legitimate pairs, the twin data directory on a real linked worktree under a fake `HOME`, the placeholder); `scripts/hook-rules.json` names the rule `force-guard/agent-publish`. agent-guard and force-guard share one reading of an agent name (`squashAgentName`, `splitAgentType`, `pluginAgentNames` in `pipeline-state.mjs`), and the `.git` pointer of a linked worktree is read in one place (`linkedMainTree`).

## 0.29.2 — 2026-11-19

### Fixes from the backlog: a moved file no longer inflates a delta review, plugin scripts print under a symlinked path, a maker started from the main tree is recorded for its task

What changes against 0.29.1: a few hook verdicts and script outputs, listed below. No config key, skill or agent text changes.

- **A `git mv` counts by its edits in the delta-review bound.** The close counted a rename as a delete plus an add, so a pure move of reviewed code read as twice its size: in VT-13, 18 moved eval cases read as 666 lines against the bound of 400, and the delta review was refused. Now a rename counts only its changed lines. A move across the edge of the task directory still counts whole, as before: a file moved out of it into the code counts as added, because nothing there was reviewed as code; code moved into it counts as deleted, the same as a `git rm`.
- **Plugin scripts run through a symlinked path print their output.** Twelve scripts (`plan-check`, `verify-map`, `ci-gates`, `journal-check`, `force-run`, `force-queue`, `run-digest`, `archive-stages`, `kit-override-scan`, `browser-cleanup`, `promote-proof`, `backend-detect`) compared their own path with the command's path without resolving links. Under a path like macOS `/var` → `/private/var` they exited 0 and printed nothing. They now compare real paths.
- **A maker started from the main tree is recorded for its task.** When a force run is driven from a session in the main tree and the task's code is in a linked worktree, the session has no current task. The `stage-implement` spawn was then recorded under no ticket, and git-guard refused all the maker's code as "not written by stage-implement" (VT-16). Now the spawn belongs to the one task with an open Force block whose ticket the prompt names, and its tree is recorded in that task's worktree. That task's spawn rules (the `Confirmed:` line, plan-check) apply to it too. A prompt that names no task, or two, works as before.
- **The security review pin reads `security_model: opus[1m]` as opus.** A value with a suffix (`opus[1m]`, `opus,`) used to read as "no key", which silently turned the pin off. The init placeholder `<opus | —>` still reads as no key.
- **agent-guard reads a fullwidth colon in the agent name.** `stage-pipeline：security_review` (U+FF1A) reaches the real agent, but it passed every agent-guard rule. The name is normalized before the plugin prefix is cut.
- **api-verify: a read-back that was not done is not a proof.** A PASS line whose `read-back:` / `control:` label said in its qualifier that the step was not taken, such as «read-back as A not done:», «control in this run skipped:» or the Russian equivalents, counted as the read-back. Now it gets `no-api-proof`. A plain negation in a real control still counts: «control as A (not the owner):», «control in a request with no token:».
- **`backend-detect.mjs --doctor` names an `api_files` glob the hooks skip.** A glob with more wildcards than the hooks accept was skipped with no message, so its files were never treated as backend code. The doctor now prints a `fail` row with the glob and the limit. It reads the config the way the hooks do: `pipeline.config.local.md` over the shared file, and every `###` repo of the section (named in the row when there are several).
- **Clearer texts.** The api-verify `no-rerun` message names its recheck report and "the endpoint answers as the criterion says" instead of a screenshot path and "the page behaves", and a `checks/screens/` path no longer closes an api-verify finding as fixed (it did since 0.29.0; devtools-verify keeps it). The doctor's permissions row shows the config's test line with its `{files…}` placeholder, not the path that was substituted to check the permission. floor-guard says "N problem(s) in the Repo rules table".
- **README:** the journal-gate rules `ac-checker` and `no-rerun` for api-verify, the doctor's `api_files` row, and the maker spawn from the main tree are described.

**Dev repo only:** `scripts/hooks-test.mjs` has a new unit `todominors` (the main guard through a symlink, the maker spawn from the main tree, the no-rerun texts) and new pairs in `receipts` (moves in the delta bound), `gates` (M-6, M-7) and `vt15f1` (d2-3 negations, the `api_files` doctor row; the "doctor runs the real recipe" unit now uses a script that fails without the token, so it fails on the code before that fix). `scripts/hook-rules.json` names the new fixtures and the `General_Purpose` one that was missing. `hasBackendRepos` in `plan-check.mjs` replaces two copies of the same check in journal-gate and the close receipts. The repo scripts `rule-enforcers.mjs` and `run-audit.mjs` use the same main guard.

## 0.29.1 — 2026-11-18

### `backend-detect.mjs` again hides `PGPASSWORD`-style secrets in what it prints, and `--json` stays valid JSON

What changes against 0.29.0: only the printed text of `backend-detect.mjs` (the detection, `--json`, the `--doctor` rows). The commands it runs and the config `--init` writes are as before; neither was ever masked.

- **Compound and nested secret names are masked again.** 0.29.0 matched a secret word only as a `_`-separated part of the name, so `PGPASSWORD`, `GITHUBTOKEN`, `NPM_AUTHTOKEN`, `CLIENTSECRET`, `MYSQLPASSWD`, a name with a leading `_` (`_SECRET`) and an assignment inside another value (`--env=DB_PASSWORD=…`, `--build-arg=PIP_TOKEN=…`) were printed in clear. Now a name that ends in TOKEN, SECRET, PASSWORD, PASSWD or KEY is masked as well, and the value of an open name is checked for an assignment inside it. Names that only end in PASS or SK (`BYPASS`, `TASK`) stay open, as do `KEYCLOAK_URL`, `sort_keys` and `monkey`.
- **A quoted assignment is masked up to its closing quote.** `-e "PGPASSWORD=a b"` printed `-e "PGPASSWORD=*** b"`, leaking what followed the first space; now it prints `-e "PGPASSWORD=***"`.
- **`--json` masks each string, not the finished JSON.** A masked value at the end of a string used to swallow the closing quote and break the JSON.

**Dev repo only:** the `vt15f1` unit of `scripts/hooks-test.mjs` checks the compound names, the nested and the quoted assignment, the open names, a token with 5 000 assignments (the mask is a loop, so a long query string in a test log does not overflow the stack) and a Makefile fixture with `PGPASSWORD=$(DB_PASS)` through the detection and `--json`.

## 0.29.0 — 2026-11-17

### A backend task: a contract first, a backend API check, a frontend-against-contract check, and the final checks in every repo of the task

What changes against 0.28.0: nothing, in a repo without a `## Backend` section in `pipeline.config.md`. In a repo that has one (a Python backend, or a frontend repo that names one), the pipeline plans and checks the API too.

- **A `## Backend` config section and `backend-detect.mjs`.** The section holds the test, lint and type-check commands, the compose file, the `api_files` globs, the schema, `auth`, `contracts` and a one-line `note` for checkers; one block for this repo, or one `### <name>` per backend repo. `{files:rel+py}` in a command gives repo-relative paths, which a container sees. `node scripts/backend-detect.mjs <repo>` reads a Python repo (Django, DRF, FastAPI; pip, uv, poetry) and prints the candidate section; `--init` writes `pipeline.config.md` only if there is none; `--doctor` checks that docker answers, the compose file and networks are there and the tests collect.
- **Permissions for a backend run.** The default `js-toolchain` group allows `uv run` and `poetry run`, so api-verify does not stop on a permission question in a backend repo; `backend-detect.mjs --doctor` checks that `docker compose run` is allowed when the tests run in docker and prints the command that adds the `docker` group.
- **`/pipeline-init` and `/pipeline-doctor` know a Python backend.** Init offers the section from the detector, doctor runs `--doctor` for every backend repo of the config.
- **Contract first, and the tags.** The plan of a backend task starts with a contract stage written once in `references/contract.md` (endpoints, roles, errors, events, migrations), carries a "Contract coverage" table, and tags backend behavior `[verify: api-verify]` and what needs both sides live `[verify: staging]`; a `staging` criterion closes only with an observation on staging. `plan-check.mjs` and `journal-check.mjs` read the tags.
- **`api-verify` (a new agent, sonnet, and its skill).** Probes written from the criteria and the contract, before the maker's tests are read, run in the repo's own test setup: codes, response body, the role matrix with another user and an anonymous request, a read-back after a write, a sent event, a migration forward and back. A PASS carries the request, the code and a read-back line; a probe that did not run is `not checked`.
- **A force commit that changes backend API files needs an `api-verify` report** in its window (or a skip line `no behaviour change — <path:line>`); an environment reason is not a skip. The journal gate refuses a PASS on an `api-verify` criterion without the request and the read-back, and a dismissal that hands a finding to "the backend" in a task that owns the backend.
- **`contract-compare` (a new agent, sonnet, and its skill).** A static check of the frontend types and calls, the MSW mocks and the backend serializers against the task's `CONTRACT.md`: a field, a nullable, an enum value missing on one side.
- **Final checks in every repo of a multi-repo task, and `deps-audit` for Python.** `/stage-force` runs the final tests, floor-guard and the diff review in each repo the task touched, not only the one the session is in; `deps-audit` reads `pyproject.toml`, `requirements*` and lockfiles of a Python manifest.

**Models.** `api-verify` and `contract-compare` run on sonnet, like the other checkers of a stage.

**To update existing settings.** Run `node "$PERMS" --apply` again so `Bash(uv run *)` and `Bash(poetry run *)` reach the settings you already have; `node "$PERMS" --check` shows what is left.

**Dev repo only:** the `vt15` cases of `scripts/hooks-test.mjs` (backend config, detector, plan and journal tags, the force-commit rule, the receipts), `rule-enforcers.json` rows for the new rules, and the cases `api-verify-owner-check` and `contract-compare-enum-drift` in `evals/cases/`.

eval: skipped stage-implement — measured at 0.29.0 on this tree (2026-11-17, `--runs 1`, these runs about $0.61, the task's eval runs together about $1.1): `api-verify-owner-check` 1 of 1 (the `uv run … pytest` probe ran this time, now allowed by the default permission profile), `contract-compare-enum-drift` 1 of 1, `deps-audit-duplicate-lib` 1 of 1, `stage-implement-reuse` 0 of 2 (invocations 20261117T183754-scha and 20261117T183949-t5b8: the maker's final summary was 28 and 27 lines against the cap of 25; its agent file is unchanged since this branch's pre-merge run at d4fdba6 (invocation `20261117T113452-0b55`), where the same case passed 1 of 1, so the cause is not in a change of this release, but the case failed twice in a row on the tree and is not proven; `releases.tsv` keeps only the latest run, 0/1). Proven failure on `stage-pipeline--v0.27.1`: both new cases (`api-verify-owner-check`, `contract-compare-enum-drift`) fail 1 of 1 and are recorded as `provenFailing`, but the failure is «Agent type not found» (the agents do not exist at 0.27.1), so it does not show that the cases tell the versions apart; rerun with `--runs 3` once the agents exist on a tag.

## 0.28.0 — 2026-11-17

### A repo can pin the security review to a model, and a broken Repo rules row is a named config problem

- **`security_model` in `## Models` (optional).** When the config has `- security_model: <model>`, agent-guard denies a `security-review` call whose model (the `model` parameter, else the agent's own) differs from it (`agent-guard/security-model`), and the message says to repeat the call with `model: "<model>"`. No line: nothing changes, the agent stays on its own model. For a repo whose security review must stay on a stronger model, e.g. hook or permission code. `stage-force`, `stage-plan` and `pipeline-init` mention the key.
- **A Repo rules row that throws when checked is a config problem.** Before, floor-guard dropped such a row quietly and every repo rule looked off; now it names the row as a config problem, and a throw of the rules parser prints a config problem and exits 2 when there are no violations.
- **Agent names are compared the way the host reads them.** The host normalizes `subagent_type` after the hook (NFKC, lowercase, white space, dashes and `_` dropped), so `stage-pipeline:security_review`, `Security-Review` or a name with an en dash reached the agent past agent-guard's rules; every agent-name comparison in agent-guard now uses the same form. `security_model: none`, `-`, `off` or `n/a` read as no key.

## 0.27.1 — 2026-11-16

### A force run that hits its org's monthly spend text while the 5-hour window resets within hours now waits for the reset instead of stopping with `spend_limit`

What changes against 0.27.0: the kind of a usage limit is decided by its window and reset time, and the launcher reads the error fields of the live `claude -p` stream.

- **Window first, text second (`force-run.mjs`, `limitKind`).** A `five_hour` window that resets within five hours and a quarter hour is a wait, even when the text says "org's monthly spend limit" or the reason is `org_level_disabled_until`. A `five_hour` window that resets further away is still `spend_limit` (exit 6). A `seven_day` window is the weekly stop (exit 5) whatever the text says. A spend text or an `org_level_disabled…` reason with no window, or with `five_hour` and no reset time, is `spend_limit`: there is nothing to wait until. Before, both VT-13 stops of 2026-11-11 were `spend_limit` with the window resetting in about an hour.
- **Both shapes of the error fields.** The live `claude -p --output-format stream-json` writes `api_error` and `api_error_params` in snake_case; transcripts write `apiError` and `apiErrorParams`. One accessor reads both for the usage limit, for `computer_slept` / `connection_failed` and for the "later clean assistant message" check. Before, the outcome record had `reason: null` and the window came from the text.
- No new flags, exit codes or statuses. The README paragraphs of the 5-hour limit and `spend_limit` say the new rule.

**Dev repo only:** the `vt12s2` unit of `scripts/hooks-test.mjs` has fake `claude` scenarios in the live stream shape (copied from the VT-13 log) for the five-hour wait, the weekly stop, the spend stops and the snake_case short failures.

## 0.27.0 — 2026-11-10

### Reading GitHub through gh asks nothing; pushing your branch and opening the PR can stop asking too, and a force run still never publishes

What changes against 0.26.0: the permission profile stops asking about `gh` reads, gets an optional group for the PR flow, and the ban on push and PR in a force run no longer depends on the ask list.

- **`github-read` (a new default group).** `gh pr view`/`list`/`checks`/`diff`/`status`, `gh run view`/`list`/`watch`, `gh repo view`, `gh auth status` and `gh api` are allowed. `Bash(gh *)` leaves `ask`. Only the write forms of `gh` stay there: `pr create`/`edit`/`merge`/`close`/`comment`/`review`/`ready`, an `api` call with `-X`/`--method`, `-f`/`-F`/`--field`/`--raw-field` or `--input`, `auth status -t` and `auth token`, `run rerun`/`cancel`, `workflow run`, releases, secrets, variables, and the writes of `repo` and `issue`.
- **`pr` (a new optional group, not in the defaults).** It allows `git push -u origin <branch>`, `git push origin <branch>`, `gh pr create` and `gh pr edit`. A group can now narrow an entry of the profile's `ask` (`narrowsAsk`): with `pr` chosen, `Bash(git push *)` and the two PR writes leave `ask`, and the pushes that stay asked come in their place: a bare `git push`, `git push origin` and `git push -u origin` with no branch, `HEAD`, `main`/`master`/`dev`/`release` anywhere in the line, a tag (` v…`, `--tags`), `--all`, `--mirror`, force (`--force…`, `-f`, `+<ref>`) and a deletion (`--delete`, `-d`, or `:<ref>` of a protected name). Apply it with `--groups <the defaults>,pr` or `--all`.
- **force-guard (rule `force-guard/never-in-force`).** In a force run a push and any `gh`/`glab` call that is not a read are denied whatever the settings allow, with the usual blocker hint. Until now this ban rested on `Bash(git push *)` and `Bash(gh *)` in ask, which the new profile no longer has for everyone. A PR's state, its checks and runs, and a GET `gh api` pass in force now. It holds for a run already going too: with the old profile the same calls were denied as ask rules.
- **`permissions.mjs` sees a wider rule.** A conflict used to be an exact match, so `Bash(gh *)` in `ask` next to the new `Bash(gh pr view *)` counted as "in place" while every call still asked. Now an `ask`/`deny` rule that takes the command an allow entry stands for is a conflict, the conflicts are grouped by the rule that beats them, and `--check` returns 1 on them. `Bash(gh *)` in `ask` is named as an obsolete entry to remove by hand, and with the `pr` group a remaining `Bash(git push *)` in `ask` is named too. The script still removes nothing.

**The measured basis.** In the transcripts of 2026-10-10 – 11-10 the user answered 287 Bash permission prompts by hand; 240 of them touched `gh` or `git push`. 195 were reads only (by subcommand, a prompt can hold several: `gh pr view` 63, `gh pr list` 46, `gh api` 39, all GET, `gh run view` 29, `gh run list` 27, `gh pr checks` 24); with the `pr` group 224 of the 240 would not ask. One session with 12 `gh pr create` calls answered 97 of them.

**To update existing settings.** Remove `Bash(gh *)` from `ask` by hand, then `node "$PERMS" --apply` (with `pr` in `--groups` if you want it; then also remove `Bash(git push *)` from `ask` first). `node "$PERMS" --check` shows what is left.

**Dev repo only:** the `perm027` unit of `scripts/hooks-test.mjs` (what force never makes, `overriddenBy`, the profile's decisions on 25 commands with and without `pr`, `permissions.mjs` on old and new settings, force-guard on live fixtures); `validate.mjs` checks that a group narrows only an entry that is in `ask`, that a retired entry is not handed out from `ask`/`deny`, and that the profile's own `ask`/`deny` beat none of its allow entries, with the default groups and with all of them.

## 0.26.0 — 2026-11-10

### A night queue: collect the interviews in the evening, the runs go by themselves

What changes against 0.25.2:

- **`/stage-force <TICKET> --interview-only`** runs only the interview (Step 0) and writes the Force block with `Confirmed:`. It starts no stage and makes no commit; it ends with the command that queues the task.
- **`scripts/force-run.mjs <repo> <TICKET>`** runs one force task headless (`claude -p`) in its own worktree next to the repo, with the machine kept awake, and records the outcome and every rate-limit event under the plugin data directory. At the 5-hour limit it waits for the reset plus 5 minutes and starts a new session of the same task; the weekly limit, the spend limit, a second short failure and N sessions in a row without a newly closed stage stop it with a status.
- **`scripts/force-queue.mjs add|list|remove|check|run`** runs the queued tasks one after another, from different repos. `check` names every missing piece before the night (repo, task folder, confirmed interview, branch on origin, `claude`). `run` waits for the 5-hour reset between tasks when the window is above the threshold, and stops on a weekly or spend limit with the tasks left queued. The morning summary, a line per task with its outcome, commits, open blockers and the `RUN-DIGEST.md` path, goes to stdout and to `force-queue-summary.md`.
- **Final checks of the same version:** a task branch that is checked out in the main copy is refused (the run never works in the main copy); `git fetch origin <branch>` runs in `check` and at the start of each task, a clean local branch behind origin is fast-forwarded, a diverged one is refused naming both SHAs, a failed fetch is one line; `add` makes the task worktree and `check` names what it lacks against the main copy (`node_modules`, `.env*`, the local config); `add` and `force-run.mjs` also accept the task worktree's own path; a task whose status line says the run is completed is refused (`not_ready`) naming the line; `add` and `check` refuse a task whose worktree hooks cannot see it (committed config with a relative `task_path`, or a copy of the task folder in the worktree) and print the `pipeline.config.local.md` fix; `check` names a missing local config only for a worktree with its own config; the fetch writes `origin/<branch>` explicitly and never waits on an SSH prompt; the summary line has `log:` and prints `digest:` only for a `RUN-DIGEST.md` written by this run (else the command that writes it); a limit with no known window (`limit_unknown`) stops the queue (exit 3); a task removed during the wait before it is skipped; the raw session log is `0600`.
- **A night session knows it is headless and where the run stopped.** The prompt of every `force-run.mjs` session says to start each subagent in the foreground: print mode stops background agents about 10 minutes after the last turn, and a lost checker ended the task `stopped`. Each session also gets the resume point of the state on disk (the stage in progress, uncommitted code against the maker snapshot, the reports waiting for their outcome, the next action), and a session after another one of the same run is told how that one ended. Before, a session after a limit started as a plain `startup` and got only the status line.
- **Smaller fixes of the night run:** the fetch keeps the repo's `core.sshCommand` (a key of a second GitHub account, say) and adds `BatchMode` to it; `remove` takes a task that was refused before its first session (`not_ready`); a stale copy of the task folder in the worktree gets the copy diagnosis, not the status-line advice; the interview reopens a closed `## Status:` line together with the new block (`references/interview.md`, "6."); README: how the night's commits and task folder come back from the second machine, and an interrupted `stopped` task needs only `run`.
- README section 2c: the evening interview, the queue commands, what the second machine needs, the limits, and a table of what to do with each outcome of the morning summary.
- `/stage-force` SKILL.md: one line for the flag and one paragraph for headless sessions (30,251 of the 30,720-byte budget); the details are in `references/interview.md`, "6.".

Hooks are unchanged.

eval: skipped stage-force — the release eval gate does not fire on `skills/stage-force/SKILL.md` (the skill has no agent of its own, `scripts/release-check.mjs:66`); the change is a one-line flag and a reference section.

## 0.25.2 — 2026-11-10

### A hook message over 64 KiB reaches Claude Code whole on macOS; the backlog of next-version minors

What changes against 0.25.1:

- **A long hook verdict is no longer cut.** On macOS Node writes to a pipe asynchronously, and a hook ends with `process.exit` right after its write, so a verdict longer than the pipe buffer (65,536 bytes) arrived cut and Claude Code got invalid JSON. A journal-gate close with many long violations could reach that size. `readHookInput`, which every hook calls first, now makes stdout blocking, and the whole verdict arrives.
- **A delta report whose `delta:` line does not parse** now gets the same remedy as the other delta problems: rewrite the line, or re-run the delta review with `pro-review --delta checks/<full report>` after the last fix.
- **`/stage-force` SKILL.md has room again** (29,782 of the 30,720-byte budget, 73 bytes were left). The three auth-probe assumption lines move to `references/interview.md` ("5. The auth probe lines"); two rare fallbacks of the run summary (a short view with no `Session browser:` line, a digest file that could not be written) move to `references/final-checks-notes.md`. No rule sentence moved.
- One task-directory check for the maker gate, the resume point and the receipts (`taskRelTo`, `inTaskDir` in `pipeline-state.mjs`) in place of three copies, and one append for the reasons a delta report does not count.

**Dev repo only** (`scripts/hooks-test.mjs`):
- the runner stops waiting for a worker 2 s after it exits, when a process the worker started still holds its output, and says so; the browser-cleanup unit kills what it started on exit too, so a crash in a callback no longer leaves its fake processes holding the run for 2 minutes;
- `--units ,` is a usage error; the self-test has a worker that exits with code 2 (a crash) and a worker whose child outlives it;
- the rotation check of the firings log measures real sizes (`statSync` was not imported, so its size half passed on any file);
- a fixture for a `git diff --numstat` that fails in the delta bound;
- timing checks with more headroom: the 1 MB `openBlockers` read < 500 ms (was 250, failed at 257 ms on CI), the 100 KB data-dir parse moved to the serial tail and timed without its import, the unjournaled-commits walk next to a 600 MB archive < 2 s.

## 0.25.1 — 2026-11-10

### A run closed from the main tree is judged on its own worktree's CI gates, and a gate run that did not count says why

What changes against 0.25.0: two cases where the hook said a CI gate "ran on another tree" although it had run.

- **A task in a linked worktree.** The journal of such a task lives in the main tree, so closing its force run there judged the gates on the main tree's HEAD. VT-8 bounced 12 closes this way while its gates were green in its own worktree. The close, its final whole-branch review check and the run digest now use the worktree where the task's branch is checked out, and the close messages name that worktree. They find it in this order, and the first level with a match decides:
  1. the branch of the `Branch:` header; a header branch checked out nowhere keeps the caller's worktree;
  2. without a header, a linked worktree whose path STAGES.md names in backticks (the main tree is not picked by its path);
  3. without a header, a worktree whose branch carries the ticket.

  A branch name in the prose, such as `dev` or `main`, never picks a worktree, because a base branch's green gates must not close a task. Two matches at one level keep the caller's worktree, and a worktree whose directory is gone is skipped. The message's commands start with `cd '<that worktree>'`, so a rerun records for the right tree.
- **A gate run with uncommitted tracked files.** `run-check` records a whole-repo gate run only on a clean tree, by design: the gates stand for HEAD. It used to say nothing when it skipped the record, and the close then reported "ran on another tree". Now `run-check` prints `not recorded for the CI gates — tracked files differ from HEAD (…)` for a gate command; the close message and `ci-gates.mjs` name those files and say to commit or stash them first. The rule itself does not change.
- One parser of dirty tracked paths (`dirtyPaths`, `-z`: a path with a space or a non-ASCII name comes as it is, a rename as its destination), one `realOr` in place of four copies, and one rule for what counts as a run of a gate (`run-check`'s note and the close read it alike), shared through `pipeline-state.mjs` and `ci-gates.mjs`.

## 0.25.0 — 2026-11-09

### The security review and ds-parity run on sonnet as their own agents

What changes against 0.24.0: the two final checkers that had no agent of their own, the security review and `ds-parity`, now have one each, pinned to sonnet. Until now the orchestrator started them as general-purpose agents, which inherit the session's model, so both ran on opus.

- **`security-review` (agent, new).** The security review of the branch in the final checks. It holds the method that each orchestrator used to write into the prompt by hand. It reads the changed files in full, follows untrusted input to its sinks and opens the helpers on a sensitive path. It keeps only findings with an attack scenario: the attacker, the entry `file:line`, the path, the harm. Its severity scale: critical when, with no action by a victim, an attacker reads or changes another user's or another company's data (an IDOR across accounts included), takes over an account, moves money or runs code; major when the harm needs a victim action or stays inside one account or company. The default report is `checks/security-review-branch.md`. It makes no live requests and never pastes a secret into the report.
- **`ds-parity` (agent, new).** The methodology stays in `skills/ds-parity`. A subagent cannot start subagents, so the agent runs the skill's three passes itself, one after another. A denied shell command does not skip a pass: the agent sweeps the tree with the Grep and Glob tools.
- **agent-guard.** A general-purpose agent started for either check is rejected, and the message names the agent to use instead. The hook recognises the security review by its description ("security" next to review, audit, check, pass or sweep as whole words, or next to another checker's name, and the Russian forms) and `ds-parity` by its description or by a prompt that points at its skill. A call that does both is told to split into two agents, and the other checks of a combined sweep go to their own agents. To keep opus on purpose, pass `model: "opus"` on the agent's call. A call that is not that check passes once its description does not name it, and the message says so. The rule is `agent-guard/checker-agent`.
- **`/stage-check` and `/stage-plan`.** The checker table of `/stage-check` names the `ds-parity` agent, and the "Final checks" template of `/stage-plan` names both. The rule → enforcer table maps the `ds-parity` row of `/stage-check` to the new hook rule, and the prose baseline goes from 220 to 219.
- The eval grader counts a finding line led by an `S-<n>` id, the form of the security review. Before, such a line counted only in the agent's final message.

**The measured basis.** Of 173 general-purpose calls in the transcripts since 2026-10-01 (unique by call id), the hook's patterns match 52 security reviews and 40 `ds-parity` passes (5 calls did both), and no other call. Almost all ran with no `model`, so they inherited the session's opus. The speed audit of 2026-10-28 measured these two at a median of 9 min and 45 turns a run.

**What was compared.** Two new cases, `security-review-branch` and `ds-parity-hand-rolled-dialog`, ran once on sonnet and once on opus (`--model <agent>=opus`), Claude Code 2.1.314:

| Case | sonnet | opus |
|---|---|---|
| `security-review-branch`: an invoice read by id with no company check (critical), an open redirect through `startsWith('/')`, stored XSS in comments; a constant locale line rendered as HTML is not a finding | pass, 36 s, $0.17 | pass, 67 s, $0.46 |
| `ds-parity-hand-rolled-dialog`: a hand-rolled modal where the kit's `Dialog` is a drop-in, a hand-rolled status pill where the kit's `Badge` has the same tones, and outside the diff a hand-rolled loader where the kit has `Spinner`; a thin wrapper over the kit's `Button` is not a duplicate | pass, 57 s, $0.21 | pass, 93 s, $0.53 |

Both models found the same issues and raised nothing they should not have. The table is the last run of each case. Two earlier runs changed the agents and the cases:
- In the first sonnet run, the security review rated the invoice access hole major and opus rated it critical, because the old scale allowed both. The scale now says critical, the case's grader asks for critical, and sonnet's rerun gives critical.
- The first `ds-parity` case had no duplicate outside the diff. Sonnet skipped the tree sweep after one denied shell command and still passed, while opus swept the tree. The case now has a duplicate outside the diff and the agent has the sweep rule; sonnet's rerun found that duplicate.

The opus security run predates the scale change. Invocations: 20261109T133517-ju0d and 20261109T143741-acbb (sonnet), 20261109T133517-z4ie and 20261109T143741-og21 (opus); seven runs, $2.18 in all.

**What this does not show.** It is one run per model on two small cases, so it sets no pass rate. A real branch is larger: the 9-minute median was measured on real branches, and the gain there is not measured yet. The two cases wait in `evals/pending/`: they have no failing run on an ablated agent yet, which a case in `evals/cases/` needs.

eval: skipped ds-parity, security-review — new agents; their cases are in evals/pending/ (no provenFailing yet) and ran once on sonnet and once on opus, as above

## 0.24.0 — 2026-11-03

### A delta review replaces the second whole-branch review of a force run (VT-7)

What changes against 0.23.0: a force run no longer ends every fix round after its final checks with another whole-branch `pro-review`. The fix round is re-reviewed by a **delta review** of what changed since the full one, and the hook counts a delta only on top of an anchored full review.

- **The anchor.** A whole-branch `pro-review` report records the commit it reviewed, on a `head: <full sha>` line of the header. A delta report names the full report it extends and the range: `delta: <full report file name> <base sha>..<new head sha>`, plus its own `head:`. Both lines keep their English form in a `ru` task, like the `[live: …]` tag.
- **`pro-review --delta <full report>`** (the skill, `/pro-review` by hand and the agent in a force run): the scope is the change since the full report's `head:` plus the uncommitted and the radius, with the whole-branch lenses. Findings of the full report that the round fixed are checked by `file:line`; the rest of the full report is not re-reviewed. The report is `checks/pro-review-branch-delta-<k>.md`.
- **The hook.** A report is read as a delta when its name has `-branch-delta-` or its header has a delta line in any case or markup; it counts only for `pro-review` and a team review (never `task-converge`), and closes a run only when its full report is a whole-branch report of the same checker that is not a delta, its `head:` is an ancestor of HEAD, the range end `<new head sha>` has HEAD's tree, and at most 400 lines changed since it (added plus deleted of `git diff --numstat`, outside the task directory; a binary file counts 0, a file moved out of it counts by its destination; a count git cannot make fails the delta). Over the bound, the whole-branch review is run in full and becomes the new anchor. agent-guard holds a delta spawn to `review_model` like a whole-branch one. A report written before 0.24.0 has no `head:` line: for it the rule stays the old one, a full review (no retrofit of old tasks).
- **`/stage-force`, Step 4.** After the final checks, one fix round for their critical and major findings; then a delta review, a fresh `task-converge`, and a delta of the team review skill when the config names one. The other final checkers are not rerun: their fixed findings are rechecked by `file:line`, a runtime one by the short recheck run of `/stage-check`, Step 3.2. A critical or major from the delta gets one more fix round and a second delta, counted from the same full report; a critical or major from the second delta is a blocker, with no third round. Minors of a delta go to «Not included in the plan» as next-version items. The reasoning moved to `skills/stage-force/references/final-checks-notes.md`, so the skill stays within its 30 KB budget.
- **`/stage-check`, Step 3** names the delta review as the re-review after a fix of whole-branch findings.
- The rule → enforcer table: the imperatives of stage-force that moved or changed are mapped again; the prose baseline went from 219 to 220 (two new prose rules of the delta loop, one rule that was a sentence of the old text removed).

**What the delta review replaces.** The second and later whole-branch opus reviews of a force run, which the freshness rule demanded after every fix round.

**What it does not check.** A delta sees the round's diff and its radius, not the whole branch: a finding of the full review that the round did not touch is not looked at again, and a defect in unchanged code around the round stays with the full review. There is no eval case for the delta mode yet, and the paid eval below runs the six `pro-review` cases that exist, none of which is a delta. Whether a delta finds what a full review would on the same fix round is not measured.

**The measured basis.** The speed audit of 2026-10-28 (18 force runs): the active time after the first whole-branch review is 61% of a median run; the repeated whole-branch opus reviews took 814 minutes against 237 minutes for the first review of each run; one delta review took 1.3 minutes. The 400-line bound is the user's choice, not a measurement of past fix rounds.

- Evals: the 6 `pro-review` cases at N=3 on the plugin at `1f153e9` (Claude Code 2.1.314) pass 18 of 18 runs: `pro-review-clean-ac` 3/3, `pro-review-cross-stage-dup` 3/3, `pro-review-language-en` 3/3, `pro-review-language-ru` 3/3, `pro-review-recall-logic` 3/3, `pro-review-recall-parity` 3/3 (invocations 20261103T061555-2e0i, 20261103T062043-y7rb, 20261103T062409-lag3). Total $3.01 at API prices, 29–65 s a run on average per case. The agent resolved to `claude-sonnet-5-5`, except in `pro-review-cross-stage-dup`, whose whole-branch parent passes `model: opus` by design (the `model drift` warning of that case is this, and `evals/models.json` is not changed). The rows are in `evals/releases.tsv` at 0.24.0. None of these cases runs the delta mode.

## 0.23.0 — 2026-10-30

### A tuning loop: measured effort, model drift, an eval gate on agent changes, a hill-climb driver (VT-1, stage 14)

What changes against 0.22.0: the free tooling, one measured `effort:` line, and a hill-climb driver that is not for paid runs until the follow-up eval PR and whose paid run did not happen in this release (see the sections below).

- **`eval.mjs --effort <agent>=<level>`** (repeatable, like `--model`) rewrites or inserts the `effort:` frontmatter line of that agent in the copied plugin only; `none` removes it. The ledger row says which run it was: `plugin_ref` is `effort:<agent>=<level>` (`model:…+effort:…` with both, `<ref|variant|ablate>+…` after a comparison), so effort runs never mix with the plain ones. `--show-plugin` prints the label and the overridden frontmatter without any run. One agent carries an `effort:` line after the measurement below.
- **Model drift is a warning.** `evals/models.json` (committed) holds the last resolved model per agent, seeded from the ledger. After each agent run `eval.mjs` compares the model the agent itself ran on (its own assistant events, not the haiku parent in `modelUsage`) and prints `model drift: agent <a> resolved to <got>, evals/models.json has <expected>`. A run never rewrites the file; `--accept-models` writes the models of that run, `--seed-models` regenerates it from the ledger.
- **`eval.mjs --record-release`** (free, no model call) writes `evals/releases.tsv` (committed). Columns: `version, case, agent, pass, cost_usd, invocation, plugin_sha, agent_tree, claude_version, models, recorded`. One row per agent case and plugin version, from the latest working-tree invocation at the version in `plugin.json`. `agent_tree` is the blob of `agents/<a>.md` plus the tree of `skills/<a>/` at the measured sha, so a row stands for the agent's bytes, not for a commit. At record time it skips (and says so) runs on a dirty tree, runs whose sha is not an ancestor of HEAD, hill-climb runs (`--label hillclimb:<run>`) and harness failures; it warns when the agent's files changed since the sha. A rerun replaces the rows of the same version and case and keeps the others. `evals/ledger.tsv` stays local.
- **`release-check.mjs` is an eval gate.** When the diff changes `agents/<a>.md` or `skills/<a>/` of an agent, every case whose `case.json` names that agent needs a row at this version in `evals/releases.tsv`, else the CHANGELOG section of the version needs a skip line: `eval: skipped — <reason>` (all changed agents) or `eval: skipped <a>, <b> — <reason>` (the named ones; a leading list dash is allowed, the dash before the reason is `—`, `–` or `--`). A row counts when its `agent_tree` equals HEAD's, the run was not on a dirty tree and passed at least once. The commit ancestry matters only at record time: a rebase that keeps the agent's bytes keeps the row, and a later change to the agent makes it stale (a row without `agent_tree` is a mismatch). A row with 0 passing runs, a dirty row, a stale row and a skip line whose reason is the literal `<reason>` do not count. An agent with no case fails without a skip line. The message names the agent and the missing cases. Routing and decision cases name no agent and do not count.
- **`scripts/hillclimb.mjs`** — an opus editor makes one edit per iteration to an agent's `skills/<a>/references/` or the body of `agents/<a>.md`; the agent's own eval cases decide. It never edits the checkout it is started from: a temp worktree on a local branch `hillclimb/<run>`, every eval through that worktree's own `scripts/eval.mjs`, the ledger and results of the starting checkout (`EVAL_LEDGER`, `EVAL_RESULTS`). Metric per run: hit positive graders (`expect`, `findings`) over their count minus violated negative graders (`forbid`, `findingsForbid`, `forbidSummary`) over their count, and a run that fails any other grader (`D1` report saved, `L`, `T`, `V`, …) is the worst run, −1, a case is the median of its runs, a split the mean of its cases. An edit is kept (its own commit, carrying its `decision.tsv` row) when the train mean rises by 0.1, the holdout mean does not fall below the baseline, and no train or holdout case has more runs failing such a grader than it had at the baseline or the last kept state (`rejected-failures`, even when the medians tie or rise; the rules are named in the `decision.tsv` header), except the holdout cases after a `--resume`, which have no such reference until the next kept edit (the open major below); an edit outside the allowed paths or touching the frontmatter is rejected and undone by path. Every attempt is a row of `evals/hillclimb/<run>/decision.tsv`; it stops at target AND a minimum of attempts, at the maximum of iterations, before a call whose estimate, on top of the ledger spend of the run (rows labelled `hillclimb:<run>`; a timed-out editor call is charged its budget), would pass `--max-cost-usd`, or when no edit could be kept (`stopped-no-headroom`: baseline train mean + 0.1 > 1); a case with a harness failure or fewer graded runs than `--runs` stops the run by name; a case from `evals/pending/` is named bare or as `pending/<name>` (`eval.mjs --pending`); the run refuses to start with uncommitted changes in `scripts/`, `evals/cases/`, `evals/pending/` or `plugins/`, and `--resume` refuses a run whose baseline failed; `--resume <run>` continues without a second baseline; `--dry-run` and `--self-test` call no model. The default split is train `pro-review-recall-logic`, `pro-review-recall-parity`, `pro-review-language-en`; holdout `pro-review-clean-ac`, `pro-review-language-ru`.
- The free tests (`scripts/tuning-test.mjs`, `hillclimb.mjs --self-test`) run in `validate.mjs`, so in CI.
- README: the agents' model list now says which choices were measured (`deps-audit`, `docs-lookup`, `i18n-sweep`, CHANGELOG 0.9.0, on Sonnet 4.6 before the alias moved) and which were chosen by role.

### Effort measurement

`eval.mjs --effort <agent>=<level>`, N=3 runs per case, Claude Code 2.1.314, the agents resolved to `claude-sonnet-5-5` (the exception is `pro-review-cross-stage-dup`, whose whole-branch parent passes `model: opus` by design). Ledger rows since 2026-10-30T07:42:03Z. Cost and time are per run.

| Agent (cases × 3) | Level | Pass | $ per run | Time | Invocations | Decision |
|---|---|---|---|---|---|---|
| `pro-review` (6 × 3) | no line | 18/18 | 0.174 | 46 s | 20261030T093454-untr | **no line** |
| | `low` | 17/18 (`recall-parity` 1 miss) | 0.108 | 27 s | 20261030T095357-djyl, 095524-9hmn, 095643-zvha, 095813-5tyv, 095914-nbtz, 100028-qjic | |
| | `medium` | 16/18 (`recall-parity` 1, `cross-stage-dup` 1) | 0.162 | 38 s | 20261030T095343-y2hb, 095541-ts4j, 095720-7ihy, 100040-0ads, 100203-rtpq, 100330-ty6m | |
| `human-text-check` (4 × 3) | no line | 12/12 | 0.030 | 15 s | 20261030T093454-rsoz, 094917-eojg, 095058-ln8k | **no line** |
| | `low` | 11/12 (`feature-doc` 1) | 0.030 | 11 s | 20261030T094917-wqk5, 094939-pac9, 095035-5bbi, 095101-s3cm | |
| | `medium` | 11/12 (`feature-doc` 1) | 0.030 | 11 s | 20261030T094917-hfed, 094937-ffs1, 095033-s3fz, 095059-q0a7 | |
| `docs-lookup` (2 × 3) | no line | 3/6 | 0.083 | 31 s | 20261030T093454-be63, 094951-y2jj | |
| | `low` | 3/6 | 0.075 | 23 s | 20261030T095135-kscu, 095252-7gix | |
| | `medium` | 3/6 | 0.074 | 21 s | 20261030T095137-r72t, 095240-e0ox | **`effort: medium`** |

The rule: an agent gets an `effort:` line only where the pass rate and the cost do not get worse. `pro-review` and `human-text-check` lost one run at both levels, so they keep no line. `docs-lookup` has the same pass rate at every level (`docs-lookup-not-installed` fails 3 of 3 whatever the level, `docs-lookup-version-mismatch` passes 3 of 3), is about 10 % cheaper and about 10 s faster at `medium` and `low`; `medium` was chosen over `low` as the smaller cut for the same measured gain. The line is `effort: medium` in `agents/docs-lookup.md`.

eval: skipped docs-lookup — `docs-lookup-not-installed` fails 3 of 3 with `effort: medium` (invocation 20261030T102038-02dd) and failed 9 of 9 before the line on the same plugin (no line, `low`, `medium`), so the failure is not this release's change and is listed for the next version; `docs-lookup-version-mismatch` passes 3 of 3 in the same invocation. Both rows are in `evals/releases.tsv`, tied to the agent's bytes by their `agent_tree`, not to a commit that a rebase or the squash merge would orphan.

**What this does not show.** N=3 is small: one missed run decided `pro-review` and `human-text-check` (a 17/18 or 11/12 can be noise as well as a real loss), and the `docs-lookup` gain is a 10 % difference between runs of one case pair. No agent other than these three was measured, and `high`, `xhigh` and `max` were not tried.

### The hill-climb driver is not for paid runs yet

**Do not start a paid `hillclimb.mjs` run before the follow-up eval PR.** The driver ships with two open majors. The first: after `--resume` the keep rule has no failure reference for the holdout cases, so until the next kept edit an edit that makes a holdout run drop its report is kept, while the same edit without a resume is `rejected-failures` (VT-1, the stage 14c review, finding M-1 of `checks/pro-review-14c.md` in the task directory). The second, from the final security review (finding S-1 of `checks/security-review-branch-4.md`): the editor starts with the driver's whole environment and without `--restricted`, and Claude Code exempts the project's auto-memory folder from its read and write limits, so a paid editor call could read and write `~/.claude/projects/<repo>/memory/`, which every session of this repository loads. That was read from the Claude Code 2.1.314 binary, not seen in a run. `--resume` is the normal way on after `stopped-cap`, `stopped-max-iterations` or an interrupt. Nothing in the script refuses a paid start; this note is the guard. `--dry-run` and `--self-test` call no model and are safe. The follow-up eval PR fixes M-1 (the holdout invocations stored in `decision.tsv` and rebuilt on resume, as the train's are) and S-1 (`--restricted` and `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1` for the editor), adds harder `pro-review` cases and runs the first real climb.

**No paid climb ran in 0.23.0.** The other majors the reviews found are fixed and checked by the free self-test (stub `claude` and stub `eval.mjs`, each case with an incident form and a legitimate form), not by a real run. At 0.23.0 every existing `pro-review` case scores 1.0 (18/18 on the suite, 6/6 on the 2 pending cases, invocation 20261030T094934-rruv), so a climb on them would end `stopped-no-headroom` right after its baseline; no `pro-review` edit is kept in this release. What was fixed:

- **Spend is charged before it happens.** An in-flight mark under `evals/hillclimb/<run>/inflight/` is written before the editor call and before each eval child. A signal charges the editor call its budget and each eval case what its estimate has not spent, but at least one run's cost bound while a run of that case has no ledger row yet, into the ledger, before the run exits; a resume charges what a SIGKILL left. So the cap and the lane budget see an interrupted call.
- **No eval child outlives a signalled run.** Each runs in its own process group and the signal handler stops each group on INT, TERM and HUP. After a SIGKILL of the driver the children keep running: each mark carries the child's pid, and a resume refuses («eval child pid N of run <run> is still running») while one answers, and kills nothing; once they are gone it charges the marks, an interrupted case at least one run's cost bound. Before the editor is called, the room for the editor plus the train and holdout evals is checked, and each `eval.mjs` child gets the tighter of the lane budget and what is left under the run's cap, so runs 2 and 3 of a case are checked too.
- **A resume touches no other worktree.** The bare `git worktree prune` calls are gone: only the run's own entry (`hillclimb/<run>`, `<tmpdir>/hc-*/wt`) is removed. The worktree is locked with the owner's pid, and a resume refuses with «run <run> is still running as pid N» while that process answers.
- **The dry run reports the current agent only.** The last score and the headroom come from `working-tree` rows at this plugin's version whose agent bytes are HEAD's (never a hill-climb candidate, a `--ref`, effort or ablation run), and a case with no such row is called unmeasured.
- **The keep rule cannot keep a run that drops its report, except on the holdout after a resume.** A run failing a grader outside the metric is the worst run, and an edit is rejected when any case gains such a run, because the median of three outvotes one (see the keep rule above). After `--resume` the holdout cases are not compared until the next kept edit (M-1, the open major above).
- **The editor is confined to its temp worktree.** It gets `--tools Read,Edit,Write,Glob,Grep`, path-scoped allow rules (reads in the worktree, writes only in `skills/<a>/references/` and `agents/<a>.md`), `permissions.blockWritesOutsideWorkingDirectories` and `blockReadsOutsideWorkingDirectories`, and absolute denies on the starting checkout's `evals/` and the results dir. After each editor call the starting checkout's tracked tree and ledger are checked, and a change stops the run as `stopped-checkout-touched`. `eval.mjs` no longer hands `EVAL_LEDGER`/`EVAL_RESULTS` to the agent's session. The hill-climb makes the invocation id and passes it (`eval.mjs --invocation <id>`), checks its format before any path join, and reads a case's rows by it, so text the agent wrote cannot choose the scored run.

## 0.22.0 — 2026-10-28

### pro-review learns from past reviews; `/promote` turns repeats into rules (VT-6, stages 12–13, release R4)

What changes against 0.21.0.

**pro-review looks the way a human reviewer does (stage 12).**
- Every report carries a parity list for deleted and rewritten files (each lost behaviour restored with `path:line`, or a question for you), and every aspect it calls checked names the search it ran: the pattern, the files, what was found. A PASS says what would have failed it. `references/lenses.md` holds the maintainability lane (proof of cost, not only a scenario), the lenses for async states, double actions, symptom vs root cause and tests of behaviour, and `references/radius.md` the proof levels for the blast radius of a changed shared module.
- A new symbol is searched for repo-wide by its shape (what it does, its parameters, its literals), not only against `reuse_baseline`; a helper the diff newly calls is opened. The task's own yardstick (an AC, a spec line, a test) is no proof that the code is right, and copied or moved code counts as new.
- The whole-branch spawn carries the `AC-*` ids, and a fix round gets its own review pass.
- **`team_review` (opt-in).** A config line `- team_review: <skill>` names a repo-local review skill (`.claude/skills/<skill>/`): the force run runs it on the whole branch, and the close needs its `checks/<skill>-branch.md` fresh or the blocker marker `[final: <skill> — not run|stale]`. No line, no extra report. In a linked worktree the config of the main tree is read, so the close rule sees the line there too.

**`/promote` (manual only): repeated findings become rules (stage 13).**
- `retro.mjs <repo> --findings [--json] [--corpus <tsv>] [--dismissals]` lists the critical and major findings of a repo's tasks with their outcomes, a first cut into classes (a class recurs when two tasks have it), the paths and identifiers that stand in the findings of two tasks, and the commits made on a task branch after it closed (by author date, so a rebase does not count). Those commits ran no checker, so they are only counted. It also reads the tasks of the repo that live in another repo's task directory (the registry, when the `STAGES.md` header names the repo or a branch carrying the task's ticket exists in it; a base branch such as `master` is no link), lists the commits of the task branch that touched each example's file (the `fixes` of a proof), and with `--dismissals` the findings closed as false per checker.
- `/promote` clusters the repeats and picks, for each class with two or more hits, the highest level that works: an architecture or delete stage, types, a lint rule, a `## Repo rules` row, a CLAUDE.md line. It can also read merged PR/MR comments that you export; it never calls `gh` or `glab`.
- **A rule is offered only with proof.** `scripts/promote-proof.mjs` runs the candidate on the project's own ESLint (never `npx`) over the files that real fix commits changed, at the fix's parent: it must fire on at least two of them and stay quiet on HEAD, or fire on HEAD only on lines added after the fix. HEAD is swept over every tracked file the rule covers (`quiet on N of M tracked files`, or the files that fire), not only the files the fix cleaned; naming files (`headFiles`) narrows the probe, and a narrowed run is not a HEAD proof: it prints NOT PROVEN and exits 1. The output shows the revs and the counts. A file that ESLint could not lint (parse error, ignored, no config) counts for nothing. The project's existing entry of the same rule is shown, so the proposal is a merge. No ESLint in the project (a linked worktree has none): a `## Repo rules` row proven by `git show` and its regex, or a CLAUDE.md line marked unproven.
- **Nothing changes without your yes, one rule at a time.** Lint config, CLAUDE.md and types are offered only as items of the task (a line under "Not included in the plan"); a Repo rules row is written, after your yes for that row, to the config the hooks read (the main tree's, for a linked worktree whose `.claude/` is excluded) and never to a new one, and the file is shared, so it goes into a separate commit. Each proposal lists the prose of the repo that contradicts it, and a class the build or type check already stops is dropped.
- **The reverse direction:** repeated dismissals of one checker become entries of `skills/<checker>/references/false-positives.md` (skip when / do not skip when / example / source), each with a list of what is never skipped. After a yes it is a patch or a task item for the plugin repository, never a write into the installed plugin's cache, which an update replaces.

**`## Repo rules` in `pipeline.config.md` (stage 13).**
- A table `id · pattern · files · message · evidence`. floor-guard applies it to added lines: a match is printed `[repo:<id>]` with the row's message, and the force-commit hook denies the commit. `floor-ok: <reason>` waives it; the run digest lists every waiver under "Repo rules waived by floor-ok". A row that cannot be used (an id that is not a word, a pattern that does not compile, a duplicate id, a bad glob, or more than 5 cells because a `|` in the pattern is not written `\|`) is printed as a config problem naming the row, and with nothing else wrong floor-guard exits 2: the commit goes through with a message that says it could not be checked, never silently. A pattern that can backtrack without end (a repeated group that holds a repeat) is rejected the same way, and one that still runs long is stopped after a second and skipped with a named problem: a bad row never switches the built-in rules off. `floor-ok` waivers reach the digest when the commit exists, not when it is attempted. pro-review does not re-report what a row enforces. No table: floor-guard behaves as before. The `files` cell is written as one code span (`` `src/**/*.vue, !**/*.test.*` ``); one code span per glob is read the same, and a directory is written `dir/**`. A glob with a leading `./`, `../` or `/`, a trailing `/` or a stray backtick is printed as a config problem naming the row. Known limit of this release: a bare directory name such as `src/components` still loads without a problem and matches only a file of that exact path, so the row covers nothing; write `src/components/**`.

**False positives are skipped, and listed.**
- `kit-override-scan.mjs` skips a moved line (the line is removed from a file the scan reads, and the removal is from the same file, from a file the diff deletes (a renamed file is the same file under its new name), or part of a block of 3 or more lines; a line fixed in one file and written again in another is still a finding), the `rounded-[--token]` shorthand and (with `--reference <file>`, which `/stage-check` passes when the stage's reference file is known) a value the reference file has, and lists every skipped hit in the report with the pattern id. The patterns are in `skills/stage-check/references/kit-overrides-false-positives.md`; devtools-verify and i18n-sweep have a `references/false-positives.md` with the same four parts and a never-skipped list.

**What is measured and what is not.**
- Stage 1 corpus, kit-overrides: on 104 report rows (4 repos) 76% were closed as false. Replayed over the commits that introduced the values, the scan alone skips 6 of 41 false rows, and 24 of 41 with the reference file named. No row that a ledger closed as fixed or as a true override was skipped. The eval half of AC-13.4 waits for the eval suite (VT-3).
- pro-review's new method: AC-12.3 (replay of dashboard-chekin #3282) found **13 of 35** human review comments at the reviewed commit against a target of 18 (accepted on 2026-10-28 for pro-review alone; P1 with `team_review` is measured on the same commit in the next run); the eval criteria AC-12.2, 12.4 and 12.5 wait for VT-3. No paid eval ran for this release.
- `/promote`'s proof was run read-only on three real repos in a spike (eslintrc and flat config, Vue and React): fires on pre-fix versions for the classes tried (`resolveComponent(name)`, an import path, a toast import). "Quiet on HEAD" was measured only on the files the fixes changed, so it did not show that HEAD is clean: the spike's core import-path class fires in 57 legacy files at HEAD. This release sweeps HEAD, so such a class is reported as a migration, not proven as a rule. A read-only pilot on one real repo (mycar-webview): 3 proposals, 2 proven, and 0 recurrent classes found by `retro --findings` alone; the classes came from git history (`git log -S`) and from reading the reports. Its method gaps are what this release changed: tasks outside the repo's own task directory are read, the fix commits are found as a step, dismissals have a view, and a class the build already stops is dropped. The first end-to-end `/promote` run on a repo is yours to judge (AC-13.5 is a user review).

**On upgrade.** Nothing to rewrite. Without `## Repo rules` and `team_review` in the config, floor-guard behaves as before. Not as before: pro-review reports are longer (parity list, named searches); kit-override reports list skipped hits; and the force-commit kit gate no longer asks for a report on a moved line or a `[--token]` shorthand (they are skipped and listed in the scan output).

## 0.21.0 — 2026-10-27

### The plan is linted before work starts, the maker's hand-back is checked, a compacted run knows where it stands (VT-1 stages 10–11, VT-5)

What changes against 0.20.0.

Of 24 force runs since 2026-10-06, 16 closed with blockers and 10 were rerun: the plan carried criteria nobody could check, references that pointed nowhere and forks nobody had asked about. In the 0.11 audit the orchestrator wrote code itself five times, hand-backs of 16–18k characters were measured, and after a `/compact` the run did not know which stage was open. Each of these was a rule in prose.

**plan-check lints STAGES.md before any code is written.**
- `node scripts/plan-check.mjs <STAGES.md> [--stage N] [--root <repo>] [--json]` prints a summary line per stage (AC count, verifier spread, visual reference, state × action, references resolved N/M), then the problems, then the warnings. It exits 1 when there are problems; `--stage N` narrows the problems to that stage plus the open Force block.
- Problems: the same `AC-*` id twice; an AC with neither `[verify: …]` nor `[live: …]`; an open `[Gap]` / `[Ambiguity]`; a `dir/file.ext:line` that resolves neither in the worktree where the code is, nor in the repo that holds the config, nor in a sibling repo the config names (a linked worktree without a config of its own is common; a sibling missing on this machine is a warning); a UI stage without a `Visual reference:`; an empty Stage cell in "Design source coverage"; a "Shared elements" table with no rows and no `Pairs checked: N`; and, in a new Force block, no `Stage dependencies:` line, a `Taxonomy:` line that does not name all 12 interview categories, or an assumption with no rollback. The "state × action" heuristic and "0 runtime AC" on a UI stage are warnings only.
- agent-guard denies the spawn of `stage-implement` while the stage it implements (and the Force block) has a new problem; a fix-mode spawn is not checked. A crash or an unreadable file never denies.
- Only what is written after this version is hard (no retrofitting): a Force block is new by the first-sight gate that journal-gate already keeps, and a stage is new when it was missing from the plan snapshot taken the first time the plugin looked at the plan. journal-gate takes that snapshot before the first edit of STAGES.md lands. Old stages and blocks get the same findings as warnings.

**The run interview probes before it asks.**
- The interview checks what the repo, the config and the environment can answer by themselves, and asks the user only the rest. The Force block gets five fields: `Stage dependencies:` (what each stage needs from the earlier ones), `Taxonomy:` (the 12 interview categories, each with its status), `Checked before start:` (what the probe pass looked at) and `Not proven:` (what it could not prove), and `Blocker forecast:` (per stage, what from `Not proven:` or from Environment and access would end it in a blocker, and its fallback). The Russian field names are in `references/language.md`.

**Maker receipts: the code of a force run is written by `stage-implement`.**
- At every spawn of `stage-implement` (implement and fix mode) agent-guard records the repo, HEAD, the branch and the blob hash of every dirty or untracked path.
- A new SubagentStop hook, maker-guard, reads the hand-back from the agent's transcript and blocks the stop until it is fixed when a section is missing (`Changed:`, `Decisions:`, `Product-visible:`, the checks line, `Not done / blocker:`, `ACs without implementation:`), when the checks line has no numbers (only if the config has a `type_check` command), when the hand-back is over 4000 characters, or when `Changed:` disagrees with the files that actually changed since the spawn (a path named but not changed, a path changed but not named; a file the maker did not write is listed as `not mine: <path>` under `Not done / blocker:`, and then it is neither required in `Changed:` nor recorded as the maker's). It blocks at most 3 times per agent, then lets the stop through and stores a «hand-back not fixed» item; that stop records as the maker's only the files its `Changed:` names (the item lists the others), so a maker that never complies cannot launder the orchestrator's edits; Claude Code's own cap is 8 continuations. The limit: one `stage-implement` at a time per worktree in a force run (stage-force and the agent contract say so; no hook enforces it). The spawn snapshot is one file per session and parallel makers share one tree, so a tree snapshot cannot tell them apart: the second spawn carries over the first maker's baseline and each hand-back is blocked for the other's files; a maker clears such a block with `not mine: <path>`.
- On every stop it lets through, it stores the post-run blob hashes and the «Product-visible», «Not done / blocker» and «ACs without implementation» items verbatim, per ticket, in the plugin data.
- git-guard, at a force commit: a code file (an explicit list of extensions; markdown, JSON, lockfiles and generated output such as `dist/`, `*.min.*`, `*.generated.*`, snapshots do not count) whose blob is not the last one a maker stop recorded is denied with "code not written by stage-implement — hand it to a fix round". A deletion the Force block names passes. The blob judged is the one the command will commit: the working-tree blob of a path the command stages (`git add x`, `-A`, `commit -a`), the index blob of the rest. The rule applies only to a Force block that is new by two first-sight gates, the 0.18 receipts gate and the plan snapshot of plan-check (a block present when the plugin first looked at the plan is a run already going and keeps the rules it started with); the hand-back rule of maker-guard has the same gate. A command that contains `git commit` is denied in such a run unless every git call in it is `add`, `commit`, `status`, `diff`, `log`, `show` or `rev-parse` (`git -C dir` and `git -c k=v` are read through; `update-index`, `read-tree`, `mv`, `rm`, `reset`, `checkout`, `apply`, `cherry-pick`, `merge`, `stash`, `restore`, a `GIT_INDEX_FILE=` prefix and the like are denied), and a git call hidden in `bash -c` / `sh -c` / `eval` / `xargs`, in backticks or in `$( … )` is denied too: "stage with `git add` in its own call, then commit". A commit message that mentions `rm` or `git mv` passes. The limit: a commit made without `git commit` (a side branch cherry-picked back, `update-ref` with `commit-tree`) is not judged; a check of HEAD movement is for a later version. The rule catches the habit, not a determined workaround. It fails open where the record is missing or cannot be trusted: a repo with no spawn snapshot in the run, a spawn whose snapshot did not finish (every spawn has an id of its own; its `pending` line is written first, before plan-check and before the tree is hashed, and a `done` line after; a spawn that plan-check denies gets a `denied` line with the same id and is not unfinished; the lines are paired by id, so a finished spawn never hides a later unfinished one in the same session; a `git status` or `hash-object` that fails or runs past an internal 3 s budget leaves it open, and a timed-out `git status` is never read as a clean tree), a hash that fails at the commit, an index read that fails (the commit's index is read only for the commit's own paths); files that are not regular (symlinks, FIFOs) and untracked files over 5 MB are neither hashed nor judged; a task over two repos snapshots the repos the config names; a run whose spawns left no stop record (a session that loaded `hooks.json` before the release has no maker-guard), and a run with a stop whose change set is unknown: when `git status` of any repo of the snapshot fails or runs past its 3 s call limit at the stop, or the hash fails or runs past the rest of the 8 s deadline, or the tree has over 4000 dirty paths, the stop is stored as `unknown: true` with no blobs (it is not blocked on the change set), and maker-guard writes a `stopping` line before it reads the tree that the stored record closes by the agent id, so a maker-guard killed at its 15 s timeout (a `stopping` line with no record) fails open the same way; a stop that maker-guard blocks closes its line (`blocked`), so a maker blocked once and never back does not turn the rule off; a kill before that first line leaves no trace and is not covered. A maker that died before its stop leaves its baseline open, so the continuation's change set includes the dead maker's files. `STAGE_PIPELINE_MAKER_RECEIPTS=off` in the environment switches the commit rule off.
- The records the rule reads live under the plugin data directory and are written by the hooks only: in a force run that is new by the first look, force-guard denies a Bash command, and journal-gate an Edit / Write / MultiEdit, that WRITES into that directory: a redirect or `tee` into it, `cp` / `rsync` / `install` / `ln` with it as the destination, `mv`, `rm` / `truncate` / `sed -i` / `dd of=` on a path in it, an inline `node -e` / `python -c` / `ruby -e` / `perl -e` that names it together with any mutating or executing primitive (write, append, rm, rename, copy, symlink, mkdir, chmod, system, exec, spawn, subprocess, shutil, or `open` with a w / a / x / + mode; a read of the directory, even copied out, passes). New rule IDs in the firing log: agent-guard/plan-problems; git-guard/maker-commit, index-changer, commit-chain; force-guard/data-dir-write; journal-gate/data-dir-write; maker-guard/missing-section, checks-no-numbers, too-long, changed-stale, changed-unnamed. The bare word `CLAUDE_PLUGIN_DATA`, reads, `cp -R <data dir> <scratch>` and `CLAUDE_PLUGIN_DATA=<temp dir> node …` pass, and a run already going keeps the rules it started with (a path built at run time still reaches the files: the guard catches the habit, and a rejection is not a reason to look for a workaround). A line of a data file that is not a JSON object is skipped, never a crash, and a throw inside one git-guard rule no longer skips the rules after it. journal-gate takes the plan snapshot, before the command runs, for every STAGES.md a Bash command names, so a plan written only through Bash is not read as a run already going. The hooks' line regexes over the plan, the prompt and the hand-back are linear or run on capped lines: a 100 KB adversarial input finishes inside each hook's timeout.
- The full run digest prints the stored items under «From the maker's hand-backs» (translated in a ru task), the short view only their count. Fix mode of `stage-implement` now reads the Force block, the stage's `Decisions:` and the "Shared elements" table before it fixes anything.

**A compacted or resumed force run prints its resume point.**
- On `/compact` or a resumed session, when the current branch's task has an open force run, session-start prints after the status line: the stage in progress; uncommitted code against the last maker snapshot (how many paths are as the maker left them, which changed since); the reports in the commit window with their outcome state (critical / major counts, and whether "Findings outcome" is complete); the open blockers; and one next action derived from that state: kickoff the next stage, spawn `stage-implement`, run the checkers, fix round or write the "Findings outcome" of a named report, commit, or the final checks. The whole output stays within 10,000 characters; lists are cut with "+N more", the next action never. A fresh `startup` prints what it always did, and a closed force run prints no resume point. A failure in the resume code leaves the status line as it was.

## 0.20.0 — 2026-10-27

### A verify map per repo, proof that effects reached the server, repro first, a live radius (VT-1, stages 8–9, lane VT-4)

**A verify map: user journeys per repo, driven and kept fresh by devtools-verify (stage 8).**
- A repo can hold `.claude/verify/` (the `verify_map:` key of "Task state"): a `README.md` (instance, baseline preconditions, driving conventions, proof rules, the feature list) and `features/<id>.md` (routes, how a user gets there, how to drive it with Chrome DevTools MCP, gotchas). No README, no map: `--changed` prints one line, `--radius` lists the routes only, `--lint` needs no map, and devtools-verify behaves as before; `verify_map: —` turns the map off even where a README exists. The README is looked for in the worktree, the config root and the main tree (one `mapRoots` list for the hook and the CLI), and `--changed` prints its absolute path.
- `scripts/verify-map.mjs --changed` maps the changed page files to routes and to map features (Nuxt and Next by file, route groups `(group)` dropped in both, React Router through the FEATURE-MAP entry table, any other router a warning, never a guess). The entry-table reader takes the shapes feature-checker writes: a backticked route (the first `/…` token of the cell), the route and files columns under their English and Russian headers (the Russian variants of `Route/screen` and `Files`, singular and plural), markdown link targets with a `#L73` anchor, `:line` suffixes, and app-relative paths (`pages/Guest.tsx` for `apps/dashboard/src/pages/Guest.tsx`). Feature files and README link targets are read through the bounded reader (a regular file, at most 512 KB, inside the map directory). `--init` writes the README from the shared config only (never `pipeline.config.local.md`; URL userinfo and a leading `NAME=value` of a command are stripped; it refuses to write through a symlink out of the repo; what the config lacks is the explicit "not set"). `--lint` checks a feature file: header line, four sections, no code paths, no absolute http(s) URL. `--base` must resolve to a commit before it reaches `git diff`.
- devtools-verify reads the matching feature files, reaches the stage by the user path, drives every relevant entry point, writes the `map:` line and a `## Map` section (corrections and the `draft → verified` flip, which the orchestrator applies). feature-checker drafts feature files, pipeline-init offers the README.

**A PASS on a server effect carries the request and a read-back (stage 9).**
- stage-plan turns every cell of the state × action table that sends something to the server into a criterion tagged `[effect]` (the Russian tag is in `references/language.md`) next to the verifier. devtools-verify loads `list_network_requests` and `get_network_request`; its PASS on such a criterion names the request (`POST /api/contracts → 201 {status: signed}`) and a read-back after a reload or from a second view.
- journal-gate rejects a new devtools-verify report that PASSes an `[effect]` criterion (tags read from STAGES.md and STAGES-ARCHIVE.md) without both, and names what is missing. The PASS may stand as `AC-x — PASS`, `AC-x (1440) — PASS` (a parenthetical up to 60 characters), `AC-x ✅ PASS` or a bare `x PASS`; the evidence is looked up under the id in either form. FAIL, not checked and deferred criteria are not touched.

**`fixed` on a runtime finding cites a re-run artifact (stage 9).** A `fixed` line in a devtools-verify report names a recheck report of the same stage that exists (`checks/devtools-verify-<stage>-r<k>.md`, `-fresh.md` or `-recheck[-<k>].md`) or a file of this task's `checks/screens/`; `fixed: file:line` alone, another stage's recheck and a screen outside `checks/screens/` are rejected. stage-check, Step 3.2 names the short recheck report `-r<k>`; `-r<k>`, `-recheck[-<k>]` and the before-fix `-repro` report (also under the `stage-<N>-devtools-verify-…` name) are partial runs: the geometry, style-diff and `map:` rules skip them, `doctor:` and `auth:` stay. A cited report is a bare name or `checks/<name>`; the accepted names come from the report's own name (`devtools-verify-branch.md` → `devtools-verify-branch-r1.md`, `-fresh.md`; a report with a Russian stage word in its name cites its own `-r1`) plus the stage pair `devtools-verify-<N>-` ↔ `stage-<N>-devtools-verify-`; an unrelated `devtools-verify-r1.md` does not count.

**root-cause reproduces a runtime defect before it names a cause (stage 9).** Step 1 launches devtools-verify in repro mode: the broken state observed twice with a reset in between, `not reproduced (2 attempts, <route>)` otherwise; after the fix the same path twice with the same cross-check. From inside stage-implement the repro request goes back to the orchestrator in `Not done`. "Three failed fixes" asks for the premise the failed rounds shared and the observation that would refute it.

**A live radius (stage 9).** `verify-map.mjs --radius <file>…` follows the static importers of the given modules up to the page files (bounded depth; Nuxt components under every name they answer to — path prefix, kebab, `Lazy…` — and bare workspace imports `@scope/pkg[/sub]` through the `name` of each `package.json` in the repo), maps them to routes and to map features with each feature's primary path; with no map it prints the routes only. Every importer in the radius that gets no route (a legacy page, a layout, a root file) is named in a `warning:` line unless all of its importers in the radius are routed; those files are named on their own `note: … behind a routed importer (<importer>) — check whether they are routes of their own` line, because a route table or a page can hide a page of its own. stage-check says what the orchestrator does with both lines: derive a route for each file and put it into the recheck prompt, or list it under "Could not verify". When a fix touches a shared module, the stage-check recheck prompt carries that output and the checker drives each listed path; the final checks send screens of changed shared modules outside the stages to devtools-verify. When the climb reaches no page, the output names the files where it stopped (any source file with no importer in the radius, not only components) instead of "no page imports". `--changed` takes every changed source file (`.vue .svelte .tsx .jsx .ts .js .mts .mjs`, not tests, stories or `.d.ts`) as a candidate for a FEATURE-MAP row.

**The verify map is untrusted repo data.** `references/untrusted-content.md` classifies it as a path guide inside the dev URL: `--radius` prints each primary path at most 200 characters long with absolute URLs dropped, `## Map` corrections are written in the checker's words, a saved playwright journey is read and its sha256 compared before a re-run, and an `[effect]` proof names personal data and tokens instead of quoting them. The report rules read at most 2000 characters of a line, split on `\r?\n`, and `PASS_RUN` no longer backtracks over dotted dates (22 dates on one PASS line cost 2.4 s, now under a millisecond).

**Old tasks are not retrofitted.** The `map:`, `[effect]` and re-run rules apply only to reports written after the plugin first saw the task on this version (a new `runtimeOld` mark in the task snapshot, migrated lazily); reports already on disk stay valid.

## 0.19.0 — 2026-10-27

### The plugin keeps a log of its own firings; the final pro-review names its model (VT-3, stages 6–7)

What changes against 0.18.2.

**Every block or deny of a hook is logged.** journal-gate, git-guard, agent-guard, force-guard and frames-guard now write one row per rule a block names to `firings.jsonl` in the plugin data dir: a stable rule ID (`<hook>/<slug>`, for example `agent-guard/review-model`), the task, the repo, the time, the tool, whether the call only read, and the event. Only IDs and paths: never the command, a file's content or the message. The log is capped at 1 MB with one older generation (`firings.jsonl.1`). A failed write never changes what a hook decides. A `git branch`, `git remote`, `git config`, `git worktree` or `git stash` counts as a read only in a listing form, and `find -delete/-exec` and `sort -o` do not count.

**`retro.mjs` has a «Hook firings» section.** It counts the rows of the repo it is run for, including the ones its linked worktrees wrote (`--all`: the whole machine's log) and says how many blocks they are (a block that names several rules writes several rows at one moment, journal-gate included, and counts once in the headline). Per rule: how often it fired and how often on a read, then the tasks where the same rule fired more than once, then the rules that fired on reads. `--firings <file>` reads another log.

**The final whole-branch pro-review in `/stage-force` says what model it runs on.** Step 4 used to name `review_model` only in a parenthesis, so the orchestrator spawned the review without `model` and agent-guard denied the call, forcing a retry. It now says the Agent call must carry `model: <review_model>`.

**`STAGE_PIPELINE_DATA_DIR`.** An absolute path in this environment variable makes every hook and script use that directory as the plugin data dir. Claude Code overwrites `CLAUDE_PLUGIN_DATA` for a session's hooks, so a throwaway run (the evals) could not be pointed at its own directory. Unset, nothing changes.

**Dev repo only** (nothing of it ships in the plugin): the eval harness runs the production plugin on blind cases and grades the trace, the first decision cases run `/stage-check` and `/stage-force` for a few turns and grade the Agent calls they spawn, a rule to enforcer table maps every imperative of the skills to a hook, a script or prose and fails when the prose count grows, `validate.mjs` demands an incident and a legitimate fixture for every hook rule ID and checks the READMEs for unknown slash commands and broken links, and `scripts/run-audit.mjs` with the `/audit-runs` skill builds a per-run digest from transcripts.

**On upgrade.** Nothing to rewrite. The log starts empty with the first firing after the update.

## 0.18.2 — 2026-10-25

### The run summary is a normal answer, and no blocker drops out of it (VT-1, stage 5e)

What changes against 0.18.1.

The run summary of announcement-details run 9 reached the chat as one monospace block with a horizontal scroll, and two open blockers were missing from it: the orchestrator added them by hand after the digest.

**The summary is plain markdown.**
- The «Output» template of `stage-force` has no code fence any more, and says the summary is plain markdown, never inside a code block. The run-digest `###` headings render as headings.
- The close message of journal-gate says the same. `scripts/validate.mjs` fails if the «Output» section of the stage-force skill holds a fenced block.

**A blocker is lifted by a field, not by words.**
- In a Force block dated 2026-10-26 or later, a blocker is lifted only by `Lifted: <who> <date> — <answer>` (its Russian form is in the marker table): a who of at most 4 words, then the date, then the answer. The field opens a segment of the blocker's own line (right after the ID, with `B1:` or `B1 -` too, or after `—`, `–`, ` - `, `;`, `.`, `(`), or stands on an indented sub-item under it. "closing", "lifted", "resolved" or "closed" in the description (the Russian words too) lift nothing, and neither does a field-wide mark such as "both lifted" on the `Blockers:` line: each item carries its own field.
- The date is not the only gate: every Force block present when 0.18.2 first reads a task, open or closed and whatever its date, keeps the rules it started with (the word matcher), because the 0.18.1 plugin wrote them all and may still be writing the open one; only a block written after that first look is read by the field. The first look is taken before the edit that writes a heading (Edit, Write, and Bash that names the task). The cost: a second data dir that first reads the task later holds the blocks 0.18.2 itself wrote and reads them by words.
- The field cannot be skipped by its value. The span from the colon to the date must open with a letter or a digit (the raw first character: a quote is not one, so a value that is only a quoted status lifts nothing; a quote may follow a who word or the date) and hold no negation or pending word as a whole word, in either language and any case (no, none, not, never, pending, TBD, waiting, awaiting, open, still, yet, false, n/a, and the Russian forms of no, not, not yet, still, waiting, awaiting, open), and no `⏳`, `?` or `❌`: `Lifted: still pending (asked the user 2026-10-27)`, `Lifted: NO, …`, `` Lifted: `no` … `` and the Russian "not yet" after the Russian label lift nothing, in a new block and in an old one. The field's segment runs to the next ` — `, `– `, `; ` or the line end. The request and condition words (needs, requires, waits for, awaiting, pending, once, until, after, when, if, asked, blocked, unresolved, will, and the Russian forms) are refused anywhere in the segment, outside quoted text «…», "…", “…” (a backtick stays part of the value), so `Lifted: once the user sets the token (asked 2026-10-27)` and a who of five words lift nothing, while a quoted answer such as `Lifted: user decision «no e2e for now» 2026-10-27` and a date first (`Lifted: 2026-10-27 user`, and the same in Russian) do lift. A `(` opener counts only when its parenthesis ends the line (a `.` or `;` may follow) and no other blocker's ID stands right before it, so `waits for B1 (lifted: user 2026-10-27) — …` does not lift this blocker. A dateless Russian "not yet" field after the Russian label is blanked on the word path too. A value the check refuses leaves the blocker open (fail closed). The English label keeps either case; the Russian form is capitalised and does not open after `(`, so a lower-case measurement note in parentheses never lifts (K12). Items on a one-line `Blockers:` field split at `. `, `; ` and `, ` before `B<n> —` or `**B<n>** —`. The snapshot is written to a temp file and renamed, so two hooks migrating it at once cannot tear it.
- The Bash call that names a task takes the task's first-look snapshot before it runs, as the Edit and Write calls do, so a run finished from Bash in the first 0.18.2 session is read by the field, not held as an old block. A field line is read in a bounded window, so a 1 MB line of lift fields is read in under 250 ms per read (the cut is made at the next separator or lift label before quotes are folded).
- A block dated before 2026-10-26, or with no date, keeps the old word matcher, so old task journals raise nothing new. It no longer lifts on the Russian nouns for "closing" and "lifting" in their cases ("with the flag closed" describes, it does not lift). In the live journals that opens blockers in two old blocks, announcement-details runs 7 and 9 (run 7 is dated 2026-10-20, run 9 2026-10-21; run 9 also counts the carried `B1 (8)`). The field on the blocker's own line lifts in an old block too; an indented sub-item is not read there.
- One reader decides blocker state for every caller — the run digest, the CI-gate close rule, the final-review receipts and the close rule of journal-check — and the date comes from the block.

**A carried blocker keeps its run.**
- `B<n> (<run>) — …`, or `B<n> (<run>) text`, is a blocker line in every field of the block except the interview answers, where `B1 (10) — accept the recommendation` answers a blocker. The digest lists `B1 (8)` next to the current run's `B1`, and nothing merges blockers by number.

The marker table of `references/language.md` has the rows for the lift field and the carried form.

## 0.18.1 — 2026-10-22

### The pipeline closes the browsers it opened (VT-1, stage 5b)

What changes against 0.18.0.

Every Claude Code session starts its own Chrome DevTools MCP server, and the server keeps the Chrome it launched until the session ends. On 2026-10-20 seven such servers were running on one machine, and three of their Chromes were still open 18–23 h after their sessions went idle, with the app loaded in their tabs.

**devtools-verify closes what it opened.**
- At the end of every run the checker closes each page it opened with `new_page`. MCP 1.6.0 refuses to close the last open page, so that page goes to `about:blank` instead and the app stops running in it.
- frames-guard does not let the checker finish while a page it opened is still open (the last page on `about:blank` is fine), or while a browser it launched itself still runs. A PID counts only from the checker's own Bash results: a `journey: browser pid N` line, or the one number a `<browser or node script> … & echo $!` call printed, a wrapper included (`timeout 600 node …`, `env node …`, `nice …`, `bash -c "node …"`). The browser is told by its executable's name, from the one list `browser-cleanup.mjs` uses, the Linux names included (`google-chrome`, `google-chrome-stable`, `chromium-browser`, `microsoft-edge`). The process must be a browser executable started after the checker's first transcript record; a transcript with no timestamps names none, and the message names the PID and the executable, never the command line. A number in a page's console message or in a `pgrep` listing is not the checker's. The page list is read only from the page tools' own `## Pages` section. The orchestrator's pages (the login window of the force interview), another checker's pages and the session's browser itself are not the checker's to close.
- Four smaller fixes in the same guard. A `new_page` whose tab closed itself on load no longer makes the guard blame the checker for your own first page: MCP 1.6.0 answers it with `Note: the previously selected page was closed` and selects page 1, and a page counts as the checker's only when its id is new. A background launch through `yarn`, `npm run`, `pnpm exec`, `playwright` or `ts-node` (`yarn playwright test … & echo $!`) names its PID like `npx` does; a `yarn dev … & echo $!` still names nothing, because a PID needs a young browser below it. An untitled page whose URL ends in `(about:blank)` (`http://localhost:3000/#(about:blank)`) is no longer read as a blank page, so the open-page rule stays on for it. The guard names only a page that the checker's own successful `new_page` returned: the fresh `[selected]` id of that answer's `## Pages` list. A tab that a `new_page` answering with an error (a timeout before the dev server answered, an auth redirect, `Navigating frame was detached`) may have left is not named, and neither is the tab of a `new_page` answered with an open dialog, whose answer gives no list to trust. The guard cannot tell such a tab from the orchestrator's login page on the same URL or from a page another agent opened, and naming the wrong one sent the checker to close a page that was not its own, so it names none. This is the accepted limit: devtools-verify lists the pages after an errored `new_page` and closes the tab itself ("Closing"), and a force run closes the session's browser at its end.
- When the MCP server drops after the checker opened a page (a page tool's answer starts with `MCP server "…" is not connected` or `MCP error -32000: Connection closed`), nothing can close that page any more. frames-guard then lets the checker finish, and the checker names the page under "Could not verify". The same words in a page's dialog or in a URL the checker opened do not count. For the plugin's temp-profile (`--isolated`) browser the checker adds `browser-cleanup.mjs --orphans`, which closes a Chrome that outlived its server. A `stage-pipeline-chrome` browser whose server is gone is not closed by `--orphans`: `browser-cleanup.mjs` with no flag names it with `kill <pid>`.
- The playwright fallback runs its journey through `withBrowser` of `skills/devtools-verify/references/journey.mjs`. The browser is closed in a `finally`; when `close()` throws or hangs, or the script gets a SIGTERM, the browser's own PID is killed, and only while that PID still has the start time and command line it had at launch. In the self-test a journey that throws midway without it leaves its browser running; with it the browser is gone when the script exits.

**`scripts/browser-cleanup.mjs` tells which browser belongs to which session.**
- With no flag it lists this session's MCP browsers with their PID and the close command, and other sessions' browsers with their age and session folder. It also lists a `stage-pipeline-chrome` browser whose MCP server is gone: that process keeps the persistent profile busy, and the line names its PID with `kill <pid>`. It kills nothing.
- `--session` closes this session's pipeline browsers by PID: the plugin's `--isolated` one and `stage-pipeline-chrome`. The next MCP call opens a fresh browser. `--session --persistent` closes only `stage-pipeline-chrome`. A project's own `chrome-devtools` server on its own profile (the default one or a `--user-data-dir`) is listed and left open; one started with `--isolated` cannot be told from the plugin's by its profile, so `--session` closes this session's browser of it too (it relaunches on its next call and its temp login is lost).
- `--orphans` closes temp-profile browsers whose MCP server is gone: a browser executable of this user on a `puppeteer_dev_chrome_profile-*` profile in the OS temp dir. A shell or a script whose arguments name such a profile is left alone.
- Another session's browser is never closed: it may hold a running force run's login. A process is signalled by PID only, after its command line is read again; SIGKILL goes only while its start time and command line are still the ones read before SIGTERM. Without `ps` nothing is closed.

**When the session's browser closes.**
- Force: the call that turns the run's heading "completed" (an Edit or MultiEdit of the heading, a Write of STAGES.md, or a Bash call that names the task) makes journal-gate close that session's browser, and the run digest says so: `Session browser: closed by PID …` in the short view of the summary and in `RUN-DIGEST.md`. A close the hook rejected still counts for the same session's edit that fixes the journal. A heading closed by hand, in another session or during an unrelated call leaves the browser open: `Session browser: left open — …; close: <command>`. Within the run it is not closed per stage, because an `--isolated` browser holds the login made at the interview.
- Normal mode: the `/stage-check` summary has a `Browser:` line with the browser's PID and the close command. The browser stays open while a later stage may need its login; close it after the last stage.
- With the opt-in `stage-pipeline-chrome` profile the login lives on disk, so in normal mode `/stage-check` closes that browser after every stage; a force run closes it at its final with the rest.
- `STAGE_PIPELINE_BROWSER_CLEANUP=off` in the environment stops journal-gate from closing anything; the digest says `Session browser: left open — STAGE_PIPELINE_BROWSER_CLEANUP=off; close: <command>`, and stage-force leaves the browser open.

**On upgrade.** Nothing to rewrite. frames-guard's new checks use the per-task gate of the 0.18 rules: a force run already open when 0.18 first saw the task is not checked for them; normal mode and later runs are. Browsers left open by earlier runs stay open: list them with `browser-cleanup.mjs`, close your own session's with `--session` and orphans with `--orphans`; another session's browser closes with that session.

## 0.18.0 — 2026-10-20

### Proof that checks ran, honest live checks, dismissals and decisions you can weigh; the hooks stop firing on reads (VT-1, release R1)

What changes against 0.17.0. A rule that judges a run or a report applies only to what is written after 0.18 first sees the task (see "On upgrade").

**A force commit needs the stage's checker reports (stage receipts).**
- git-guard denies a force commit when no `pro-review` report was written since the previous force commit on the branch.
- A diff that changes UI files (`.vue .tsx .jsx .svelte .css .scss .html`, not tests, stories or fixtures) is denied without a `devtools-verify` report, unless a skip line gives a runtime reason: `logic-only` or no visual change. A browser, MCP, login or stand reason is not one. On a stage that is not `logic-only` it is also denied without a design report (figma-compare / proto-compare), unless a skip line says `logic-only`, no design source or no visual change.
- A fix commit that touches only the files of the previous force commit needs no new reports.
- `logic-only` is read in the forms live journals write: `[logic-only]` or `` `logic-only` `` anywhere in the stage heading, `(catch-up, logic-only)`, `— logic-only  [status: …]`, `— logic-only, refactor  [status: …]`. A title word ("logic-only helpers and the card"), "not logic-only", "isn't", "no longer" or "never" before it, and "— logic-only, then the visual layer" are not the tag. All 262 headings with `[status:` and `logic-only` in the STAGES.md files on the author's machine read as tagged.
- Each force commit leaves a receipt in `<plugin data>/receipts/`. The full digest has a section "Stages without runtime check", the short view its count.

**"Completed" needs fresh final reviews.**
- A force run closes "completed" only when the whole-branch `pro-review` and `task-converge` reports are newer than the moment HEAD's tree appeared on the branch, and no tracked file outside the task directory has uncommitted edits. The journal's own edits do not count, so a repo that tracks its task directory closes too.
- That moment comes from the branch's reflog. A rebase that keeps the tree (`--force-rebase`, `-i` reword or fixup) does not make the reports stale; a fast-forward onto an older-dated commit or a `reset --hard` counts from when the branch moved. Commit dates and the receipts stand in only when there is no reflog.
- "Completed with blockers" needs each missing or stale final report named in an open blocker by a fixed marker: `[final: pro-review — not run]`, `[final: task-converge — stale]` (in a ru task only the state is in Russian, see `references/language.md`). Prose about the checker is not read. An honest line such as "whole-branch pro-review was not run" gets a message that quotes it and shows the marker to add; a finding blocker such as "B6 — pro-review found a critical, fix-loop exhausted" does not stand in for the review. A marker for the other report does not count. A marker whose reason holds a lift word ("skipped per user decision 2026-10-20", "closed by the token limit") reads as lifted, and the message says so.
- **Negated lift words no longer lift a blocker.** 0.17.0 read the Russian "not closed" and "not lifted", and "never closed by", as lifted, so a "completed" close went through with the blocker open. Now the close stops on it.

**Login and honest live checks.**
- **Login is asked up front.** The force interview (Step 0) runs an auth probe when some criterion is behind a login and puts "log in in the managed Chrome window at `<route>`" into the opening batch. A session that expires mid-run is a deferral, not a pause.
- **`[live: user-side]` must say why.** The honest form is `[live: user-side — <prerequisite>; <route> → <observed>]`; a bare tag on a new line or in a new report is rejected. The plan no longer pre-tags criteria `[live: user-side]`.
- **`scripts/verify-doctor.mjs`** answers whether the dev server on the port is this worktree's app (baseline routes, an app marker, the listener's `cwd`) with one `doctor:` line: `ok`, `wrong app`, `down`, `no dev url` (a config without a dev url: a static target), `no config` (no pipeline config here or in the main tree — pass `--url`), `error` (the doctor itself failed; it never ends without a line). It finds the config as the hooks do, so a linked worktree whose `.claude/` is excluded reads the main tree's. devtools-verify runs it before its first navigation, and frames-guard blocks a navigation that came first or after any result but `ok` / `no dev url`. Optional config keys `verify_routes:` and `app_marker:` in "Dev server". New devtools-verify reports carry `doctor:` and `auth:` lines.
- **`/pipeline-doctor` offers an opt-in persistent Chrome profile** per repo through `claude mcp add --scope local stage-pipeline-chrome …` (the version the plugin pins, `--userDataDir` under `~/.cache/stage-pipeline/chrome/`). It lives in `~/.claude.json` and is never committed. The plugin's server keeps running next to it; devtools-verify and the force auth probe take the `mcp__stage-pipeline-chrome__*` tools first, so the login is made and read in the persistent profile. A project's own `chrome-devtools` server (a tracked `.mcp.json` with `chrome-devtools-mcp@latest` and the shared default profile) is never used. The permission profile allows `mcp__stage-pipeline-chrome`.
- **The Chrome DevTools MCP has run with `--isolated` since `ed3688d` (2026-10-06), a change this file never listed.** Every session gets a throwaway profile, so sessions in several repos no longer fight over one profile, and a login does not survive the session. The opt-in profile above is how to keep one.

**Dismissals and decisions taken alone.**
- **The full digest lists every dismissal.** A new section "Dismissed as false" quotes, verbatim and with its checker, every `false` outcome on a critical, major or FAIL finding. The short view gives the count and how many are critical. A `false` written for a criterion that did not fail ("not a FAIL") is listed apart.
- **A `false` needs a proof of its own kind.** In new reports the hook rejects: "the fix is impossible", "can't be fixed", "unfixable", "the kit / backend owns it" or "the kit has no such slot" without a `file:line` in the kit, the contract or the tool (a task-code `file:line` is enough for "impossible" / "forced" / "unavoidable" when the clause is not about the kit or the backend); "by design" without a source; "not reproduced" without two attempts and the route (`not reproduced (2 attempts, /root-cause)` passes); "demoted to minor" as the reason; "this stage did not change it" without a base sha, diff range or `git` command; "a later stage owns it" proved by a plan line; the same report, an acceptance criterion or a force assumption as the only basis; "false for the data" from a sample; "not related to the task" with no diff. The finding then stands: a fix, a blocker `B<n>` or a user decision.
- **A dismissed critical goes through the fresh pass.** Its ledger line cites the fresh report written on `review_model` (`/stage-check`, Step 3.3), and the hook checks that the file exists and belongs to the same checker and stage (`pro-review-3.md` is confirmed by `pro-review-3-fresh*.md`).
- **Awaiting lines and assumptions carry evidence.** A new line in "Awaiting user confirmation" or under `Assumptions:` of a Force block (the bullets, or the text on the `Assumptions:` line itself) needs `Rollback: <cost>` and `Basis: <path:line | node-id | URL | a ticket quote | D<n> / A<n> / AC-<n> | guess>` (the Russian task has its own two words, see `references/language.md`). journal-gate rejects a line without them, and the digest lists the rows by rollback cost, expensive first.
- **"Not ready for PR" judges each outcome line by the severity of its own finding.** A weak or parked `false`, an unproven "pre-existing" or an unrecognised outcome on a critical, a major or a FAIL keeps the report not ready, and so does a critical dismissed without its fresh report. 0.17.0 counted the outcome lines, so `- M-1 — leaving it` next to `- m-1 — fixed: …` read as ready.

**The hooks stop firing on reads, CI gates can be skipped on the record, post-close commits are seen.** Four defects of the 2026-10-16 audit; on 2026-10-19 the first of them reproduced live, when a read-only `ls .claude/tasks/EN-1/checks` from another task's session returned EN-1's force-close demands.
- **journal-gate judges a Bash call by what it changed, not by what its text says.** It used to fire on any command that mentioned `STAGES` or `checks/`, reads included — about 37% of 156 firings in the audit. A PreToolUse run of the same hook now stamps the mtime and size of STAGES.md and `checks/*.md` of the current branch's tasks and of the tasks the command names by path, and the PostToolUse run acts only on the tasks where one of them changed during the call. `cat`, `ls`, `grep`, `sed -n` and `node run-digest.mjs` are silent; a command that rewrites the journal or a report gets the same demands as an edit. No stamp (a hook that did not run) — silent.
- **A CI gate can be skipped on the record.** `skip: <reason> <date>` in the gate's row of the "CI gates" table (or after an `- e2e:` / `- smoke:` line in Commands), or `skip: <gate> — <reason> <date>` in the run's Force block. A skip in the Force block covers a gate that cannot run here; a gate red on HEAD is still a blocker, to fix or to name in a blocker with "completed with blockers". The user's mark in the config row counts either way. A Force-block skip speaks only for the gate named in its own clause (`smoke failed, e2e skip: …` skips e2e alone), and a dash before a bare date (`skip: no staging — 2026-10-20`) is read as reason and date. The gate is listed once as skipped (`ci-gates.mjs`, the run digest) and the close accepts it; before, a gate that cannot run on the machine produced the same blocker message again and again (PLI-3474: 56–65 repeats). The reason and the date are both required; an unmarked gate blocks as before, and a green run beats any skip.
- **A ticket-titled commit after a force close is no longer taken for the task's own squash.** session-start dropped every commit with the ticket in its title from the "bypassed the journal" list. Now only its SHA or patch-id in the journal clears it; a PR squash with `(#17)` and a `Revert "…"` are still skipped.
- **One data directory for the hooks and for scripts run from Bash.** A script run from Bash finds the hooks' `stage-pipeline-<marketplace>` also when it is a cached older version of the install (a session that started before an update); the source tree of a directory marketplace is found since 0.16.2. A worktree or a `--plugin-dir` copy still gets `stage-pipeline-inline`, as that session's hooks do. Nothing is migrated: both directories are read, one is written.

**Task files are read bounded, and a file that cannot be read fails closed.**
- 0.17.0 read every task file whatever its size and wherever a link led: a committed `STAGES-ARCHIVE.md -> /dev/random` made every hook read until it was killed, and a config linked to a 1 GB file cost 1.5–2 GB and made session-start exit 1, and git-guard on every `git add` / `git commit`. Now STAGES.md, the archive and the reports are read only as regular files of at most 4 MB whose real path lies inside the task directory; a task root behind a symlink (`.claude/tasks → ~/.claude/team-tasks`) is fine. The configs and the `.git` pointers are read as regular files of at most 256 KB; a larger config is read up to its first 256 KB, and session-start names it (path, size, limit).
- A report or a STAGES.md that is there but cannot be read counts as open, never as empty. The force commit and the "completed" close are refused with a message that names the file and the limit; a task whose STAGES.md cannot be read refuses `git add` and `git commit` on its branch in either mode, and session-start says why. The short digest gets a line "Not ready for PR — these files cannot be read, so their rules did not run: …".

**The hooks no longer stall on long runs in a report.**
- The finding counts backtracked polynomially on a long run of spaces (since 0.14.0): a table row `| 🔴` padded with 250 spaces took 80 s. journal-gate went past its 5 s timeout at about 200 spaces and git-guard past its 15 s one at 250, so the force commit went through unchecked. A count line is now read flat (a run of spaces and asterisks is one character, at most 2 000 characters a line), and a count starts where its digit run starts; the "was FAIL" check reads flat too (1.3 s on 50 000 spaces before). 50 KB of any such input takes under 3 ms, and the counts of the 1 182 live reports on the author's machine are the same; a bold count such as `critical **2**` is now read as well.
- The cost per Bash call, measured on one machine (median of 20, the hooks of one event in parallel): outside a pipeline repo 51 ms (0.17.0: 55 ms); in a pipeline worktree with a current task 76 ms (56 ms) — the stamp before the call reads the task state. Before an Edit or Write of a task file journal-gate loads its rule modules and runs git only when the task has no snapshot yet: 43 ms for one Edit of STAGES.md, 40 ms for an Edit of any other file.

**On upgrade.** Nothing to rewrite. The snapshot of each task migrates once: the "Awaiting" and assumption lines and the reports already there are old and raise nothing, so a devtools-verify report written before the upgrade stays editable without a `doctor:` line. The snapshot also records the day and the Force runs already there and dated before that day; such a run keeps the 0.17.0 behaviour (no receipts, no fresh final reviews at the close, every ticket-titled commit after its close skipped). A run dated that day or later, or one whose date does not parse, gets the new rules, also when the edit that writes its heading is the first look: the snapshot is taken before an Edit or Write of a task file. Skips apply only to marks written after the upgrade. A task file over 4 MB is refused from the first hook call: fold such a STAGES.md with `archive-stages.mjs`, and move a pasted log out of a report.

## 0.17.0 — 2026-10-19

### Text for people: human-text, `/feature-doc`, and a PR description written by the same rules

AI-written text for people (a PR description, a status note, a doc on a feature) reads like AI text: even, over-explained, every point given the same weight. The rules against this now live in one place, and the pipeline uses them.

- **`/stage-pipeline:human-text` — a manual skill for text about a project.** A post to the team, an update for a manager, an intro for a newcomer: it collects the facts from the repo into a card, writes the draft by the rules, and sends the draft to the `human-text-check` agent (14 closed questions, a clean context, only the violations come back). The model never calls it by itself.
- **The source of human-text is its own repo, `maggi08/human-text`; stage-pipeline carries a pinned copy.** The copy (`skills/human-text/`, `agents/human-text-check.md`) is brought in by `node scripts/sync-human-text.mjs`, which records the source commit and the sha256 of every file in `plugins/stage-pipeline/human-text.lock.json`. `validate.mjs` fails when a vendored file differs from the lock, so a hand edit of the copy is caught.
- **`human-text` is also installable on its own**, without the pipeline: `claude plugin install human-text@magzhan` (a new entry in the marketplace).
- **`/stage-pipeline:feature-doc` — a manual doc on a finished feature.** It writes `docs/features/<feature>.md` for someone who has not seen the feature: why it exists, what it promises the user, how it works, where the code is. It reads the artifacts of stage-pipeline or OpenSpec (and the branch diff when there are none), writes by the human-text rules and checks the text with the same agent. It is not part of the pipeline: no stage, hook or force run calls it.
- **`/task-wrapup` writes `PR.md` by the human-text rules** and runs the draft through `human-text-check` before it hands it over; a finding that is fixed is fixed in the text; a rejected finding is listed with the reason, and a draft that was checked by hand is marked as such.
- **The force run summary uses the same rules** for the three lines the model writes itself: the heading, `Not done:` and `Next:`. The short view and `RUN-DIGEST.md` from 0.16.2 are unchanged.
- **For whoever edits the plugin:** a change to the human-text skill, rules or agent goes into the human-text repo first, then `node scripts/sync-human-text.mjs` brings it here. Editing the vendored copy by hand fails `validate.mjs`.

Nothing to do on upgrade. If `feature-docs@mycar` is installed, it keeps working; `/stage-pipeline:feature-doc` does the same job and both are called only by hand, so pick one per repository.

## 0.16.2 — 2026-10-19

### The run summary is short; the full list goes to a file

On a long task the summary at the end of a force run ran to 150 lines, and what needed an answer was lost in the checkers' mechanics ("screenshots were not taken"). It now comes in two views, and the script, not the model, decides what goes where.

- **The short view goes into the chat.** Blockers, red CI gates and findings without an outcome come whole. Everything else is a number: the criteria not closed by a check (`⏳`, `[live:`, `[blocked`) by stage, the checkers' "could not verify", minor without an outcome; "accepted on my own" is a number and the first three. A category with nothing in it is folded into one "None: …" line (the blockers keep their own header with "none"), a category with something in it never disappears. One more line appears only when a report of the run has a critical/major finding or a FAIL without an allowed outcome in its "Findings outcome" (a finding closed by a "fixed: …" line no longer counts, whatever the verdict in the head says): "Not ready for PR — …" with the report names. The last line is the path to the full digest. The summary template in `/stage-force` ("Output") is rewritten for it: the short view is pasted whole, without retelling or picking — the reason is the same as before (a summary once reduced everything to "kk/en texts and minor deviations", and two defects lay under that line).
- **The full view is `<task_dir>/<TICKET>/RUN-DIGEST.md`.** Every line of every category, plus the checkers' verdicts by report; the date of the run is in the header. One file per task, overwritten when a run closes, outside `checks/` — so no hook or script takes it for a checker report. On "more" or "what about X" the model opens that section from the file instead of repeating the whole digest.
- **journal-gate puts the short view and the path into the context** when a force block closes, and writes the file.
- **Only the freshest run is summarised.** `lastForceBlock` takes the block with the latest date in its heading, not the last heading in the file: a journal that keeps new blocks on top used to report the blockers of its oldest run. Equal dates go by the ordinal in the heading ("(2)", `2026-10-12b`, "second run"), then by the direction the file keeps its blocks in. A run closed before the plugin first looked at the task is not checked after the fact: its CI gates are not re-run against today's HEAD and its summary is not shown late. Reports and journal lines count from the date of that run (and after the task snapshot), except "Awaiting confirmation": that list is open until the user confirms, so the date does not cut it. If an earlier run of the same day falls inside, the digest says so in a line.
- **Blockers written on the `Blockers:` line count.** `Blockers: B1 — … B7 — …` was invisible to the parser; each item is now its own blocker, and a lifted one is judged by its own text; a common mark lifts them all only as "both/all lifted" (the Russian plural forms too) or, without the quantifier, at the head of the field before the first `B<n>`.
- **`RUN-DIGEST.md` is never written through a symlink.** The file is written to a temp file and renamed; if `RUN-DIGEST.md` or the task directory is a symlink, or the task directory lies outside the `task_path` directory of the config (a `task_path` outside the repo, or `.claude/tasks` as a symlink to it, is fine), nothing is written and the short view says "Full digest not written: …". A "not all closed" inside a blocker no longer lifts the whole `Blockers:` line: the common mark counts only before the first `B<n>` or as the closing phrase ("both lifted 2026-10-14"), and a negation of the group ("not all", the Russian forms too) takes it back.
- **CI gates in the digest are the task's repo's**, not those of the repo the script was started from.
- **Scripts run from Bash use the hooks' data directory.** Without `CLAUDE_PLUGIN_DATA` they used `~/.claude/plugins/data/stage-pipeline`, a different directory from the hooks' `stage-pipeline-<marketplace>`, so snapshots and gate runs never met (`run-check` from Bash, then "ran on another tree" in the hook). The script now finds the hooks' directory and still reads the old one, so nothing recorded earlier is lost. The name is taken from where the script itself lies: the `installPath` in `~/.claude/plugins/installed_plugins.json` that contains it gives `stage-pipeline-<marketplace>`, a marketplace connected as a directory (its `source.path` / `installLocation` in `known_marketplaces.json` holds the script, while `installPath` points into the cache) gives its own `stage-pipeline-<marketplace>`; a script outside both (a `--plugin-dir` session) gives `stage-pipeline-inline`, as that session's hooks do. `run-digest.mjs` from Bash and from the hook give the same text. `scripts/eval.mjs` runs with a data directory of its own. A `CLAUDE_PLUGIN_DATA` with a trailing slash works too.

Nothing to do on upgrade. To go back to the long single list, `node scripts/run-digest.mjs <task_dir>/<TICKET> --full`.

## 0.16.1 — 2026-10-19

### The journal gates stay fast on Node 22

Two patterns of the journal gates took seconds on a long run of whitespace under Node 22: the caveat check of a `✅` criterion (about a minute on 50 000 newlines) and the closing word of a Force run heading (about 7 s on 50 000 tabs). Under Node 24 both were fast. Both now take about a millisecond, and what they match has not changed.

Nothing to do on upgrade.

## 0.16.0 — 2026-10-17

### The plugin is in English, tasks keep their own language

Skills, agents, references, hook messages, READMEs, the rollout guide, the cheatsheet and the deck are now in English.
The language of the work itself belongs to the task, not to the plugin.

- **The task language is a line in the STAGES.md header:** `Language: en` or `Language: ru`. Only these two are supported.
  - A new task gets it in this order: an explicit request ("make the task in English") > `language:` in `pipeline.config.md` > the language of the message that started the task. Once the line is written, later messages in another language do not change it.
  - Every file of the task directory is in that language: STAGES.md and its archive, `checks/` reports, FEATURE-MAP, TEST-PLAN, specs, the run summary. The orchestrator passes the language to subagents in the prompt.
  - "Translate the task to English" changes the line and translates STAGES.md as a whole; the old reports in `checks/` stay as they are. "Make this file in Russian" changes only that file.
  - Chat stays in the language of the user. Commits and PR descriptions follow the language of the repo's history, or the request. Hook messages are always English: the model reads them and retells them in your language.
  - The rule and the table of service markers are in `references/language.md`.
- **Old Russian tasks are read and run as they are.** The parsers read Russian and English markers (`scripts/markers.mjs`), and the journal gates understand English phrasing next to the Russian one. A task without the `Language:` line gets its language from the headings; nothing is added to it.
- **journal-gate returns a new `checks/` report that is explicitly written in a language other than the task language.** It measures the share of Cyrillic in the prose of the report; code, paths, quotes and ids do not count. A short report (under 40 words of prose) is not judged, and reports that already existed are not checked.
- **Russian phrases still call the skills.** Skill descriptions are English with a short tail of Russian trigger phrases, and the routing eval keeps the Russian phrases and has an English one for every skill.
- **The Russian "none" in `kit_overrides:` now really switches the scan off.** That form never matched; now `off`, `false`, `no`, the Russian "none" and `disabled` all work.
- **Checker report templates follow one contract** (`references/checker-report.md`): the figma-compare, proto-compare, dead-code, deps-audit, i18n-sweep and ds-parity templates got the `Findings: …` summary line and the "Could not verify" section. devtools-verify got a template of its own.
- **Stricter gates for older tasks.** These change the behavior of the journal and Force-run hooks for tasks that already exist:
  - Lifting a blocker with "user decision" or "user answer" (and the Russian forms of both) now needs a date or a quotation of the answer next to it.
  - A finding outcome in the future tense or with a negation ("will be fixed", "not fixed") is no longer counted as fixed.
  - A Force run heading whose date is neither ISO (`YYYY-MM-DD`) nor day.month.year now needs a `Confirmed:` line, like a heading with a readable date.
  - A PASS line needs its evidence within 300 characters of the criterion id.
  - The gates are faster on long files: the cubic-time regex that looked for `Confirmed:` is gone.
- CI: `validate.mjs` checks that every "/skill, Step N" reference leads to an existing step or section, and fails on Cyrillic outside the allowlist (`scripts/cyrillic-allowlist.json`) with the path and the line.

**What to do on upgrade:** nothing. If you want a default language for new tasks, add `language: ru` or `language: en` to `pipeline.config.md`.

## 0.15.2 — 2026-10-16

### devtools-verify finds the plugin's chrome-devtools

Claude Code exposes the tools of servers from the plugin's `.mcp.json` with a prefix: `mcp__plugin_stage-pipeline_chrome-devtools__*`. devtools-verify and pipeline-doctor looked for `mcp__chrome-devtools__*`, so they could not find the plugin's server, and the check fell into a skip "MCP not connected".

- **devtools-verify** (skill and agent) loads the tools by the name with the plugin prefix. A developer with their own `chrome-devtools` server keeps the old `mcp__chrome-devtools__*`. To reconnect — `/mcp reconnect plugin:stage-pipeline:chrome-devtools`.
- **`/pipeline-doctor`** checks `mcp__plugin_stage-pipeline_chrome-devtools__list_pages` (or `mcp__chrome-devtools__list_pages` for your own server).

Nothing to do by hand on upgrade.

## 0.15.1 — 2026-10-05

### Force starts right after the interview answers

After the answers to the batch, the run showed a summary and waited for a separate "yes" — a second stop where the user had already said everything. Now the answers to the batch are the start:

- **`/stage-force`, Step 0.** What used to go into the confirmation moves into the batch itself: files to be deleted — by name in the question about boundaries; an ambiguous free-form answer or a narrowing of scope against the ticket — straight away as a clarifying interview question. An unambiguous free-form answer is echoed back in the start message, without a question.
- **agent-guard** still does not let `stage-implement` start without a `Confirmed:` line in the "Force run" block, but the orchestrator writes it itself — `Confirmed: <date> — interview answers` — and the rejection no longer tells it to ask for a "yes".

## 0.15.0 — 2026-10-05

### An error is not built into the plan, the look comes from the kit and neighbors, CI gates join the final checks

The second half of the review of the same three tasks. A checker honestly checks what the criterion says, so an error built into the plan passes every check:

- **"Like X" without X.** The decision "like the expert" (for the expert, "Save" is active even without a status change) became "as it is now in the drawer" when the stage was opened — the form could not be saved without changing the status. Another criterion fixed the defect as the norm ("with an incomplete form, saving is stopped") and passed every checker.
- **The look from the prototype, not from the kit and neighboring sections.** The criteria required "uppercase 11px extrabold" and "buttons 12/700". The prototype matched the code, the comparison gave PASS, and "too bold", "different buttons", "another table" were returned by the user in three waves of fixes.
- **Removed UI without parity.** A removed section took six functions with it; the parity reviewer brought them back. On one screen — three dictionaries of statuses.
- **Project gates outside the pipeline.** The smoke test from the "CI gates" table of the config was not in the final checks and failed only on the PR. The task's fix went to dev under someone else's ticket, the evening commits bypassed the journal.

What changed:

- **Plan and criteria** (`/stage-plan`, Step 3; `/stage-kickoff` — the criteria gate is now eight questions).
  - "Like X", "as it is now", "as it was" carries the `path:line` of the sample. A new criterion or decision line without a path is returned by journal-gate.
  - An action with conditions (saving, sending, changing status) — a table "state × action → what goes to the server, what the user sees". In force it is shown in full in the interview.
  - A stage that removes or replaces UI gets a parity table "was → where it is now / removed by decision", the rows are criteria `AC-N.P*`. A force commit that removes a component whose name is not in the table is rejected by git-guard. task-converge checks the parity rows and catches different labels of one status on a screen.
- **The look — from the kit and neighboring sections.** A UI stage gets a "Visual reference" line — a neighboring section of the same app. For a prototype, by default the structure, texts and behavior are taken from it, while typography, buttons, tables and spacing come from the kit and the reference; "as in the prototype" — only by user decision. In Figma projects the truth is in the mockup, but a kit override is still a finding.
  - `scripts/kit-override-scan.mjs` writes a `kit-overrides` report at every UI stage: every file with `font-bold`, `uppercase`, `text-[…]`, `rounded-[…]`, `max-w-[…]`, `!important`, kit variables — major, with a "Findings outcome". A force commit with such overrides and no report is rejected by git-guard. On the commits of that task the scan names exactly what was redone later, including the forced `--button-font-weight: 700`.
  - devtools-verify compares the new section with the reference one by the script `skills/devtools-verify/references/style-probe.js`: font, size, weight, case, tracking, height of buttons and table headers. journal-gate requires `style-diff` lines for a stage with a "Visual reference".
  - proto-spec and proto-compare take the look from the kit and the reference; code that matches the prototype but not the kit is major.
- **CI gates.** The "## CI gates" table of the config or `e2e`/`smoke` lines in Commands make a final check `ci-gates` (`scripts/ci-gates.mjs --run`). `run-check.mjs` records the result by the commit tree. A Force block is not closed as "completed" until every gate is green on the current HEAD; a gate that does not run locally is a blocker and "completed with blockers". The gates go into the run summary. `/pipeline-doctor` compares the gates with the CI files and proposes a table; the plugin does not run commands from CI files itself.
- **Work outside the journal.** session-start recognizes a commit by its content (patch-id), not only by SHA and title, looks at all the task's branches (from the header and with the ticket in the name; those merged by squash are skipped) and at the integration branch in the first 14 days after closing — your commits in task files under another ticket. On live repos this is exactly one task's fix under someone else's ticket and an edit of a card after another task's closing; a commit rebuilt without a signature is no longer a false alarm.

### ⚠ What to do on upgrade

- Nothing in old tasks: the rules look at new journal lines, new reports and new run closings.
- In a project with gates in CI — `/pipeline-doctor`: if smoke or e2e run on a PR and are not in the config, it proposes a "## CI gates" table. Without it the gate rule stays silent.
- In the kit's own repo — the line `- kit_overrides: off` in `pipeline.config.md`; a kit directory inside an app goes as a path in `ui_lib`, the scan does not touch it.

## 0.14.0 — 2026-10-05

### A checker finding cannot be deferred, the unverified is visible in the summary, the runtime checker looks at its own frames

Three tasks in three repos were reviewed: what the user fixed after "done" and at which link it got through. The code the maker writes is the smaller part of the losses. The main points:

- **The finding was not fixed but deferred.** The checker found a defect, and the orchestrator wrote "leaving it", "accepted as a compromise", "to Awaiting user confirmation", "question for the designer". In one task 5 of the 8 defects found by the user passed this way, in another 11 of the 12 deferred findings later had to be fixed. 0.13 made it worse: the rule "decide the reversible yourself" began to apply to findings too.
- **The unverified was counted as verified.** "No data on the stand", "[live: user-side]" (46 times in one task), "✅ (dark theme not captured)", a "could not verify" that was never carried anywhere. The final message chose what to show, and defects lay under "minor deviations".
- **The runtime checker measured the wrong thing and did not look at the frames.** A clipped badge — the only real defect of one task — was on a frame nobody opened: 12 frames captured, 2 opened. A country name in three lines stuck out of the card in the checker's own screenshots. The user took the focus ring from a synthetic click for an extra blue border.

What changed:

- **Findings outcome** (`references/checker-report.md`).
  - A checker report starts with the line `Findings: critical N · major N · minor N`. A FAIL on a criterion is also a finding.
  - After the fix-loop the orchestrator appends `## Findings outcome` to the report: for every critical/major finding and FAIL — "fixed", "false" with evidence, or a blocker `B<n>` (in the normal mode — a user decision). "Leaving it", "to Awaiting user confirmation", "not fixing", "long-standing" without a check on the base do not count as an outcome.
  - journal-gate returns such outcomes at once. git-guard does not let a force commit of a stage with findings without an outcome through. A force block cannot be closed as "completed" with open blockers or findings without an outcome.
  - In `/stage-force` a checker finding is not a fork: it is fixed, and if that fails — it is a blocker. "Decide yourself" — only for product decisions without a defect.
- **The unverified.**
  - journal-gate returns ✅ with a caveat ("not captured", "code only", "partly") and "not verified, no data" without an attempt to put the state in place.
  - `scripts/run-digest.mjs` assembles the run summary from the journal and reports: blockers, findings without an outcome, everything unverified, minor without an outcome, "accepted on its own". A hook puts it into the context when a force block is closed, and it goes into the final message in full.
- **devtools-verify.**
  - Geometry of new nodes at every width by a script (`skills/devtools-verify/references/geometry-probe.js`): overflow, text in 3+ lines, zero gap to the container edge, clipping by the window, current focus. The report has a line `geometry <width>: …`.
  - Every new menu and modal is opened by the checker with a real click and captured open, with focus removed before the frame. In the fallback — `page.click`, not `el.click()`.
  - "No data" is not a reason: the state is put in place by a stub, a fixture or an intercept for reading only, with no writes to the stand.
  - The **frames-guard** hook (SubagentStop) does not let devtools-verify finish until it has opened every frame it captured. On live transcripts of one repo, 12 runs out of 14 ended with unviewed frames.
- **The other checkers** write the summary by the same contract. For ds-parity a self-made copy of a kit component and an override of its style are major.

### ⚠ What to do on upgrade

- Nothing in projects and old tasks. A task the plugin has already seen remembers the current journal lines and the moment at the new version's first look. An outcome is required only for reports written after that moment. 0.12 violations that appeared earlier and were not fixed still remind you of themselves.
- `node scripts/journal-check.mjs <task> --ledger` shows how many findings in an old task are left without an outcome.
- Reports get a little longer (summary, outcome, `geometry` lines), and devtools-verify a little slower: it opens every frame of its own.

## 0.13.0 — 2026-10-03

### Force does not stop in the middle

A review of two live force runs of one repo showed where the pauses come from.

- **The run of 2026-10-03.** After the start there was not a single question, but the run stood twice, for 22 and 37 minutes. Subagents shut down the servers they had started with `pkill -f …`, but `Bash(pkill *)` is in `ask` of the permissions profile, and ask beats allow even in auto mode. The whole run waited until the user came back and pressed "yes".
- **The run of 2026-09-29.** Two questions in the middle of the run:
  - whether to delete files, although deletion was a criterion of the agreed plan: the auto mode classifier rejected `git rm` from a subagent, and the orchestrator turned the rejection into a question;
  - whether to open the needed file in Figma desktop: the environment was checked not at the start but at a stage.

Now after the run is confirmed there are no questions at all.

- **`/stage-force`, Step 2.** Every fork has two outcomes:
  - the reversible one the agent decides itself and records in "⚠ Awaiting user confirmation" with the price of rollback;
  - what cannot be decided for the user becomes a **blocker**. This is an irreversible fork, a conflict of sources, missing access, an exhausted fix-loop with a critical, a red build, a missing stage, a permission rejection. A blocker is written as a line `B<n>` in `Blockers:` of the Force run block, the blocked criteria are marked `[blocked: B<n>]`, and everything that does not depend on the blocker is finished and committed.

  The run ends early only if nothing unblocked is left. In the summary the blockers come first, with a recommendation. A block with open blockers is closed as "completed with blockers". A new `/stage-force` starts the interview with answers to the blockers.
- **The interview** got a category "Environment and access": the file in Figma, the logged-in profile, writing to the stand, the backend contract, ports and other people's dev servers are checked at the start. The confirmation message names, by name, the files the plan deletes.
- **The force-guard hook.** Before a Bash command in a force run it rejects at once, with an explanation, what would stop at a confirmation:
  - `pkill`/`killall`;
  - subcommands under `ask` in `~/.claude/settings.json` and project settings.

  The agent shuts down its own process by PID and records the rest as a blocker. Outside force the hook is silent.
- **Processes.** `stage-implement` and `devtools-verify` shut down what they started themselves, and only by PID (`… & echo $!` → `kill <PID>`). They do not touch the user's server. A permission rejection in `stage-implement` is returned as a blocker with the exact command, and a fork — as options with a recommendation, without stopping the stage.

### ⚠ What to do on upgrade

- Nothing in projects and old tasks. A running force run picks up the hook after Claude Code is restarted.
- `Bash(pkill *)` can stay in `ask`: in force it will not get that far, and in the normal mode the question is a normal part of the work.

## 0.12.1 — 2026-10-03

### `/task-wrapup` and `/pipeline-init` — manual only

Both skills are marked `disable-model-invocation: true`. The model does not call them itself, and their descriptions no longer
sit in the context of every session. They start only by command.

- **`/task-wrapup`.** A PR description is needed not for every task, but force wrote it at the end of every run.
  Now after the final checks force ends with a summary with the line "The description — /task-wrapup, if
  needed". The `wrapup` item is removed from the "Final checks" template in `/stage-plan`. In old STAGES.md
  force skips this line.
- **`/pipeline-init`.** It writes `pipeline.config.md` and edits the user-scope `~/.claude/settings.json`.
  Such a thing must not start in the middle of a task because of the phrase "set up the pipeline".

### ⚠ What to do on upgrade

- Nothing in projects and old tasks.
- The phrase "write the PR description" no longer starts the skill. If you need a description — type `/task-wrapup`.

## 0.12.0 — 2026-10-02

A review of seven live force runs on 0.11 in four repos:
about 53 losses, and almost none at the step where code is written. The maker on sonnet most often names itself
what it did not do, and of its six false "done" five were caught by checkers. The losses happened around it: in the plan and interview,
at checkers that did not run or closed a criterion by reading the code, and at the orchestrator, which
forgot the rules written only as text. The final whole-branch review went to sonnet 5 times out of 14, the confirmation
of a run in one task was skipped three times, "✅ pro-review by code" stands on 24 runtime criteria of one task,
and two of them the user later found broken. The rules that already lived in hooks (floor-guard, git-guard)
worked. So 0.12 moves the next batch of rules from text into hooks.

### ⚠ What to do on upgrade

- Nothing in projects and old tasks. The new journal checks look only at lines that did not exist
  when the plugin first saw the task. Force blocks opened before 2026-10-03 do not require confirmation lines.
- A new force run: before the first stage the agent asks one confirmation and writes it into the block as a line
  `Confirmed: <date> — <answer>`. Without it `stage-implement` will not start.
- If you commit from under an agent in a repo with the pipeline — the `Co-Authored-By` and "Generated with …" signatures in the message
  are now rejected by a hook (the rule from `/stage-check`, Step 4.4, used to be held by text only).

### Journal: a criterion is closed by the checker in its tag

- **The journal-gate hook** (after an edit of STAGES.md or of a report in `checks/`) returns to the agent in the same turn:
  - a criterion with `[verify: devtools-verify|figma-compare|proto-compare]` is closed ✅, but the result names another
    verifier or none. Honest forms pass: `✅ devtools-verify (…)`, a smoke run, "verified live"
    for runtime, `⏳ devtools-verify`, `[live: user-side]`, "by user decision";
  - the result names a checker, but there is no report from it in `checks/`;
  - a design checker is skipped for a browser reason ("staging does not accept the token", "MCP-Chrome is busy") — the
    code ↔ mockup comparison is static;
  - PASS in a report without a measurement ("4.5 PASS"): a summary at the top of the report is not a violation if the criterion has details below.
- The task snapshot is in the plugin data directory (`CLAUDE_PLUGIN_DATA`), made by session-start. A violation
  that appeared after the snapshot reminds you of itself on every journal edit until it is fixed.
- `scripts/journal-check.mjs <task_dir>/<TICKET>` — the same rules over the whole task, including the archive. On the live
  58 tasks: 38 criteria and 5 reports, all real violations (24 of them from one task).
- `/stage-check`: proto-compare — a row in the table of checkers (before, the substitution was described only in the README, and in one
  task the design checker never ran); a design checker skip — only logic-only or no design source, by the fact of the diff,
  not in advance in the plan.

### Subagent launch: the review model and run confirmation

- **The agent-guard hook:**
  - a whole-branch `pro-review` without `model` equal to `review_model` from the config (`opus` by default) is rejected.
    The model was passed as a parameter and got lost: the first review of a run went to opus, the review of a neighboring branch or
    after a catch-up — to sonnet from the agent's frontmatter. On the history the hook would have stopped exactly these 5 calls;
  - `stage-implement` in a force run does not start until the block has a `Confirmed:` line.
- `/stage-force`, Step 0: in the confirmation message every free-form answer — as an echo "understood "…" as …", a narrowing of scope
  against the ticket — with a quote from the ticket. Without the echo free-form answers became the narrowest option: "return it to the
  webview" → "do not touch master", "the current branch" → a branch from release instead of dev.

### Commits: signature, second repo, work after force

- **git-guard** rejects a commit with a service signature on any branch of a repo with the pipeline — in the command text, heredoc
  or `-F` file. The skill's rule lost to the system instruction about attribution: three manual rebuilds of branches in two
  tasks, the last one left a hotfix branch on the dev base instead of master.
- **A task across two repos:** STAGES.md lies in the task directory of one repo, and the hooks of the second did not see it — the agent's commits
  in the webview went past the normal mode and floor-guard. Now session-start keeps a registry of task directories, and a task
  from a neighboring repo counts as its own when a ticket like `ABC-12` is in the branch name and STAGES.md names the repo
  by name. A single line `Branch: master` of someone else's task is not enough for that.
- **session-start** after a closed force names the branch commits that are in neither STAGES.md nor PR.md. The base is
  the nearest integration branch, PR merge and squash commits do not count. `/stage-force`, "Exit": an edit after
  "completed" is a catch-up stage, not "I'll quickly fix it".

## 0.11.0 — 2026-09-24

A revision of 0.9–0.10 on live tasks: hooks and state scripts were run over ten repos and 90 STAGES.md.
It turned out that they were written for a "correct" STAGES.md, but live files are built differently: in three repos the hooks
were silent, in one they blocked all commits because of an abandoned task, and parallel tasks got in each other's way.
Hence the release rule: the plugin reads configs and STAGES.md as they are, and looks only at the task
of the current branch. And Context7 is removed from the plugin: library APIs are checked against the installed package.

### ⚠ What to do on upgrade

- Change nothing in projects and old tasks: the forms that used to break hooks are now understood as they are.
- Force runs before 0.11 were closed not by the block heading but by the status line ("force run … completed") — such runs
  the hook counts as closed itself. A finished run that has neither, on a branch where you still work, close
  with a mark `— completed <date>` in the heading `## Force run <date>` — otherwise the agent commits on its own there.
- On a machine with RAM ≤ 16 GB the heavy checks of all projects run one after another (`run-check.mjs --mode` shows the mode);
  if you do not need that — `- resources: normal` in `pipeline.config.local.md`. `lint_files`/`test_related` in the project config are
  optional: without them the whole project runs at a stage, but once, not after every edit.
- `CONTEXT7_API_KEY` is no longer needed — the line can be removed from the shell profile. The permission
  `mcp__plugin_stage-pipeline_context7` will be shown by `node "$PERMS" --check` as outdated, the entry
  `plugin:stage-pipeline:context7` in `~/.claude/mcp-needs-auth-cache.json` is harmless.
- `/pipeline-doctor` now checks `main_branch` against where branches are actually merged. If features go into `dev`
  and the config says `main`, the whole-branch review and `floor-guard --base` will pick up other people's merged PRs — fix one
  line when the next task starts in this repo.

### Heavy checks — by the stage diff, one at a time per machine

`lint`, `type_check`, `test` and `build` from the config run over the whole repo, and they ran after edits, in implement,
again in `/stage-check`, in every round of the fix-loop — and in parallel with the dev server and the browser. On a weak
machine and with 3–4 parallel projects a stage hit the CPU and swap.

- **`scripts/run-check.mjs -- <command>`:**
  - `{files}` / `{files:ts+vue}` — the changed and new files of the stage; if there are none, the command does not run;
  - the `low` mode (RAM ≤ 16 GB or `resources: low` in the local config) — runs of all the machine's projects go
    one after another through a shared lock and with `nice`;
  - git commands do not run through the wrapper: a hook would not see them there.
- **The rule — in one place** (`references/heavy-checks.md`):
  - during edits — nothing;
  - at the end of implement and of every fix-loop iteration — `lint_files` and `test_related` by the diff, `type_check`
    once for the whole project (errors are born in other people's files too), `build` — only if the stage touched the manifest or
    the build config;
  - `/stage-check` does not repeat the run if the tree has not changed;
  - everything in full — a new item `full-checks` of the final checks.
- **The dev server in `low`** is started only for the time of devtools-verify: first the heavy checks and the static
  checkers, then the server. Only your own is shut down, a background one, not `pkill`.
- `/pipeline-init` finds `lint_files`/`test_related` (eslint/biome/ruff, vitest related/jest --findRelatedTests),
  `/pipeline-doctor` shows the machine mode. In root-cause the red test runs as a single file, not the whole `test`.
- A stage is "committable" when type_check and the diff checks converge; `build` is no longer required at every stage.

### Context7 removed — library APIs from the installed package

Context7 from 0.8.0 required a key or OAuth from every developer, silently switched itself off without it (Claude Code
caches the server as needs-auth) — and on the author's machine it never worked, and the pipeline did not notice.
Besides, it gave documentation of "about this version", while the exact version lies in the repo.

- `docs-lookup` answers from the installed package of the version in the lockfile: types (`.d.ts` — signatures, options,
  `@deprecated`; an export not in the types is not in the version), the package's `CHANGELOG.md`/`README.md` (breaking changes, migrations),
  the source (behavior). If that is not enough — the official documentation of this version through WebFetch. Package not installed
  and no network — "not verified" in three lines, with no claims from memory. Offline, without a key.
- `deps-audit`: deprecated and the successor — `npm view <pkg>@<version> deprecated` and `time`, the API — from the package types.
- `pro-review`, `/root-cause`, `stage-implement`, `/stage-kickoff` — the same rule "check against the installed version,
  not against memory", another source. Removed from `.mcp.json`, `/pipeline-doctor`, `/pipeline-init`, ROLLOUT and README;
  from the machine now only `npm view` and WebFetch of docs on allowed domains go out.
- eval: `docs-lookup-version-mismatch` goes against a `node_modules` stub (react-router-dom@6.22.3: types and CHANGELOG
  v6), `docs-lookup-no-context7` → `docs-lookup-not-installed`; the harness skips a case if it asks for an MCP server
  that is not in the plugin.

### Hooks look only at the current branch's task

- **Before:** any repo task with `[status: in-progress]` rejected `git add`/`git commit` across the whole repo and on any
  branch. The "Force run" block of any task allowed auto-commit to everyone. On live repos: a task abandoned a month and a half
  ago blocked commits, and a merged force task lifted the ban for neighboring ones.
- **Now:** a task is bound to a branch. First the ``Branch: `<branch>` `` in the STAGES.md header is looked at: `origin/…`,
  SHAs and tails like "branched from `dev`" / "→ PR into …" do not count, but an explicit `Branch: master` in a repo without a PR flow does.
  Without this line — the ticket in the branch name.
- **The stage status does not matter:** the task branch is guarded as a whole. Before, the hook fired only on `[status: in-progress]`,
  which no skill sets, and `/stage-check` closes a stage in STAGES.md before it prepares the commit — exactly the stage commit
  slipped past the hook: in the normal mode the agent committed itself, in force — without floor-guard.
- **floor-guard on a force commit — by what will go into the commit:** the index, paths from the `git add` of the same command
  (taking `cd` into account), all tracked files with `-a`/`-u`, the whole tree — only with `git add -A` without paths. Before, everything
  untracked was looked at: a saved PR page with minified JS in the repo root rejected any force commit,
  and the hook told you to fix it as a fix-loop finding.
- A STAGES.md that has not changed for 21 days is not seen by the hook. You came back to the task — the first kickoff or check updates the file.
- A worktree without `.claude/` takes the config from the main tree.
- `cd ../kit && git commit` and `git -C ../kit commit` are checked against the state of the repo the commit goes to.
- The "Force run" block is closed by the word "completed" in the heading, `/stage-force` does this on exit.
- The command is parsed by a lexer:
  - `grep "git add"`, a heredoc and a commit message with the words "git commit" are no longer rejected;
  - `git -c k=v commit` and `git --no-pager commit` no longer bypass the check.
- `task_path` is understood in backticks, with `~` and with the placeholder `<TICKET>/`. The statuses `in-progress — …` and
  `in progress` are recognized.
- session-start shows the current branch's task first and up to two recently touched. It reminds about collapsing
  only when archiving will really shrink the file: before, the hook and the archiver measured in different units, and the reminder
  never went out.
- A floor-guard that crashed or did not finish in time is no longer read as "violations": the commit passes,
  the user sees a warning.

### floor-guard — no dead ends in force

On branches of live repos — up to 25 false violations per repo. In force some of them would have blocked a commit,
and there was nowhere to justify an exception (for example, in JSON).

- A test is determined by the file name, not by a `test/` segment in the path: a domain module "tests" was read as deleted tests.
- A deleted test is not a violation if the code under test was deleted with it or the test was moved.
- A removed assert counts as moved only if the same line appeared in another test file of the diff: a test
  split across two files does not make noise, while a plainly removed assert is visible even in a large branch.
- `.catch(() => null | undefined)` is not a stub. An empty catch and a type cast in tests and mocks are not a violation.
- `# noqa` and `# type: ignore` count as suppression only if the repo has a Python linter or type checker.
  With a reason (`# noqa: BLE001 — reason`) — a justified exception.
- Coverage thresholds are looked for only as keys in test runner configs, the baseline — only in the pipeline config.
  Dependency versions in `package.json` are no longer "thresholds".
- Secret placeholders (`…EXAMPLE`, `XXXX`, `0000`) do not count as a secret; `model.fit()` is not a test focus.
- What used to be silently skipped:
  - a path with a space — the rules were not applied;
  - `diff.mnemonicPrefix`, `diff.noprefix`, `diff.renames` in the developer's git config broke paths;
  - a new `floor-ok-file:` in a production file silenced the whole file. Now the marker works in tests and fixtures
    or if it was in the file before the diff.
- A crash on a nested repo, a submodule, a symlink to a directory or on a diff over 64 MB — now exit code 2, not 1.
- `--pathspec-from-stdin` — only the passed paths (this is how the hook calls it). Without it, violations in untracked files
  are marked "not in git": a file the stage did not create is a line in the summary, not a fix-loop finding.
- `scripts/floor-guard-test.mjs` — 32 cases, 15 of them forms from live repos. The previous version fails 12.

### archive-stages and retro — by live files

- **Archiving checked on copies of 90 STAGES.md:** not a single line lost, a repeated run changes
  nothing. Compression: 273 → 97 KB, 188 → 92 KB, 174 → 86 KB.
- **The unclosed stays in STAGES.md.** 0.10 carried a closed stage's unclosed items to the archive together with it:
  on live tasks that is 322 lines of `- [ ]`, `⏳` and `[live: …]` that kickoff then does not see. Now they all stay.
- Dates `DD.MM.YYYY` are understood. Before, in a journal with such dates the freshest entries went to the archive and the old ones stayed.
- A journal heading with a tail (`## Journal (newest first)`) is found.
- `###` subheadings in the journal stay in place; a group from which all entries moved out moves out with its text.
- In a collapsed stage `Decisions:`, `Commit`, `- [x] commit:`, unclosed `- [ ]`, `[live: …]` and `⏳` stay.
- Stages inside the "Force run" and the "Journal" are not touched. "CANCELLED" is a closed status. The size is counted in bytes.
- **`metrics:` is written to the journal, and `retro.mjs` looked for it in the stage block** — of N stages one was counted.
  - The line now has `stage=N`; for old entries the stage is taken from the journal entry itself.
  - `diff=+A/-R`: size buckets — by added lines.
  - `diff=—` no longer crashes the script; `### Stage 2.1` is a separate stage.
  - Reports with old names (`deps-`, `i18n-`, `converge-`) are counted.
- `scripts/hooks-test.mjs` — 82 checks of hooks, commit scope, header parsing, archiving and retro, run in CI.
  Before, there was not a single test for these scripts, and almost all the defects found sat exactly in them.

### Texts — shorter and without contradictions

- **The "Excuses" tables are removed** from stage-check, stage-force and stage-implement: the rows repeated the rules of the same
  files. The only new rule — "severity is set by the checker; an exhausted fix-loop with a critical is an escalation" —
  was moved to stage-check, Step 3. Size: stage-check 30.1 → 29.5 KB, stage-force 20.9 → 19.6 KB,
  stage-implement 6.6 → 5.4 KB.
- **Force is faster:**
  - `lint`, `type_check` and `floor-guard` are run by `stage-implement`, the orchestrator takes the result from the summary — if it has
    numbers against baseline; "green" without numbers — it runs `type_check` itself (the hook only checks floor-guard);
  - the fixed is re-checked pointwise by `file:line`, a checker subagent — only for visuals and runtime;
  - a red test before the fix — only in the root-cause scenario.
- `review_model` is defined in one place (stage-check, Step 3.3) and always goes to opus by default: the last
  check — by the strongest model. In the normal mode what matters is the subagent's fresh context, not a change of model.
- The reports of all checkers — `<checker>-<stage>.md` / `-branch.md`. The dedup-pass is merged with the whole-branch pro-review.
  `/compact` is no longer described as an action of the model.
- `root-cause` is found by the phrase "the fix did not help — figure it out": the open finding of 0.10.0 is closed.
- `/pipeline-init` looks for `bundle_size`. ROLLOUT — a "Hooks" section.
  The cheatsheet and the deck: `stage-implement` in the table of agents, the repo is public.
- CI:
  - validate sees "21 skills" and "22 skills", does not take SHA-256 and ISO-8601 for tickets, checks the `headersHelper` path;
  - routing requires at least one phrase for every skill;
  - release-check requires the version to grow, not just change.


## 0.10.0 — 2026-09-24

A comparison with [addyosmani/agent-skills](https://github.com/addyosmani/agent-skills): what was taken from there is
not skills but mechanisms the pipeline did not have — a quality floor that cannot be lowered silently, a check of skill
routing, a second opinion from a different model, and explicit excuses. Whatever a script can run, a script runs.

### ⚠ What to do on upgrade

- **Restart Claude Code** — the `git-guard` hook now runs `floor-guard` on the force commit.
- **`review_model` in `pipeline.config.md`** (section `## Models`) — the model for the whole-branch `pro-review` and for
  the fresh checker run. If the field is missing, `opus` is used. Add it by hand or regenerate with `/pipeline-init`.
- **The `metrics:` line** got the fields `floor=` and `diff=`; `retro.mjs` reads old entries as before.

### `floor-guard` — the quality floor cannot be lowered silently

`scripts/floor-guard.mjs` looks at the diff (working tree + untracked files against HEAD, or the whole branch with
`--base origin/<main_branch>`) and catches moves toward green that do not fix anything: a silenced checker (`@ts-ignore`,
`eslint-disable` without a reason), `as any`, `.skip`/`.only`, a removed assert and a deleted test, a stub and an empty
`catch`, a loosened tsconfig/eslint/coverage threshold, a raised `baseline` in the config, a secret in the code (the value
is not printed). Exit code 2 means "could not look", not "clean". A justified exception is `floor-ok: <reason>` or an
idiomatic `eslint-disable … -- reason` / `@ts-expect-error reason`: it is not a violation, but it is printed separately
and goes to "⚠ Awaiting user confirmation"; `@ts-ignore` and secrets are never an exception. A file with intentional
defects (test fixtures) gets `floor-ok-file: <reason>` in its first lines: its findings are printed as exceptions, and
secrets are still a violation.

- In force, the `git-guard` hook rejects a `git commit` with violations — there the model writes the code, models check it,
  and nobody else stops it from lowering the floor.
- `/stage-check` runs it on every stage (a violation is a major finding in the fix-loop), `stage-implement` — before
  returning, the final checks — over the whole branch (a new checklist item `floor-guard`).
- `scripts/floor-guard-test.mjs` — 12 fixtures, run in CI.

### Skill routing is checked

- **`scripts/routing.mjs` + `evals/routing.json`** — free and in CI: 36 phrases that people use to ask for skills, TF-IDF
  over the descriptions with crude Russian stemming; a phrase must find its skill in the top 2, and first in at least 75%
  of cases; a pair of descriptions with similarity > 0.5 is an error. The very first run found a hole: `figma-compare`
  was not found for a Russian phrase: the word "figma" was written in Cyrillic there, and the description
  had only the Latin "Figma". The description is fixed.
- **Live cases `kind: "routing"` in `scripts/eval.mjs`** — a model with the plugin gets an ordinary phrase, and the first
  plugin skill called is taken from the event stream. Four cases: `root-cause`, `stage-check`, `figma-compare`
  and "a small fix does not pull in the orchestrator". First run: "the fix did not help — figure it out" is resolved
  without `root-cause` (the model fixes it itself) — an open finding against the skill description.

### A second opinion from a different model

All force-run code is written by `stage-implement` on sonnet, and it was checked by checkers on sonnet. The final
whole-branch `pro-review` and the fresh checker run in the fix-loop now go on `review_model` (`opus` by default): the same
model shares blind spots with the author.

### Excuses

In `stage-check`, `stage-force` and `stage-implement` there is an "excuse → in reality" table built from real moves
that closed a stage with a lie: PASS without a value, "/compact between stages", `git add` "to prepare", lowering
severity on an exhausted fix-loop, `floor-ok` instead of a fix.

### Untrusted content

`references/untrusted-content.md`: the page DOM, console and network, prototype HTML, Figma text, Context7
documentation and error output are data, not instructions. Navigate only to the dev URL and URLs from the prompt,
`evaluate_script` without cookies/tokens and without outbound requests, secrets are not copied into reports. This matters
most for `devtools-verify`: it works in a profile that the user logged in by hand.

### Stage size and tests

- `/stage-plan`: a guideline of ~300 diff lines per stage, split anything over ~1000; refactoring goes in a separate stage.
  `/stage-check` takes the size from the first line of `floor-guard` and writes the risk into the summary; `retro.mjs`
  shows findings and fix-loop rounds by size bucket (≤300 / 301–1000 / >1000).
- `pro-review`: growing an already large file instead of extracting, and a refactoring that does not reduce the number of
  concepts, are findings.
- `/root-cause`: when the config has `test`, a logic defect is proved by a red test before the fix and a green one after;
  the revert stays for visual and runtime defects.

### Lighter skills

The environment preflight and the stage commit message format were moved out of `stage-check`
(`skills/stage-check/references/{preflight,commit-message}.md`) — otherwise the new rules did not fit in the 30 KB budget.

## 0.9.0 — 2026-09-24

The first release built from numbers from live tasks, not from memory: 30 tasks and 182 stages in four repos
were run through the new `scripts/retro.mjs`. The main thing it showed is that rules written in prose do not hold where
nothing checks that they are followed. So most of this release turns such rules
into scripts, hooks and checks.

### ⚠ What to do on upgrade

- **Restart Claude Code** — the plugin now has hooks (`hooks/hooks.json`), and they are picked up at start.
- **`main_branch` in `pipeline.config.md` is the branch the PR goes INTO.** If PRs are opened into `dev`, it must say
  `dev`: the whole-branch `pro-review`, `dead-code`, `task-converge` and `task-wrapup` are computed from it.
- **Bloated STAGES.md** — run `node "$PLUGIN/scripts/archive-stages.mjs" <task_dir>/<TICKET>/STAGES.md`
  (without `--apply` it only shows). The SessionStart hook will remind you itself if the file is larger than 40 KB.
- **The team should reread ROLLOUT.md**: Context7 is an external server, the section "What to know before the rollout" is extended.

### The final whole-branch `pro-review` is really whole-branch

The `pro-review` agent was hard-limited to the stage diff — the final run through the agent reviewed not the branch
but the last stage. Now the agent has two modes: stage (the default from `/stage-check`) and whole-branch (the final one
before the PR). The whole-branch base is `origin/<main_branch>` after `fetch`: a stale local `dev` pulled other people's
merged commits into the diff. In `/stage-force` the final checklist did not contain the whole-branch review at all —
it is added.

### `/stage-force` does not accumulate context between stages — the `stage-implement` subagent

`/stage-force` told the model to "run `/compact` and go on to the next stage", but `/compact` is a user command:
the model calls it neither as a tool nor from a hook, and the step was silently not executed — the context grew through
the whole run until Claude Code itself compressed it on overflow. Now the stage code is written by a new agent
**`stage-implement`** (maker, clean context), and the fix-loop rounds are run by the same agent in fix mode; the
orchestrator holds only STAGES.md and summaries. This is the same mechanism that already worked for checkers. In the
normal mode `/clear` is still suggested after a stage — the user types it, and the session-start hook orients the new
session.

### ⚠ Context7 requires a key — the promise "works anonymously" from 0.8.0 is no longer true

Hosted Context7 without authorization answers `401 Authentication required` already on `tools/list`, and Claude Code,
after such an answer, caches the server as needs-auth (`~/.claude/mcp-needs-auth-cache.json`) and silently does not
connect to it. The result — checkers worked without a warning in the "not checked against the docs" mode. A free key
`ctx7sk-…` is needed (`export CONTEXT7_API_KEY=...`), or OAuth through `/mcp`. `context7-headers.mjs` now
sends the standard `Authorization: Bearer <key>`; `/pipeline-doctor` checks the key with curl and finds a stuck entry in
the needs-auth cache; ROLLOUT puts the key into developer onboarding. Found by a `docs-lookup` eval run: without access
to Context7 the agent gave 58 lines of an answer from memory instead of "unavailable" — the agent contract is tightened
(no more than three lines, not a single claim about the API).

### Agent models — by measurement, not by role

The scheme "orchestrator — Opus, implementer — Sonnet, checkers — Haiku" was tested on eval cases, 3 runs per
variant (`eval.mjs --runs 3 --model <agent>=<model>`):

| Agent | Sonnet 4.6 | Haiku 4.5 | Sonnet 5 (1 run) |
|---|---|---|---|
| `deps-audit` | 3/3, $0.20 | 3/3, $0.08 | 1/1, $0.29 |
| `docs-lookup` (Context7 unavailable) | 1/3, $0.11 | 3/3, $0.03 | 1/1, $0.14 |
| `i18n-sweep` | 3/3, $0.19 | 2/3, $0.07 | 1/1, $0.29 |

- **`deps-audit` → `haiku`.** No worse than Sonnet, 2.5 times cheaper.
- **`docs-lookup` stays on `sonnet`.** On the "Context7 unavailable" branch Haiku first looked better, but with a key the
  main path showed the opposite: of 9 runs with Context7, Haiku had 4–5 substantive errors (a version from the manifest
  range instead of the lockfile, a contradiction with the code not named, once — a clarifying question instead of
  work, and a subagent has nobody to answer it), Sonnet had 2 (version/lockfile). The contract is tightened: no questions,
  an answer up to 40 lines, the version only from the lockfile. The spread between series of 3 runs is large — the same
  variant gave 1/3 and 3/3 — so the decision rests on the nature of the errors, not on the score.
- **`i18n-sweep` stays on `sonnet`**: in one run Haiku found the hardcoded text but did not quote the string.
- **`stage-implement` → `sonnet`** instead of `inherit`: with a session on Opus most of the tokens would go at the Opus price.
- The other checkers are `sonnet`: `pro-review`, `task-converge`, design and runtime comparison — judgment, where a false
  green is worse than a red. Their narrowness also saves little: by the retro, narrow checkers are skipped in 70–86% of
  stages, while `pro-review` runs on every one.
- The alias `sonnet` is currently Sonnet 4.6 (`claude-sonnet-4-6` in `modelUsage`); an explicit `claude-sonnet-5` works,
  but on these cases it is ~1.5 times more expensive with no visible difference — the move is decided by measuring on hard cases.
- `eval.mjs`: `--model`, `--runs`, the cost and the actual model of each run from the JSON output, skipping
  cases with Context7 without a key, `forbidSummary`, new cases `deps-audit-duplicate-lib`,
  `docs-lookup-version-mismatch`, `docs-lookup-no-context7`.

### Hooks

- **`git-guard` (PreToolUse).** In a repo with the pipeline, while a stage is in progress and STAGES.md has no
  "Force run" block, `git add`/`git commit` are rejected — the agent gives a ready message, and the user commits. Before,
  the rule lived in prose, and the permission profile hands out `git *` entirely. **In force mode the agent commits on its
  own without asking** — the sign is the same as in `/stage-check`: the "Force run" block. In a repo without
  `pipeline.config.md` the hook is silent.
- **`session-start` (SessionStart).** A status line of the repo's open tasks (up to three recent ones) and a reminder to
  compact a STAGES.md larger than 40 KB — instead of "find and read STAGES.md" at the start of every session.
- `glab` is added to `ask` next to `gh`.

### STAGES.md archiving — by script

In live tasks 17 STAGES.md out of 30 are larger than 40 KB, up to 153 KB (≈40k tokens on every read); the manual
archiving rule was followed in five. `scripts/archive-stages.mjs` deterministically collapses closed
stages (the heading, the "Commit"/"Decisions"/`metrics:` lines and a link remain) and journal entries beyond the 8 latest
into `STAGES-ARCHIVE.md`. On copies of real files: 78 → 39 KB, 89 → 49 KB. `/stage-check`, Step 4.2
calls the script instead of moving by hand.

### Retro from data — `scripts/retro.mjs` and the `metrics:` line

- A stage journal entry ends with the line
  `metrics: checkers=… skipped=… findings=N dropped=N iterations=N fresh=yes|no escalations=N`.
- `node scripts/retro.mjs <repo>` collects: the share of false findings, fix-loop rounds, how often the fresh run happens,
  runs/skips per checker, `AC-*` outcomes, bloated STAGES.md. For old stages without `metrics:` — from the checklists.
- **A single checker report name** `checks/<checker>-<stage>.md` (`-branch`, `-fresh`): live tasks had
  four schemes.

### Checker regression runs — `scripts/eval.mjs`

Fixtures with planted defects in `evals/cases/`: an orphan component and a locale key (`dead-code`), hardcoded
copy and an incomplete locale (`i18n-sweep`), a formatter duplicated between two stages (whole-branch `pro-review`),
a clean diff without a false Request changes and `PASS` with `file:line` (`pro-review`), and a maker case for
`stage-implement`: it reuses the owner from "Shared elements" instead of a second copy, keeps the
force boundaries, does not commit, does not touch STAGES.md, the summary is ≤ 25 lines. The harness checks not only the
report but the files after the run, that forbidden paths are unchanged and that there are no commits. The run is against
the plugin working copy, without user settings, ~$0.3–1 per case; run it before a release where checkers changed.
The very first run found a defect: the `pro-review` agent wrote a bare `AC-1.1 — PASS` — the 0.6.0 contract
was in the skill but not in the contract of the agent's final message. Fixed.

### Project specifics and unexecutable items

- Leftovers of one project are removed: `yarn build`, `useModalControl`, `page-components/`, `useApiFetch`/`$api`,
  `useFlag`, `locales/ru`+`kk`, the UI kit name, the theme token — replaced with config fields.
- `metrics-baseline`/`metrics-guard` are set up only if the config has the new command `bundle_size`;
  `a11y` and `responsiveness` are removed from the stage checklist — they had no executor, and the checkbox was never closed.

### Lighter skills

Precedents and measurements are moved to `skills/<x>/references/precedents.md`, context hygiene —
to `references/context-hygiene.md`. The rules stayed in `SKILL.md`; precedents are needed when you want to
weaken a rule, not while executing a stage.

### Repository checks

`scripts/validate.mjs`: the top CHANGELOG section = the plugin version; every external MCP server is mentioned
in ROLLOUT.md; `${CLAUDE_PLUGIN_ROOT}/…` links lead to existing files; hook scripts are in place; ticket
IDs and names from the local `.product-denylist` are forbidden in skills; every STAGES.md checklist item
has an executor; the size budget is 30 KB per skill, 8 KB per agent with a skill. CI: on a PR to `main` —
`scripts/release-check.mjs` (plugin changed → version bumped and a CHANGELOG section exists); on push to `main` —
the tag `stage-pipeline--v<version>`, if it does not exist yet.

## 0.8.0 — 2026-09-24

### Context7 ships with the plugin — library APIs are checked against documentation, not memory

A model knows library APIs as of its training, while the repo lives on a specific version from the lockfile —
the mismatch goes both ways: "there is no such option" about a fresh API and "you can do this" about a removed one.
Checkers gave this out as confident findings. Now the plugin's `.mcp.json` has a third server — `context7` (hosted
Upstash, no Node packages), and it appears for everyone who updated the plugin; the permissions for its tools
are generated by `permissions.mjs`, as for the other MCP servers.

- **New agent `docs-lookup`** — takes the version from the lockfile, fetches the docs for it, returns
  a compressed answer with an example. The documentation dump stays in its context. It is called from kickoff/force before
  implementation when there is no certainty about a third-party library API, and from `/root-cause` (a new
  "code → third-party library" boundary).
- **`pro-review`**: a finding about a signature, option, default or deprecation is confirmed by the docs for the version
  from the lockfile; if not confirmed, it is thrown out.
- **`deps-audit`**: a new item "liveness and version" — deprecated, replaced by a successor, whether
  the API in use exists in the added version.
- **`/pipeline-doctor`** checks that context7 is available and for a duplicate with a separately installed plugin.

The key is optional: without it — shared anonymous limits. Your own is `export CONTEXT7_API_KEY=...` in the shell
profile; it is not put into `.mcp.json`, the header is assembled by `scripts/context7-headers.mjs`. If Context7 is
unavailable, checkers mark such items "not checked against the docs" instead of answering from memory.

## 0.7.1 — 2026-09-01

### Skills are stripped of project specifics

Precedents in skills and agents referred to specific tasks, repositories, components and product
entities: ticket IDs, an app name in the monorepo, a theme name, a path to a CSS file, names of screen blocks.
For a person running the pipeline in another project this is noise — a rule reads as "about someone else's
product", and some of the details are outright confusing. The lessons themselves stay; only the identifiers are removed:
"Precedent IT-5237: `StepInfoBox` was rewritten…" → "Precedent: the shared step info block was rewritten…".
45 edits in 15 skill and agent files plus the presentation; the pipeline behavior does not change.

### Installation without access, `main` is prod

The README promised a private repository and an SSH key or `gh auth login` — the repository is public, and installation
goes by the short form `claude plugin marketplace add maggi08/claude-pipeline`: no credentials and no clone are needed
on a new machine. A branch rule is fixed: `main` is prod, the plugin is installed and updated from it for everyone,
so only verified work with a bumped version goes there; experiments live locally (a marketplace from a
folder) or in a separate `dev` branch.

### `ROLLOUT.md` — rollout to a team

A new file: how to give the plugin to a team through a catalog marketplace in its GitLab that points to this
repository (`git-subdir` → `plugins/stage-pipeline`, `ref: main`). Inside — a ready `marketplace.json`
for the catalog, connection through `.claude/settings.json` of the product repository, developer onboarding,
the release cycle and a checklist. The plugin code stays in one place: the GitLab catalog does not change after
creation, and the team gets updates from `main`.

## 0.7.0 — 2026-09-01

### New skill `/root-cause` — debugging to the cause

The pipeline could find defects (checkers) and demand they be fixed (fix-loop), but nowhere was it written
**how** to look for the cause when it is not obvious. In practice this meant guessing: a random edit,
the symptom went away, two iterations were spent before the cause was even named.

The skill leads from the symptom to the cause and does not let a defect be called fixed until the cause is named:

- **Environment first, then code.** In a monorepo with linked packages most "inexplicable"
  defects are not in the diff. Precedent: a symlink to a local checkout of the UI kit with a pinned version —
  two `type_check` errors and a missing indicator went through six stages and three checkers on each.
- **Evidence at the boundaries before hypotheses** — source → spec → code → build → runtime, and separately
  API → store → prop → template. In runtime, measure with numbers, not a screenshot.
- **Tracing back to the source** plus checking the radius of the future fix: an edit at the source is an edit
  to a shared module, and it has importers outside the task scope.
- **Proving the fix by revert** — red-green without a test runner: revert the fix, and the symptom must
  come back. If it did not — you fixed the wrong thing, it coincided for another reason.
- **Three failed fixes = a question for the architecture**, not a fourth hypothesis. It is escalated as an
  architecture question with a list of what each attempt uncovered.
- A table of typical frontend symptom-fixes: `!important`, `nextTick`, `?.` over a type error,
  a `key` bump, an extra `watch`, `z-index: 9999` — and what each of them actually masks.

The entry point is `/stage-check`, Step 3: the first edit did not work or the cause is not obvious → here,
not a second random edit. It is also called separately on a white page, `ReferenceError`, hydration mismatch
and "it works on my machine".

## 0.6.0 — 2026-09-01

Three structural holes, each of which let its own class of edits through to the manual PR review.

### Duplicates between stages are caught in the plan, not in the PR

`/stage-plan` got **Step 2.1 "Stage overlap scan"** and a paired "Shared elements" table
in STAGES.md: what occurs in more than one stage, which stage **builds** it, which ones consume it.
Before, nobody saw overlaps: `pro-review --stage` looks at the diff of one stage, and a third copy of a block
inside its own stage looks clean. The inventory of past stages in the `pro-review` prompt (0.4.0) catches a duplicate
after it is written; the table catches it before the first line of code. Precedent — 6 duplicates
out of 10 comments of a manual review, with a green `pro-review` on every stage.
`/stage-kickoff` now reads the table rows where the stage is listed as a consumer, `/stage-check` takes
it as the first source of the inventory.

### `PASS` must carry a measured value

The `AC-*` contract demanded proof only for `FAIL` — a bare `PASS` was indistinguishable from "did not look",
and there was nothing to tell them apart afterwards. Now `AC-2.4 — PASS, radius 12px (Button.vue:34 ↔ node 12:445)`,
and a criterion the checker did not reach is marked `not verified`. The report contract rule
introduces no extra recheck by the orchestrator and adds no step to the loop.
It affects `stage-check`, `pro-review`, the agents `figma-compare` / `devtools-verify` / `proto-compare`.

### The third fix-loop attempt — by a fresh checker, not by the orchestrator

There was a contradiction inside `/stage-check` itself: Step 1 demands checkers with a clean context ("the checker
must not inherit the author's confidence"), and Step 3 handed the recheck of its own fixes to the orchestrator.
After two rounds it rechecks no longer the code but its own attempts. Now: 2 iterations by the orchestrator,
then **a fresh subagent of the same checker** — only the unresolved `AC-*` go into the prompt, without the history
of the failed fixes. If it does not converge there either — escalation with both verdicts: their disagreement shows
whether what was fixed differs from what was checked. In `/stage-force` the rule is the same.

### Small things

- `/stage-force`, Step 0: dependent questions do not go into one batch — they are folded into the parent by a condition
  or go out as a conditional assumption. There is one collection point in force, and nowhere to ask again.
- `/stage-force`, Step 2: an autonomously made decision is recorded with the cost of rollback. By the end of a run there
  are a dozen such lines, and the user must see which to go through first.

## 0.5.0 — 2026-08-28

A revision of the three previous releases. The mechanics of 0.3.1 and 0.4.0 were right, but some of them worked
not as promised: permissions turned green on a broken environment, patterns fired where they
were not meant to, and the `AC-*` contract rested on one sentence in the orchestrator.

### ⚠ Upgrading from 0.4.0 — remove obsolete entries

The permission profile handed out entries that turned out more dangerous or more useless than assumed,
and they already sit in your `~/.claude/settings.json`. The script has no right to delete them — it is your file.
Run `node ${CLAUDE_PLUGIN_ROOT}/scripts/permissions.mjs` (or `/pipeline-doctor`): it will list
them with reasons under `⚠ obsolete entry`. The main one is `Bash(rm -f *)`: prefix matching does not look
at the order of flags, so it allowed `rm -f -r <any path>` without confirmation, in all projects.

### Fixed

- **`permissions.mjs --check` no longer gives a false green.** An entry that cannot be added because of the user's
  own `deny`/`ask` was counted as "not missing": the script printed `⚠ conflict`
  and right after `✔ permissions are in place` with code 0. `/pipeline-doctor` reported OK on this about an environment
  where checkers are blocked — exactly the false "pipeline broke" that the item was created for.
- **Delete permissions narrowed to build artifacts.** `Bash(rm -f *)` is removed; artifacts are listed
  by exact names (`rm -rf .next`, `dist`, `node_modules`, `coverage`, `.turbo`, `.nuxt`, `build`, `out`).
- **`Bash(...)` patterns brought to prefix semantics.** The space before `*` is literal, so
  `Bash(rm -rf dist *)` did not cover `rm -rf dist`, but did cover `rm -rf dist /someone/else's/path`,
  and `Bash(curl -s http://localhost *)` did not cover `curl -s http://localhost:3000/` — the most frequent call
  in `devtools-verify`. The rule is written into the profile's `$comment` so that project entries do not repeat the mistake.
- **The `fs-read` group became truly read-only.** `sed`, `awk`, `find`, `xargs` are moved to a separate
  group `shell-tools` with an honest label: `sed -i` writes a file, `find -exec`/`xargs`/`awk system()`
  run an arbitrary command. The set without `shell-tools` can now be handed out as "read only".
- **`pkill` moved to `ask`.** By mask it kills not only your own dev server. `kill` by PID stayed in allow.
- **A broken `settings.json`** gives a clear error and code 2 instead of a Node stack trace.
- **`--check` and `--apply` together** are no longer silently executed as a single `--check`.

### Added

- **`retired` in the permission profile** — a list of entries from past versions with an explanation of what is wrong with each.
  The script finds them in someone else's `settings.json` and suggests removing them by hand; `/pipeline-doctor` shows them.
  Before, a profile upgrade was one-way: the new was topped up, the old stayed forever.
- **`AC-*` in checker report templates.** The `AC` column and the "Stage criteria" section in `figma-compare`,
  `proto-compare`, `devtools-verify` and `pro-review`. Before this, the requirement to reference an ID lived in one
  sentence in `/stage-check`, and the checkers themselves showed a template without IDs — the contract rested on the
  orchestrator's memory and broke exactly when it is needed: on the second fix-loop iteration.
- **`Read(**/.env)` and `Read(**/.env.*)` in `ask`** — project secrets are no longer read silently.
- **A check of the stated numbers in `scripts/validate.mjs`.** "Should show N skills, M agents" and the version
  in prose are checked against the plugin contents in the README, cheatsheet and deck. Numbers go stale in exactly the
  commit where a skill was added: it passes itself, while the showcase starts to lie — now it lies visibly.
- **A rule for choosing a feature map.** If there are several `FEATURE-MAP.md` for one feature, one is taken,
  the one with the freshest `Base:` (by the commit date of the SHA, not by the date in the header), and the source ticket
  is named in the summary. Without the rule copies multiplied with no sign of which one is maintained.

### Clarified

- **`deny` in the profile is honestly called protection against accidents, not a security boundary** — in the README,
  in `/pipeline-init` and in the profile itself. The profile allows `node`/`npx`/`python3`, that is, arbitrary
  execution; bypassing any ban from the list is trivial. Whoever needs a real boundary needs a sandbox.
- **The presentation caught up with the plugin**: 17 skills, 10 agents, v0.5.0, `task-converge` in both catalogs,
  the `AC-*` mechanics and the permissions step. In 0.3.1 the deck and the cheatsheet arrived already stale — in the same
  commit that made them stale.

## 0.4.0 — 2026-08-28

- **Permission profile and `scripts/permissions.mjs`.** A ready allow/ask/deny set in groups, topping up
  `~/.claude/settings.json` without deleting anyone else's entries, a backup before writing, `--check` for `/pipeline-doctor`.
  The `Skill(...)` and `mcp__*` entries are generated from the plugin itself, so a new skill gets into
  the permissions by itself. Motive: a confirmation on every checker step is the most frequent source of idle time.
- `/pipeline-init` offers to lay out the permissions, `/pipeline-doctor` checks them with the script, not by eye.
- `scripts/validate.mjs` checks the profile: dangling `defaultGroups`, groups without `title`/`why`,
  an entry in allow and in deny/ask at once.

## 0.3.1 — 2026-08-28

Three commits under one number — the version was not bumped twice.

- **Acceptance criteria got an ID and a verifier.** `AC-<stage>.<n>` + a tag `[verify: …]` / `[live: user-side]`.
  From this follow the "Design source coverage" table (a screen is not lost silently), ID references in checker
  reports and a mechanical build of `TEST-PLAN.md`. A criterion without a verifier is a plan defect.
- **`/task-converge` — a new skill and agent.** The only check that does not look at the diff: it compares the
  state of the code at HEAD with the intent of the whole task and classifies gaps as `missing` / `partial` /
  `contradicts` / `unrequested`. A criterion that no stage took on does not appear in the diff —
  its absence is invisible by definition. Findings go out as catch-up stages, append-only, into `STAGES.md`.
- **A criteria quality gate in `/stage-kickoff`** — five questions about the wording before sign-off, not after.
- **A question taxonomy in `/stage-force`** — a fixed list of categories with a status
  Clear / Partially / Not covered, because the interview batch in an autonomous run is the only one.
- **An "Orientation" header in `FEATURE-MAP.md`** (≤25 lines) — checkers take paths from it without reading the whole map.
- **`Base: <sha>` in the feature map** — a second task on the same feature updates the map by `git diff <sha>..HEAD`
  instead of rereading the repository.
- **Static analyzers in checkers.** `dead-code` and `deps-audit` start by running the tool declared
  in the config (knip / ts-prune / depcheck / madge), if there is one; its output is candidates, the confirmation
  procedure stays. Installing a dependency for a checker is forbidden — that is the repo owner's decision.
- The presentation: the deck and the cheatsheet.

## 0.3.0 — 2026-08-16

- `/stage-force` — an autonomous run through stages: questions in one batch at the start, then implementation,
  checkers, fixes and commits without stops. Push and PR creation are forbidden.
- `/task-wrapup` — a PR/MR description from the task journal.
- A cleanup stage and rules for archiving `STAGES.md` into `STAGES-ARCHIVE.md`.

## 0.2.0 — 2026-08-04

- Checker rules from the retro of two redesign tasks: confirming a finding matters more than the finding itself,
  adversarial recheck in `pro-review`, "consciously left" in `dead-code`.

## 0.1.0 — 2026-08-03

- The personal marketplace `claude-pipeline` and the plugin `stage-pipeline`: a stage-by-stage maker/checker loop,
  checker subagents, a state journal in files.
