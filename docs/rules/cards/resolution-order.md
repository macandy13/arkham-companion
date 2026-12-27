# Resolution order

Card rulings for [Damage, horror and defeat](../damage-horror-and-defeat.md) and [Skill tests](../skill-tests.md).
Each part of a card resolves in the order its text gives, and "when" abilities resolve before what triggers them ([Timing of forced effects](../timing-of-forced-effects.md)).
The cards below need a stand-in for that order in the engine, or a ruling on what follows a test.

- "When [this enemy] attacks: heal 1 damage from him" ("Wolf-Man" Drew) resolves after the attack in the engine, a stand-in for "when".
  Test: [`packages/engine/src/triggers.test.ts › enemies that heal or ready themselves › heals 1 damage from an enemy after it attacks, as "Wolf-Man" Drew does`](../../../packages/engine/src/triggers.test.ts#L4580)
  - It only matters when a player card damages him during his attack (Guard Dog), which the players resolve by hand, healing him first.
  - A cancelled attack (Dodge) heals him neither in the rules nor in the engine: cancelling an attack stops the enemy's abilities on it too (FAQ on Yithian Observer: "neither attack nor forced effect triggers").
- On Wings of Darkness's "Then, disengage with each non-[[Nightgaunt]] enemy engaged with you and move to a [[Central]] location" follows the test whether it passed or failed, and does nothing for a drawer the fail defeated ([Skill tests, "Results that defeat the tester"](../skill-tests.md#results-that-defeat-the-tester)).
  Test: [`packages/scenarios/src/the_midnight_masks/cards.test.ts › The Midnight Masks card abilities › On Wings of Darkness › deals 1 horror and 1 damage for a failed test, then moves alice to Rivertown without the Wizard but with the Nightgaunt`](../../../packages/scenarios/src/the_midnight_masks/cards.test.ts#L680)
  Test: [`packages/scenarios/src/the_midnight_masks/cards.test.ts › The Midnight Masks card abilities › On Wings of Darkness › deals the damage of a failed test too when its horror defeats alice`](../../../packages/scenarios/src/the_midnight_masks/cards.test.ts#L658)
  - The drawer picks the Central location when there are several (our reading of "you … move"; the RR's "Choices" gives open choices to the lead).
  - Their own location is not one to move to ([Move](https://arkhamdb.com/rules#Move): a move to the current location can't happen), so they stay when it is the only one.
  - A disengaged enemy is ready and unengaged, so once the drawer has moved it engages whoever is still at its location, the drawer included when they stayed ([Enemy Engagement](https://arkhamdb.com/rules#Enemy_Engagement): "any time a ready unengaged enemy is at the same location as an investigator"; checked after the whole sentence, our reading).
- Ill Omen's "Choose a location where there is at least 1 investigator. Place 1 doom on that location. Each investigator at the chosen location takes 1 horror." chooses once: the doom and the horror go to the same location, and the horror resolves after the doom.
  Test: [`packages/engine/src/triggers.test.ts › a location chosen once for several effects (onChosen) › puts the doom and the horror both where alice chose: the shrine and bob`](../../../packages/engine/src/triggers.test.ts#L4013)
  Test: [`packages/scenarios/src/the_forgotten_age/encounter_sets.test.ts › The Forgotten Age shared treacheries › Ill Omen › places 1 doom on the canyon and 1 horror on bob alone when alice, its drawer, chooses the canyon`](../../../packages/scenarios/src/the_forgotten_age/encounter_sets.test.ts#L470)
  - The drawer chooses alone: the card has Peril, and the FAQ on Terror from Beyond has the drawer of a Peril "choose" revelation decide on their own ([Peril](https://arkhamdb.com/rules#Peril), [FAQ](https://arkhamdb.com/card/02101)).
    Test: [`packages/engine/src/triggers.test.ts › a location chosen once for several effects (onChosen) › asks alice, its drawer, once, among the hall and the shrine where investigators are`](../../../packages/engine/src/triggers.test.ts#L4001)
  - Only locations with an investigator are offered, and with one such location nobody is asked.
    Test: [`packages/engine/src/triggers.test.ts › a location chosen once for several effects (onChosen) › asks nothing when only one location qualifies: alice and bob share the hall`](../../../packages/engine/src/triggers.test.ts#L4061)
