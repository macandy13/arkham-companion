# Poison

Card rulings for The Forgotten Age's poison. An investigator is poisoned while a Poisoned weakness is in their threat area: the weakness says only "You are poisoned" and has no effect of its own, other cards read it. Each investigator holds at most one (Limit 1 per investigator).
Source: the Poisoned weakness card (04102) and the cards that read it.

## Who is poisoned

- Creeping Poison ("Each investigator who is poisoned takes 1 damage") damages each investigator with a Poisoned weakness in their threat area, the drawer too, and nobody else.
  Test: [`packages/scenarios/src/the_forgotten_age/encounter_sets.test.ts › The Forgotten Age shared treacheries › Creeping Poison › damages only $poisoned, who is Poisoned, when alice draws it`](../../../packages/scenarios/src/the_forgotten_age/encounter_sets.test.ts#L243)
- An effect on "each investigator with such a card in their threat area" reads the threat area as the effect resolves.
  Test: [`packages/engine/src/triggers.test.ts › each investigator with a card in their threat area › damages bob with a Poison in his threat area, not carol with a Curse or alice with none`](../../../packages/engine/src/triggers.test.ts#L5258)

## Becoming poisoned

- Snake Bite: on a failed agility (3) test its drawer must either deal 5 damage to an Ally asset they control, which the players carry out, or take 1 direct damage and, if they are not poisoned, put a set-aside Poisoned weakness into their threat area. The Poisoned belongs to the direct-damage option only. Passing does nothing.
  Test: [`packages/scenarios/src/the_forgotten_age/encounter_sets.test.ts › The Forgotten Age shared treacheries › Snake Bite › deals alice 1 direct damage and poisons her when she fails and picks direct damage`](../../../packages/scenarios/src/the_forgotten_age/encounter_sets.test.ts#L290)
  Test: [`packages/scenarios/src/the_forgotten_age/encounter_sets.test.ts › The Forgotten Age shared treacheries › Snake Bite › hands the 5 damage to her ally to the players and leaves alice unpoisoned when she picks her ally`](../../../packages/scenarios/src/the_forgotten_age/encounter_sets.test.ts#L303)
  Test: [`packages/scenarios/src/the_forgotten_age/encounter_sets.test.ts › The Forgotten Age shared treacheries › Snake Bite › leaves alice unhurt and unpoisoned when she passes`](../../../packages/scenarios/src/the_forgotten_age/encounter_sets.test.ts#L281)
  - Without an Ally, the ally option can't be chosen; the engine doesn't track assets, so the players keep to this at the table.
- "If you are not poisoned, put a set-aside Poisoned weakness into play" does nothing for a poisoned investigator: a second Poisoned can't enter their threat area (Limit 1 per investigator, [Limits Pertaining to Play Areas](https://arkhamdb.com/rules#Limits_Pertaining_to_Play_Areas)).
  Test: [`packages/scenarios/src/the_forgotten_age/encounter_sets.test.ts › The Forgotten Age shared treacheries › Snake Bite › leaves the set-aside Poisoned where it is when alice is already Poisoned`](../../../packages/scenarios/src/the_forgotten_age/encounter_sets.test.ts#L320)
- Poisonous Spores (Heart of the Elders), at the end of the round: each poisoned investigator at the attached location takes 2 horror, each one there who isn't poisoned puts a set-aside Poisoned into play in their threat area "instead", then the spores are discarded. Our reading: the horror reads who was poisoned as the round ends, so read in order or at once, an investigator the spores poison takes no horror that round, and an already poisoned one gets no second Poisoned (Limit 1 per investigator).
  Test: [`packages/scenarios/src/heart_of_the_elders/heart_of_the_elders_part_one.test.ts › Heart of the Elders, Part 1 Poisonous Spores on the Mouth of K’n-yan, Roland and Daisy there, Daisy already poisoned › deals Daisy, who is poisoned, 2 horror, leaving her the one Poisoned she had`](../../../packages/scenarios/src/heart_of_the_elders/heart_of_the_elders_part_one.test.ts#L323)
  Test: [`packages/scenarios/src/heart_of_the_elders/heart_of_the_elders_part_one.test.ts › Heart of the Elders, Part 1 Poisonous Spores on the Mouth of K’n-yan, Roland and Daisy there, Daisy already poisoned › puts a set-aside Poisoned into Roland’s threat area, with no horror, then discards the spores`](../../../packages/scenarios/src/heart_of_the_elders/heart_of_the_elders_part_one.test.ts#L331)
