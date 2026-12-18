# Spawn and engagement

[Spawn](https://arkhamdb.com/rules#Spawn), [spawning an enemy](https://arkhamdb.com/rules#Spawning_an_Enemy), [engagement](https://arkhamdb.com/rules#Enemy_Engagement).

- A "Spawn –" instruction applies whenever the enemy enters play, not only when drawn. A card effect that spawns an enemy somewhere specific overrides the printed instruction.
  Test: [`packages/engine/src/enemies.test.ts › SpawnEnemy › $name`](../../packages/engine/src/enemies.test.ts#L122)
- No spawn instruction: the enemy spawns engaged with the investigator who drew it.
  Test: [`packages/engine/src/enemies.test.ts › SpawnEnemy › with alice (1 clue) and bob (3 clues) at the hall › engages the drawer whatever the prey, without a spawn instruction`](../../packages/engine/src/enemies.test.ts#L229)
- No legal location: the enemy is discarded instead.
  Test: [`packages/engine/src/enemies.test.ts › SpawnEnemy › discards the enemy when the named location is not in play`](../../packages/engine/src/enemies.test.ts#L186)
- Several valid locations: the investigator spawning it chooses: the one who drew it, or the lead investigator when no investigator spawns it ([Choices](https://arkhamdb.com/rules#Choices_and_the_Grim_Rule)).
  Test: [`packages/engine/src/enemies.test.ts › SpawnEnemy › asks the players when the spawn keyword matches several locations`](../../packages/engine/src/enemies.test.ts#L143)
  Test: [`packages/engine/src/enemies.test.ts › SpawnEnemy with "Spawn - Any empty location" › leaves the pick to $decider.kind after $spawnedBy`](../../packages/engine/src/enemies.test.ts#L1259)
- Prey never affects where an enemy spawns, except where the instruction names it: "Spawn – Engaged with prey" (The Masked Hunter) spawns the enemy engaged with the investigator its prey picks among all investigators, wherever they are, not the one who drew it. A tie goes to the lead investigator.
  Test: [`packages/engine/src/enemies.test.ts › SpawnEnemy with "Spawn - Engaged with prey" and prey "Most clues" › spawns engaged with the investigator its prey picks, wherever they are, not the drawer`](../../packages/engine/src/enemies.test.ts#L1310)
  Test: [`packages/engine/src/enemies.test.ts › SpawnEnemy with "Spawn - Engaged with prey" and prey "Most clues" › asks the lead investigator on a tie, and the answer spawns it engaged with the chosen one`](../../packages/engine/src/enemies.test.ts#L1325)
- "Spawn – Any empty location" (Acolyte, Wizard of the Order): an [empty location](https://arkhamdb.com/rules#Empty_Location) has no enemies and no investigators at it.
  Test: [`packages/engine/src/enemies.test.ts › SpawnEnemy with "Spawn - Any empty location" › spawns at the only location without investigators and enemies`](../../packages/engine/src/enemies.test.ts#L1199)
  - Other cards there, such as a story asset, don't count.
    Test: [`packages/engine/src/enemies.test.ts › SpawnEnemy with "Spawn - Any empty location" › counts a location with only a story asset as empty`](../../packages/engine/src/enemies.test.ts#L1214)
  - With none, the enemy is discarded.
    Test: [`packages/engine/src/enemies.test.ts › SpawnEnemy with "Spawn - Any empty location" › discards the enemy when no location is empty`](../../packages/engine/src/enemies.test.ts#L1276)
- A spawning enemy enters play, so its forced "after it enters play" ability fires then: the Acolyte places 1 doom on itself as it spawns from an encounter draw ([Setup](setup.md) places that doom for an Acolyte spawned during setup).
  Test: [`packages/scenarios/src/the_midnight_masks/cards.test.ts › The Midnight Masks card abilities › places 1 doom on an Acolyte as it spawns from the encounter deck`](../../packages/scenarios/src/the_midnight_masks/cards.test.ts#L558)
- "Spawn – Any location (empty, if able)": an empty location if there is one, else any location.
  Test: [`packages/engine/src/enemies.test.ts › SpawnEnemy with a filtered spawn instruction › spawns "Any location (empty, if able)" in the only empty location`](../../packages/engine/src/enemies.test.ts#L1426)
  Test: [`packages/engine/src/enemies.test.ts › SpawnEnemy with a filtered spawn instruction › asks among every location for "Any location (empty, if able)" when none is empty`](../../packages/engine/src/enemies.test.ts#L1437)
- "Nearest / Farthest (empty) location", "Location farthest from you", "A or B (whichever is nearest to you)": counted in connections from the location of the investigator spawning the enemy (for the forms that don't say "you", our reading; not the same as [Farthest from all investigators](https://arkhamdb.com/rules#Farthest_from_all_investigators)).
  Test: [`packages/engine/src/enemies.test.ts › SpawnEnemy with a filtered spawn instruction › spawns "$spawn" in the $spawnsIn`](../../packages/engine/src/enemies.test.ts#L1382)
  Test: [`packages/engine/src/enemies.test.ts › SpawnEnemy with a filtered spawn instruction › spawns "Location nearest to you" in your location, engaged with you`](../../packages/engine/src/enemies.test.ts#L1392)
  - A location with no path there counts as farther than every location with one, so it can still be the nearest when nothing else qualifies ([FAQ on Mysterious Chanting](https://arkhamdb.com/card/03139), see [hunter.md](hunter.md); for "farthest", our reading).
    Test: [`packages/engine/src/enemies.test.ts › SpawnEnemy with a filtered spawn instruction › counts a location with no path there as the farthest`](../../packages/engine/src/enemies.test.ts#L1402)
  - With nobody spawning it, the players choose among the locations that meet the rest of the instruction (for example, the empty ones), our reading.
    Test: [`packages/engine/src/enemies.test.ts › SpawnEnemy with a filtered spawn instruction › lets the players choose among the empty locations when nobody spawns a "Farthest" enemy`](../../packages/engine/src/enemies.test.ts#L1481)
    Test: [`packages/engine/src/enemies.test.ts › SpawnEnemy with a filtered spawn instruction › lets the players choose among all locations when nobody spawns a "connected to yours" enemy`](../../packages/engine/src/enemies.test.ts#L1466)
- "Any [[Trait]] location", "Location with the most clues", "Any location connected to yours": the locations in play that match; ties go to the investigator spawning it.
  Test: [`packages/engine/src/enemies.test.ts › SpawnEnemy with a filtered spawn instruction › asks between the locations tied for the most clues`](../../packages/engine/src/enemies.test.ts#L1413)
- "X. Otherwise, Y." (Jeremiah Pierce): Y only when X gives no location in play.
- An enemy is either engaged (in an investigator's threat area, which counts as that investigator's location and moves with them) or unengaged at a location.
- A **ready, unengaged** enemy engages as soon as it shares a location with an investigator: when it spawns there, moves there, or an investigator moves in.
  Test: [`packages/engine/src/enemies.test.ts › SpawnEnemy › produces a move and an engagement`](../../packages/engine/src/enemies.test.ts#L131)
  Test: [`packages/engine/src/enemies.test.ts › MoveEnemy toward a location › engages alice when the enemy arrives at her location`](../../packages/engine/src/enemies.test.ts#L716)
  - With several investigators present, [prey](prey.md) decides, then the lead investigator.
    Test: [`packages/engine/src/enemies.test.ts › MoveEnemy › asks the players whom it engages when two investigators are there`](../../packages/engine/src/enemies.test.ts#L649)
    Test: [`packages/scenarios/src/spreading_flames/spreading_flames.test.ts › Spreading Flames act 3, Searching for Dr. Armitage › spawns the Servant of Flame at Miskatonic Quad, engaging the tank there, with 3 clues per investigator on the Quad`](../../packages/scenarios/src/spreading_flames/spreading_flames.test.ts#L462)
  - There is no limit on enemies engaged with one investigator.
- Engaging an enemy and being engaged by it are the same ([engage action](https://arkhamdb.com/rules#Engage_Action)), so "after [this enemy] engages you" (Rogue Gangster) fires however the engagement came about: spawning engaged, a move by either side, the engage action or a card's "engages you".
  Test: [`packages/engine/src/triggers.test.ts › trigger bus › abilities after an engagement or a clue discovery › deals alice 1 horror when the lurker $name`](../../packages/engine/src/triggers.test.ts#L942)
- An exhausted enemy doesn't engage, but engages the moment it readies if it shares a location with an investigator.
  Test: [`packages/engine/src/phases.test.ts › upkeep phase › readies exhausted enemies (4.3), which engage investigators at their location`](../../packages/engine/src/phases.test.ts#L548)
  Test: [`packages/engine/src/enemies.test.ts › SpawnEnemy › never engages an exhausted enemy`](../../packages/engine/src/enemies.test.ts#L203)
  Test: [`packages/engine/src/enemies.test.ts › exhaust and ready › engages when a readied unengaged enemy shares a location with an investigator`](../../packages/engine/src/enemies.test.ts#L1111)
- A card effect that moves an enemy ("move it to the Hallway") needs no connection unless its text says "connecting location" (Elusive does).
  Test: [`packages/engine/src/enemies.test.ts › MoveEnemy › moves an enemy to a location it has no connection to, without revealing it`](../../packages/engine/src/enemies.test.ts#L602)
  - An engaged enemy otherwise moves only with its investigator ([Enemy Engagement](https://arkhamdb.com/rules#Enemy_Engagement)). A card effect that moves an enemy moves it even when engaged, and it disengages, unless its text names unengaged enemies (They're Getting Out!); Elusive disengages, then moves. Our reading: no official ruling found, only player consensus. Stop the Rite's "each Cultist enemy moves once toward Underground Cistern" moves engaged Cultists too (the engine's `forced` move), and so does Aerial Pursuit's "the nearest non-[[Elite]] enemy moves once toward your location".
    Test: [`packages/engine/src/enemies.test.ts › MoveEnemy › disengages an engaged enemy and moves it by a forced instruction`](../../packages/engine/src/enemies.test.ts#L613)
    Test: [`packages/engine/src/enemies.test.ts › MoveEnemy toward a location › disengages an enemy engaged with alice in the hall and moves it into the cellar when the move is forced`](../../packages/engine/src/enemies.test.ts#L792)
    Test: [`packages/engine/src/enemies.test.ts › MoveEnemy toward a location › rejects moving an engaged enemy, which moves only with its investigator`](../../packages/engine/src/enemies.test.ts#L782)
  - At the destination it engages by the rule above.
- A card that swaps an investigator and an enemy (Ethereal Slip: "swap places with that enemy") moves each to the other's location at once, ignoring connections: the enemy leaves any engagement, the investigator takes the enemies engaged with them along, and only then do ready, unengaged enemies engage at both locations, so the two never engage each other (our reading of [Enemy Engagement](https://arkhamdb.com/rules#Enemy_Engagement); no official ruling found).
  Test: [`packages/engine/src/enemies.test.ts › SwapPlaces › moves alice to the ghoul in the attic and the ghoul to the hall, neither engaging the other`](../../packages/engine/src/enemies.test.ts#L854)
  Test: [`packages/engine/src/enemies.test.ts › SwapPlaces › takes the rat engaged with alice along and disengages the ghoul from bob in the cellar`](../../packages/engine/src/enemies.test.ts#L873)
  Test: [`packages/engine/src/enemies.test.ts › SwapPlaces › lets the ghoul engage bob, who stays behind in the hall`](../../packages/engine/src/enemies.test.ts#L863)
  Test: [`packages/engine/src/enemies.test.ts › SwapPlaces › engages alice with a ready rat waiting where the ghoul was`](../../packages/engine/src/enemies.test.ts#L889)
  - The investigator's half is a card effect's move: it pays an enter cost, reveals the location and opens "after you enter" (our reading).
    Test: [`packages/engine/src/enemies.test.ts › SwapPlaces › lets alice take 1 horror from the attic, which she enters by the swap`](../../packages/engine/src/enemies.test.ts#L901)
  - Where a card keeps the enemy out of the investigator's location (Barricade: "Non-[[Elite]] enemies cannot move into attached location"), the swap doesn't happen at all, rather than only the investigator's half (our reading).
    Test: [`packages/engine/src/enemies.test.ts › SwapPlaces › rejects the swap when a card keeps the ghoul out of the hall, as Barricade does`](../../packages/engine/src/enemies.test.ts#L917)
  - When the investigator and the enemy already share a location, nothing happens.
    Test: [`packages/engine/src/enemies.test.ts › SwapPlaces › changes nothing when alice and the ghoul share the hall`](../../packages/engine/src/enemies.test.ts#L944)
  - The app offers the swap only for a non-Elite enemy at another location; whether it is within 2 connections, or at a revealed location, is for the players to judge.
    Test: [`packages/engine/src/board_view.test.ts › enemy actions › card effects: $name`](../../packages/engine/src/board_view.test.ts#L2087)
- A card that says an enemy "engages you" puts it in your threat area even from another location: it ends up at your location without moving, so no connection is needed and nothing that triggers on a move fires (our reading of [Enemy Engagement](https://arkhamdb.com/rules#Enemy_Engagement); a card that means a move says "moves to … and engages you"). It works on exhausted and aloof enemies too.
  Test: [`packages/engine/src/enemy_effects.test.ts › a card effect that makes an enemy engage you › engages alice with the ghoul that starts $ghoulStarts`](../../packages/engine/src/enemy_effects.test.ts#L301)
  - An enemy already engaged with you stays as it is; one engaged with another investigator leaves their threat area for yours ([Engage Action](https://arkhamdb.com/rules#Engage_Action)).
  - A massive enemy never goes into a threat area, so "engages you" changes nothing for it, and one at another location stays there (our reading of [Massive](https://arkhamdb.com/rules#Massive)).
    Test: [`packages/engine/src/enemy_effects.test.ts › a card effect that makes an enemy engage you › leaves a massive ghoul where it is`](../../packages/engine/src/enemy_effects.test.ts#L320)
- [Aloof](https://arkhamdb.com/rules#Aloof): never engages on its own and spawns unengaged. It can only be engaged by the engage action or a card, and can't be attacked while unengaged.
  Test: [`packages/engine/src/enemies.test.ts › SpawnEnemy › $name`](../../packages/engine/src/enemies.test.ts#L122)
  Test: [`packages/engine/src/skill_tests.test.ts › Fight › rejects attacking an aloof enemy nobody is engaged with`](../../packages/engine/src/skill_tests.test.ts#L493)
  Test: [`packages/engine/src/skill_tests.test.ts › Evade › rejects an aloof enemy at the location that nobody is engaged with`](../../packages/engine/src/skill_tests.test.ts#L760)
- [Being at no location](https://arkhamdb.com/rules#Being_at_No_Location): enemies and investigators must always be at a location, and effects that would remove them from one are ignored, unless game text explicitly says otherwise (FAQ §1.21). The engine's invariants report an active investigator at a location out of play, and a card effect that would take a location off the map while an active investigator stands at it is ignored (Escape the Dorms keeps Your Friend's Room then). Only investigators are guarded so far: the scenarios that remove a location discard its enemies first.
  Test: [`packages/engine/src/engine.test.ts › MoveCard out of play › leaves the hall in play while Alice stands in it, as nobody may be at no location`](../../packages/engine/src/engine.test.ts#L461)
  Test: [`packages/engine/src/invariants.test.ts › the invariants of an investigator › break for an active investigator at a location no longer in play`](../../packages/engine/src/invariants.test.ts#L35)
  - A card that removes a location and says where what stands there goes (`RemoveLocation`, played by hand from the location's details; The Tide Rises: "Move each enemy and investigator at those locations to Sunken Grotto… Each other card at those locations is discarded") moves the investigators there first, straight to that location ([Move](https://arkhamdb.com/rules#Move)), their engaged enemies along unless a card keeps them out, revealing it as they arrive; then the enemies still there; every other card there is discarded; and only then the location leaves play, its tokens returned and its attachments discarded ([Leaves Play](https://arkhamdb.com/rules#Leaves_Play)). Enemies engage once everything has moved. A card barring investigators from the destination refuses the removal, since they would be at no location, and the players pick another place. An enemy a card keeps out of the destination (Barricade), engaged or not, has no other place to go and is discarded with the location's other cards: our ruling, for which no official one was found.
    Test: [`packages/engine/src/board.test.ts › RemoveLocation › moves alice and the rat engaged with her to the hall`](../../packages/engine/src/board.test.ts#L327)
    Test: [`packages/engine/src/board.test.ts › RemoveLocation › moves the ghoul from the empty study to the hall, where it engages alice`](../../packages/engine/src/board.test.ts#L336)
    Test: [`packages/engine/src/board.test.ts › RemoveLocation › discards the lita_chantler story asset standing in the study`](../../packages/engine/src/board.test.ts#L349)
    Test: [`packages/engine/src/board.test.ts › RemoveLocation › removes the study from the game with its clues, and discards the Fire! on it`](../../packages/engine/src/board.test.ts#L387)
    Test: [`packages/engine/src/board.test.ts › RemoveLocation › sets the study aside instead, for a scenario that brings it back`](../../packages/engine/src/board.test.ts#L397)
    Test: [`packages/engine/src/board.test.ts › RemoveLocation › refuses to move alice into a parlor that prints "You cannot move into the parlor"`](../../packages/engine/src/board.test.ts#L405)
    Test: [`packages/engine/src/board.test.ts › RemoveLocation › into a hall a card keeps enemies out of, as Barricade does › moves alice to the hall and discards the rat engaged with her, as it has nowhere to go`](../../packages/engine/src/board.test.ts#L428)
    Test: [`packages/engine/src/board.test.ts › RemoveLocation › into a hall a card keeps enemies out of, as Barricade does › discards the ghoul alone in the study, as it has nowhere to go`](../../packages/engine/src/board.test.ts#L442)
    Test: [`packages/engine/src/board.test.ts › RemoveLocation › into a hall a card keeps enemies out of, as Barricade does › discards the rat alice leaves behind with bob, once bob has moved to the hall too`](../../packages/engine/src/board.test.ts#L455)
  - What stands at the removed location can't be handed to that same location: a move never ends where it started ([Move](https://arkhamdb.com/rules#Move)).
    Test: [`packages/engine/src/board.test.ts › RemoveLocation › rejects $name`](../../packages/engine/src/board.test.ts#L517)
  - A defeated or resigned investigator has left the scenario and stands nowhere ([Elimination](https://arkhamdb.com/rules#Elimination)).
    Test: [`packages/engine/src/invariants.test.ts › the invariants of an investigator › hold for a defeated investigator, who stands nowhere in the game any more`](../../packages/engine/src/invariants.test.ts#L41)
