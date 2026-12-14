---
name: stage-force
description: Autonomous run of a task through its stages — all questions are asked in ONE batch up front, then implementation (by the stage-implement subagent), checkers, fixes and commits run without stops to the end of all stages, while the main context keeps only summaries. While the Force block is open, push and PR are forbidden; after it closes the run publishes per `force_publish` (a push and a draft PR/MR by default). Use when the user asks to run the task autonomously, "force" / "without stopping" / "commit yourself", or explicitly starts /stage-force. Ends with a run summary and the publication line. RU triggers — «без остановок», «сам коммить», «force-режим»
---

# Stage Force — the whole task, no stops in the middle

The regular pipeline stops twice on every stage: the sign-off at kickoff and the commit confirmation at check.

Force moves all the questions to the start: they are collected ONCE, then the run goes to the end without a single stop. The agent decides what is reversible and puts it up for review. What cannot be decided for the user is deferred as a blocker, and everything that does not depend on the blocker is finished. The user gets both the decisions and the blockers in one summary at the end.

> **Project config.** `<task_dir>`, `main_branch`, the commands and the dev URL come from `<repo>/.claude/pipeline.config.md` (no file — `/pipeline-init`).

> **Task language.** The task has one language, the `Language:` line in the STAGES.md header. The Force block, the journal and the run summary are written in it; service headings and fields come from the table in `${CLAUDE_PLUGIN_ROOT}/references/language.md` (the templates below show the English forms). Pass the language ("Language: <task language>") in the prompt of `stage-implement` and of every checker subagent. The run summary is assembled by `run-digest.mjs` in the task language.

## Input

- `<task_dir>/<TICKET>/STAGES.md` — required. If missing, run `/stage-plan` first, then come here.
- Optional: the number of the stage to continue from (by default — the first one that is not `done`).
- `--interview-only`: only Step 0, for the night queue: stop after the `Confirmed:` line — no Step 1, no commit (`references/interview.md`, "6.").

## Step 0. Interview — the only place questions are collected

Read STAGES.md in full, the "Orientation" header of FEATURE-MAP.md (its other sections only if a stage requires them), DESIGN-QUESTIONS.md and the "⚠ Awaiting user confirmation" block. Go through ALL the stages of the plan and write out everything you would ask at their kickoffs in the regular mode. After the batch is answered, asking is no longer possible (Step 2): a question that would surface on stage 4 is asked now, otherwise it becomes a blocker and stage 4 will not be done.

Before the taxonomy, run the plan lint and read it: `node ${CLAUDE_PLUGIN_ROOT}/scripts/plan-check.mjs <STAGES.md>` — a criterion without a verifier, a reference that points nowhere, an open `[Gap]` are questions or assumptions of this batch, not surprises of stage 4. Then, after the auth probe below (the probe pass takes its result for the login premise) and before the batch is written, the probe pass of `references/interview.md`: one read-only subagent checks the observable premises, and the orchestrator writes the blocker forecast per stage and gives every question its fallback.

Blockers of the previous run (the `Blockers:` line of a closed "Force run" block) go into the batch first: a new run starts with the answers to them. An answered blocker gets `Lifted: <who> <date> — <answer>` on its own line (a who of at most 4 words, the answer after the date; Step 2 names the field): only that field lifts it in a block dated 2026-10-26 or later, words in its description never do; in a block dated before 2026-10-26, put the field on the blocker's own line.

**Taxonomy first, questions second** (why: `references/precedents.md`). So do not rely on the needed thing coming to mind by itself — go through the fixed list and give every category a status: **Clear / Partially / Not covered**:

| Category | What to look at |
|---|---|
| Screens and states | whether everything from "Design source coverage" has a stage; empty / loading / error / offline |
| Copy and i18n | text from the source or a placeholder; whether all locales are needed in this task |
| Permissions and gating | who sees what, what is behind the login, defaults for new users |
| Breakpoints | widths from the config; what happens at intermediate ones |
| Motion | whether the source has transitions, what replaces them when there is no spec |
| A11y | focus, keyboard, contrast — in the scope of the task or not |
| Data | shape, limits, pagination, what happens when empty and when abnormally large |
| Platform parity | desktop / adaptive / webview — where it must match the existing one |
| Look | the reference is the kit and the neighboring section; a look "as in the prototype" — only by a decision |
| Terminology | what the entity is called in the UI, whether one thing has two names |
| Boundaries | what we explicitly do NOT do in this task |
| Environment and access | what the run will need from outside: the needed file open in Figma desktop, a logged-in browser profile, a record on the test stand, the backend contract, secrets, free ports and other people's dev servers. Check now, not at the stage: what is missing goes into the batch or falls back to assumptions (a checker skip with a reason; a login that stays missing becomes an honest `[live: user-side — <prerequisite>; <route> → <observed>]` at check time, never a pre-tag). The login is checked by the auth probe below; the publication — by `node ${CLAUDE_PLUGIN_ROOT}/scripts/publish.mjs --check <task_dir>/<TICKET>` (see below) |

