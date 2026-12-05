---
name: refactoring-bot
description: The weekly refactoring bot's run. Use when a scheduled run or the owner asks for the weekly refactor, or to pick and make one behaviour-preserving cleanup PR from the refactor scan.
---

# Weekly refactoring bot

One run makes **at most one** small refactor PR that leaves behaviour unchanged, picked from the refactor scan, and drives it until it merges. `docs/automation.md` ("Refactoring bot") says why it exists; this page is how a run goes. Everything in `CLAUDE.md` and `docs/coding-guidelines.md` applies as in any task.

## 1. Should this run do anything?

Stop, and report the reason in one line, when:

- an open PR carries the `refactor-bot` label (`gh api 'repos/macandy13/arkham-companion/issues?labels=refactor-bot&state=open'` lists issues and PRs; a PR has `pull_request`): one bot PR at a time, so the owner never finds a queue of them;
- the last two `refactor-bot` PRs were closed without merging: the owner doesn't want what the bot picks. Report "two bot PRs closed unmerged, waiting for the owner" and open nothing until the owner replies.

## 2. Pick a target

1. On a fresh `main`, run `pnpm --silent refactor:scan --limit 30`. It ranks files by how far they go past report-only limits (complexity, function and file length, nesting, parameters, duplicated runs); limits in `packages/refactor_scan/src/candidates.ts`.
2. Leave out every file that an open PR changes (`gh api 'repos/macandy13/arkham-companion/pulls?state=open&per_page=100'`, then `pulls/<n>/files` for each): a refactor there makes a merge conflict for another thread.
3. Leave out files that need the owner (screenshot goldens, `.github/`, `.claude/`, `packages/merge_gate/`, `CLAUDE.md`, `REVIEW.md`): the gate holds those, and the bot's PRs are meant to merge without the owner.
4. Take the highest remaining file and read it with its architecture page. Decide what one cleanup would make it clearly better for the next reader: split a long function into named helpers, pull a repeated run into one shared function next to its entity (`CLAUDE.md`: "Shared functions live next to the entity they handle"), replace positional parameters with an options object, flatten nesting with early returns.
5. If the finding is fine as it is (an exhaustive `switch` over a large union, a card list that is long because the set is), add it to `ACCEPTED` in `packages/refactor_scan/src/accepted.ts` with a reason a reviewer can check, and take the next file. Accepting findings is a PR of its own (`chore(refactor_scan): accept …`) when the run makes no refactor; otherwise it rides along with the refactor.

Not targets: deferred tasks (`ME.6`, `ME.7d` and others the owner parked "until needed"), new features, rule changes, renames of public API across many packages, and anything the scan doesn't flag.

## 3. Make the change

- **Behaviour stays the same.** No rule, UI or save-format change. Existing test assertions stay as they are; tests change only where code moved (imports, a helper's new home) or a new helper gets its own test. If a golden would change, the change isn't a refactor: drop it.
- **Small.** Within the size budget (`docs/coding-guidelines.md` §7); one idea per PR. A refactor that needs more is a task: open an issue labelled `follow-up` instead (Why, Benefit and a checklist, the `**Model:** … · **Area:** …` line), say so in the report and stop.
- Update the component's architecture page when the structure it describes changes.
- `pnpm typecheck && pnpm lint && pnpm test` pass, and running the scan again shows the target's score lower.

## 4. Open and drive the PR

Follow `CLAUDE.md` "Workflow for tasks" step 4 with these specifics:

- Branch `claude/refactor-<topic>-<date>`; title `refactor(<package>): <what got simpler>`; the review tour's problem is the scan finding (name, measure and limit), and its evidence is the unchanged tests plus the scan's before and after.
- Run `pr-reviewer`, and `rules-checker` when the PR touches `packages/engine/src/`, `packages/scenarios/src/` or `packages/carddata/src/` (its expected answer: no rule changed). Post the merge verdict.
- Open it with `open-pr.yml`, then add the `refactor-bot` label (`gh api -X POST repos/macandy13/arkham-companion/issues/<n>/labels -f labels[]=refactor-bot`) and subscribe to it. `auto_merge.yml` turns on auto-merge for the bot's PRs; only if it didn't, turn it on with `gh api -X PUT repos/macandy13/arkham-companion/pulls/<n>/ccr/auto_merge -f merge_method=squash`. Fix failing checks and review comments until it merges; never skip or loosen a test to get green.

## 5. Report

One short message: the PR link and the finding it fixes, or why the run made nothing. When the owner closes a bot PR unmerged, note the reason in project memory (`refactoring-bot`) so later runs avoid that kind of change.
