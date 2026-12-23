# Keys

[Keys](https://arkhamdb.com/rules#Keys) (The Circle Undone's For the Greater Good, later campaigns).

- A scenario that uses keys sets them aside in its setup; For the Greater Good sets aside the skull, cultist, tablet and elder thing keys.
  Test: [`packages/engine/src/setup.test.ts › compileSetup setAsideKeys › sets the four keys aside as the game starts`](../../packages/engine/src/setup.test.ts#L1587)
- Card effects place a random set-aside key on a location, an enemy or a story asset ("Place 1 random set-aside key on it"); with none left set aside, nothing is placed.
  Test: [`packages/engine/src/keys.test.ts › placing a random set-aside key › places $placed on the Vault with $setAside set aside`](../../packages/engine/src/keys.test.ts#L54)
  Test: [`packages/engine/src/keys.test.ts › placing a random set-aside key › places one of the two set-aside keys, leaving the other set aside`](../../packages/engine/src/keys.test.ts#L64)
  Test: [`packages/engine/src/keys.test.ts › a location that places a key as it is revealed › puts the one set-aside key on the Lobby as Alice reveals it`](../../packages/engine/src/keys.test.ts#L148)
- As a [free] ability, an investigator takes control of each key on their location once it has no clues. The rule doesn't say where the investigator must be; the app reads it as at the location, like a location's own abilities and its clues.
  Test: [`packages/engine/src/keys.test.ts › taking the keys of a cleared location › gives Alice every key on the Lobby, which has no clues`](../../packages/engine/src/keys.test.ts#L75)
  Test: [`packages/engine/src/keys.test.ts › taking the keys of a cleared location › refuses Carol the key on the Vault while it still has clues`](../../packages/engine/src/keys.test.ts#L87)
- As an [action] ability, an investigator gives any number of their keys to another investigator at the same location.
  Test: [`packages/engine/src/keys.test.ts › giving keys › lets Alice give the skull key to Bob in the Lobby`](../../packages/engine/src/keys.test.ts#L98)
  Test: [`packages/engine/src/keys.test.ts › giving keys › refuses Alice giving $case`](../../packages/engine/src/keys.test.ts#L132)
- The players can move any key the scenario set aside anywhere by hand, for the card effects the app doesn't carry out.
  Test: [`packages/engine/src/keys.test.ts › moving a key by hand › refuses $case`](../../packages/engine/src/keys.test.ts#L176)
- Not modelled yet (MC8.12c #2250): paying the action to give keys and its attacks of opportunity; the keys of an enemy that leaves play (to the investigator who caused it, otherwise its location) and of an eliminated investigator (to their location).
