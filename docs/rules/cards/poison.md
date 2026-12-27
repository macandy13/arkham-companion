# Poison

Card rulings for The Forgotten Age's poison. An investigator is poisoned while a Poisoned weakness is in their threat area: the weakness says only "You are poisoned" and has no effect of its own, other cards read it. Each investigator holds at most one (Limit 1 per investigator).
Source: the Poisoned weakness card (04102) and the cards that read it.

## Who is poisoned

- Creeping Poison ("Each investigator who is poisoned takes 1 damage") damages each investigator with a Poisoned weakness in their threat area, whoever drew it, and nobody else.
  Test: [[`packages/scenarios/src/the_forgotten_age/encounter_sets.test.ts › The Forgotten Age shared treacheries › Creeping Poison › damages bob, who is Poisoned, and not alice, who drew it`](../../../packages/scenarios/src/the_forgotten_age/encounter_sets.test.ts#L227)]
- An effect on "each investigator with such a card in their threat area" reads the threat area as the effect resolves.
  Test: [[`packages/engine/src/triggers.test.ts › each investigator with a card in their threat area › damages bob with a Poison in his threat area, not carol with a Curse or alice with none`](../../../packages/engine/src/triggers.test.ts#L4732)]
