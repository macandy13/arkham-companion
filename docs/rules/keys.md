# Keys

[Keys](https://arkhamdb.com/rules#Keys) (The Circle Undone's For the Greater Good, later campaigns).

- A scenario that uses keys sets them aside in its setup; For the Greater Good sets aside the skull, cultist, tablet and elder thing keys.
  Test: [`packages/engine/src/setup.test.ts › compileSetup setAsideKeys › sets the four keys aside as the game starts`](../../packages/engine/src/setup.test.ts#L1587)
- Card effects place a random set-aside key on a location, an enemy or a story asset ("Place 1 random set-aside key on it"); with none left set aside, nothing is placed.
  Test: [`packages/engine/src/keys.test.ts › placing a random set-aside key › places $placed on the Vault with $setAside set aside`](../../packages/engine/src/keys.test.ts#L56)
  Test: [`packages/engine/src/keys.test.ts › placing a random set-aside key › places one of the two set-aside keys, leaving the other set aside`](../../packages/engine/src/keys.test.ts#L66)
  Test: [`packages/engine/src/keys.test.ts › a location that places a key as it is revealed › puts the one set-aside key on the Lobby as Alice reveals it`](../../packages/engine/src/keys.test.ts#L158)
- As a [free] ability, an investigator takes control of each key on their location once it has no clues. The rule doesn't say where the investigator must be; the app reads it as at the location, like a location's own abilities and its clues.
  Test: [`packages/engine/src/keys.test.ts › taking the keys of a cleared location › gives Alice every key on the Lobby, which has no clues`](../../packages/engine/src/keys.test.ts#L77)
  Test: [`packages/engine/src/keys.test.ts › taking the keys of a cleared location › refuses Alice keys on the Lobby, which has none`](../../packages/engine/src/keys.test.ts#L89)
  Test: [`packages/engine/src/keys.test.ts › taking the keys of a cleared location › refuses Carol the key on the Vault while it still has clues`](../../packages/engine/src/keys.test.ts#L97)
- As an [action] ability, an investigator gives any number of their keys to another investigator at the same location.
  Test: [`packages/engine/src/keys.test.ts › giving keys › lets Alice give the skull key to Bob in the Lobby`](../../packages/engine/src/keys.test.ts#L108)
  Test: [`packages/engine/src/keys.test.ts › giving keys › refuses Alice giving $case`](../../packages/engine/src/keys.test.ts#L142)
- The players can move any key the scenario set aside anywhere by hand, for the card effects the app doesn't carry out.
  Test: [`packages/engine/src/keys.test.ts › moving a key by hand › refuses $case`](../../packages/engine/src/keys.test.ts#L195)
- Giving keys taken as an action costs one action and provokes attacks of opportunity, like any action but fight, evade, parley and resign ([Attacks of Opportunity](https://arkhamdb.com/rules#Attacks_of_Opportunity)).
  Test: [`packages/engine/src/keys.test.ts › giving keys as an action › costs Alice one of her actions on her turn`](../../packages/engine/src/keys.test.ts#L205)
  Test: [`packages/engine/src/keys.test.ts › giving keys as an action › provokes an attack of opportunity from the ghoul engaged with Alice before Bob gets the key`](../../packages/engine/src/keys.test.ts#L221)
- The investigator who causes an enemy with keys to leave play takes its keys; if it leaves play through other means, its keys go to its location. The players deal damage at the table, so the app doesn't know who defeated it: on a defeat it asks the group who did, or nobody.
  Test: [`packages/engine/src/keys.test.ts › the keys of a defeated enemy › gives its key to $answer as the group answers who defeated it`](../../packages/engine/src/keys.test.ts#L260)
  Test: [`packages/engine/src/keys.test.ts › the keys of a defeated enemy › asks nothing for an enemy without keys`](../../packages/engine/src/keys.test.ts#L269)
  - An enemy with keys that leaves play other than by defeat (discarded or shuffled away by a card effect) keeps them out of play; the players move them by hand.
- An eliminated investigator's keys go to their location.
  Test: [`packages/engine/src/keys.test.ts › the keys of an eliminated investigator › puts the skull key Alice held on the Lobby as she is defeated`](../../packages/engine/src/keys.test.ts#L280)
