---
name: task-wrapup
description: Task finale — fold the journal of all stages into a short PR/MR description → PR.md (the main idea, what changed, how to test); blockers and unverified items go to the chat, not the body. Manual via /task-wrapup, or by path from the /stage-force publication step — the model never invokes it on its own. The skill itself only prepares text — it never pushes or creates a PR. RU triggers — «оформи описание PR»
disable-model-invocation: true
---

# Task Wrapup — a PR/MR description from the task journal

The task has gone through N stages, each with its own decisions, checker findings and fixes. All of it lies in STAGES.md, STAGES-ARCHIVE.md and `checks/*.md`. The reviewer has not read it and will not: they need a short text that makes clear the main idea, what changed and how to check it.

This skill prepares the text and does not publish it (D16): no push, no PR, no comment. Run by hand, it stops there: the user publishes. In a force run, `/stage-force` follows this file by its path (steps 1, 2 and 4) after the Force block is closed and publishes through `publish.mjs` itself (`skills/stage-force/references/publication.md`).

The frontmatter keeps `disable-model-invocation`, and the final checks do not call this skill.

**Force mode** (called from `/stage-force`): the pre-flight of step 3 is taken from the final checks and `RUN-DIGEST.md`, not rerun; the run summary already carries the blockers and the unverified, so they are not repeated anywhere.

> **Project config.** `main_branch`, `<task_dir>`, the platforms and the commands — from `<repo>/.claude/pipeline.config.md`.

> **Description language.** The PR/MR text is written in the language of the target repo's history (`git log <main_branch> --oneline -20`) or as the user asks — not in the task's language, which only decides the language of the task directory (`${CLAUDE_PLUGIN_ROOT}/references/language.md`, `skills/stage-check/references/commit-message.md`). The section names below are given in English; in a Russian-language description translate them.

## Step 1. Collect the facts into a card

The text is written from a fact card, not from a general impression of the task (step 2 of `${CLAUDE_PLUGIN_ROOT}/skills/human-text/SKILL.md`: facts separately from prose). Sources — what exists:

- `git log <main_branch>..HEAD --oneline` — what is really in the branch.
- `git diff --stat $(git merge-base <main_branch> HEAD)...HEAD` — the scale and the affected areas.
- STAGES.md: the stage statuses, the "Journal", the "⚠ Awaiting user confirmation" block, "Not included in the plan" (in a ru task they carry the Russian names from the table in `${CLAUDE_PLUGIN_ROOT}/references/language.md`).
- `checks/*.md`: the checkers' verdicts, what was fixed, blind spots.
- The repository's PR template, if there is one (`.github/pull_request_template.md`, `.gitlab/merge_request_templates/`) — fill it in, not your own structure.

The card (internal, shown only on request), only what the short form needs:

- **Main idea** — the task and what the user will see.
- **Changes** — what changed by meaning; for a dependency bump — what it brought into the task.
- **How to check** — scenarios of the `AC-*`: URL/screen, state, the expected result.
- **Names** — services, paths, tickets, versions, commands.

Blockers, unverified items, risks and open questions are collected too, but for the chat, not for the body (step 2).

Every fact carries its source (the journal, a checker report, a commit, the diff); a gap is handled as in step 2 of `${CLAUDE_PLUGIN_ROOT}/skills/human-text/SKILL.md`.

**The platform determines the word.** GitHub — PR, GitLab — MR; look at `git remote -v`, do not guess. The wording of commits and of the title — in the style of those already in the repo (`git log <main_branch> --oneline -20`).

## Step 2. Write the draft

The reader is a reviewer who has not seen the task; the channel is a PR/MR; what they do after reading is review the change. General writing rules (structure, words, "Don't overdo it") — `${CLAUDE_PLUGIN_ROOT}/skills/human-text/references/rules.md`; read it before writing and follow it, it is not repeated here.

The short form (D19) — the whole body when the repo has no template of its own:

```markdown
## What and why
<The main idea, 1–3 lines: which task is solved and what the user will see. Not a retelling of the diff.>

## What changed
<3–8 items, one line each, by meaning — not by stages and not by files. Stages are internal mechanics.>

## How to test
<Short steps from the `AC-*` scenarios: URL/screen, state, what must happen. No IDs in the text.
What only the reviewer can check by hand (`⏳`, `[live: user-side — <prerequisite>; <route> → <observed>]`, an open `[verify: staging]`) is a step here, with the address and what to observe.>
```

