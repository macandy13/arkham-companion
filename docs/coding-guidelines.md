# Coding guidelines

How code in this repo should look, so every task lands in the same style.
`CLAUDE.md` holds the hard ground rules (pure engine, Command → Events → reducer, …); this file holds the conventions. When in doubt, match the surrounding code.

## 1. Code

- **Readable and concise.** Write for the next reader. Prefer the obvious solution over the clever one, but don't pad.
- **Small functions.** A function does one thing at one level of abstraction. If it needs section comments, scrolling, or more than a few levels of nesting, split it into named helpers. Roughly: past ~30 lines, look for a split.
- **Descriptive names.** Names say what a value _is_ (`encounterDeck`, `defeatedInvestigators`), functions say what they _do_ (`drawEncounterCard`). Single letters only for tiny lambdas and indices (`cards.map((c) => c.code)`). No abbreviations beyond common ones (`id`, `rng`, `i`).
- **File names use underscores, never dashes.** Source files and directories under `packages/` and `apps/` are `snake_case` (`handle_board.ts`, `the_gathering/`), so a name reads like an identifier and imports stay consistent. Names a tool dictates are exempt (`pnpm-workspace.yaml`, `release-please-config.json`, `.claude/` agent and hook files, `docs/*.md`).
- **Pure functions by default.** Compute and return new values instead of mutating arguments or touching globals. Push side effects (storage, network, DOM, time) to the edges and keep them thin, so the logic in between is trivially testable.
- **Immutable data.** Use `readonly` in types and spread/`map`/`filter` over in-place mutation.
- **One exception to both: a builder confined to one call.** A pure function may create a mutable builder, such as `handle`'s `Resolution`, and pass it to the helpers it calls, as long as it never escapes that call. From outside the function stays pure, and inside, the helpers append to one value instead of threading states and lists through every call.
- **Early returns over nested `if`/`else`.** Handle edge cases and errors first, then the main path.
- **Strong types wherever possible.** A domain value gets its own type, never a bare `string` or `number`: branded types (`Brand` in `ids.ts`) for every kind of identifier, card codes included, so an investigator's card code can't be passed where an `InvestigatorId` is expected; literal unions over `string` for closed sets (`'physical' | 'mental'`); discriminated unions over optional flags, so illegal states are unrepresentable. Plain `string`/`number` is for free text and real quantities only.
- **Dispatch over a closed union is an exhaustive `switch`.** Branching on a discriminant (`matcher.by`, `event.type`) or a literal union is a `switch` whose `default` returns `assertNever(value)` (`@arkham/util`), not an `if`/`else` chain, so adding a variant fails to compile at every dispatch instead of falling into the last branch.
- **Options objects for unclear arguments.** A function with more than one non-obvious parameter (several numbers, booleans or strings in a row) takes an options object, so call sites read `location({ code, shroud: 2, cluesPerInvestigator: 1 })` instead of `location(code, 2, 1)`.
- **Never swallow a caught error silently.** A `catch` either rethrows or logs a `console.warn` with context; a fallback is fine, a silent one is not. The error is always bound (`catch (error)`) so it can be passed on. The engine has no console and turns errors into rejections instead. ESLint rejects empty `catch` blocks (a comment alone does not count).

  ```ts
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch (error) {
    console.warn('Could not save settings; they apply for this session only.', error);
  }
  ```

- **Components take explicit props.** A web component takes what it shows as named props (the whole `BoardView` as `board`) rather than the store; only a screen, and the parts that change what lives outside the game's steps (the export, the reliance setting, the resolution), reach the store. The one exception to props is the play screen's `PlayProvider` (`usePlay`): the open game's `GameActions` and `busy`, which nearly every control on the board needs and none decides anything by.
- **No dead code, no speculative abstractions.** Delete unused code; generalise once the second caller appears (see "Generic before specific").

## 2. Comments

**Doc comments** are required: every exported interface, type, class and non-trivial (top-level) function gets one explaining its purpose and, where it isn't obvious, how it relates to other types (which reducer produces it, which ID it refers to). See `CLAUDE.md`.