**Publication check (every run).** `node ${CLAUDE_PLUGIN_ROOT}/scripts/publish.mjs --check <task_dir>/<TICKET>`: its line goes to the block field `Publication:` as printed. Exit 1 because of an `ask`/`deny` rule, no `gh`/`glab` or no login is a batch question: recommend "enable the `pr` permission group" (`node ${CLAUDE_PLUGIN_ROOT}/scripts/permissions.mjs --groups <current groups>,pr --apply`), fallback "no publication in this run" (`off` writes nothing: no wrapup, no PR.md). An answer "no PR" is `off — interview answer`. Details: `references/interview.md`, section 7.

**Auth probe (once, only if some `AC-*` of the plan is behind a login).** Checker subagents drive the orchestrator's MCP browser, so one probe here answers for the whole run: run `verify-doctor.mjs`, open the auth-gated route in the managed browser, and a redirect to login becomes one batch item ("log in in the managed Chrome window at `<route>`, then answer"; recommendation first). Logged in or MCP unavailable — one assumption line with `Rollback:` and `Basis:`. Steps: `references/auth-probe.md`; the three lines to copy are in `references/interview.md`, "5. The auth probe lines".

Rank by "impact × uncertainty" and take the top ones into the batch. `Clear` — do not ask; `Partially`/`Not covered` with low impact — into assumptions, not into a question.

Then ask the selected ones **in one batch** (`AskUserQuestion` — up to 4 questions per call; if one call is not enough, make a second right after it, but do not stretch the collection over the whole run). Only questions whose answer changes the implementation go into the batch:

- product forks and defaults visible to the user;
- priorities and scope boundaries ("do we do X in this task");
- edge cases the plan is silent about;
- things that cannot be derived from the design source and the code.

**Every question with a choice carries your recommendation** — as the first option and with a one-line reason ("I suggest A, because it is already done in adaptive") — **and its fallback**: `if you don't answer: <X>, because <Y>`, where X is the assumption the block will record (with `Rollback:` and `Basis:`) and Y is why it is the cheapest reversible option.

**The "state × action" tables of the plan go into the interview whole** (stage-plan, Step 3): a row where the action saves nothing or loses data is seen by the user before the start.

**Do not ask what is resolved by reading.** Skin and structural forks are closed by a fact from the source (`figma-spec`/`proto-spec`, step 0), not by a vote — read first, ask only if the source really gives two live options.

**Dependent questions do not go in one batch.** Before sending, sort the selected ones by dependencies: for a question whose reasonable options are determined by the answer to a neighboring question of the same batch, the answer will come back incompatible with that neighbor — and there is nowhere to ask again in force, the collection point is single. Such a question is either folded into the parent with a condition ("if A — then B1 or B2?"), or goes as a **conditional assumption** ("I accept B=X when A=Y, B=Z when A=W") into the Force run block. Only questions that can be answered independently of each other stay in the batch.

Everything left unanswered or not included in the batch is written as explicit **assumptions**: a line in STAGES.md worded "accepted X, because Y; reversible via Z". An assumption without a way back is not an assumption but a question: it goes into the batch.

Record the block in STAGES.md:

```markdown
## Force run <date>
Mode: autonomous until the end of the stages. While the block is open — no push and no PR; after it closes — publication per the `Publication:` field.
Interview answers: <decision — what it affects>
Assumptions: <what is accepted — why — Rollback: how to roll back and what it costs — Basis: path:line | quote | guess>
Unresolved: <taxonomy categories with status Partially/Not covered that did not make it into the batch — and where they went: assumption / DESIGN-QUESTIONS.md / "Awaiting user confirmation">
Boundaries: <what we explicitly do NOT do in this task>
Stage dependencies: <stage N waits for stage M — why; or `none`>
Publication: <the line of `publish.mjs --check`, or `off — <reason>`>
Taxonomy: <all 12 categories above, each with its status: Screens and states — Clear; Copy and i18n — Partially → assumption A2; …>
Checked before start: <fact — evidence> (from the probe, `references/interview.md`)
Not proven: <premises the probe could not observe — and where each went>
Blocker forecast: <per stage: what from `Not proven:` / Environment and access would end it in a blocker — and its fallback; `none`>
Confirmed: <date> — interview answers
Blockers: <empty while there are none; format — Step 2>
```