No other sections: no "What the reviewer should look at", no "Out of scope", no "Open questions". Blockers, what is not verified and open questions stay out of the body. Manual run: they go as a short list in the chat next to the text (the blockers, the unverified, the unconfirmed items of "⚠ Awaiting user confirmation", what was moved out of scope). Force run: the run summary already carries them.

**A repo template wins** (`.github/pull_request_template.md`, `.gitlab/merge_request_templates/`): fill its sections, and let the short form decide what goes in them — the main idea, the changed items, the check steps; a section that has nothing short to put in stays as the template wants, with "—". The blocker/unverified rule holds there too.

PR-specific rules:

- **Write for a person who has not seen the task.** Do not refer to stage numbers and the checkers' internal names.
- Screenshots from `checks/screens/` are named by path in the chat; the user attaches them.

## Step 3. Pre-flight check

Before the text is checked and handed out (in force — taken from the final checks and `RUN-DIGEST.md`, not run again), show each one in a single line (the points that edit the description are applied to the draft now, so that step 4 checks the final text):

- `lint`, `type_check` (against the baseline), `test`, the build — on the state of HEAD, not of the working tree: the `full-checks` item of the final checks (on the stages they went by the diff).
- Uncommitted in the tree: `git status --short`. Non-empty — say so explicitly, it is a risk of loss on a rebase.
- Is the "⚠ Awaiting user confirmation" block empty? Non-empty — put its items into the chat list next to the text (manual run), not into the body.
- Do the `AC-*` criteria of all stages have an outcome? The remaining `⏳`/`[live: user-side — <prerequisite>; <route> → <observed>]` — into "How to test" as steps (the reviewer checks them by hand), and in the chat list as unverified. Open `[verify: staging]` criteria are among them.
- Has the final whole-branch pro-review passed? Not passed — suggest running it before opening the PR with the `pro-review` agent in whole-branch mode on `review_model` with `effort: <review_effort>` (`/stage-check`, Step 3.3), not with the skill in the main context: it catches a class of defects invisible to the per-stage checkers (the radius of a shared component, duplicates between stages, a broken HEAD under a clean tree).
- Has `/task-converge` passed and returned "converged"? It returned findings — the PR description is premature: catch-up first. This is the only check that answers "is the task really finished", not "is what was done done right".

## Step 4. Check the draft in a clean context

Check the text after the pre-flight insertions of step 3: the agent must see the final draft. Run the agent `stage-pipeline:human-text-check` (step 4 of `${CLAUDE_PLUGIN_ROOT}/skills/human-text/SKILL.md`; findings are handled as there, and `</draft>` / `</card>` inside the data are escaped as there). The input follows `${CLAUDE_PLUGIN_ROOT}/agents/human-text-check.md`: the draft inside `<draft>...</draft>`, the card of step 1 inside `<card>...</card>`, and outside the tags the reader and the goal ("a reviewer who has not seen the task; a PR/MR; they review the change"; the short form is intended), the language of the text.

Beyond human-text step 4: a finding may also be rejected if it contradicts the repository's PR template (for example, a required section with nothing to put in it); a rejected one goes into the output with the reason.

If the agent is unavailable, do it by hand as human-text step 4 says, and say in the output that the check was done by hand.

## Output

1. The ready description text — **in the chat as a block for copying** and as the file `<task_dir>/<TICKET>/PR.md`.
2. The proposed PR/MR title — in the repository's style.
3. One line: the check of step 4 — the agent's violations fixed, the rejected findings with reasons, and "checked by hand" if the agent was unavailable.
4. One line: the results of the pre-flight check.
5. Manual run: the short chat list of the blockers and the unverified (step 2), then one line — publishing is the user's (`git push`, then the web interface or `gh`/`glab`). Force run: nothing more, `/stage-force` publishes.

Publication (`git push`, `gh pr create`, `glab mr create`, PR comments) is outside this skill, even as "preparation". In a force run the publication is made by `/stage-force`, not here.