**In-code comments** (inside function bodies) explain **why**, never **what**. The code itself (names, types, small functions) should already say what happens.

- Write one when the motivation is not obvious from the code: a rule from the game, a workaround, a deliberate trade-off, a non-obvious invariant, why the simpler-looking alternative is wrong. These comments matter – keep them accurate when the code changes.
- Don't write comments that restate the code, narrate steps, or label sections. If you feel the need, rename or extract a function instead.
- No commented-out code and no `TODO`s without a task reference – follow-ups become sub-issues of the task issue.

## 3. Tests

**Test each claim once, in the layer that owns it.** A rule that the engine tests with blank cards is not tested again with the real card, in a component or in E2E. Each layer checks what only it can break:

- **Engine unit tests own the rules:** every rule and each of its variants, as `it.each` tables with blank cards.
- **Scenario tests own what the card adds:** its numbers, its targets, an unusual combination of rules. A card that only composes tested rules gets a row in the scenario's table, not a `describe` of its own. Printed stats, each card's copies, keywords and pictures are held to ArkhamDB by `arkhamdb_check.test.ts` (in the carddata workflow), so tests don't restate them; connection symbols, which ArkhamDB's data lacks, and the copies per encounter set, which catch a card left out, keep one table per scenario.
- **Web tests own the wiring:** a value of the view sets a control's state, a tap calls the right action. Build the board in the state the control reads (an action the view reports as forbidden), never from the rule that produces it (no treacheries with restrictions in a component test). One table per kind of control.
- **E2E flows own journeys across screens, goldens own looks:** a component test doesn't check what a screenshot shows (sizes, order, layout).
- **The play tester owns integration:** its bots play the real scenarios every night, so the end-to-end narratives are not extended feature by feature.
- **Drive games with `PlayTable` verbs** (`table.moveTo(alice, hallway)`); raw command literals belong in the test file of that command's handler.

- **Keep it local and readable.** A reader must understand each test from its body plus the `describe` setup right above it, without scrolling or decoding. Every card, ID, zone and value an assertion checks is written there with a readable name. No generated or positional IDs (`d0`, `L1`), no cryptic codes (`'SUR'`), no shared fixtures whose contents matter but sit far away, no hidden defaults that affect the result. Helpers may build state, but their call site names what they build:

  ```ts
  // Bad: what is `d0`, what does `SUR` do, where is it?
  const state = started({ deck: ['SUR', 'DUL'] });
  expect(order(after, deck)).toEqual(['d0']);

  // Good: the cards, IDs and zones are in the test.
  const state = startedWith(
    {
      deck: [card('surge_treachery', 'surge_card'), card('plain_treachery', 'after_surge')],
    },
    { aliceAt: hall },
  );
  expect(idsIn(after, encounterDeck)).toEqual(['after_surge']);
  ```