**The answers to the batch are the start.** What used to go into a confirmation goes into the batch. Files the plan deletes (`git rm` by the criteria) are named one by one in the text of the question about boundaries: the consent must be visible in the session before the deletion (Step 2, "Calls that wait for confirmation"). A free-form answer that reads two ways with different implementations or narrows the scope against the ticket gets a clarifying question right away, with these readings as options (a narrowing — with a quote from the ticket). An unambiguous one — an echo in the start message ("I understood "the current branch" as "a branch off `dev`""), without a question. Then add to the block `Confirmed: <date> — interview answers` (no questions were asked — `— no questions`); without this line the hook will not launch `stage-implement`. The "Force run" block is also a signal for the plugin hook: with it `git add`/`git commit` go without a question, without it they are rejected on the task branch, as in the regular mode. So the block is written BEFORE the first commit. (The free-form answer: references/precedents.md.)

## Step 1. Stage loop — no stops

**The main context is the orchestrator only.** The context between stages is kept by keeping the heavy things out of it (why: `references/final-checks-notes.md`): the `stage-implement` subagent reads the code and makes the edits, checker subagents run the checks, `figma-spec`/`proto-spec` produce the spec. Each dies with its own context and returns a summary. The orchestrator does not read or edit the stage code itself.

For each stage in order:

1. **Kickoff without sign-off.** Read the stage selectively, reconcile it with what has piled up, write the stage decisions as a `Decisions:` line into its block. Everything that is usually asked is already in the Force run block. With a handoff, first `/stage-kickoff`'s full `plan-check`.
2. **Spec** — by the `figma-spec`/`proto-spec` subagent (for `logic-only` — skip), into `specs/<stage>.md`; the prompt carries the task's `Language:` line.
3. **Implement — by the `stage-implement` subagent**, implement mode: the ticket, the stage number, the spec path, the task language. Back comes a summary (changed files, decisions, product-visible, lint/type_check/floor-guard, blockers). A blocker or a fork outside the Force run block → Step 2: decide yourself or defer as a blocker, the stage is brought to the end in any case.
4. **Checkers — subagents, in parallel** (`/stage-check`, Step 1; the task language is in each prompt). api-verify joins on the conditions of `/stage-check` (a `[verify: api-verify]` criterion or backend files in the diff); you start the environment first (containers up), retry once, then a blocker and no stage commit with unrun probes. An undeletable `<repo>/.api-verify` folder is a blocker with its cleanup command. Do not rerun `lint`/`type_check`/`floor-guard` yourself if the `stage-implement` summary has numbers against the baseline; "green" without numbers — run `type_check` yourself (the commit hook only checks floor-guard). Verify the findings by the reports and selectively by `file:line` (`/stage-check` Step 2), without rereading the whole stage.
5. **Fix-loop — 2 iterations + a fresh run** (`/stage-check`, Step 3). Each fix iteration is a new `stage-implement` in fix mode with a list of confirmed findings (`AC-*`, `file:line`, what it should be). The recheck of the fixed is selective by `file:line`, by you, and the round's diff gets a review pass too (`/stage-check`, Step 3.2); a new checker subagent — only for visual/runtime findings, a stage-mode `pro-review` of the round and the fresh run of the third attempt (`/stage-check`, Step 3.2–3.3).
6. **Commit — yourself**, after the "## Findings outcome" in every report of the stage with critical/major/FAIL (`${CLAUDE_PLUGIN_ROOT}/references/checker-report.md`); without the outcome the hook will reject the commit. Format and prohibitions — `/stage-check`, Step 4.4. `git add` of the paths from the implement summary + `git commit` — not `-A` and not `.`: otherwise everything untracked next to the code would go into the commit. **No `git push`.** The commit passes through `floor-guard` (a hook) — over what will enter the commit: if rejected, the violations go as findings into a new `stage-implement` fix round, not into suppression or a `floor-ok` without a reason.
7. **Journal** in STAGES.md: 3–6 lines + a `metrics:` line (format — `/stage-check`, Step 4.1; `floor=` — the number of violations from the `stage-implement` summary, its first run); decisions from the implement summaries — into the stage's `Decisions:` line, product-visible — into "⚠ Awaiting user confirmation". Then `archive-stages.mjs --apply` (`/stage-check`, Step 4.2).
8. **The next stage** — in the same context: only summaries remain in it, not code.

