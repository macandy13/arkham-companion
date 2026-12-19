# Decisions

Where the players must choose, or the engine needs an answer it cannot know (a skill test result, a spawn location, "advance the agenda?"), it puts a [`Decision`](../../packages/engine/src/state.ts) into `pending`.

- Each option carries the commands it triggers, so outcomes are data; counts the players may adjust are written as `{ answer: 'damage' }` placeholders, and an option's one count (`DecisionOption.amount`) as `{ answer: 'amount' }`.
- Basic action tests are tests like a card's, their results in the options: investigate discovers `{ answer: 'amount' }` clues (`DiscoverClues` with `investigation`), fight deals that much damage (`MoveTokens` from the pool) or, failed, its damage to the other investigator engaged with the enemy (`FailedAttack`), evade evades (`EvadeEnemy`), and each outcome ends with `EndSkillTest`, as a card's test does. The test names its action (`SkillTest.action`). The results are read as the answer arrives, so corrections made meanwhile count: a discovery takes what the location still has, a failed attack goes to whoever the enemy is engaged with then.
- Options are answered by readable name (`optionNamed`), so options that pick a card are labelled with [`cardOptionLabels`](../../packages/engine/src/decisions.ts): the printed name, with the location added for copies of one card ("Ghoul Minion (Cellar)") and a number where that still leaves two alike.
- `ResolveDecision` runs the chosen option; for a skill test it records `SkillTestResolved` and, when the answer lists the tokens the app drew (`revealed`), a `ChaosBagChanged` removal for each bless and curse among them, which go back to their pool; while a decision is pending, only answers, `ManualAdjust` and `SpendResources` (paying for a fast player card played in the decision's window, Dodge or Lucky!) are allowed.
- Each decision names its `decider`: the lead investigator for a choice the rules leave to the group (Rules Reference, "Choices"), or the investigator a rule names, such as the one who drew an enemy for its spawn location ([`chooseLocation`](../../packages/engine/src/engagement.ts)'s `decider`).
- A decision about a card goes when that card leaves (defeated, evaded, an advanced agenda or act), and an enemy phase attack question (`attackDecision`, kind `enemyPhase`) goes when the investigator it asks leaves the game, as their enemies leave them. An open new-lead question is withdrawn (`DecisionWithdrawn`) and asked again among those left when another investigator leaves before it is answered ([`elimination.ts`](../../packages/engine/src/elimination.ts)).

Card data asks with `leadDecides` ("the lead investigator must decide") or `youMustEither` (the investigator the window names), an `AbilityChoice` whose options run ability effects.

- A part that touches player cards ("draw 2 cards") is only in the option's label, for the players to do at the table.
- Before an ability asks, a dry run of each option's commands drops the ones the engine would reject (spending a clue nobody has) or that would emit no event (healing nobody's damage); an option with no commands is done at the table and stays.
- A choice with no option left is not asked; a choice nested in a test's outcome is asked as it is.

Skill tests ([`skill_tests.ts`](../../packages/engine/src/skill_tests.ts)) carry a suggestion from:

- the printed skill,
- its lasting boost (`Investigator.skillBoosts`: what player cards in play add, such as an ally's +1 combat, which the players set with a `ManualAdjust` of kind `skillBoost` and which lasts until they change it),
- the cards in play that change the skill ("You get -1 [willpower]", `skillChanges`), a step each,
- one player-entered modifier
- and the chaos tokens.

Its difficulty is the card's value with its modifiers (`effectiveValue`). A test against a card value keeps how it was made (`SkillTest.modifiedFrom`: the printed value and each card's `CardChange`, from `modifiedValue`), so the trace has a `{ kind: 'card', cardId }` step per card in play that changes it ("Obscuring Fog +2").

The tokens are drawn as the players draw them by [`drawTokens`](../../packages/engine/src/draw_tokens.ts): one, then another while the last is a bless, curse, frost or blood token or a symbol token whose reference card says to reveal another (`SymbolTokenEffect.revealsAnother`, read for the tester as `tokensRevealingAnother`), until a second frost, which ends the reveals and fails the test (`revealsMore`, `skillTestSuggestion`). A location can add one more reveal to a test of a basic action (`CardStats.extraTokenWhile`: Lakeside while investigating it, read from the test's subject so In the Know counts, Wooden Bridge while evading there): once a reveal is done, the next token starts a reveal of its own, which it resolves too, and `drawFinished` counts the reveals over every drawn token, ignored ones too, so it happens once per test. Both come in as `RevealRules` (`revealRules`, from `BoardView.revealRules` for the test), which the draws and the odds (`skillTestOdds`) take. It takes its random numbers from the caller, since a draw is not game state: the app's "Draw a token" passes `Math.random`, the play tester its seeded random.

Player cards change a draw after it is out (ME.24), so the dialog keeps it as a [`TestDraw`](../../packages/engine/src/draw_tokens.ts), still outside game state: each drawn token is resolved, cancelled or ignored, and may be treated as another token. Pure functions change it as the cards say (`revealAnother`, `withTokenState`, `treatTokenAs`, `redrawToken`, which puts the token back and draws in its place, `replaceToken`, which swaps it for a token of a kind the players pick from the bag), and `continueDraw` draws on until `drawFinished`. Cancelling, ignoring or redrawing a token also puts back the tokens it made the tester reveal (`DrawnToken.chained`). The calculation gets only `resolvedTokens`; the answer sends the resolved ones as they came out (`revealedTokens`) as `revealed`, since a cancelled or ignored token counts as never revealed.

Before the draw, [`skillTestOdds`](../../packages/engine/src/skill_test_odds.ts) works out how likely the test is to pass from the bag: every way `drawTokens` could draw, each valued by `skillTestSuggestion`. A draw with a token the engine has no number for (the elder sign, a symbol whose effect replaces its number) counts as `unknown` rather than a guess. Draws that revealed the same tokens share their odds, so a bag full of bless and curse tokens stays quick.

A symbol token's value comes from the reference card side for the difficulty: its printed `modifier`, or `counted`, a value the table decides as the test resolves ([`CountedToken`](../../packages/engine/src/abilities/types.ts)). That is data, read by `countedTokenValue` with the ability references: "-X" where X counts what a reference names (`count`: "Ghoul enemies at your location"), sums or takes the highest of a `Quantity` ("clues you control", "most doom on a Cultist enemy"), or reads the doom in play or the act's number, `times` over and `plus` more; or a number that changes with an `AbilityCondition` ("-4 instead at a Ritual Site"). `you()` is the tester and `yourLocation()` where they test.

What a symbol token does beyond its value is data too (`SymbolTokenEffect.effects`, `TokenEffect`): ability effects with a timing, as the token is revealed or only if the test fails, and an optional `AbilityCondition` ("if there is a [[Ghoul]] enemy at your location"). [`tokenEffectCommands`](../../packages/engine/src/token_effects.ts) turns the symbol tokens an answer reveals (`ResolveDecision.revealed`) into `ResolveEffect`s in the test's window (the tested card, the tester as "you", their location as "your location"), which `handle` runs around the triggered abilities: the effects as the token is revealed before them, as ST.4 comes first, and the "if you fail" ones after them, with the option's results (ST.7), as they depend on the outcome. An answer without the drawn tokens (the players' own bag) resolves none, and the players do them by hand. A scenario writes them with `ifYouFail` and `asRevealed` on its reference card (`referenceCard`).

Sealed tokens are out of `GameState.chaosBag` (`SealChaosToken`, `ReleaseChaosToken`, rules "Skill tests"), so no draw reveals them.

The answer stays the players' pass or fail.

## Extension points

- **Ask the players something:** return a `RequestDecision`; helpers for common shapes are in [`decisions.ts`](../../packages/engine/src/decisions.ts).
- **A new kind of question:** a `DecisionKind`, plus its debug sentence in [`describe_decision.ts`](../../packages/engine/src/describe_decision.ts). A new adjustable count is a name in `NAMED_AMOUNTS`.
- **A new skill-tested action:** a `TestedAction`, and its handler raising the test with its results as the options' commands (`skillTest` in [`skill_tests.ts`](../../packages/engine/src/skill_tests.ts)).
- **A board-dependent token value ("-X"):** a `CountedToken` on the reference card side (`SymbolTokenEffect.counted`), written with the scenarios' `referenceCard`; a new thing to count is a `TokenX` kind, read in `countedTokenValue`.