- **Build the table with `newGame()` and blank cards.** Both have boring defaults, and a test passes only what it depends on (`blankLocation('study', { shroud: 2 })`, `.withInvestigator(alice, { tokens: { clue: 2 } })`). A describe-level builder holds the common table, and each test chains the cards it is about itself (`table.withCard(ghoul, ghoulCard, engagedWith(alice)).start()`) instead of calling a file-local setup helper; a pattern several test files need becomes a `with*` method or an engine helper (zone constants, `withTurnOf`).
- **Set up with the builder, read back by name.** New and changed tests put what they start from into the builder (`withLocation(hall, hallCard, { clues: 2 })`, `withInvestigator(alice, { tokens: { doom: 1 } })`) rather than playing `ManualAdjust` or `AdjustInvestigator` commands before the action, unless those commands are what the test checks. Assertions read investigators by id (`requireInvestigator(state, alice)`, `tokensOf(state, alice)` for their token counts, `table.board.investigator(alice)`), never by position (`state.investigators[0]`).
- **Shared test helpers** live in `packages/engine/test/utils/` (standard investigators, scenario definition builders, `startScenario`, `run`, `codesIn`, `rejectionOf`, `answer`, `pendingIds`); import them from `../test/utils` in the engine and `@arkham/engine/test/utils` elsewhere. Add a helper there once a second test file needs it.
- **Web test helpers** sit next to the module they stand in for, in a `*.test_support.ts(x)` file that coverage ignores: `actionsOn(table)` in `apps/web/src/state/gameActions.test_support.tsx` gives `GameActions` that play on a table the test built, and a part of the play screen drawn alone is wrapped in `<PlayingOn table={table}>` from the same file (with `busy` to disable it, or its own `actions` to spy on a verb), the one provider tests use. A wiring test puts the board in the state its control reads with `boardWhere(board, { actionCost: … })`, `locationWhere(board, study, { forbidden: ['investigate'] })` or `investigatorWhere(board, alder, { forbidden: { cards: ['play'] } })` from `apps/web/src/state/boardWhere.test_support.ts`, not with the card whose rule produces it.
- **One behaviour per test**, named as a sentence about behaviour: `it('rejects moving a card into its own zone')`.
- **Exception: end-to-end scenario tests** (`packages/scenarios/src/*/*end_to_end.test.ts`; a scenario may have one per path to a resolution) may be one long narrative test that plays the scenario in order, with short phase/turn comment headers (`// Round 2 – investigation: Roland's turn`) and assertions in place. When a later scenario's game plays on from its log, the narrative is a function in the scenario's `end_to_end.test_support.ts` (log in, log out), which its `end_to_end.test.ts` and the later scenarios' tests call. The campaign's start for those games (`newAshCampaign`) sits in the campaign's `campaign.test_support.ts`.
- **A rule that changes how a whole game plays shows up at the table.** A new phase step, a new way to reach a resolution or a new kind of turn gets a step in an end-to-end scenario test, linked next to the rules claims in the PR description's folded "Everything else" box. Every other rule is covered by its unit tests and the play tester.
- **Flow tests play a `PlayTable` and read it back through `BoardView`** (`packages/engine/src/play_table.ts`, `board_view.ts`): every test that plays a scenario through phases and turns sets up and drives the game with the same table instead of its own command lists, so all flow tests read alike. Unit tests of single rules stay fine-grained in the engine. Scenario card tests drive the table with its verbs too (`useCardAction`, `drawEncounterCard`, `resolveRevelation`, `resolveTest`, `rejectionOf(() => table.…)` for a refusal); a raw command literal stays in that command's own engine test, or goes through `table.play` for a step no verb covers (a scenario decision's `answer(...)`, an attack a card deals). Older scenario tests move over when a change touches them (The Midnight Masks' `cards.test.ts` is an example).
- **Arrange – act – assert**, separated by blank lines; no logic (loops, conditionals) in assertions.
- **Test through the public API** of the module (commands in, events/state out for the engine), not internals.
- **Invariants are covered by example-based table tests** (`it.each` over a few named, readable cases), not property-based testing. Unit tests for concrete rules and edge cases.
- Never use real card text, ArkhamDB JSON or images in fixtures; the hand-written test scenario uses real codes and names with hand-entered stats only (see `CLAUDE.md`).

**E2E flow specs** (`apps/web/e2e/`) walk through user journeys; the ones whose end state a PR changes are recorded as screencasts into its description (`docs/automation.md`). Keep them few and stable:

- **A UI PR shows its change, and only its change, without tagging anything.** Each flow and shot has a committed golden per device (`apps/web/e2e/__screenshots__/`) that CI's E2E job compares its end picture with: a PR that changes what a screen shows updates them by labelling the PR `update-screenshots` (or dispatching `update-screenshots.yml`), which commits the new goldens from CI's runner, never from a local machine. The preview workflow shows the goldens the PR changes: the shots before and after, and recordings of the flows whose golden changed. A PR that changes the UI adds or extends the flow or shot that ends on its change (a new test in its journey's spec for a new screen or interaction), since a change only in the middle of a flow is not caught.
- **One spec per user journey, not per feature.** A UI change extends the journey it belongs to before it adds a new one. Cap: 8 specs; past that, merge journeys.
- **They check wiring, not rules.** Game rules are tested in engine unit tests; a flow only asserts that the screen reacts and the journey completes.
- **Locate by role and accessible name** (`getByRole('button', { name: … })`), never by CSS class or DOM shape – the markup rules make this always possible.
- **Narrate with steps.** Group the flow into `test.step('Create an empty game', …)` blocks named as what the user does; the names are shown as captions in the screencast.
- **Deterministic.** Start from a fixed state (seeded game) so every recording of the same code looks the same.

**E2E screenshot specs** (`apps/web/e2e/shots/`) show situations: one spec per screen, one test per situation, photographed as the test ends. They are the cheap way to show a change that is a look, not a journey:

- **Pick the lighter recording.** A change you can judge from one picture (a new panel, a state of a screen, a layout change) gets a screenshot; a change you have to see happen (an interaction, a sequence of screens) gets a flow. A PR may add both.
- **Short and still.** A shot test only brings the screen into its situation, with fixtures doing the work (`resumeImportedGame` with a prepared export), and asserts that the situation is shown; the screenshot is taken after the last line, so it ends with the screen settled. Name it after what it shows (`'the house map with Alder in the Hallway'`), since the name is the caption.
- **Deterministic** like flows: fixed exports and seeds, so the same code gives the same picture.
- **Picture the subject, not the screen.** A golden is rewritten by every change to anything it shows, and each rewrite waits for the owner's review, so a shot or flow that is about one part of the screen names it with `pictureOf` (`e2e/fixtures/test.ts`) and its golden shows that part alone: the map (`page.getByRole('region', { name: 'Map' })`), the header (`headerSlots(page)`, `e2e/fixtures/game_regions.ts`), the investigators, a notice or a dialog. Then a change to the investigator's card no longer rewrites every map and header picture. Only the shots of a screen as players mostly see it keep the whole screen. A table skin or card style is a look of the map, so it gets one picture of the map, on the tablet only.
- **Picture a fixed catalogue.** A screen that lists the playable campaigns or scenarios (the wizard's first step) would change its picture with every scenario a campaign import adds. Its shot owns only the packs of finished campaigns (`ownPacks`, `e2e/fixtures/settings.ts`), so the wizard offers those alone and a new scenario leaves the golden as it is.
- **Phone pictures for phone layouts only.** A shot runs on the tablet and the phone, but the phone picture is worth its time only where the phone lays the subject out differently: the board (map strip, compact header, investigator strip), the wizard and picker, the campaign log page, or a dialog with phone rules of its own (the chaos bag, clue payment, placing wounds, the game log). A shot whose subject uses no phone rule (a centred question, the settings or about page, the upkeep's one-page list) or only the shared bottom sheet of card dialogs, which a few shots already picture, starts with `test.skip(isMobile, SAME_ON_A_PHONE)` (`e2e/fixtures/test.ts`). To tell, look for a `(orientation: portrait) and (max-width: 40rem)` or `(max-width: 40rem)` rule that matches the subject.
- **Main screens and states only.** Each shot is a golden on up to two devices, so the shots stay few: each screen as players mostly see it, each dialog and panel once, and each card style and playmat once. A corner case of a screen (one more variant of a dialog, a counter's value, a symbol on a tile, a refusal) goes to that screen's spec in `apps/web/e2e/states/` instead: the same kind of test on the tablet and the phone, but it turns its picture off (`test.use({ endPicture: false })`) and checks the situation by what the page holds (roles, names, text, `toMatchAriaSnapshot`). Promote a state to a shot only when a picture shows something its DOM can't, a layout or a look.

## 4. Markup (JSX/HTML)

The DOM is a clearly structured document tree – good structure _is_ accessibility.

- Use semantic elements for what content is: `header`, `main`, `nav`, `aside`, `section`, `article`, `footer`, `ul`/`ol`, `dl`, `table`, `figure`, `form`, `fieldset`/`legend`, `label`.
- **Headings form an outline:** one `h1` per screen, no skipped levels, every landmark/section that has a title gets a heading.
- **Interactive elements are native:** `button` for actions, `a` for navigation, form controls with a `label`. Never a clickable `div`.
- Give landmarks and controls an accessible name (`aria-label`/`aria-labelledby`) when visible text doesn't provide one. Use ARIA only where native semantics are insufficient.
- No presentational markup: no wrapper `div`s just for styling when an existing element can be styled, no `<b>`/`<strong>`/`<br>`, no inline `style`, no layout or utility class names (see `CLAUDE.md`).
- Every visible string goes through i18n.
- **Show results where the user acted.** Details, sheets and confirmations open next to the element that opened them (e.g. an expanded row inside the list, right after the tapped item), never at the end of a long list, so a tap never needs a scroll to see what it did.

## 5. CSS

- **Tokens first.** Raw values (colours, spacing, font sizes, radii, borders, layout sizes) live only in `apps/web/src/styles/tokens.css` as custom properties. Everything else uses `var(--…)`. A new raw value means a new token, named by its role (`--color-danger`, not `--red`).
- **Readable colours.** A colour text is set in reaches a contrast of 4.5 against what it is printed on, in every table skin and on the paper (WCAG AA). [`contrast.test.ts`](../apps/web/src/styles/contrast.test.ts) checks the text tokens; a new pair of text and background tokens joins its table. [`e2e/accessibility.spec.ts`](../apps/web/e2e/accessibility.spec.ts) runs axe over the main screens for names, roles and structure; a new screen joins it.
- **Spacing scale.** Margin, padding and gap use `--space-1` … `--space-5` only. If none fits, discuss extending the scale instead of using a one-off value.
- **Shared terminology.** Name things once and reuse the name: a "panel", a "card", a "stepper" means the same component everywhere and is styled in one place. If two rules look alike, extract a shared selector or token instead of copying declarations.
- **Minimal styles.** Only write what changes the browser default or the inherited value. Prefer layout primitives (`grid`, `flex` + `gap`) over margins on children.
- **Selectors follow structure.** Style by element and landmark/role within a component scope (`#shell > header`, `[aria-current]`, `button:disabled`) rather than inventing presentational classes. Keep specificity low and nesting shallow.
- **Structure files by concern:** `tokens.css` (values), `base.css` (element defaults) when it grows, then one stylesheet per component/screen next to its component.
- State lives in attributes the markup already needs (`disabled`, `aria-expanded`, `aria-current`), not in extra classes.

## 6. Helper library

Common, generic operations go into small, tested helpers instead of being re-implemented inline.

- **`@arkham/util`** (`packages/util`) holds pure, dependency-free helpers usable from every package, grouped by topic (`string.ts`, later e.g. `array.ts`, `record.ts`). Example: `stripSuffix(name, '.json')` instead of `name.endsWith('.json') ? name.slice(0, -5) : name`.
- Before writing a one-off string/array/object manipulation, check `@arkham/util` and the standard library. If it's not there and it's generic, add it there (with tests) rather than inline.
- Domain helpers stay in their package (e.g. card helpers in `packages/carddata/src/helpers.ts`, zone helpers in the engine).
- **Shared functions live next to the entity they handle.** A lookup or query that several modules need is built once, in the module of the thing it finds, and the others import it: card lookups with the cards (`cardsNamed`, `cardsOfType` in the engine's `lookup.ts`), location queries with the board (`locationsNamed`, `locationsInPlay` in `board.ts`). Before writing another `Object.values(state.cards).filter(…)`, check whether such a function exists; if not, add it there with tests. Only generic string, array and object helpers go to `@arkham/util`.
- Helpers are pure, small, total (defined for every input, including empty strings/arrays) and named after what they return.

## 7. Pull requests

A PR is reviewed on a phone, in one sitting, from the review tour in its description. Its shape decides whether the review catches the rules and design questions or drowns in plumbing. There is no line budget: the tour shows only the code that carries the change, so a PR is as large as its one idea needs.

- **One reviewable idea per PR:** one rule, one API change (commands, events, state shape), one screen or one refactor. A task that needs several of these becomes several PRs.
- **Refactoring milestones (MS)** are one PR per task, even when the task holds several ideas, since a refactor split in half leaves two ways of doing the same thing on `main`. A preparatory no-behaviour-change PR before it is still welcome.
- **Plan the slices before coding.** When a task holds several ideas, open its PRs as sub-issues of the task issue first (`M1.13a – modifier types and events`, `M1.13b – …`), so each session knows its slice and the reviewer knows what comes next.
- **Split in reading order:**
  1. preparatory `refactor:` PRs that change no behaviour: helper moves, test-util changes, renames. The description says "no behaviour change", so they can be approved by skimming;
  2. types and API: new commands, events and state, with the reducer cases and invariants;
  3. the rule or logic itself, with its unit tests;
  4. wiring and UI.
- **Stacked PRs** each target the previous PR's branch, are green on their own, and carry their position in the title (`feat(engine): add skill modifiers (M1.13, 2/3)`). Merge them in order.
- **Review fixes stay in the reviewed PR.** Answer every review thread in the PR it was raised on; never merge with open threads, and don't push the fix into a later PR of the stack. If a point is out of scope, the reply names the task it was moved to.
- **Commits in reading order** inside a PR: types and API first, then logic, then tests, then wiring, so "review by commit" tells the story.

### Writing the description

Only a PR that waits for the owner has a review tour: one that changes a screenshot golden, `.github/`, `.claude/`, the merge gate, `CLAUDE.md` or `REVIEW.md` (the gate's `OWNER_PATHS`); the preview, the tour and the review digest comment run only for these. Every other PR merges on the session's verdicts without a reader, so its description is short and plain: `Closes #n`, then three paragraphs starting `**The problem:**`, `**What changes:**` and `**How we know it works:**`, a few whole sentences each, without a tour block (the daily "Merged without you" digest reads the first two). The rest of this section is about the tour.

The reviewer reads the review tour, not the diff: the problem first, then what changes, the questions, and a short tour of only the code that carries the change, each stop with its lines and, for UI, its goldens before and after. `review-tour.yml` writes the tour into the description itself, below the tour block ([automation.md, "Review tour"](automation.md#review-tour)). Most PRs should take a minute. Use `.github/pull_request_template.md`.

- **The body is the tour.** `Closes #n`, the tour block, and one folded "Everything else" box; the workflow adds the readable tour between `<!-- tour:start -->` and `<!-- tour:end -->` below the block. Don't write the problem or the solution again above the block, and don't edit between the tour markers: the next run rewrites them (a body edit may send them back as they were). The required attribution block stays above everything. Never attribute a reason to a person ("Andy asked/chose/wanted …"); give the reason itself.
- **The tour carries the walkthrough.** A `<!-- review-tour {…} -->` JSON block at the start of a line (format: `Tour` in [`tour.ts`](../packages/review_tour/src/tour.ts)):
  - `problem`: what is wrong or missing today and why it matters, in two to four sentences, for a reader who hasn't seen the issue. Say what a player or developer runs into, not which function is involved.
  - `concept`: how the PR solves it, in two to four sentences: the idea first, then the main parts.
  - `questions`: 0–3 decisions for the reviewer. Each says what the choice is, what the PR went with (`picked`) and what the other option would mean, so it can be answered in a word; `stop` links where it shows. A smaller design, a disagreement with a review comment or an open rules reading goes here.
  - `stops`: 1–4 in reading order, one idea each: a title that says what changes, a `tag` for its kind ("Rule", "API", "UI · the dialog"), two or three sentences (what changes here, why, and what to look at in the lines), and `code` ranges of about 15 lines or fewer, with `highlight` on the line that carries it. A UI stop names its golden in `picture` (path below the project directory, `shots/game_screen.spec.ts/<test>.png`). A rule change is a stop that names its `docs/rules/` page. A refactor that changes no behaviour is one stop that says so.
  - `noPicture`: only for a PR that changes UI files but nothing on screen (a refactor), a sentence saying so; the `pictures` check otherwise fails a UI change whose tour has no picture of it. The tour pictures each changed behaviour by itself ("What changes on screen", docs/automation.md "Spotlight pictures"), so a stop's `picture` is for the golden that best shows its own change.
  - `evidence`: 1–3 things that now work, each a plain sentence (`claim`) with what shows it: the test that checks it (`test`, as `file › name`), a few lines of the API in use with their result (`example`), or a golden of the screen (`picture`). Pick whichever convinces fastest. A refactor shows that the behaviour stayed the same. A refactor or an API change also shows how calling code looks now: an `example` of the new usage with the same use before the PR in `before`, which the tour shows as "Before" and "Now". Keep example lines under about 60 characters, so they fit a phone without scrolling. The tour lists them after the stops as "How we know it works", so the reviewer trusts the tests without reading them.
  - `rest`: one short line each for the plumbing the tour leaves out (wiring, helper moves, i18n strings); the tour folds it as "Not on the tour".
- **Never a stop:** tests (they belong in `evidence`), imports, wiring, i18n strings, helper moves, lockfiles. Tests are covered by CI and the coverage floors; the one test a reviewer may want, a rule's end-to-end step, is linked in "Everything else".
- **Line numbers are at the head commit.** After a push that moves the lines a stop shows, update its ranges; the check fails when a range points past the end of a file or at a golden that doesn't exist, but a shifted range only shows the wrong lines.
- **Everything else, folded:** the rules claims table when a rule changes (claim · verdict · `docs/rules/` page) with a link to its end-to-end step, and the `docs/architecture/` page the PR updates. Leave out what has nothing.
- **Concise, but easy to read.** Write whole sentences a reader understands on the first pass, as if explaining the change to someone who knows the game but not this code:
  - Say what happens in the game or the app before naming code. "An attack of opportunity leaves the enemy ready" before `DealEnemyAttack`.
  - Explain a code name the first time it appears ("`anEnemy`, a reference the player picks from"), and use as few as the point needs.
  - One idea per sentence, with its verb. No fragments, no lists of identifiers, no arrows or semicolon chains.
  - Leave out filler ("This PR …", "In order to …") and detail the code already shows.
  - Too terse: "`kind: 'enemyPhase'` keeps step 3.3; forced kinds deal at once; `cancelled` deals nothing."
  - Clear: "Enemy phase attacks still exhaust the enemy afterwards. Every other attack, such as an attack of opportunity, is dealt at once and leaves the enemy ready. A cancelled attack deals nothing."

- **Draw it when a picture is faster.** A flow, a state machine or an order of steps reads faster as a Mermaid diagram, in a doc or the folded box. Start every block with its diagram type (`flowchart LR`, `sequenceDiagram`, `stateDiagram-v2`); without it GitHub shows an error instead of the diagram.

## 8. Docs

The rules pages (`docs/rules/`) and architecture pages (`docs/architecture/`) grow with almost every PR, often in parallel. Shape them so additions land on their own lines and don't conflict.

- **Short paragraphs.** One idea per paragraph, a few sentences at most. Start a new paragraph rather than extending a long one.
- **Enumerations are lists.** When a paragraph lists items (steps, cases, card examples, extension points), write them as a Markdown list, one item per line; numbered when the order matters.
- **Long list items get sub-items.** Give a list item a short lead sentence and put its cases or exceptions into a nested list instead of one long line.
- **One sentence per line** is fine inside a paragraph; it renders as one paragraph and diffs line by line.
- **Card rulings apart.** A ruling for one named card goes to its group page in `docs/rules/cards/`, not into the general rule ([rules.md](rules.md), "Card rulings").
- **No fragments around a list.** End the lead sentence before the list, and don't continue it after the list as a lowercase paragraph; keep "it" and "that" in the same item or paragraph as what they refer to.
