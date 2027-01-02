# Per-investigator values

[Per investigator](https://arkhamdb.com/rules#Per_Investigator): the value is multiplied by the number of investigators **who started the scenario**.

- Eliminated investigators still count.
  Test: [`packages/engine/src/timing.test.ts › a per-investigator threshold after an investigator is eliminated › still counts the defeated investigator`](../../packages/engine/src/timing.test.ts#L447)
  Test: [`packages/engine/src/doom.test.ts › Advance the act › keeps the starting player count after bob is defeated, so alice alone cannot pay`](../../packages/engine/src/doom.test.ts#L792)
- A card or guide step adjusted "for the number of players" (Into the Maelstrom's act 2 layouts) goes by the same count, the investigators who started the scenario (our reading).
  Test: [`packages/engine/src/conditions.test.ts › a condition on the number of investigators who began the game › still counts bob once he has resigned`](../../packages/engine/src/conditions.test.ts#L646)
- The product is treated as the printed value, so it is applied before any other modifier.
  Test: [`packages/engine/src/doom.test.ts › a modified doom threshold › adds +1 after scaling: an agenda printing 2 per investigator needs 5 doom for alice and bob`](../../packages/engine/src/doom.test.ts#L381)
- A modifier "per investigator" ("+1 fight per investigator") is multiplied the same way.
  Test: [`packages/engine/src/modifiers.test.ts › modifier amounts per investigator and for each point of a quantity › gives the ghoul +1 fight per investigator: 3 + 2 for alice and bob`](../../packages/engine/src/modifiers.test.ts#L529)
- "+X health per investigator, where X is the number of resources on this card" (Vault of Earthly Demise) multiplies each point of X by the player count.
  Test: [`packages/engine/src/modifiers.test.ts › modifier amounts per investigator and for each point of a quantity › gives the ghoul +1 health per investigator for each of the 2 resources on the vault: 1 + 2 × 2`](../../packages/engine/src/modifiers.test.ts#L566)
