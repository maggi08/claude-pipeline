# Interview probe pass

Read from `/stage-force`, Step 0. Facts first, questions second: of 24 force runs, 16 closed with blockers, and most of those blockers were a premise nobody looked at before the batch (a backend field that is not on dev, a kit component at another path, a Figma node that was moved, a login that was gone, a stand that is read-only).

## 1. The probe (once, before the batch)

Launch ONE read-only subagent (the general-purpose agent; no edits, no commits, no state changes on any stand). The prompt carries the list of premises from the plan, one per line. Take them from `plan-check` output, the criteria and the "Reuse" lines:

- a backend field or endpoint the criteria rely on — one GET on dev;
- a kit component or a path named in "Reuse" — does the file exist at that path;
- a Figma node of the plan — `get_metadata` answers, the node is there;
- the login — the result of the auth probe of Step 0 (the auth probe runs first; the probe pass runs after it and takes its result, it does not repeat it);
- write access on the stand, when a criterion needs a record — only read what can show it (a role, a flag), never write.

The probe returns, per premise, `Checked before start: <fact> — <evidence>` (evidence = a path:line, a status code, a node-id) or an entry for `Not proven:` with the reason it could not be observed. At most one probe per run; a premise that appears after the batch is an assumption or a blocker, not a second probe.

The orchestrator copies the lines into the Force block (`Checked before start:`, `Not proven:`).

## 2. Blocker forecast

Written into the Force block as `Blocker forecast:`. For each stage, one line: what from `Not proven:` or from the Environment and access category would make it end in a blocker, and the stage's fallback. A stage whose forecast is "blocker" and that nobody can unblock goes into the batch as a question, or is marked `[blocked: B<n>]` before the run starts.

## 3. Every question carries its fallback

Each question of the batch ends with: `if you don't answer: <X>, because <Y>`. X is the assumption that will be written into the block (with `Rollback:` and `Basis:`), Y is the reason it is the cheapest reversible option. The user who skips the question knows what they get.

## 4. What the orchestrator writes

- `Stage dependencies:` — which stage waits for which (a shared component, a backend field, a decision), or `none`. A hook (`plan-check`, at the `stage-implement` spawn) denies a new Force block without it.
- `Taxonomy:` — all 12 categories of Step 0, each with its status. Without all 12 the same hook denies.
- Nothing is asked after `Confirmed:`.

## 5. The auth probe lines

The three forms of the auth probe result (Step 0), each a full assumption with `Rollback:` and `Basis:`:

```markdown
Assumptions:
- auth probe: `/orders` opened without a redirect in the stage-pipeline-chrome browser (the opt-in profile) — Rollback: none needed, the probe changes nothing — Basis: http://localhost:3000/orders
- auth probe skipped: no Chrome DevTools MCP server of the plugin is available in this session, devtools-verify probes by itself — Rollback: none needed — Basis: guess
- login "not now" (interview answer): the auth-gated criteria `AC-…` are deferred in the honest form at check time — Rollback: cheap, log in and rerun devtools-verify on them — Basis: interview answer
```

## 6. `--interview-only`: the evening interview for the night queue

`/stage-force <TICKET> --interview-only` runs Step 0 as usual (the probe, the batch, the Force block with `Confirmed:`) and then stops: it does not start `stage-implement`, does not commit, does not go to Step 1. Its last message is the command that queues the task, with the real paths:

`node ${CLAUDE_PLUGIN_ROOT}/scripts/force-queue.mjs add <repo> <TICKET>`

Before `add`, run `node ${CLAUDE_PLUGIN_ROOT}/scripts/plan-check.mjs <STAGES.md>` on the written block and fix what it names (a missing `Plan critique:` or `Publication:` field, for one): the night run starts headless, with nobody to answer a `plan-check` denial at the `stage-implement` spawn.

`add` takes only a task whose Force block is open and confirmed; the queue then runs it headless (`force-queue.mjs run`, README "Night queue").

**A task whose earlier force run is closed.** When the `## Status:` line says an earlier force run is completed (`force run <date> completed (with blockers)`, or the same in the task language), rewrite it to the open form together with the new block: `force run <date> not completed` in the task language (the forms the hooks read are `STATUS_FORCE_CLOSED` and `NOT_CLOSED` in `scripts/markers.mjs`). The hooks read a closed status line as a closed run whatever the new block says, and `add` refuses the task until the line is open. The same holds for a plain second `/stage-force` run of the task.

**What the probe and the checks mean for a night run.** The night session runs on the machine that runs the queue, not where the interview was held:

- The auth probe of Step 0 counts as a pass only through the `stage-pipeline-chrome` persistent profile on the machine that runs the night. A login in an `--isolated` browser dies with the session, and a login on another machine does not carry over. Without a pass in that profile, write the auth-gated criteria as an assumption that defers them as `[live: user-side — …]` (the "login not now" form of "5.").
- The Figma desktop MCP (the app open with the file) and the dev server must be up on the night machine; if they will not be, write the Figma comparison and the runtime checks as deferred the same way (`[live: user-side — …]`), not as checks the night run will make.


## 7. The publication check

Next to the auth probe, once: `node ${CLAUDE_PLUGIN_ROOT}/scripts/publish.mjs --check <task_dir>/<TICKET>` (the mode is `force_publish` of the config: `pr` | `push` | `off`, no line = `pr`). Its line goes to the block field `Publication:` as printed. Exit 0 — nothing to ask. Exit 1 — read the reason:

