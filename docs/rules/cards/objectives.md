# Objectives and special acts and agendas

Card rulings for [Act and clues](../act-and-clues.md) and [Agenda and doom](../agenda-and-doom.md).
An "Objective –" is active only while its agenda or act is current, and advancing by it spends no clues.
The cards below add when an objective is checked, what counts towards it, and acts or agendas that leave the usual clue and doom track.

## Objectives

- "If the Ghoul Priest is defeated, advance" (The Gathering, act 3) fires when the defeat happens while act 3 is current.
  Test: [`packages/scenarios/src/the_gathering/the_gathering.test.ts › The Gathering acts 2 and 3 › advances act 3 when the Ghoul Priest is defeated and asks the lead whether to burn the house`](../../../packages/scenarios/src/the_gathering/the_gathering.test.ts#L393)
  Test: [`packages/scenarios/src/the_gathering/the_gathering.test.ts › The Gathering acts 2 and 3 › does not advance act 3 when another enemy is defeated`](../../../packages/scenarios/src/the_gathering/the_gathering.test.ts#L448)
  - Bring Down the Beast (New Horizons, act 3) advances when whichever Zburamoarte the difficulty put into the game is defeated; its reverse ends the game in R3.
    Test: [`packages/scenarios/src/new_horizons/new_horizons.test.ts › New Horizons acts and locations › advances Bring Down the Beast once Zburamoarte is defeated, which ends the game in R3`](../../../packages/scenarios/src/new_horizons/new_horizons.test.ts#L472)
- "If an investigator enters the Ritual Site, advance" (Into the Darkness, The Devourer Below act 2) fires when an investigator moves into it, revealed or not ([Move](https://arkhamdb.com/rules#Move): moving enters the new location).
  Test: [`packages/engine/src/triggers.test.ts › objectives on entering a location › $outcome when alice moves to the $to (cellar revealed: $cellarRevealed)`](../../../packages/engine/src/triggers.test.ts#L3182)
  - It can't fire at setup: the Ritual Site is set aside until act 1 advances, and act 2 isn't current yet.
- "If each undefeated investigator is at Miskatonic Quad, advance" (Escape the Dorms, Spreading Flames act 2) counts only the investigators still in the scenario, so it is met when the last one enters the Quad, or when the last one elsewhere is defeated or resigns.
  Test: [`packages/engine/src/triggers.test.ts › objectives on each investigator being at a location › $name`](../../../packages/engine/src/triggers.test.ts#L3263)
  Test: [`packages/scenarios/src/spreading_flames/spreading_flames.test.ts › Spreading Flames act 2, Escape the Dorms › $then once $name`](../../../packages/scenarios/src/spreading_flames/spreading_flames.test.ts#L354)
  - If the last one away is the last investigator left, or one effect eliminates everyone left (Wild Flames), the scenario ends with no resolution and the act does not advance ([Elimination](https://arkhamdb.com/rules#Elimination)).
    Test: [`packages/engine/src/triggers.test.ts › objectives on each investigator being at a location › stays when alice, alone in the game and in the hall, is defeated: the scenario ends instead`](../../../packages/engine/src/triggers.test.ts#L3271)
    Test: [`packages/engine/src/triggers.test.ts › objectives on each investigator being at a location › stays when alice and bob, both in the hall, are defeated by one effect: the scenario ends instead`](../../../packages/engine/src/triggers.test.ts#L3289)
- "If each surviving investigator is at the Descent to Yoth and there is no doom on it, you may advance" (Descent into Dark, Heart of the Elders, Part 2 act 2) leaves the moment to the players, so the act doesn't advance by itself: it offers a free action while both halves are true. The card prints no timing, so in our reading any investigator may take it in any player window, on anyone's turn.
  Test: [`packages/scenarios/src/heart_of_the_elders/part_two_cards.test.ts › Descent into Dark › offers alice to advance for free once bob joins her at the Descent, but does not advance by itself`](../../../packages/scenarios/src/heart_of_the_elders/part_two_cards.test.ts#L277)
  Test: [`packages/scenarios/src/heart_of_the_elders/part_two_cards.test.ts › Descent into Dark › advances the act, which ends the game, when alice takes the offer on bob’s turn`](../../../packages/scenarios/src/heart_of_the_elders/part_two_cards.test.ts#L286)
  Test: [`packages/scenarios/src/heart_of_the_elders/part_two_cards.test.ts › Descent into Dark › offers nothing while $why`](../../../packages/scenarios/src/heart_of_the_elders/part_two_cards.test.ts#L297)
  - An investigator who resigned or was defeated is no longer waited for ([Elimination](https://arkhamdb.com/rules#Elimination)).
    Test: [`packages/scenarios/src/heart_of_the_elders/part_two_cards.test.ts › Descent into Dark › offers it once bob, in the tunnel, has $leaves`](../../../packages/scenarios/src/heart_of_the_elders/part_two_cards.test.ts#L307)
- "If there are 6 unique [[Cultist]] enemies in the victory display, advance" (Uncovering the Conspiracy, The Midnight Masks act 1) counts unique (✷) Cultists only, so an Acolyte there doesn't count.
  Test: [`packages/engine/src/triggers.test.ts › objectives on the victory display › with $newcomer defeated, the act is $act`](../../../packages/engine/src/triggers.test.ts#L3615)
  - The app checks it whenever a card enters the victory display, by a defeat or by an effect such as a Parley.
    Test: [`packages/engine/src/triggers.test.ts › objectives on the victory display › advances when a unique Cultist is put into the victory display without a defeat (by an effect such as a Parley)`](../../../packages/engine/src/triggers.test.ts#L3624)
  - Ruth Turner, who goes there once evaded, triggers it as well.
    Test: [`packages/scenarios/src/the_midnight_masks/cards.test.ts › The Midnight Masks card abilities › Uncovering the Conspiracy › ends in R1 once alice evades Ruth Turner as the sixth unique Cultist`](../../../packages/scenarios/src/the_midnight_masks/cards.test.ts#L376)
  - A card put there by hand, a correction, doesn't.
- "If there are a total of 6 [[Elite]] enemies in the victory display and/or under the act, advance" (Augurs of Flame, Smoke and Mirrors act 1) counts the face-up cards beneath the current act together with the victory display.
  Test: [`packages/engine/src/triggers.test.ts › objectives on the victory display and beneath the act › counting $objective, a suspect placed beneath the act leaves act $current current`](../../../packages/engine/src/triggers.test.ts#L3683)
  Test: [`packages/scenarios/src/smoke_and_mirrors/smoke_and_mirrors.test.ts › Smoke and Mirrors act, Augurs of Flame › advances to Resolution 1 with $elite Elite enemies in the victory display: $ended`](../../../packages/scenarios/src/smoke_and_mirrors/smoke_and_mirrors.test.ts#L299)
  - The app checks it whenever a card enters either place; cards beneath a location don't count.
    Test: [`packages/engine/src/triggers.test.ts › objectives on the victory display and beneath the act › does not count a card beneath a location`](../../../packages/engine/src/triggers.test.ts#L3697)

- "When the round ends, investigators in the Hallway may, as a group, spend the requisite number of clues to advance" (The Barrier, The Gathering act 2) replaces the usual spend: it can't be spent during a turn, and only clues of investigators in the Hallway count.
  Test: [`packages/engine/src/card_actions.test.ts › advancing the act by spending clues at the end of the round › rejects bob in the cellar paying for the investigators in the hall`](../../../packages/engine/src/card_actions.test.ts#L1636)
  - The app asks the lead as the round ends, once those in the Hallway hold enough; the group may also keep them.
    Test: [`packages/engine/src/card_actions.test.ts › advancing the act by spending clues at the end of the round › asks as the round ends with alice and bob in the hall, and both pay a clue to advance`](../../../packages/engine/src/card_actions.test.ts#L1568)
    Test: [`packages/engine/src/card_actions.test.ts › advancing the act by spending clues at the end of the round › leaves the act and both clues as they are when the lead keeps them`](../../../packages/engine/src/card_actions.test.ts#L1582)
  - It resolves after They're Getting Out!'s forced round-end doom (forced before non-forced, RR "Forced Abilities"), so a Ghoul Priest it spawns adds no doom that round.
  - Return to the Gathering's Hole in the Wall is its Hallway: the clues of the investigators there count.
    Test: [`packages/scenarios/src/return_to_the_gathering/return_to_the_gathering.test.ts › Return to the Gathering house › counts tank's clues in the Hole in the Wall towards The Barrier's spend as the round ends`](../../../packages/scenarios/src/return_to_the_gathering/return_to_the_gathering.test.ts#L275)
  - New Horizons' To New Horizons (act 1) works the same at Storage, which has a Day and a Night card: only the clues of investigators at the Storage in play count.
    Test: [`packages/engine/src/card_actions.test.ts › advancing the act by spending clues at the end of the round › counts the clues at the night storage, the one in play of the two storage cards the act names`](../../../packages/engine/src/card_actions.test.ts#L1608)
    Test: [`packages/scenarios/src/new_horizons/new_horizons.test.ts › New Horizons acts and locations › asks the lead at round end to spend the 3 clues for To New Horizons only when they are held at Storage: $place, $time`](../../../packages/scenarios/src/new_horizons/new_horizons.test.ts#L436)
- Mysterious Gateway (Return to the Gathering act 1): its reverse side puts the Hole in the Wall into play, the lead picks who in the Guest Hall moves in and reveals it, and that investigator tests willpower (4), discarding a random card from hand for each point failed by.
  Test: [`packages/scenarios/src/return_to_the_gathering/return_to_the_gathering.test.ts › Return to the Gathering act 1, Mysterious Gateway › puts the Hole in the Wall into play and the lead picks who in the Guest Hall moves there`](../../../packages/scenarios/src/return_to_the_gathering/return_to_the_gathering.test.ts#L188)
  Test: [`packages/scenarios/src/return_to_the_gathering/return_to_the_gathering.test.ts › Return to the Gathering act 1, Mysterious Gateway › has seeker test willpower (4) and discard 1 random card for each point failed by`](../../../packages/scenarios/src/return_to_the_gathering/return_to_the_gathering.test.ts#L220)
- "At the end of the round, investigators may spend the requisite clues, as a group, to advance" (Where There's Smoke…, Spreading Flames act 1) is the same objective without a place: the clues of every investigator count, wherever they are.
  Test: [`packages/engine/src/card_actions.test.ts › advancing the act by spending clues anywhere at the end of the round › counts the clues of alice in the hall and bob in the cellar together`](../../../packages/engine/src/card_actions.test.ts#L1691)
  Test: [`packages/scenarios/src/spreading_flames/spreading_flames.test.ts › Spreading Flames act 1, Where There's Smoke... › asks as round 1 ends once the investigators hold 2 clues each between them, wherever they are`](../../../packages/scenarios/src/spreading_flames/spreading_flames.test.ts#L261)
  - Lost in the Woods (The Witching Hour act 1) prints it too, so it is asked as the round ends and not spent during a turn.
    Test: [`packages/scenarios/src/the_witching_hour/the_witching_hour.test.ts › The Witching Hour acts › lets the group spend 2 clues each on Lost in the Woods only as the round ends`](../../../packages/scenarios/src/the_witching_hour/the_witching_hour.test.ts#L127)
  - Searching for Dr. Armitage (act 3) names a place again: only investigators at Orne Library.
    Test: [`packages/scenarios/src/spreading_flames/spreading_flames.test.ts › Spreading Flames act 3, Searching for Dr. Armitage › asks as round 1 ends with both investigators and their 6 clues at $at: $asked`](../../../packages/scenarios/src/spreading_flames/spreading_flames.test.ts#L447)

## Acts that advance on their own clues

- Disrupting the Ritual (The Devourer Below, act 3) has no clue requirement: its objective advances it once 2 clues per investigator lie on it.
  Test: [`packages/scenarios/src/the_devourer_below/cards.test.ts › The Devourer Below card abilities › Disrupting the Ritual › advances by itself to R1 once a pass places the second clue a lone investigator needs`](../../../packages/scenarios/src/the_devourer_below/cards.test.ts#L678)
  - Only its own action puts clues there, 1 from the token pool on a passed test (the clue its cost spends is not one of them).
    Test: [`packages/scenarios/src/the_devourer_below/cards.test.ts › The Devourer Below card abilities › Disrupting the Ritual › spends alice’s clue on a $skill (3) test; a $result places $actClues clue on the act`](../../../packages/scenarios/src/the_devourer_below/cards.test.ts#L660)
  - Investigators can't spend clues to advance it.
  - The app checks the objective as clues arrive and advances the act itself; clues put on it by hand, a correction, don't trigger it.
    Test: [`packages/engine/src/triggers.test.ts › objectives on a card's own tokens › $outcome when a clue is placed on the act holding $clues`](../../../packages/engine/src/triggers.test.ts#L3728)
    Test: [`packages/engine/src/triggers.test.ts › objectives on a card's own tokens › does not fire for a clue put on by hand, a correction`](../../../packages/engine/src/triggers.test.ts#L3747)

## Doom and clues placed by cards

- Doom "for each [[Ghoul]] enemy in the Hallway or Parlor" (They're Getting Out!, at the end of the round) counts the matching enemies there as the round-end window opens, engaged ones included (an engaged enemy is at its investigator's location).
  Test: [`packages/engine/src/triggers.test.ts › an effect repeated for each Ghoul enemy in the Hall or Parlor › places 2 doom for the ghoul engaged with alice in the hall and the one in the parlor`](../../../packages/engine/src/triggers.test.ts#L4507)
  - In Return to the Gathering the Hole in the Wall is the Hallway.
    Test: [`packages/scenarios/src/return_to_the_gathering/return_to_the_gathering.test.ts › Return to the Gathering agenda 3, They're Getting Out! › places 1 doom for the Flesh-Eater engaged with tank in the Hole in the Wall as the round ends`](../../../packages/scenarios/src/return_to_the_gathering/return_to_the_gathering.test.ts#L319)
  - Placed outside the mythos phase, it can only advance the agenda at the next threshold check.
    Test: [`packages/engine/src/doom.test.ts › threshold check › does not ask when doom reaches the threshold outside a check`](../../../packages/engine/src/doom.test.ts#L441)
  - Our reading: counting as the window opens rather than as the effect resolves differs only if another round-end ability moved a Ghoul first, which no Night of the Zealot card does.
- Ritual Site (The Devourer Below): "At the end of the round, if there are fewer than 2 clues per investigator on Ritual Site: Add clues to it until it has 2 clues per investigator on it."
  Test: [`packages/engine/src/triggers.test.ts › trigger bus › turn-end and round-end abilities › tops up the $cellar cellar to 4 clues at the end of the round only once revealed`](../../../packages/engine/src/triggers.test.ts#L669)
  - The clues come from the token pool, counted per investigator who started the scenario, like its clue value ([Per Investigator](https://arkhamdb.com/rules#Per_Investigator): eliminated investigators still count).
  - Only a revealed Ritual Site does it: an unrevealed location's abilities are on its revealed side ([Locations](https://arkhamdb.com/rules#Locations)).

## One card as act and agenda

- A reverse side that replaces the current act and agenda with itself (The Devourer Below, the reverse of Vengeance Awaits, agenda 3 of The Devourer Below) makes that card both the current act and the current agenda.
  Test: [`packages/engine/src/triggers.test.ts › trigger bus › a reverse side that is act and agenda at once › replaces the act and stays as both, face down, without ending the scenario`](../../../packages/engine/src/triggers.test.ts#L426)
  - It stays in play on its reverse side, which prints no doom threshold and no clue requirement, so doom no longer advances it (doom is still placed on it).
    Test: [`packages/engine/src/triggers.test.ts › trigger bus › a reverse side that is act and agenda at once › asks for no advance by doom, as its reverse side prints no threshold`](../../../packages/engine/src/triggers.test.ts#L451)
  - Its objective is the only resolution point left, and it fires once, as one card's; the scenario can still end with no resolution reached if every investigator is eliminated or resigns.
    Test: [`packages/engine/src/triggers.test.ts › trigger bus › a reverse side that is act and agenda at once › fulfils its objective once, as one card`](../../../packages/engine/src/triggers.test.ts#L439)
  - Our reading: the rest of the act deck leaves the game, since the card does not say so but no act can follow.
- A reverse side can make the next agenda both instead (Queen of Ash: A Ritual's "special agenda 3a replaces the current act and agenda"). Its "If it is act 1" is checked before the replacement. Brethren of Ash, agenda 3a, prints no doom threshold; its objective (Elokoss defeated, R1) fires once, and its own forced advance when each investigator is defeated kills each of them.
  Test: [`packages/engine/src/triggers.test.ts › trigger bus › a reverse side that makes the next agenda act and agenda › puts the ritual and the acts out of the game and makes the brethren act and agenda`](../../../packages/engine/src/triggers.test.ts#L499)
- The Boundary Beyond's act and agenda 2 end on "Remove the current act (agenda) deck from the game. Put the set-aside act 3a and agenda 3a into play as the current act and agenda": the other deck's cards leave the game, their tokens back to the pool ([Leaves Play](https://arkhamdb.com/rules#Leaves_Play)), and nothing advances, so none of them resolves its reverse side, and the stage 3 card becomes current. The scenario keeps both stage 3 cards in their decks, so the card advancing goes on to its own stage 3 as usual.
  Test: [`packages/engine/src/stage_deck_replacement.test.ts › ReplaceStageDeck › makes The Return Trip the current act as agenda 2 advances, the other acts out of the game`](../../../packages/engine/src/stage_deck_replacement.test.ts#L53)
  Test: [`packages/engine/src/stage_deck_replacement.test.ts › ReplaceStageDeck › resolves no act's reverse side: Past and Present places no doom on the Zócalo`](../../../packages/engine/src/stage_deck_replacement.test.ts#L65)
  Test: [`packages/engine/src/stage_deck_replacement.test.ts › ReplaceStageDeck › puts a set-aside act 3 into play as the current act`](../../../packages/engine/src/stage_deck_replacement.test.ts#L123)
  Test: [`packages/engine/src/stage_deck_replacement.test.ts › ReplaceStageDeck › removes the agenda deck with the 2 doom on its current agenda as act 2 advances`](../../../packages/engine/src/stage_deck_replacement.test.ts#L92)
  Test: [`packages/engine/src/stage_deck_replacement.test.ts › ReplaceStageDeck › places the doom on the Zócalo when Past and Present advances as usual`](../../../packages/engine/src/stage_deck_replacement.test.ts#L79)
  Test: [`packages/scenarios/src/the_boundary_beyond/the_boundary_beyond.test.ts › The Boundary Beyond agenda 2, The Barrier Is Thin › brings the act deck to act 3, The Return Trip, and the agenda deck to agenda 3, Time Collapsing`](../../../packages/scenarios/src/the_boundary_beyond/the_boundary_beyond.test.ts#L532)
  Test: [`packages/scenarios/src/the_boundary_beyond/the_boundary_beyond.test.ts › The Boundary Beyond act 2, Past and Present › removes the agenda deck, agenda 3, Time Collapsing, becoming current beside act 3`](../../../packages/scenarios/src/the_boundary_beyond/the_boundary_beyond.test.ts#L1053)
  - Before that, agenda 2 adds each [[Tenochtitlán]] location in play with no clues on it to the victory display, act 2 each one whatever its clues; then each Present-Day location is covered anew from the exploration deck, each investigator loses their clues, and Padma Amrita spawns in Templo Mayor.
    Test: [`packages/scenarios/src/the_boundary_beyond/the_boundary_beyond.test.ts › The Boundary Beyond agenda 2, The Barrier Is Thin › adds the clue-less Lake Xochimilco to the victory display, not Templo Mayor with its clues, an Ancient location covering Xochimilco anew`](../../../packages/scenarios/src/the_boundary_beyond/the_boundary_beyond.test.ts#L502)
    Test: [`packages/scenarios/src/the_boundary_beyond/the_boundary_beyond.test.ts › The Boundary Beyond agenda 2, The Barrier Is Thin › covers each of the six Present-Day locations with an Ancient location of its symbol`](../../../packages/scenarios/src/the_boundary_beyond/the_boundary_beyond.test.ts#L510)
    Test: [`packages/scenarios/src/the_boundary_beyond/the_boundary_beyond.test.ts › The Boundary Beyond agenda 2, The Barrier Is Thin › takes Roland’s clues and spawns Padma Amrita in Templo Mayor, on the Temple Ruins’ place`](../../../packages/scenarios/src/the_boundary_beyond/the_boundary_beyond.test.ts#L523)
    Test: [`packages/scenarios/src/the_boundary_beyond/the_boundary_beyond.test.ts › The Boundary Beyond act 2, Past and Present › adds Templo Mayor to the victory display though clues are still on it`](../../../packages/scenarios/src/the_boundary_beyond/the_boundary_beyond.test.ts#L1049)
  - Its act 3 advances once Padma Amrita is defeated (→R1); its group clue spend in Templo Mayor is by hand. Agenda 3 ends the game with Resolution 2.
    Test: [`packages/scenarios/src/the_boundary_beyond/the_boundary_beyond.test.ts › The Boundary Beyond act 3, The Return Trip › ends the game with Resolution 1 once Padma Amrita is defeated`](../../../packages/scenarios/src/the_boundary_beyond/the_boundary_beyond.test.ts#L541)
    Test: [`packages/scenarios/src/the_boundary_beyond/the_boundary_beyond.test.ts › The Boundary Beyond agenda 3, Time Collapsing › ends the game with Resolution 2 as it advances`](../../../packages/scenarios/src/the_boundary_beyond/the_boundary_beyond.test.ts#L1208)
- The Depths of Yoth's act, Journey to the Nexus, ends its reverse side with "Flip this act back over": the act stays the current act, turned back face up, and the investigators advance it again at the next level. It is the only act, but as it never leaves, it needs no resolution. Its "If the current depth level is 5+ and you are playing in Campaign Mode, go to (→R2)" reads the depth after its "Add 1 resource to the current depth level", and a standalone game never takes it.
  Test: [`packages/engine/src/flip_back_over.test.ts › FlipBackOver (Journey to the Nexus, The Depths of Yoth) › keeps Journey to the Nexus the current act after it advances, though it is the last act`](../../../packages/engine/src/flip_back_over.test.ts#L41)
  Test: [`packages/engine/src/flip_back_over.test.ts › FlipBackOver (Journey to the Nexus, The Depths of Yoth) › flips Journey to the Nexus back over each time it advances`](../../../packages/engine/src/flip_back_over.test.ts#L53)
  Test: [`packages/engine/src/flip_back_over.test.ts › Journey to the Nexus: R2 at depth 5+ in Campaign Mode, else back over › $what`](../../../packages/engine/src/flip_back_over.test.ts#L167)
- Sluice Control's success ("each enemy is defeated and each investigator who has not resigned is killed (→R3)") ends the scenario in R3 and then defeats each enemy, so those with victory reach the victory display for R3's experience. Nothing triggers once the scenario has ended, so Elokoss's defeat does not reach her "(→R1)" objectives (our reading: the card names R3).
  Test: [`packages/engine/src/triggers.test.ts › a chain after the scenario ended › still defeats the elder, but its objective does not end the scenario a second time`](../../../packages/engine/src/triggers.test.ts#L4974)

## Agendas that go by the table

- The Essex County Express agendas ("remove the leftmost location from the game"; agendas 3 and 4: "each of the two leftmost") go by where the locations in play lie in the map's row, wherever the investigators are, and once one is gone the leftmost of those still in play counts.
  Test: [`packages/engine/src/leftmost_location.test.ts › the leftmost location (a card that goes by where a location lies on the table) › is the location in the leftmost cell of the map, wherever the investigators are`](../../../packages/engine/src/leftmost_location.test.ts#L36)
  Test: [`packages/engine/src/leftmost_location.test.ts › the leftmost location (a card that goes by where a location lies on the table) › is the leftmost of the locations in play, wherever it lies`](../../../packages/engine/src/leftmost_location.test.ts#L50)
  Test: [`packages/scenarios/src/the_essex_county_express/the_essex_county_express.test.ts › The Essex County Express agendas › removes the $removed leftmost car(s) as $agenda advances`](../../../packages/scenarios/src/the_essex_county_express/the_essex_county_express.test.ts#L202)
  - Locations equally far left go to the lead investigator to pick ([Choices](https://arkhamdb.com/rules#Choices_and_the_Grim_Rule)), whoever resolves the effect.
    Test: [`packages/engine/src/leftmost_location.test.ts › the leftmost location (a card that goes by where a location lies on the table) › asks alice, the lead, between two locations in the leftmost column, though bob drew the card`](../../../packages/engine/src/leftmost_location.test.ts#L63)
  - A location with no place in the map's layout counts as farthest right (our reading: no rule covers it, and every location in The Essex County Express has one).
    Test: [`packages/engine/src/leftmost_location.test.ts › the leftmost location (a card that goes by where a location lies on the table) › is never a location without a cell in the map, while one with a cell is in play`](../../../packages/engine/src/leftmost_location.test.ts#L83)
