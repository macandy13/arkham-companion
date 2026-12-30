# Keys

[Keys](https://arkhamdb.com/rules#Keys) (The Circle Undone's For the Greater Good, later campaigns).

- Keys are either chaos tokens used as keys (For the Greater Good) or the seven coloured key tokens The Innsmouth Conspiracy brought: red, blue, green, yellow, purple, black and white. Face down, all seven show the same universal key symbol, so they can be randomized without anyone knowing which is which ([Keys (token)](https://arkhamdb.com/rules#Keys)).
  Test: [`apps/web/src/tokens/KeyFace.test.tsx › KeyFace › draws $case as $face`](../../apps/web/src/tokens/KeyFace.test.tsx#L28)

- A scenario that uses keys sets them aside in its setup; For the Greater Good sets aside the skull, cultist, tablet and elder thing keys.
  Test: [`packages/engine/src/setup.test.ts › compileSetup setAsideKeys › sets the four keys aside as the game starts`](../../packages/engine/src/setup.test.ts#L2314)
  - A scenario's setup says which keys are set aside face up and which are randomized face down (The Pit of Despair: "Set the blue and green keys aside, faceup. Set the red, yellow, and purple keys aside, facedown"). The face-down ones are shuffled, so the order the app lists them in gives nothing away.
    Test: [`packages/engine/src/setup.test.ts › compileSetup setAsideKeys › sets the blue and green keys aside face up and the red, yellow and purple face down`](../../packages/engine/src/setup.test.ts#L2333)
    Test: [`packages/engine/src/setup.test.ts › compileSetup setAsideKeys › shuffles the face-down red, yellow and purple keys, so the seed decides their order`](../../packages/engine/src/setup.test.ts#L2353)
- Card effects place a random set-aside key on a location, an enemy or a story asset ("Place 1 random set-aside key on it"); with none left set aside, nothing is placed.
  Test: [`packages/engine/src/keys.test.ts › placing a random set-aside key › places $placed on the Vault with $setAside set aside`](../../packages/engine/src/keys.test.ts#L67)
  Test: [`packages/engine/src/keys.test.ts › placing a random set-aside key › places one of the two set-aside keys, leaving the other set aside`](../../packages/engine/src/keys.test.ts#L77)
  Test: [`packages/engine/src/keys.test.ts › a location that places a key as it is revealed › puts the one set-aside key on the Lobby as Alice reveals it`](../../packages/engine/src/keys.test.ts#L268)
  - For the Greater Good places one as the Lobby (Members Only), the Lodge Cellar (We've Been Expecting You), the Vault and the Inner Sanctum are revealed, on August Lindquist as the Lounge puts him into play, and on Lodge Jailor and Cell Keeper as they enter play, with their 2 doom.
    Test: [`packages/scenarios/src/for_the_greater_good/for_the_greater_good.test.ts › For the Greater Good's locations being revealed › places a random set-aside key on $location once it is revealed`](../../packages/scenarios/src/for_the_greater_good/for_the_greater_good.test.ts#L286)
    Test: [`packages/scenarios/src/for_the_greater_good/for_the_greater_good.test.ts › For the Greater Good's locations being revealed › places a random set-aside key on $location once it is revealed after the room that brings it`](../../packages/scenarios/src/for_the_greater_good/for_the_greater_good.test.ts#L300)
    Test: [`packages/scenarios/src/for_the_greater_good/for_the_greater_good.test.ts › For the Greater Good's locations being revealed › puts the Vault and the Library into play when the Lounge is revealed, and August Lindquist in the Lounge with a key`](../../packages/scenarios/src/for_the_greater_good/for_the_greater_good.test.ts#L187)
    Test: [`packages/scenarios/src/for_the_greater_good/for_the_greater_good.test.ts › For the Greater Good's enemies and agenda 2 › puts 2 doom and a random set-aside key on $enemy as it enters play`](../../packages/scenarios/src/for_the_greater_good/for_the_greater_good.test.ts#L367)
- "Randomly choose 1 of the set-aside facedown keys and place it on … without looking at it" (The Innsmouth Conspiracy) picks only among the face-down set-aside keys, and the key stays face down where it is placed; with none left face down, nothing is placed.
  Test: [`packages/engine/src/keys.test.ts › placing a random set-aside face-down key › places the one face-down key on the Vault, still face down, and never the face-up blue one`](../../packages/engine/src/keys.test.ts#L103)
  Test: [`packages/engine/src/keys.test.ts › placing a random set-aside face-down key › places nothing once no key is set aside face down, though the blue one is`](../../packages/engine/src/keys.test.ts#L119)
  Test: [`packages/engine/src/keys.test.ts › placing a random set-aside face-down key › places one as the Vault is revealed, from its own text`](../../packages/engine/src/keys.test.ts#L131)
- When an investigator takes control of a key, they flip it face up (if it is face down): taking it from a cleared location, being given it, or taking the keys of an enemy they caused to leave play. A key moved by hand to another card stays as it was. The screen names a face-down key "Face-down key" and draws it on the shared side, so the app never gives its colour away before then.
  Test: [`packages/engine/src/keys.test.ts › a face-down key turned face up › turns the red key face up as Alice takes it from the cleared Lobby`](../../packages/engine/src/keys.test.ts#L150)
  Test: [`packages/engine/src/keys.test.ts › a face-down key turned face up › turns the red key face up as the players give it to Carol by hand`](../../packages/engine/src/keys.test.ts#L159)
  Test: [`packages/engine/src/keys.test.ts › a face-down key turned face up › keeps the red key face down as the players move it from the Lobby to the Vault by hand`](../../packages/engine/src/keys.test.ts#L167)
  Test: [`packages/engine/src/keys.test.ts › a face-down key turned face up › keeps the red key face up once Alice who took it gives it to Bob`](../../packages/engine/src/keys.test.ts#L176)
  Test: [`packages/engine/src/keys.test.ts › the keys of a defeated enemy › turns the face-down red key on it face up only if $answer takes it`](../../packages/engine/src/keys.test.ts#L398)
  Test: [`apps/web/src/screens/ScenarioKeys.test.tsx › the scenario page’s keys › names the blue key by its colour and the face-down keys without theirs`](../../apps/web/src/screens/ScenarioKeys.test.tsx#L66)
  Test: [`apps/web/src/map/MapBoard.test.tsx › MapBoard › names the face-down key on the Study and the red key beside the rats by colour`](../../apps/web/src/map/MapBoard.test.tsx#L731)
- As a [free] ability, an investigator takes control of each key on their location once it has no clues. The rule doesn't say where the investigator must be; the app reads it as at the location, like a location's own abilities and its clues.
  Test: [`packages/engine/src/keys.test.ts › taking the keys of a cleared location › gives Alice every key on the Lobby, which has no clues`](../../packages/engine/src/keys.test.ts#L187)
  Test: [`packages/engine/src/keys.test.ts › taking the keys of a cleared location › refuses Alice keys on the Lobby, which has none`](../../packages/engine/src/keys.test.ts#L199)
  Test: [`packages/engine/src/keys.test.ts › taking the keys of a cleared location › refuses Carol the key on the Vault while it still has clues`](../../packages/engine/src/keys.test.ts#L207)
  The play screen offers it on the location's details to the investigator whose turn it is, standing there, and turns it off while clues remain; at other times the players take keys by hand.
  Test: [`apps/web/src/map/MapBoard.test.tsx › MapBoard › the location details › the keys on a location and in alder’s hands › gives alder the skull key on the hallway, without an action`](../../apps/web/src/map/MapBoard.test.tsx#L2962)
  Test: [`apps/web/src/map/MapBoard.test.tsx › MapBoard › the location details › the keys on a location and in alder’s hands › offers the skull key on the study, which still has 2 clues, but turns it off`](../../apps/web/src/map/MapBoard.test.tsx#L2978)
- As an [action] ability, an investigator gives any number of their keys to another investigator at the same location.
  Test: [`packages/engine/src/keys.test.ts › giving keys › lets Alice give the skull key to Bob in the Lobby`](../../packages/engine/src/keys.test.ts#L218)
  Test: [`packages/engine/src/keys.test.ts › giving keys › refuses Alice giving $case`](../../packages/engine/src/keys.test.ts#L252)
  The play screen offers it on the location's details to the investigator whose turn it is, as an [action] ability is taken on one's own turn: all their keys, or any selection of them, for one action.
  Test: [`apps/web/src/map/MapBoard.test.tsx › MapBoard › the location details › the keys on a location and in alder’s hands › lets alder give the skull key to bea for an action`](../../apps/web/src/map/MapBoard.test.tsx#L2998)
  Test: [`apps/web/src/map/MapBoard.test.tsx › MapBoard › the location details › the keys on a location and in alder’s hands › lets alder give bea the skull and tablet keys of the three he holds, for one action`](../../apps/web/src/map/MapBoard.test.tsx#L3015)
  Test: [`apps/web/src/map/MapBoard.test.tsx › MapBoard › the location details › the keys on a location and in alder’s hands › offers bea no giving of her skull key on alder’s turn`](../../apps/web/src/map/MapBoard.test.tsx#L3034)
- The players can move any key the scenario set aside anywhere by hand, for the card effects the app doesn't carry out.
  Test: [`packages/engine/src/keys.test.ts › moving a key by hand › refuses $case`](../../packages/engine/src/keys.test.ts#L305)
  Test: [`apps/web/src/screens/ScenarioKeys.test.tsx › moving a key by hand from the scenario page › gives the skull key to Roland Banks`](../../apps/web/src/screens/ScenarioKeys.test.tsx#L139)
- Giving keys taken as an action costs one action and provokes attacks of opportunity, like any action but fight, evade, parley and resign ([Attacks of Opportunity](https://arkhamdb.com/rules#Attacks_of_Opportunity)).
  Test: [`packages/engine/src/keys.test.ts › giving keys as an action › costs Alice one of her actions on her turn`](../../packages/engine/src/keys.test.ts#L315)
  Test: [`packages/engine/src/keys.test.ts › giving keys as an action › costs Alice nothing as a free action`](../../packages/engine/src/keys.test.ts#L331)
  Test: [`packages/engine/src/keys.test.ts › giving keys as an action › provokes an attack of opportunity from the ghoul engaged with Alice before Bob gets the key`](../../packages/engine/src/keys.test.ts#L347)
- The investigator who causes an enemy with keys to leave play takes its keys; if it leaves play through other means, its keys go to its location. The players deal damage and play the cards that discard enemies at the table, so the app doesn't know who caused it: whenever an enemy with keys leaves play (defeated, discarded, by any effect), it asks the group who caused it, or nobody.
  Test: [`packages/engine/src/keys.test.ts › the keys of a defeated enemy › gives its key to $answer as the group answers who defeated it`](../../packages/engine/src/keys.test.ts#L386)
  Test: [`packages/engine/src/keys.test.ts › the keys of a defeated enemy › asks too when the players discard the Lodge Jailor by hand`](../../packages/engine/src/keys.test.ts#L415)
  Test: [`packages/engine/src/keys.test.ts › the keys of a defeated enemy › asks for the Lodge Jailor when one effect defeats every enemy at once`](../../packages/engine/src/keys.test.ts#L424)
  Test: [`packages/engine/src/keys.test.ts › the keys of a defeated enemy › asks nothing for an enemy without keys`](../../packages/engine/src/keys.test.ts#L446)
  - An enemy moved into The Pit of Despair's depths keeps its keys and nobody is asked ("Key tokens are not removed from The Amalgam when it enters the depths unless it was defeated by an investigator, in which case that investigator takes control of each of its keys"). Defeated into the depths, the group says who defeated it, or that nobody did, and then the keys stay on it.
    Test: [`packages/engine/src/the_depths.test.ts › The Amalgam moved into the depths by a card › loses its damage but keeps the blue key, asking nobody`](../../packages/engine/src/the_depths.test.ts#L48)
    Test: [`packages/engine/src/the_depths.test.ts › The Amalgam defeated ("When The Amalgam is defeated: Place it in the depths") › leaves the blue key $where when the group answers who defeated it: $answer`](../../packages/engine/src/the_depths.test.ts#L94)
  - The rules don't say where the keys of another card that leaves play go (the Puzzle Box, a story asset); the app puts them on its location.
    Test: [`packages/engine/src/keys.test.ts › the keys of a story asset that leaves play › puts the key on the Puzzle Box back on the Lobby as the box is discarded`](../../packages/engine/src/keys.test.ts#L457)
- An eliminated investigator's keys go to their location, face up, as every key an investigator controls is face up.
  Test: [`packages/engine/src/keys.test.ts › the keys of an eliminated investigator › puts the skull key Alice held on the Lobby as she is defeated`](../../packages/engine/src/keys.test.ts#L476)
  Test: [`packages/engine/src/keys.test.ts › the keys of an eliminated investigator › puts the red key Alice took face down from the Lobby back on it face up as she is defeated`](../../packages/engine/src/keys.test.ts#L485)
