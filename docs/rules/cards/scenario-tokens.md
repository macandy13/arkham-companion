# Scenario tokens

Card rulings for tokens only some scenarios use. In the Clutches of Chaos (The Circle Undone) places breaches on locations and the current act, and too many breaches on a location resolve an incursion.
Source: In the Clutches of Chaos campaign guide, "Breaches and Incursions", and its scenario reference card.

## Breaches

- A breach counts on its own, apart from resources, though the box marks breaches with resource tokens: the reference card's skull adds up "doom and breaches" on a location, and no effect that gains or spends resources touches them.
  Test: [`packages/engine/src/board_view.test.ts › breaches › lists breaches on a location among its other tokens, apart from resources`](../../../packages/engine/src/board_view.test.ts#L2573)
- Only a scenario that uses breaches offers them, on its locations and its act.
  Test: [`packages/engine/src/board_view.test.ts › breaches › names the token kinds of $scenario`](../../../packages/engine/src/board_view.test.ts#L2590)

## Placing breaches and incursions

- Breaches placed on a location go on one at a time; "When a breach would be placed on a location with 3 breaches: Instead, resolve an incursion at that location" (agenda 1a, the scenario's only agenda), so a location never holds a 4th.
  Test: [`packages/engine/src/breaches.test.ts › placing breaches on a location › places them on a location with fewer than 3 breaches, up to its 3rd`](../../../packages/engine/src/breaches.test.ts#L49)
  Test: [`packages/engine/src/breaches.test.ts › placing breaches on a location › places the breaches after an incursion on the emptied location again, one at a time`](../../../packages/engine/src/breaches.test.ts#L69)
- An incursion removes all breaches on the location, then places 1 doom on it, then 1 breach on each connecting location; this can chain-react.
  Test: [`packages/engine/src/breaches.test.ts › placing breaches on a location › resolves an incursion instead of a 4th breach: breaches off, 1 doom on, 1 breach on each connecting location`](../../../packages/engine/src/breaches.test.ts#L57)
  Test: [`packages/engine/src/breaches.test.ts › placing breaches on a location › chain-reacts: an incursion that breaches a location with 3 resolves one there, which places no breach back where one resolved`](../../../packages/engine/src/breaches.test.ts#L77)
- "Once an incursion is resolved at a location, breaches from other incursions cannot be placed on that location for the remainder of that phase." A breach placed there by any other effect still goes on, and a card that resolves an incursion there (Toil and Trouble) still resolves one, even with fewer than 3 breaches.
  Test: [`packages/engine/src/breaches.test.ts › ResolveIncursion › resolves an incursion at a location with fewer than 3 breaches too`](../../../packages/engine/src/breaches.test.ts#L91)
  Test: [`packages/engine/src/breaches.test.ts › ResolveIncursion › keeps breaches from a later incursion off a location that had one this phase, but not a breach placed on it directly`](../../../packages/engine/src/breaches.test.ts#L101)
  Test: [`packages/engine/src/breaches.test.ts › ResolveIncursion › forgets the incursions of a phase as the next one begins`](../../../packages/engine/src/breaches.test.ts#L117)
- "Place 1 breach on a number of different random locations": the locations are all chosen first, among every location in play, then the breaches go on them one at a time, so an incursion one causes resolves before the next breach. With fewer locations in play than asked, each gets one.
  Test: [`packages/engine/src/breaches.test.ts › PlaceBreachesAtRandom › picks $picked different locations for $what and places 1 breach on each`](../../../packages/engine/src/breaches.test.ts#L142)
- Agenda 1a: "When doom would be placed on this agenda: Instead, place 1 breach on a number of different random locations equal to 1 more than the number of investigators." The mythos phase's doom and any card effect's doom on the agenda become those breaches, once for each placement however much doom it would place (one "would be placed" moment); the agenda never takes doom, so only doom on locations (from incursions) and other cards counts towards its threshold.
  Test: [`packages/engine/src/breaches.test.ts › an agenda whose doom becomes breaches (doomInstead) › places 1 breach on 1 more random locations than investigators instead of doom on the agenda`](../../../packages/engine/src/breaches.test.ts#L174)
- Acts 1a (v. I and v. II): "When this act advances, move all of the breaches on it to the next act." The breaches go onto act 2, and every other token leaves the act as usual. The backs of both acts 1a are enemies (Anette Mason 05286b, Carl Sanford 05288b), which spawn as the act advances.
  Test: [`packages/engine/src/breaches.test.ts › an act that hands its breaches on to the next act (passesTokensOn) › moves the 4 breaches on act 1 onto act 2 as act 1 advances, and takes its clue off as usual`](../../../packages/engine/src/breaches.test.ts#L191)
- Our reading: the breaches stay on act 1 while its reverse side resolves and go onto act 2 as it becomes the current act, since act 2 is not in play before that. Only Carl Sanford (act 1a v. II's back) could notice it: his Forced ability triggers after breaches are removed from the current act, and whether the hand-on counts as such a removal is unruled; he is played by hand.
  Test: [`packages/engine/src/breaches.test.ts › an act that hands its breaches on to the next act (passesTokensOn) › keeps the breaches on act 1 while its reverse side resolves, so a breach it removes there is not handed on`](../../../packages/engine/src/breaches.test.ts#L210)