- `off` by the config, or an integration branch, no `origin`: no question, the line stands.
- a command of the push/PR falls under an `ask` or `deny` rule or no allow rule covers it (and the permission mode is not `auto`/`bypassPermissions`), no `gh`/`glab`, or the CLI is not logged in: one batch question. The recommendation depends on the reason the line names: permissions — "enable the `pr` permission group" with the exact command `node ${CLAUDE_PLUGIN_ROOT}/scripts/permissions.mjs --groups <current groups>,pr --apply` (an `ask` entry the script names must be removed by hand); no CLI — "install `gh`" (`glab` on GitLab); not logged in — "run `gh auth login`" (`glab auth login`), then rerun `--check`. Fallback: "no publication in this run" — `Publication: off — <the reason>`; the run writes nothing for it (no wrapup, no `PR.md`: `off` skips every output step). On GitLab the `pr` group does not allow `glab`: the run pushes and prints the new-MR link and the path to `PR.md`, and opens the MR only if your own settings allow `glab mr create` / `glab mr update`.
- the line says `off — …` (any reason: the config, a branch that is not the task's, no `origin`): the field is `off`, the run publishes nothing.
- an interview answer "no PR": `Publication: off — interview answer`; it wins over the config for this run.

The question is asked here, not at the end of the run: a call under `ask` at the end would wait for a user who is not there (and in `claude -p` there is nobody to answer).

## 8. The plan critic (once per task, before the batch)

Runs after the probe pass and before the batch is written, in every force run, `--interview-only` included. It looks for what in the plan will end the run in a blocker or ship a wrong result: a premise the code contradicts, a criterion that locks in a defect, a missing state, a stage that needs a later stage, a prerequisite no plan line provides, a budget with a small margin.

- **Off.** `- plan_critic: off` in the `## Models` section of `pipeline.config.md` skips the run and the `Plan critique:` field. No key: on. Only the word `off` turns it off; any other value leaves it on.
- **The call.** The `plan-critic` agent (`subagent_type: "stage-pipeline:plan-critic"`) with `model: <review_model>` and `effort: <review_effort>`; when the STAGES.md header has `Critic model: fable` (`/stage-plan <TICKET> fable`) — `model: "fable"` and `effort: "high"` (agent-guard denies another call, rule `agent-guard/plan-critic-model` or `agent-guard/plan-critic-effort`). Fable is refused by its limit: change the line to `Critic model: opus`, run the critic once on it and write `— opus (fable: limit)` in the field. The prompt carries the ticket, the path of STAGES.md, the report path `<task_dir>/<TICKET>/checks/plan-critic.md`, the repo root and the task's `Language:` line. In a headless session it runs in the foreground.
- **Once.** A second force run of the task does not run it again: the field names the report that is there. Exception: stages were added to the plan after the report was written (the report's date against the journal of the added stages) — then one more run, over the whole plan, writing the same file.
- **What the findings become.** Read the report. Every finding of severity critical or major is either a batch question (with your recommendation and the fallback, section 3) or an assumption of the block with `Rollback:` and `Basis:` (the finding's evidence). Minor findings stay in the report: they are not asked and not copied into the block.
- **The field.** `Plan critique: checks/plan-critic.md — <model>` once the report is there. A critic that could not run (a spending limit, a refusal, no agent in this install) does not stop the task: `Plan critique: not run — <the reason>`. `plan-check` denies a new block with no field, with a field that names a report that does not exist, or with `not run` and no reason (rule `force-no-critique`; a block opened before the release only gets a warning). The field stands before `Confirmed:`.

## 9. Dependent questions

Before sending the batch, sort the selected questions by dependencies. For a question whose reasonable options are determined by the answer to a neighboring question of the same batch, the answer will come back incompatible with that neighbor, and in force there is nowhere to ask again: the collection point is single. Such a question is either folded into the parent with a condition ("if A — then B1 or B2?"), or goes as a **conditional assumption** ("I accept B=X when A=Y, B=Z when A=W") into the Force run block. Only questions that can be answered independently of each other stay in the batch.

## 10. After a plan interview: only what is new

`/stage-plan` Step 6 may have asked the questions already: STAGES.md has a `## Plan interview <date>` section (the Russian heading is in `references/language.md`) with a `Confirmed:` line. Then Step 0 does not run the taxonomy and the product batch a second time.

- **Carried over.** The Force block takes `Interview answers:`, `Assumptions:`, `Unresolved:`, `Boundaries:`, `Stage dependencies:` and `Taxonomy:` from the section, copied and not linked: the hooks and `plan-check` read only the Force block, and an assumption there still needs `Rollback:` and `Basis:`. `Plan critique:` names the report the plan interview wrote (section 8, "Once").
- **Run again.** They belong to the moment of the run: the blockers of the previous run, `plan-check`, the auth probe, the publication check, the probe pass (the code at HEAD may have moved since the plan) and "Environment and access".
- **Asked.** Only what is new: what those checks found; the critical and major findings of a critic rerun (stages added after its report); a stage, criterion or `Decisions:` line changed after the date of the section (the journal shows it); items added to `DESIGN-QUESTIONS.md` or "⚠ Awaiting user confirmation" after that date. Files the plan deletes are named in one question again even when the plan interview named them: the consent must be visible in the session that deletes them. Sections 3 and 9 apply as before.
- **Nothing new.** No batch: `Confirmed: <date> — plan interview <date>, no new questions`. The `/stage-force` command is the start.
- **No section, or `no-interview`.** Step 0 as written: the whole taxonomy and the batch.
