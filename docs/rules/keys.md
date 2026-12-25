# Keys

[Keys](https://arkhamdb.com/rules#Keys) (The Circle Undone's For the Greater Good, later campaigns).

- A scenario that uses keys sets them aside in its setup; For the Greater Good sets aside the skull, cultist, tablet and elder thing keys.
  Test: [`packages/engine/src/setup.test.ts › compileSetup setAsideKeys › sets the four keys aside as the game starts`](../../packages/engine/src/setup.test.ts#L2078)
- Card effects place a random set-aside key on a location, an enemy or a story asset ("Place 1 random set-aside key on it"); with none left set aside, nothing is placed.
  Test: [`packages/engine/src/keys.test.ts › placing a random set-aside key › places $placed on the Vault with $setAside set aside`](../../packages/engine/src/keys.test.ts#L65)
  Test: [`packages/engine/src/keys.test.ts › placing a random set-aside key › places one of the two set-aside keys, leaving the other set aside`](../../packages/engine/src/keys.test.ts#L75)
  Test: [`packages/engine/src/keys.test.ts › a location that places a key as it is revealed › puts the one set-aside key on the Lobby as Alice reveals it`](../../packages/engine/src/keys.test.ts#L167)
  - For the Greater Good places one as the Lobby (Members Only), the Lodge Cellar (We've Been Expecting You), the Vault and the Inner Sanctum are revealed, on August Lindquist as the Lounge puts him into play, and on Lodge Jailor and Cell Keeper as they enter play, with their 2 doom.
    Test: [`packages/scenarios/src/for_the_greater_good/for_the_greater_good.test.ts › For the Greater Good's locations being revealed › places a random set-aside key on $location once it is revealed`](../../packages/scenarios/src/for_the_greater_good/for_the_greater_good.test.ts#L201)
    Test: [`packages/scenarios/src/for_the_greater_good/for_the_greater_good.test.ts › For the Greater Good's locations being revealed › places a random set-aside key on $location once it is revealed after the room that brings it`](../../packages/scenarios/src/for_the_greater_good/for_the_greater_good.test.ts#L215)
    Test: [`packages/scenarios/src/for_the_greater_good/for_the_greater_good.test.ts › For the Greater Good's locations being revealed › puts the Vault and the Library into play when the Lounge is revealed, and August Lindquist in the Lounge with a key`](../../packages/scenarios/src/for_the_greater_good/for_the_greater_good.test.ts#L166)
    Test: [`packages/scenarios/src/for_the_greater_good/for_the_greater_good.test.ts › For the Greater Good's enemies and agenda 2 › puts 2 doom and a random set-aside key on $enemy as it enters play`](../../packages/scenarios/src/for_the_greater_good/for_the_greater_good.test.ts#L282)
- As a [free] ability, an investigator takes control of each key on their location once it has no clues. The rule doesn't say where the investigator must be; the app reads it as at the location, like a location's own abilities and its clues.
  Test: [`packages/engine/src/keys.test.ts › taking the keys of a cleared location › gives Alice every key on the Lobby, which has no clues`](../../packages/engine/src/keys.test.ts#L86)
  Test: [`packages/engine/src/keys.test.ts › taking the keys of a cleared location › refuses Alice keys on the Lobby, which has none`](../../packages/engine/src/keys.test.ts#L98)
  Test: [`packages/engine/src/keys.test.ts › taking the keys of a cleared location › refuses Carol the key on the Vault while it still has clues`](../../packages/engine/src/keys.test.ts#L106)
  The play screen offers it on the location's details to the investigator whose turn it is, standing there, and turns it off while clues remain; at other times the players take keys by hand.
  Test: [`apps/web/src/map/MapBoard.test.tsx › MapBoard › the location details › the keys on a location and in alder’s hands › gives alder the skull key on the hallway, without an action`](../../apps/web/src/map/MapBoard.test.tsx#L2465)
  Test: [`apps/web/src/map/MapBoard.test.tsx › MapBoard › the location details › the keys on a location and in alder’s hands › offers the skull key on the study, which still has 2 clues, but turns it off`](../../apps/web/src/map/MapBoard.test.tsx#L2481)
- As an [action] ability, an investigator gives any number of their keys to another investigator at the same location.
  Test: [`packages/engine/src/keys.test.ts › giving keys › lets Alice give the skull key to Bob in the Lobby`](../../packages/engine/src/keys.test.ts#L117)
  Test: [`packages/engine/src/keys.test.ts › giving keys › refuses Alice giving $case`](../../packages/engine/src/keys.test.ts#L151)
  The play screen offers it on the location's details to the investigator whose turn it is, as an [action] ability is taken on one's own turn: all their keys, or any selection of them, for one action.
  Test: [`apps/web/src/map/MapBoard.test.tsx › MapBoard › the location details › the keys on a location and in alder’s hands › lets alder give the skull key to bea for an action`](../../apps/web/src/map/MapBoard.test.tsx#L2501)
  Test: [`apps/web/src/map/MapBoard.test.tsx › MapBoard › the location details › the keys on a location and in alder’s hands › lets alder give bea the skull and tablet keys of the three he holds, for one action`](../../apps/web/src/map/MapBoard.test.tsx#L2518)
  Test: [`apps/web/src/map/MapBoard.test.tsx › MapBoard › the location details › the keys on a location and in alder’s hands › offers bea no giving of her skull key on alder’s turn`](../../apps/web/src/map/MapBoard.test.tsx#L2537)
- The players can move any key the scenario set aside anywhere by hand, for the card effects the app doesn't carry out.
  Test: [`packages/engine/src/keys.test.ts › moving a key by hand › refuses $case`](../../packages/engine/src/keys.test.ts#L204)
  Test: [`apps/web/src/screens/ScenarioKeys.test.tsx › moving a key by hand from the scenario page › gives the skull key to Roland Banks`](../../apps/web/src/screens/ScenarioKeys.test.tsx#L114)
- Giving keys taken as an action costs one action and provokes attacks of opportunity, like any action but fight, evade, parley and resign ([Attacks of Opportunity](https://arkhamdb.com/rules#Attacks_of_Opportunity)).
  Test: [`packages/engine/src/keys.test.ts › giving keys as an action › costs Alice one of her actions on her turn`](../../packages/engine/src/keys.test.ts#L214)
  Test: [`packages/engine/src/keys.test.ts › giving keys as an action › costs Alice nothing as a free action`](../../packages/engine/src/keys.test.ts#L230)
  Test: [`packages/engine/src/keys.test.ts › giving keys as an action › provokes an attack of opportunity from the ghoul engaged with Alice before Bob gets the key`](../../packages/engine/src/keys.test.ts#L246)
- The investigator who causes an enemy with keys to leave play takes its keys; if it leaves play through other means, its keys go to its location. The players deal damage and play the cards that discard enemies at the table, so the app doesn't know who caused it: whenever an enemy with keys leaves play (defeated, discarded, by any effect), it asks the group who caused it, or nobody.
  Test: [`packages/engine/src/keys.test.ts › the keys of a defeated enemy › gives its key to $answer as the group answers who defeated it`](../../packages/engine/src/keys.test.ts#L285)
  Test: [`packages/engine/src/keys.test.ts › the keys of a defeated enemy › asks too when the players discard the Lodge Jailor by hand`](../../packages/engine/src/keys.test.ts#L294)
  Test: [`packages/engine/src/keys.test.ts › the keys of a defeated enemy › asks for the Lodge Jailor when one effect defeats every enemy at once`](../../packages/engine/src/keys.test.ts#L303)
  Test: [`packages/engine/src/keys.test.ts › the keys of a defeated enemy › asks nothing for an enemy without keys`](../../packages/engine/src/keys.test.ts#L325)
  - The rules don't say where the keys of another card that leaves play go (the Puzzle Box, a story asset); the app puts them on its location.
    Test: [`packages/engine/src/keys.test.ts › the keys of a story asset that leaves play › puts the key on the Puzzle Box back on the Lobby as the box is discarded`](../../packages/engine/src/keys.test.ts#L336)
- An eliminated investigator's keys go to their location.
  Test: [`packages/engine/src/keys.test.ts › the keys of an eliminated investigator › puts the skull key Alice held on the Lobby as she is defeated`](../../packages/engine/src/keys.test.ts#L355)