**One maker at a time.** Never run two `stage-implement` at once in one worktree in a force run: makers in parallel in one tree cannot be told apart by a tree snapshot.

**Headless.** In a `claude -p` session (the night run of `force-run.mjs`, any print-mode launch) each subagent runs in the foreground (`run_in_background: false`; several in one message are fine), and the turn ends only after they have returned: print mode stops background agents about 10 minutes after the last turn.

Between stages keep in the context only STAGES.md (the current stage) and the subagent summaries; after a compaction the continuation starts with reading STAGES.md.

## Step 2. Mid-run — no questions

After the `Confirmed:` line the user is not at the screen. So from here on there is no `AskUserQuestion`, and no turn that ends with a question and waits for an answer. This rule is stronger than the "stop, escalation" of `/stage-check`, Step 3: in force an escalation is a blocker. Every fork has two outcomes.

**A checker finding is not a fork.** It is fixed in the fix-loop; if not fixed — a blocker. Findings do not go into "Awaiting user confirmation" or "leaving as is". The outcome of every finding is in the report (`references/checker-report.md`).

**Decidable and reversible — decide yourself.** These are product decisions without a defect: a default, a text, an order. Take the reversible option and write it as a line into "⚠ Awaiting user confirmation": what was changed, where it is visible, **what the rollback will cost if the decision is wrong** (`Rollback: …`) and **what it stands on** (`Basis: <path:line | node-id | a ticket quote | a decision id | guess>` — an honest "guess" is allowed, an empty basis is not; the journal-gate hook rejects a new line without either; the digest lists the rows by rollback cost) (examples: `references/final-checks-notes.md`). Then continue. Why the cost is there: the notes.

**Cannot be decided for the user — a blocker.** These are:

- a fork where both options are irreversible: a data migration, an API contract change, deleting user content, changing a default that is already visible in production;
- a conflict of sources of truth: the design against the existing behavior, a requirement against the implementation of the neighboring platform. It is never resolved autonomously;
- secrets, access or external systems are needed that the interview did not provide: a login, a token, someone else's service;
- the task asks to go beyond the boundaries recorded in the Force run block;
- the fix-loop is exhausted (2 iterations + a fresh checker run) and a critical remains; `type_check` or the build are red and do not converge in two attempts and `/root-cause`;
- a missing stage was discovered — the task does not close without it;
- an action was rejected by permissions: a hook, the auto mode classifier, an ask rule (below).

A blocker does not stop the run but cuts out of it exactly what depends on the blocker:

1. Add a line to `Blockers:` of the Force run block in the format `B<n> — what is blocked (AC, stage) — why — what is needed from the user — your recommendation — what else depends on it`. For a rejected action add the exact command the user will run. A blocker is lifted only by the field `Lifted: <who> <date> — <answer>` (a who of at most 4 words before the date, the answer after it, and no request or condition word such as needs, once, after, when, will outside quotes in the field's segment; the Russian form is in the marker table of `references/language.md`) in its own line or on an indented sub-item under it; from a block dated 2026-10-26 on no word of the description lifts it (in a block dated before that day, put the field on the blocker's own line). A blocker carried into a new run keeps its run: `B<n> (<run>) — …`, and the same number in two runs stays two blockers.
2. The blocked criteria are marked `[blocked: B<n>]` in STAGES.md and are not implemented. An irreversible "for now like this" is not done.
3. The rest of the stage is brought to the end: checkers, fix-loop, commit, journal (blockers go into `escalations=` of the `metrics:` line). A stage with an open critical is committed as is: the branch is local, and the next stage needs a clean diff. A red `type_check` or build breaks the checks of all the following stages, so only the stages whose checks it does not affect go on (another monorepo package), and `stage-implement` gets a new baseline with the blocker number. A stage in which nothing unblocked is left gets `[status: todo — blocked: B<n>]` and stays without code.
4. Move on to the next stage that does not depend on the blocker. Dependent stages get the same `todo — blocked: B<n>` and are not implemented. A missing stage is appended to STAGES.md with this status and a recommendation: without the user the scope does not grow.
5. The run ends early only when nothing is left that does not depend on the blockers. That is the final (Step 4 and "Output"), not a pause.

