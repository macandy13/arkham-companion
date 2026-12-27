# CLAUDE.md – Arkham Companion

Web companion app (PWA) that runs the scenario side of Arkham Horror LCG (full campaigns, starting with _Night of the Zealot_; campaign order in `docs/product.md`).
`docs/architecture.md` describes the app as built: an overview linking one page per component in `docs/architecture/` (how it works and why, its key types, its extension points). Read the component's page before changing it, don't re-derive it, and update that page in the same PR when the change extends or alters it; the overview changes only for a new package, dependency direction, key design decision or component page. Requirements, screens, the milestone plan and designs for what isn't built yet are in `docs/product.md`.
Work is tracked in GitHub issues: one parent issue per milestone, tasks and slices as sub-issues (`docs/tasks/README.md`). Each task issue is self-contained; `docs/tasks/done/` is the archive of finished work.
Game rules are summarised in `docs/rules.md`, an index of one page per topic in `docs/rules/`, with links to the Rules Reference – check there before searching the web, and update the topic's page when a change corrects a rule; a ruling for one named card goes to its mechanic's page in `docs/rules/cards/`.
Code style and conventions (functions, comments, tests, markup, CSS, helpers) are in `docs/coding-guidelines.md` – follow them in every change.

## Ground rules

- **Engine is pure.** `packages/engine` has no React, DOM, IndexedDB, fetch or `Date.now()`/`Math.random()`. Randomness only via the seeded RNG in state.
- **Every state change is Command → Events → reducer.** Never mutate state outside the reducer.
- **Storage only via `GameStore`.** The app never talks to Dexie/IndexedDB directly.
- **Never commit ArkhamDB card JSON or card images.** Fetched data goes to `packages/carddata/.cache/` (gitignored). Tests use invented cards or the hand-written test scenario (`packages/scenarios/src/the_gathering/`): real card codes and names are fine there, but stats are entered by hand and there is no card text, JSON or image. E2E answers card pictures with our own mock artworks (`apps/web/e2e/fixtures/mock_art/`, `mock_card_art.ts`). One exception, granted by the owner: the printed heart and brain without their number (`apps/web/src/symbols/printed_heart.png`, `printed_brain.png`), combined from investigator scans and on the M9 copyright check like the game symbols.
- **Generic before specific:** if two scenarios need it, make it an engine primitive.
- **Markup is structure only.** JSX/HTML is a plain document tree of semantic elements (no `<strong>`, `<b>`, `<br>`, inline `style`, layout/styling class names); all presentation lives in CSS.
- **Underscores, never dashes, in source file and directory names** under `packages/` and `apps/` (`handle_board.ts`, `the_gathering/`). Tool-mandated names keep theirs (`pnpm-workspace.yaml`, `release-please-config.json`, `.claude/` agent and hook files, `docs/*.md`).
- **No German words in code** (identifiers); German only in UI translation strings.
- TypeScript strict, no `any` without a comment explaining why. **Prefer strong types:** branded types for identifiers and card codes, literal unions for closed sets, no bare `string`/`number` for domain values (`docs/coding-guidelines.md` §1).
- Every exported interface, type, class and non-trivial function gets a doc comment explaining its purpose and, where it isn't obvious, how it relates to other types (e.g. which reducer produces it, which ID it refers to). Also explain non-obvious design choices (why, not what).
- **In-code comments explain why, not what.** Inside function bodies, comment only to give a motivation the code can't express (game rule, workaround, trade-off) – never to narrate steps.
- **Never swallow a caught error silently.** A `catch` at least `console.warn`s with context (and may still fall back), or rethrows. The engine has no console: it turns errors into rejections instead.
- **UI follows the design language** (`docs/product.md`, "Design language"): a control takes the shared conventions in `apps/web/src/styles/base.css` (outlined pills, one brass primary for a view's central action, dialog shell, type) instead of a look of its own.
- **Styles use tokens.** Colours, spacing, sizes come from `apps/web/src/styles/tokens.css`; no raw values or copy-pasted declarations elsewhere.
- **Reuse helpers.** Generic string/array/object operations live in `@arkham/util` (`packages/util`); add missing ones there with tests instead of inlining them. **Shared functions live next to the entity they handle** (card lookups with the cards, location queries with the board); only generic string, array and object helpers go to `@arkham/util`.
- Tests with every change: Vitest unit tests for engine logic; cover invariants with example-based table tests (`it.each`), no property-based testing.
- **Tests are readable and local.** A reader must understand each test from its body plus the `describe` setup right above it, without scrolling or decoding. Every card, ID, zone and value an assertion checks is written there with a readable name (`plain_treachery`, `instanceId('top_card')`). No generated or positional IDs (`d0`, `L1`), no cryptic codes, no shared fixtures whose contents matter but sit far away, no hidden defaults that affect the result. Helpers may build state, but their call site must name what they build.

## Commands

- `pnpm install`
- `pnpm test` – all unit tests; `pnpm test:coverage` – with the coverage floors CI enforces (`vitest.config.ts`)
- `pnpm typecheck`
- `pnpm lint` – ESLint, Prettier and knip (unused files, exports and dependencies; `knip.json`); `pnpm format` fixes formatting
- `pnpm e2e` – Playwright against the production build (`apps/web/e2e/`)
- `pnpm dev` – web app (apps/web); `pnpm build` – production build
- `pnpm carddata:fetch` – fetch and normalise ArkhamDB packs into the local cache
- `pnpm carddata:campaign <campaign>` – report a campaign's location layouts, chaos bags and setup steps from the ArkhamCards guides (`notz`, `rtnotz`, …)
- `pnpm rules:links` – link each `Test:` line on the rules pages to its test's current line (the ledger test fails when one isn't linked; run it on the rules pages you edit: `pnpm rules:links docs/rules/hunter.md`)
- `pnpm playtest --games 500 --seed 7` (`--style wild` for one play style) – a bot plays the real scenarios and writes failing games to `packages/play_tester/.runs/`; `pnpm playtest --replay <record>` replays one

