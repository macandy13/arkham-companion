# Scenario tokens

Card rulings for tokens only some scenarios use. In the Clutches of Chaos (The Circle Undone) places breaches on locations and the current act; its incursions come with the scenario itself.
Source: In the Clutches of Chaos campaign guide, "Breaches and Incursions", and its scenario reference card.

## Breaches

- A breach counts on its own, apart from resources, though the box marks breaches with resource tokens: the reference card's skull adds up "doom and breaches" on a location, and no effect that gains or spends resources touches them.
  Test: [`packages/engine/src/board_view.test.ts › breaches › lists breaches on a location among its other tokens, apart from resources`](../../../packages/engine/src/board_view.test.ts#L2573)
- Only a scenario that uses breaches offers them, on its locations and its act.
  Test: [`packages/engine/src/board_view.test.ts › breaches › names the token kinds of $scenario`](../../../packages/engine/src/board_view.test.ts#L2590)