### Calls that wait for confirmation

A permission request is the same stop: a call under `ask` (`pkill`, `git push`, `gh`) waits until the user returns. In force the `force-guard` hook rejects such calls at once. A process is killed by whoever started it, by PID; a rejection is not a reason to look for a workaround. Details — `${CLAUDE_PLUGIN_ROOT}/skills/stage-force/references/permissions.md`.

## Step 3. Never — without a separate explicit command

- `git push`, `git push --force`, creating and commenting on a PR/MR (`gh pr create`, `gh pr comment`) while the block is open. After the close the only push is the Output publication, made by `publish.mjs`: its plan has no `--force` and no comments.
- Any deploy, package publication, change of CI secrets.
- `git reset --hard`, `git clean`, rebasing other people's branches, rewriting already pushed history.
- Edits outside the task repository and outside the agreed boundaries.

## Step 4. Final

All stages `done` or `todo — blocked` → the final checks from STAGES.md (pro-review whole-branch — spawn the `pro-review` agent in whole-branch mode against `origin/<main_branch>`; the Agent call must carry `model: <review_model>` (the config's value, `opus` by default; without it agent-guard denies the call — `/stage-check`, Step 3.3), it also catches duplicates between stages; `floor-guard --base origin/<main_branch>` — the quality floor over the whole branch, `ci-gates.mjs --run` — the CI gates from the config on HEAD after the last fix (the hook will not accept "completed" with a non-green gate — a gate red on HEAD is not covered by a `skip:` line of the Force block, that line is only for a gate that cannot run here — nor, in a run opened after 0.18 first saw the task, without a whole-branch `pro-review` and a `task-converge` report newer than the last commit that changed the tree), security-review (the Agent call carries `model: <security_model>` when the config sets it: agent-guard denies it otherwise; without the key, the agent's own model), devtools-verify on shared-radius (when the plan has it: the screens of changed shared modules outside the stages, from `verify-map.mjs --radius`), metrics-guard, ds-parity, dead-code, i18n-sweep, deps-audit, coverage, task-converge, test-plan, the confirmations block) → the run summary. The prompts of the final `task-converge` and whole-branch `pro-review` carry the task's `Language:` line, like every checker's; the whole-branch `pro-review` prompt also carries every `[verify:]` `AC-*` ID of the task with its criterion text, the way the stage checkers get theirs.

**A repo-local team review skill** (`- team_review: <skill>` in the config; opt-in) is one more final check: a `general-purpose` subagent follows the repo's skill on the whole branch and writes `checks/<skill>-branch.md` under the checker-report contract (`${CLAUDE_PLUGIN_ROOT}/references/checker-report.md`). The hook will not accept "completed" without that report newer than the last tree change; the way out is "completed with blockers" with the open blocker marker `[final: <skill> — not run | stale]`. The config-less case, the ledger, the re-run names and the `ru` state word: `references/final-checks-notes.md`.