Before finishing a task: `pnpm typecheck && pnpm lint && pnpm test` must pass. A Stop hook (`.claude/hooks/verify-before-stop.ts`) runs these automatically when code changed and sends failures back to you – fix them, don't work around the hook.

## Workflow for tasks

Each milestone issue (label `milestone`, listed in `docs/tasks/README.md`) lists its tasks as sub-issues in order; do them in that order. A task issue's first line names the model: **Sonnet** is enough, **Opus** for design-heavy work. A task is one session, delivered as one or more small PRs. Start one from the phone: Code tab → repo → `Do task M1C.6 (#278)`.

1. Read the task issue (with its parent and sub-issues) and only the architecture pages it references.
2. Keep the change small and focused on that task: one reviewable idea per PR (`docs/coding-guidelines.md` §7) – split a task with several ideas into a stack of PRs and open one sub-issue per slice first (title `M1C.4c …`, a short body, the `**Model:** … · **Area:** …` line). Open a sub-issue (GitHub MCP `issue_write` with `parent_issue_number`) for each follow-up instead of doing it: under the task it came from, or under the milestone for a new task (`MC1.11 …`, with Why, Benefit and a checklist). New milestones are new parent issues with the `milestone` label, added to `docs/tasks/README.md` and `docs/product.md`.
3. The PR body says `Closes #<slice or task issue>`. Tick the task issue's checklist and, when the work changes the plan, edit its body; a short "Done" comment on the task issue records what was built. Close a task once its slices are closed; its follow-ups stay open as sub-issues.
4. Open a PR against `main`. **The PR title is a Conventional Commit** – it becomes the squash commit and the changelog entry (Release Please):
   `feat(engine): add hunter movement (M1.8)`, `fix(web): …`, `docs: …`, `test: …`, `refactor: …`, `chore: …`, `ci: …`. Scope = package (`engine`, `carddata`, `scenarios`, `web`, `util`) when it fits.
   **The PR description is a review tour** (`docs/coding-guidelines.md` §7 "Writing the description"): `Closes #n`, then the `<!-- review-tour {…} -->` block, which `review-tour.yml` writes out below it as the readable tour (between `<!-- tour:start -->` and `<!-- tour:end -->`; never edit that part, it is rewritten): the problem first, what changes, 0–3 questions, 1–4 stops of the code that carries the change, UI stops with their golden, then the evidence that it works: a test, an API example or a golden per claim; never tests or plumbing as stops; then one folded "Everything else" box. Update the stops' line numbers after a push that moves them. Concise but easy to read: whole sentences, the game or app effect before code names. Never attribute a choice to a person ("Andy asked/chose/wanted …"); give the reason. The required attribution block at the top of the body stays. Use `.github/pull_request_template.md`. Before opening, run the `pr-reviewer` subagent on the branch and fix its blocking findings; then post its summary as a PR comment and its remaining findings as inline comments, and resolve each of those threads once it is fixed or answered (the `main` ruleset blocks merging while a review thread is open). Run it again before asking for review after a round of changes.
   **Post the merge verdict** (`docs/automation.md`, "Merge gate") once the PR is open and again after every push, from the reviews of that pushed head: `pr-reviewer` always, and `rules-checker` too when the PR changes `packages/engine/src/`, `packages/scenarios/src/`, `packages/carddata/src/` or `docs/rules/` (post its claims table as a PR comment). Fix what fails and push again first; post a `fail` only when a failure needs the owner, and say why on the PR. Map their last lines to flags: `Verdict: pass|fail` → `--reviewer`; `Rules verdict: pass|fail` → `--rules` (its "No rule changed" pass is `pass`); `--rules none` only when `rules-checker` wasn't run. `node packages/merge_gate/src/verdict_cli.ts --sha $(git rev-parse HEAD) --reviewer … --rules …` prints the comment body. Once `gate` is required (MA.3 #1484), a PR waits for the owner only when it gets the `needs-owner` label (goldens, `.github/`, `.claude/`, the gate, `CLAUDE.md`, `REVIEW.md`); until then the owner still approves every PR. **Never submit an approving review**: sessions act through the owner's account, and the gate takes an owner approval as the owner's.
   **Open the PR as the bot, not yourself:** push the branch, then dispatch `open-pr.yml` on `main` (GitHub MCP `actions_run_trigger`, `run_workflow`, inputs `branch`, `title`, `body`, optional `base` for a stacked PR and `draft`). It opens the PR as the repo's GitHub App, assigned to the owner, so the owner can approve it; `review-tour.yml` requests the owner's review once the tour has its pictures. Find the new PR by its head branch (`list_pull_requests`), then subscribe to it as usual. Only if the run fails (see its log) open the PR directly; the owner then merges it with the admin bypass. When the owner's review has comments, address each one, reply on its thread and resolve it, then request the owner's review again (`update_pull_request` with `reviewers`): that puts the PR back on the owner's review list (`docs/automation.md`, "Review queue").
