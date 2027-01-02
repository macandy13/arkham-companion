---
name: refactoring-bot
description: The weekly refactoring bot's run. Use when a scheduled run or the owner asks for the weekly refactor, or to review the code for cleanups and make one behaviour-preserving refactor PR.
---

# Weekly refactoring bot

Each run reviews the code the way the streamline and consolidation passes did by hand, and turns what it finds into **at most one** small refactor PR that leaves behaviour unchanged, plus issues for what is too big for one. `docs/automation.md` ("Refactoring bot") says why it exists; this page is how a run goes. Everything in `CLAUDE.md`, `REVIEW.md` and `docs/coding-guidelines.md` applies as in any task, and those three are also the yardstick the run measures the code by.

## 1. Should this run do anything?

Stop, and report the reason in one line, when:

- an open PR carries the `refactor-bot` label (`gh api 'repos/macandy13/arkham-companion/issues?labels=refactor-bot&state=open'` lists issues and PRs; a PR has `pull_request`): one bot PR at a time, so the owner never finds a queue of them;
- the last two `refactor-bot` PRs were closed without merging: the owner doesn't want what the bot picks. Report "two bot PRs closed unmerged, waiting for the owner" and open nothing until the owner replies.

Read the project memory note `refactoring-bot` if there is one: it records what the owner rejected before.

## 2. Gather findings

Work on a fresh `main`. Collect findings from three sources, each with its place, what is wrong, which rule or idea it breaks, and a first guess at the fix.

### a. Last week's changes

New debt arrives with features, and it is cheapest to fix while fresh. List the PRs merged in the last 7 days (`gh api -X GET search/issues -f q='repo:macandy13/arkham-companion is:pr is:merged merged:>=<date>'`) and read their combined diff (`git diff <main a week ago>..main -- packages apps`). Check it against `CLAUDE.md`, `REVIEW.md` and the coding guidelines, looking for what the PR reviews let through: bare `string`/`number` for domain values, a comment that narrates instead of explaining why, a raw colour or size instead of a token, presentation in markup, a helper written inline that `@arkham/util` or the entity's module already has, a file-local test helper or a test that can't be read on its own, a special case where an engine primitive exists or two callers now justify one.

### b. This week's lens

Take the lens for the ISO week number modulo 4 (`date +%V`), and look through the whole codebase with it, starting with the scan's hotspots:

0. **Duplicated concepts, generic before specific.** Two modules that solve the same problem their own way (a lookup in both the board view and a formatter), scenario or card code that special-cases what an engine primitive could take, near-copies the text duplicate finder misses because names differ.
1. **Drift from the ground rules.** The rules of `CLAUDE.md` and the coding guidelines across the codebase rather than one diff: branded types, exhaustive `switch` over unions, options objects, comments, tokens, markup, error handling, test readability and the one-layer-per-claim test rule.
2. **Drift from the architecture.** Each `docs/architecture/` page against the code it describes: a component that grew a second job, a dependency against the documented direction, a shared function that lives away from its entity, a page that no longer says how the code works.
3. **Dead and obsolete code.** Paths nothing reaches any more, workarounds whose reason is gone (a `CommandDeferred` effect the engine now supports, a fallback for data the app no longer reads), comments and TODOs naming closed issues, tests that repeat a claim another layer owns.

### c. Hotspots

`pnpm --silent refactor:scan --limit 30` ranks files by hotspot: how far their findings go past report-only limits (complexity, function and file length, nesting, parameters, duplicated runs) times the commits that touched them in 90 days. A complex file that keeps changing costs every thread that touches it. Use the ranking to decide where the lens looks first, and treat a top file's metrics as a pointer to read, not as the finding itself: the finding is what makes the code hard to change.

## 3. Sort the findings

- **Leave out** files an open PR changes (`gh api 'repos/macandy13/arkham-companion/pulls?state=open&per_page=100'`, then `pulls/<n>/files`): a refactor there makes a merge conflict for another thread. Leave out files the gate holds for the owner (screenshot goldens, `.github/`, `.claude/`, `packages/merge_gate/`, `CLAUDE.md`, `REVIEW.md`). Leave out parked work (deferred tasks such as `ME.6` and `ME.7d` that the owner put off "until needed") and anything that already has an open issue.
- **Fine as it is:** when a scan finding is right as written (an exhaustive `switch` over a large union, a card list that is long because the set is), add it to `ACCEPTED` in `packages/refactor_scan/src/accepted.ts` with a reason a reviewer can check.
- **Quick win:** behaviour stays the same, the fix is clear, and it is one reviewable idea (`docs/coding-guidelines.md` §7). Pick the one that most helps the next reader of code that changes often; prefer last week's findings, since they are fresh and small.
- **Too big for one PR:** needs a design choice, crosses packages, changes a rule, the UI or the save format. Open an issue for each (at most three per run), labelled `follow-up` and `refactor-bot`, with Why, Benefit, a checklist and the `**Model:** … · **Area:** …` line, as the streamline review's tasks were written. The owner decides whether it becomes a task.

When nothing is worth a PR, make none and say so: a speculative cleanup costs the owner a review for nothing.

## 4. Make the change

- **Behaviour stays the same.** No rule, UI or save-format change. Existing test assertions stay as they are; tests change only where code moved (imports, a helper's new home) or a new helper gets its own test. If a golden would change, it isn't a refactor: drop it.
- **Small**, one idea per PR. Accepted findings ride along, or make a PR of their own (`chore(refactor_scan): accept …`) when the run has no refactor.
- Update the component's architecture page when the structure it describes changes.
- `pnpm typecheck && pnpm lint && pnpm test` pass.

## 5. Open and drive the PR

Follow `CLAUDE.md` "Workflow for tasks" step 4 with these specifics:

- Branch `claude/refactor-<topic>-<date>`; title `refactor(<package>): <what got simpler>`. The review tour's problem is the finding (where it came from: last week's diff, the lens or the hotspot list, and the rule it breaks); its approach says the unchanged tests show nothing changed, plus the scan before and after when the target was a hotspot.
- Run `pr-reviewer`, and `rules-checker` when the PR touches `packages/engine/src/`, `packages/scenarios/src/` or `packages/carddata/src/` (its expected answer: no rule changed). Post the merge verdict.
- Open it with `open-pr.yml`, then add the `refactor-bot` label (`gh api -X POST repos/macandy13/arkham-companion/issues/<n>/labels -f labels[]=refactor-bot`) and subscribe to it. `auto_merge.yml` turns on auto-merge for the bot's PRs; only if it didn't, turn it on with `gh api -X PUT repos/macandy13/arkham-companion/pulls/<n>/ccr/auto_merge -f merge_method=squash`. Fix failing checks and review comments until it merges; never skip or loosen a test to get green.

## 6. Report

One short message: the lens of the week, the PR link and the finding it fixes (or why there is none), and the issues opened. When the owner closes a bot PR or issue unmerged, note the reason in project memory (`refactoring-bot`) so later runs avoid that kind of change.