**Many repos + `## Backend` (own or sibling's)**: per-repo final checks (`taskRepos`); "completed" needs `pro-review-branch-<repo>.md` per other repo, else `[final: pro-review-<repo> — not run | stale]`; `references/final-checks-notes.md`.

`task-converge` is mandatory in a force run and is started **before** the summary (after the last fix commit: a report older than that commit does not count). Its findings are catch-up stages, and they go through the same loop; the catch-up in force goes automatically, as a regular stage, and `unrequested` goes as a line into "⚠ Awaiting user confirmation". It will see the `[blocked: B<n>]` criteria as `missing`: do not start a catch-up for them, they are already in the blockers.

**After the final checks: one fix round, one delta review.** Fix the critical and major findings of the final checks in one `stage-implement` fix round. Commit the round, then run a delta review of it: `pro-review` with `--delta checks/<the full whole-branch report>`, `model: <review_model>`, report `checks/pro-review-branch-delta-<k>.md`; a fresh `task-converge`; and a delta of the team review skill when the config names one. Do not rerun the other final checkers: recheck their fixed findings by `file:line` (a runtime one by `/stage-check` Step 3.2). A critical or major of the delta gets one more fix round and a second delta, counted from the same full report; a critical or major of the second delta is a blocker, never a third round. A minor of the final checks or a delta: a one-line fix rides an open round, any other is one line in «Not included in the plan» — no follow-up, no backlog. A round over the bound gets a full whole-branch review, the new anchor. The reasoning and the counts: `references/final-checks-notes.md`.

## Output — the run summary

After the final (including the catch-up) rename the block heading to `## Force run <date> — completed <date>`, and with open blockers — to `— completed with blockers <date>`. (references/precedents.md)

**Publication — after the block is closed, before the summary is sent (only when the `Publication:` field says `pr` or `push`; for `off` or no field none of this runs, the line is `Publication: off — <reason>`):** wrapup by path, `publish.mjs --plan`, each `$ ` command as its own Bash call, `publish.mjs --record` (`references/publication.md`). The line it prints is the `Publication:` line of the summary; a command denied by permissions or the auto classifier goes into that line, not into a blocker, and is not retried another way.

**The session's browser closes with the run.** The rename to "completed" is also the browser close: journal-gate runs `browser-cleanup.mjs --session` on that call (what it closes, by which call: `references/final-checks-notes.md`). Rename the heading only after the last devtools-verify, final checks and catch-up included: a later MCP call would open a fresh browser. `Session browser: left open — …; close: …`: paste the line as it is and leave the browser open (why: the notes). A short view with no `Session browser:` line at all: the notes. Within the run, force does not close an `--isolated` browser per stage: it holds the login made at the interview (`/stage-check`, Step 4.6).

A whole-branch `pro-review` or a `task-converge` report that is missing or older than the last tree change, and stays so, is a blocker that carries the fixed marker of that report: `B<n> — [final: pro-review — not run] <why>`, `B<n> — [final: task-converge — stale] <why>` (in a ru task the state takes its Russian form from the marker table in `references/language.md`). The hook reads only the marker: a blocker that names the checker in prose ("pro-review found a critical; the report lacks a recheck", "whole-branch pro-review was not run") does not cover the missing report, and the close is rejected with the marker to add.

The summary is plain markdown, never inside a code block: the `###` headings of the short view must render. The lines, in this order:

<TICKET> — force run completed: stages N of M, commits K

Stages: 1 ✅ 2 ✅ 3 ⛔ B1 …

<the short view of run-digest.mjs, whole: blockers, red CI gates and findings without an outcome line by line; the rest as numbers; the session browser line; the path to RUN-DIGEST.md>

Not done: <what was put outside the boundaries>

Next: answers to the blockers → /stage-force will continue from the blocked one.

Publication: <the line `publish.mjs --record` prints>

**The lines you write yourself** (the heading, `Not done:`, `Next:` and anything that is not the run-digest output): the heading keeps the template form (`stages N of M, commits K`) with the numbers taken from the journal, the rules below act on the words around them, and `Not done:` does not repeat lines of the run-digest short view. They follow `${CLAUDE_PLUGIN_ROOT}/skills/human-text/references/rules.md`: the first line is the status, a blocker or red gate is named with its severity and not softened, numbers and names instead of "several" and "some issues", no closing paragraph that retells the summary. Only the rules apply here, not the `human-text-check` agent. The run-digest short view is pasted as is, the rules do not touch it.

The middle of the summary is assembled by `node ${CLAUDE_PLUGIN_ROOT}/scripts/run-digest.mjs <task_dir>/<TICKET>`: it writes the full digest to `<task_dir>/<TICKET>/RUN-DIGEST.md` (every line of every category, the checkers' verdicts by report, the run date in the header) and prints the short view. When the block is closed, the hook puts the same short view and the path into the context. **Paste the short view whole, without retelling or selecting** — do not shorten it further and do not add a "Checkers: …" line of your own: the verdicts are in the file (why: the notes, `references/precedents.md`). Blockers go first: only they need an answer. "Ready for PR" is written only if there are no blockers and the short view has no "Not ready for PR" line (it names the reports with a critical/major finding or a FAIL that has no allowed outcome in its "Findings outcome", and the task files that cannot be read; the verdicts of all the checkers are in the "Checkers" section of `RUN-DIGEST.md`). A short view with no path to the file: the notes.

When the user then writes "more" or "what about X" (the unverified, the accepted, a checker), open that section of `RUN-DIGEST.md` and show it; do not repeat the whole digest and do not summarise it from memory.

**After "completed", a code edit is a stage, not "a quick fix".** The user's remarks after the run, a manual check, edits from a review — a catch-up stage (`/stage-kickoff` → `/stage-check`) with a journal line. (references/precedents.md) The branch commits the journal does not know, the next session will see in the status line from the hook.