5. Keep the PR mergeable: when the PR gets the `needs-rebase` label (set by `pr-sync.yml`) or shows conflicts, merge `main` into the branch (a merge commit, never rebase a pushed branch), resolve conflicts, rerun typecheck, lint and tests, and push. Don't merge `main` into a clean PR just because `main` moved: every push re-runs all checks. Ask only when a conflict needs a real decision.
6. CI must be green: typecheck, lint, coverage floors, E2E, CodeQL. Check the PR preview link and the bundle-size comment for UI changes.
   **UI changes add or extend the E2E flow or screenshot spec that ends on them** (a screenshot for a change one picture shows, a flow for one you have to see happen; `docs/coding-guidelines.md` §3). Nothing is tagged: the preview workflow puts the goldens the PR changes into the PR description, the screenshots before and after and recordings of the changed flows. When CI's E2E job fails on goldens for a change you meant, label the PR `update-screenshots` (GitHub MCP `issue_write`, `labels`); the bot commits the new goldens, so merge its commit before you push again.

## Subagents

- `rules-checker` – after implementing or changing game rules, ask it to check the change against the official rules. Post its rules claims table as a PR comment, and when it confirms a correction, update its page in `docs/rules/` in the same PR, with the `Test:` lines it lists for each confirmed claim, then run `pnpm rules:links` on that page.
- `pr-reviewer` – reviews the branch against `REVIEW.md` in a fresh context; replaces a paid CI reviewer because it runs in the session.
- `test-writer` – to add missing unit/property tests, e.g. when coverage drops below the floor.

More on the automation: `docs/automation.md`.

## Language

Code, comments, docs and commit messages in English.
