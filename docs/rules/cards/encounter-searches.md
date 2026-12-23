# Searching, drawing and attaching encounter cards

Card rulings for [Encounter draws](../encounter-draws.md).
A card drawn by an effect resolves like any encounter draw, and an effect that can't find what it names does as much as it can ([Effects](https://arkhamdb.com/rules#Effects)).
The cards below search or dig through a deck, draw from a deck of their own, or pick where they attach.

## Attaching

- Queen of Ash, act 1b: the investigator at Underground Cistern draws a set-aside Fire!, whose revelation attaches it to the nearest location without Fire!. No Fire! is in play then, so it lands on the Cistern; the engine attaches it there directly, so cards that react to drawing a treachery get no window (a shortcut, low impact).
  Test: [`packages/scenarios/src/queen_of_ash/queen_of_ash.test.ts › Queen of Ash agendas and acts › advances Search the Sewers when the tank enters Underground Cistern: Elokoss, a Fire! there, Sluice Control into play and the rest shuffled in`](../../../packages/scenarios/src/queen_of_ash/queen_of_ash.test.ts#L419)
- Locked Door ("Attach to the location with the most clues and without a copy of Locked Door attached. If there is no such location, Locked Door gains surge") attaches to the location in play with the most clues among those without a copy, wherever the drawer is.
  Test: [`packages/engine/src/attachment_targets.test.ts › a treachery that attaches to the location with the most clues (Locked Door) › attaches to the study with 3 clues, not to the hall alice drew it in`](../../../packages/engine/src/attachment_targets.test.ts#L74)
  Test: [`packages/engine/src/attachment_targets.test.ts › a treachery that attaches to the location with the most clues (Locked Door) › attaches to the hall when the study already has a copy`](../../../packages/engine/src/attachment_targets.test.ts#L83)
  - Locations with equally many go to the lead investigator ([Choices](https://arkhamdb.com/rules#Choices_and_the_Grim_Rule)), and that includes every location without a copy when none has a clue.
    Test: [`packages/engine/src/attachment_targets.test.ts › a treachery that attaches to the location with the most clues (Locked Door) › asks alice, the lead, between the hall with $hallClues clues and the $study study with $studyClues`](../../../packages/engine/src/attachment_targets.test.ts#L97)
  - With a copy everywhere it is discarded and surges.
    Test: [`packages/engine/src/attachment_targets.test.ts › a treachery that attaches to the location with the most clues (Locked Door) › is discarded and surges when both locations have a copy`](../../../packages/engine/src/attachment_targets.test.ts#L117)
- Mask of Umôrdhoth ("Attach to the farthest [[Cultist]] enemy and place 1 doom on that enemy. If there are no [[Cultist]] enemies in play, search the encounter deck and discard pile for a [[Cultist]] enemy, draw it, and attach Mask of Umôrdhoth to it. Shuffle the encounter deck.") attaches to the Cultist with the most connections from the drawer's location (our reading: the Rules Reference has no "farthest", so it is the reverse of [Nearest](https://arkhamdb.com/rules#Nearest)), and the doom goes on that same enemy.
  Test: [`packages/engine/src/triggers.test.ts › attaching to the farthest enemy, then an effect on that enemy › attaches to the ghoul in the attic, 2 away, and places the doom on it`](../../../packages/engine/src/triggers.test.ts#L4782)
  Test: [`packages/scenarios/src/return_to_the_midnight_masks/cards.test.ts › The Devourer's Cult › Mask of Umôrdhoth › masks Jeremiah Pierce in the attic, the farthest Cultist: 1 doom, 5 health and retaliate`](../../../packages/scenarios/src/return_to_the_midnight_masks/cards.test.ts#L356)
  - A Cultist with no path to the drawer counts as the farthest (our reading, as for spawn locations).
    Test: [`packages/engine/src/triggers.test.ts › attaching to the farthest enemy, then an effect on that enemy › counts a ghoul in a room with no way there as farther than the attic ghoul`](../../../packages/engine/src/triggers.test.ts#L4835)
  - Cultists equally far go to the lead investigator ([Choices](https://arkhamdb.com/rules#Choices_and_the_Grim_Rule)).
    Test: [`packages/engine/src/triggers.test.ts › attaching to the farthest enemy, then an effect on that enemy › asks the lead, not bob who drew the mask, between two ghouls equally far`](../../../packages/engine/src/triggers.test.ts#L4797)
  - With no Cultist in play the drawer searches for one and draws it; the mask attaches to it and places no doom, since the doom belongs to the first sentence (our reading of the card text; no ruling found). The search is the same as Mysterious Chanting's below.
    Test: [`packages/scenarios/src/return_to_the_midnight_masks/cards.test.ts › The Devourer's Cult › Mask of Umôrdhoth › draws a Cultist from the encounter deck with none in play, and masks it`](../../../packages/scenarios/src/return_to_the_midnight_masks/cards.test.ts#L375)
  - With no Cultist anywhere it attaches to nothing, places no doom and is discarded ([Attach To](https://arkhamdb.com/rules#Attach_To)).
    Test: [`packages/engine/src/triggers.test.ts › attaching to the farthest enemy, then an effect on that enemy › attaches to nothing and places no doom when no ghoul is in play`](../../../packages/engine/src/triggers.test.ts#L4851)
  - "Shuffle the encounter deck" is its own sentence, so the deck is shuffled with a Cultist in play too (our reading, as for Mysterious Chanting).
    Test: [`packages/scenarios/src/return_to_the_midnight_masks/cards.test.ts › The Devourer's Cult › Mask of Umôrdhoth › masks Jeremiah Pierce in the attic, the farthest Cultist: 1 doom, 5 health and retaliate`](../../../packages/scenarios/src/return_to_the_midnight_masks/cards.test.ts#L356)
  - The masked enemy gets +2 health and gains aloof when it is not unique, retaliate when it is.
    Test: [`packages/engine/src/enemy_attachments.test.ts › a mask granting a keyword by whether its enemy is unique › gives $enemy only $gains`](../../../packages/engine/src/enemy_attachments.test.ts#L179)

## Searching

"Search the encounter deck and discard pile for a [[Cultist]] enemy and draw it. Shuffle the encounter deck" (Mysterious Chanting):

- The investigator who drew the card picks one of the matching cards and draws it, resolving it like any draw (an enemy spawns engaged with them); with no match nothing is drawn (Grimoire, Search).
  Test: [`packages/scenarios/src/the_midnight_masks/cards.test.ts › The Midnight Masks card abilities › Mysterious Chanting › draws Wizard of the Order with no Cultist in play`](../../../packages/scenarios/src/the_midnight_masks/cards.test.ts#L639)
  Test: [`packages/engine/src/triggers.test.ts › doom on the nearest Cultist enemy, or a search for one › draws a cultist from $where when none is in play, then shuffles the deck`](../../../packages/engine/src/triggers.test.ts#L3184)
- The engine takes the first match, deck first, for now (#346).
- The shuffle is its own sentence, so it happens even while a Cultist is in play (our reading of the card text; no ruling found).
  Test: [`packages/scenarios/src/the_midnight_masks/cards.test.ts › The Midnight Masks card abilities › Mysterious Chanting › draws nothing with a Cultist in play, and shuffles the encounter deck`](../../../packages/scenarios/src/the_midnight_masks/cards.test.ts#L622)
  Test: [`packages/engine/src/triggers.test.ts › doom on the nearest Cultist enemy, or a search for one › places no doom and finds nothing without a cultist in the game, but shuffles the deck`](../../../packages/engine/src/triggers.test.ts#L3162)
- Ghoul Pits searches once per point its agility test fails by, each search drawing one Swarm of Rats, and its "Shuffle the encounter deck" is its own sentence too, so a passed test shuffles as well (our reading; no ruling found).
  Test: [`packages/scenarios/src/return_to_the_gathering/return_to_the_gathering.test.ts › Return to the Gathering location and enemy abilities › has tank draw a Swarm of Rats per point failed in the Ghoul Pits, then shuffles the deck`](../../../packages/scenarios/src/return_to_the_gathering/return_to_the_gathering.test.ts#L427)
  Test: [`packages/scenarios/src/return_to_the_gathering/return_to_the_gathering.test.ts › Return to the Gathering location and enemy abilities › shuffles the encounter deck after tank passes the Ghoul Pits test too`](../../../packages/scenarios/src/return_to_the_gathering/return_to_the_gathering.test.ts#L442)
- "Cultist enemies in play" counts the enemies at locations and engaged with investigators.

"The lead investigator must search the encounter deck and discard pile for 1 [per_investigator] copies of Fire! and draw them. (Shuffle the encounter deck if it was searched.)" (Searching for Dr. Armitage, act 3b):

- It is one search: the lead finds up to that many copies, then draws them one after another, each resolving like any draw ([Draw](https://arkhamdb.com/rules#Draw); [Search](https://arkhamdb.com/rules#Search)). Fewer copies left means fewer draws.
  Test: [`packages/engine/src/triggers.test.ts › a search for 1 copy per investigator › has alice, the lead, draw the copy in the deck first, then the first one in the discard`](../../../packages/engine/src/triggers.test.ts#L3651)
  Test: [`packages/engine/src/triggers.test.ts › a search for 1 copy per investigator › draws one copy for alice alone`](../../../packages/engine/src/triggers.test.ts#L3667)
- A copy whose revelation was cancelled goes to the discard but was found already, so it isn't drawn a second time.
  Test: [`packages/scenarios/src/spreading_flames/spreading_flames.test.ts › Spreading Flames act 3, Searching for Dr. Armitage › the search for 1 Fire! per investigator, 2 investigators › has the lead draw both copies one search found, not a cancelled one again`](../../../packages/scenarios/src/spreading_flames/spreading_flames.test.ts#L479)
- The encounter deck is shuffled once all of them are drawn ([Search](https://arkhamdb.com/rules#Search): "If an effect searches an entire deck, the deck must be shuffled upon completion of the search").
  Test: [`packages/scenarios/src/spreading_flames/spreading_flames.test.ts › Spreading Flames act 3, Searching for Dr. Armitage › the search for 1 Fire! per investigator, 2 investigators › shuffles the encounter deck once both copies are drawn`](../../../packages/scenarios/src/spreading_flames/spreading_flames.test.ts#L492)
- The lead picks the copies, and with them how many Fire! stay in the deck. The engine takes the first copies, deck first, without asking: the same shortcut as Mysterious Chanting (#346).

A search the players carry out by hand (Search the deck in the encounter dialog, of the encounter deck or a scenario deck such as the Cultist deck, for a card the app leaves to them):

- It shows all the deck's cards in their order, top first ([Search](https://arkhamdb.com/rules#Search): the searcher may look at all cards in the searched area). On one shared screen every player sees them, a simplification for a cooperative table.
  Test: [`apps/web/src/encounter/EncounterPiles.test.tsx › HeaderPile › searching the encounter deck, Ancient Evils on top of Rotting Remains › lays the deck out top first`](../../../apps/web/src/encounter/EncounterPiles.test.tsx#L615)
- A card the players pick from the deck or the discard pile is drawn and resolves like any draw.
  Test: [`packages/engine/src/encounter.test.ts › DrawCard of one named card › draws that card out of the discard pile, not the top of the deck`](../../../packages/engine/src/encounter.test.ts#L627)
  Test: [`apps/web/src/encounter/EncounterPiles.test.tsx › HeaderPile › draws Rotting Remains for Alder from the discard pile, leaving Ancient Evils in the deck`](../../../apps/web/src/encounter/EncounterPiles.test.tsx#L685)
- The deck is shuffled when the search ends ([Search](https://arkhamdb.com/rules#Search): "If an effect searches an entire deck, the deck must be shuffled upon completion of the search"), however the players end it: a draw, Spawn or Put into play from the search shuffles it first (the card is named, so the shuffle doesn't change which), "Shuffle the deck" ends a search without a draw, and closing the search shuffles it too.
  Test: [`apps/web/src/encounter/EncounterPiles.test.tsx › HeaderPile › searching the encounter deck, Ancient Evils on top of Rotting Remains › draws Rotting Remains for Alder from under Ancient Evils`](../../../apps/web/src/encounter/EncounterPiles.test.tsx#L625)
  Test: [`apps/web/src/encounter/EncounterPiles.test.tsx › HeaderPile › searching the encounter deck, Ancient Evils on top of Rotting Remains › shuffles the deck and hands Rotting Remains to onPutIntoPlay, to attach it from under Ancient Evils`](../../../apps/web/src/encounter/EncounterPiles.test.tsx#L649)
  Test: [`apps/web/src/encounter/EncounterPiles.test.tsx › HeaderPile › searching the encounter deck, Ancient Evils on top of Rotting Remains › shuffles the deck to end the search, back on the deck view`](../../../apps/web/src/encounter/EncounterPiles.test.tsx#L638)
  Test: [`apps/web/src/encounter/EncounterPiles.test.tsx › HeaderPile › searching the encounter deck, Ancient Evils on top of Rotting Remains › shuffles the deck when the search is closed`](../../../apps/web/src/encounter/EncounterPiles.test.tsx#L673)
  Test: [`apps/web/src/encounter/EncounterPiles.test.tsx › ScenarioDeckPile › searches the Cultist deck top first and shuffles it when the search ends`](../../../apps/web/src/encounter/EncounterPiles.test.tsx#L393)

## A deck of its own

The Midnight Masks' Cultist deck is a deck of its own, out of play:

- At setup the five unique Cultists of the Cult of Umôrdhoth are shuffled into it, while The Masked Hunter is set aside (act 01123: "not all 6 are in the Cultist deck").
  Test: [`packages/engine/src/setup.test.ts › compileSetup › shuffles the Cultist deck to the order of seed $seed, leaving a set-aside card in place`](../../../packages/engine/src/setup.test.ts#L157)
- "Draw the top card of the Cultist deck" draws an encounter card (RR "Encounter Deck": encounter cards are any non-player cards of the scenario), so it resolves like any encounter draw: revelation and forced "when drawn" effects, peril, and an enemy [spawns](../spawn-and-engagement.md) by its spawn instruction, else engaged with the drawer, while any other card is discarded. A surge draws from the encounter deck ([surge](https://arkhamdb.com/rules#Surge)), and emptying the Cultist deck shuffles nothing back.
  Test: [`packages/engine/src/encounter.test.ts › DrawCard › spawns the top card of the Cultist deck engaged with the drawer and leaves the rest`](../../../packages/engine/src/encounter.test.ts#L656)
  Test: [`packages/engine/src/encounter.test.ts › DrawCard › discards a treachery drawn from the Cultist deck, as an encounter draw does`](../../../packages/engine/src/encounter.test.ts#L668)
  Test: [`packages/engine/src/encounter.test.ts › DrawCard › draws the top encounter card for a surging card from the Cultist deck`](../../../packages/engine/src/encounter.test.ts#L679)
  Test: [`packages/engine/src/encounter.test.ts › DrawCard › rejects a draw from an empty deck`](../../../packages/engine/src/encounter.test.ts#L721)
  Test: [`apps/web/src/encounter/EncounterPiles.test.tsx › ScenarioDeckPile › draws the top cultist, Herman Collins, for Alder`](../../../apps/web/src/encounter/EncounterPiles.test.tsx#L383)
- Shuffling the Cultist deck leaves the encounter deck as it is.
  Test: [`packages/engine/src/encounter.test.ts › ShuffleScenarioDeck › shuffles that deck and leaves the encounter deck alone`](../../../packages/engine/src/encounter.test.ts#L946)
- With the deck empty the act's action can't change the game state, so it can't be taken and its clues aren't spent (an ability can be initiated only if its effect could change the game state, [Abilities](https://arkhamdb.com/rules#Abilities)); the engine refuses the action as a whole, so nobody pays, though it still offers the action.
  Test: [`packages/scenarios/src/the_midnight_masks/cards.test.ts › The Midnight Masks card abilities › Uncovering the Conspiracy › is refused with the Cultist deck empty, and nobody pays`](../../../packages/scenarios/src/the_midnight_masks/cards.test.ts#L330)

## The card beneath your location

"Draw the facedown card beneath your location" (Augurs of Flame, Smoke and Mirrors act 1):

- The card is turned face up and resolves like any encounter draw, as a card from the Cultist deck does: an enemy [spawns](../spawn-and-engagement.md) by its spawn instruction, else engaged with the drawer, and an aloof one stays unengaged at the location. Smoke and Mirrors deals only facedown cards beneath its locations, so the engine draws the top card there.
  Test: [`packages/engine/src/encounter.test.ts › DrawCard › beneath a location › turns up the facedown card beneath the hall and spawns it engaged with her`](../../../packages/engine/src/encounter.test.ts#L743)
  Test: [`packages/engine/src/encounter.test.ts › DrawCard › beneath a location › leaves an aloof enemy unengaged at her location`](../../../packages/engine/src/encounter.test.ts#L756)
- With no facedown card there the action can't change the game state, so it isn't taken and its clues aren't spent, as with an empty Cultist deck above.
  Test: [`packages/engine/src/encounter.test.ts › DrawCard › beneath a location › rejects the draw with nothing beneath the hall`](../../../packages/engine/src/encounter.test.ts#L787)

## Discarding until a card turns up

"Discard cards from the top until a Ghoul enemy is discarded, draw it" with no such card left:

- The players would discard the whole deck, shuffle the discard back in when the deck runs out ([encounter deck](https://arkhamdb.com/rules#Encounter_Deck)) and stop when no progress is possible ([effects](https://arkhamdb.com/rules#Effects): resolve as much as possible).
- When the discard was just shuffled into the deck, as Rise of the Ghouls does first, that ends where it started, so the engine draws and discards nothing.
  Test: [`packages/scenarios/src/the_gathering/the_gathering.test.ts › The Gathering agendas 2 and 3 › only shuffles when no Ghoul enemy is left among the encounter cards`](../../../packages/scenarios/src/the_gathering/the_gathering.test.ts#L555)
- The Devourer Below's agenda 1 and act 2 discard until an enemy turns up and spawn it instead of drawing it: agenda 1 the first [[Monster]] enemy, at the Main Path with 1 doom; act 2 the first enemy, or the first 2 with 3 or more investigators still in the game ([elimination](https://arkhamdb.com/rules#Elimination)), at the Ritual Site. Both shuffle the discard in first, so with no match nothing is discarded, by the same reasoning. With fewer matches than asked the whole deck is discarded and the discard is shuffled back once the effect is over, after the spawns: the FAQ on Smite the Wicked has it reshuffled then, not during it.
  Test: [`packages/scenarios/src/the_devourer_below/cards.test.ts › The Devourer Below card abilities › The Arkham Woods, advancing › discards down to the first Monster and spawns it at the Main Path with 1 doom`](../../../packages/scenarios/src/the_devourer_below/cards.test.ts#L558)
  Test: [`packages/scenarios/src/the_devourer_below/cards.test.ts › The Devourer Below card abilities › Into the Darkness, advancing › spawns $spawned at the Ritual Site with $players players, $defeated of them defeated`](../../../packages/scenarios/src/the_devourer_below/cards.test.ts#L600)
  Test: [`packages/scenarios/src/the_devourer_below/cards.test.ts › The Devourer Below card abilities › Into the Darkness, advancing › spawns the only enemy left with 3 players, then shuffles the emptied deck back`](../../../packages/scenarios/src/the_devourer_below/cards.test.ts#L616)
  Test: [`packages/engine/src/triggers.test.ts › repeating effects for each card of a list › spawns each of the top 2 discarded enemies, each named as that card`](../../../packages/engine/src/triggers.test.ts#L4631)
  Test: [`packages/engine/src/encounter.test.ts › ShuffleEncounterDiscard › only if the deck is empty › with $deckCards in the deck leaves $deck in it`](../../../packages/engine/src/encounter.test.ts#L829)
  Test: [`packages/engine/src/encounter.test.ts › DiscardEncounterCardsUntil › discards from the top until $count enemies are discarded, or the whole deck when fewer are left`](../../../packages/engine/src/encounter.test.ts#L883)
  Test: [`packages/engine/src/encounter.test.ts › DiscardEncounterCardsUntil › discards nothing when no enemy is left in the deck`](../../../packages/engine/src/encounter.test.ts#L898)
- When the match is only in the discard (Infested Pipes late in Queen of Ash), the engine discards the rest of the deck, shuffles the discard back in and goes on discarding until the match turns up.
  Test: [`packages/engine/src/encounter.test.ts › DrawCard with a match › discards the whole deck and shuffles the discard back in when the only match is in the discard`](../../../packages/engine/src/encounter.test.ts#L572)

## Exploring (The Forgotten Age)

- "Explore" (The Forgotten Age campaign guide, and the Rules Reference's Explore entry): the investigator draws from the exploration deck one card at a time until they draw a location connecting to theirs or a treachery. A location connects when the explorer's location prints its symbol, read off the card the explorer would leave ([Move](https://arkhamdb.com/rules#Move)), so a found card that only prints the explorer's symbol is passed over. A location passed over is set next to the deck, and those are shuffled back in once the exploration ends.
  Test: [`packages/engine/src/explore.test.ts › Explore › sets a connecting location on top aside for alice, the deck kept in order`](../../../packages/engine/src/explore.test.ts#L50)
  Test: [`packages/engine/src/explore.test.ts › Explore › passes over a location that does not connect and shuffles it back once the connecting one is found`](../../../packages/engine/src/explore.test.ts#L67)
  Test: [`packages/engine/src/explore.test.ts › Explore › passes over a location that prints the camp's square, as the camp prints no way to it`](../../../packages/engine/src/explore.test.ts#L109)
  - The exploration deck's page offers Explore for each investigator instead of Draw, since cards come off that deck only by exploring.
    Test: [`apps/web/src/encounter/EncounterPiles.test.tsx › ScenarioDeckPile › explores the exploration deck for Alder instead of drawing, setting the River Canyon aside`](../../../apps/web/src/encounter/EncounterPiles.test.tsx#L412)
  - A treachery drawn this way resolves as a drawn encounter card and goes to the encounter discard pile; the exploration was unsuccessful. The passed locations are shuffled back with the draw rather than after the treachery resolves, which is the same, as a shuffle randomises the deck either way; only an effect that reveals from the exploration deck while the action resolves (Shattered Aeons' Worlds Beyond) could tell the difference. An exploration deck holds only single-sided locations and treacheries; any other card would be drawn like an encounter card too (our reading).
    Test: [`packages/engine/src/explore.test.ts › Explore › draws a treachery under a passed location as an encounter card, into the encounter discard pile`](../../../packages/engine/src/explore.test.ts#L82)
  - With the deck exhausted before either turns up, the exploration ends unsuccessfully and the passed locations go back: the effect resolves as much as it can ([Triggered Abilities](https://arkhamdb.com/rules#Triggered_Abilities)), and the passed locations are shuffled back once the action ends.
    Test: [`packages/engine/src/explore.test.ts › Explore › ends with nothing found when the deck runs out, every location shuffled back`](../../../packages/engine/src/explore.test.ts#L98)
  - Exploring an empty exploration deck can't be done, since it would change nothing ([Triggered Abilities](https://arkhamdb.com/rules#Triggered_Abilities)).
    Test: [`packages/engine/src/explore.test.ts › Explore › is refused with the exploration deck empty, as it would change nothing`](../../../packages/engine/src/explore.test.ts#L122)
  - A card that names what to explore for ("explore … for a [[Ancient]] location") seeks that instead of a connecting location.
    Test: [`packages/engine/src/explore.test.ts › Explore › looks for the location its filter names instead of a connecting one`](../../../packages/engine/src/explore.test.ts#L128)
  - The found location is put into play with clues equal to its clue value, and the investigator moves to it. The players place it on the map themselves, so it waits set aside for them, and putting it into play reveals it with its clues and moves its explorer there (a move by the explore itself, so no connection or action is paid). An explorer who has left the game meanwhile moves nowhere, but the location still gets its clues.
    Test: [`packages/engine/src/explore.test.ts › PutLocationIntoPlay of an explored location › moves alice, who explored it, to the River Canyon wherever the players put it`](../../../packages/engine/src/explore.test.ts#L147)
    Test: [`packages/engine/src/explore.test.ts › PutLocationIntoPlay of an explored location › reveals the River Canyon with its 2 clues though alice resigned before it was placed`](../../../packages/engine/src/explore.test.ts#L167)
    Test: [`packages/engine/src/explore.test.ts › PutLocationIntoPlay of an explored location › leaves alice at the camp for a location nobody explored`](../../../packages/engine/src/explore.test.ts#L188)
    Test: [`apps/web/src/encounter/drawnCards.test.ts › drawnCards › lists the location alder found exploring, set aside for the players to place`](../../../apps/web/src/encounter/drawnCards.test.ts#L77)
    Test: [`apps/web/src/encounter/DrawnCardLines.test.tsx › DrawnCardLines › says for whom each card was drawn and where it went, or who found it exploring`](../../../apps/web/src/encounter/DrawnCardLines.test.tsx#L32)
  - Explore is an action ability of the scenario's agendas ("[action]: Explore."), which any investigator may take from the current agenda; its designator exempts it from no attack of opportunity, so it provokes them like any action ([Attack of Opportunity](https://arkhamdb.com/rules#Attack_of_Opportunity)).
    Test: [`packages/engine/src/card_actions.test.ts › the agenda’s explore action › sets the River Canyon aside for alice, who took it, to move to`](../../../packages/engine/src/card_actions.test.ts#L1349)
    Test: [`packages/engine/src/card_actions.test.ts › the agenda’s explore action › provokes an attack of opportunity from the ghoul engaged with alice before she explores`](../../../packages/engine/src/card_actions.test.ts#L1357)
- The Boundary Beyond's locations explore for "a location with a matching location symbol in the upper-left corner" and "place it on top of this location, taking its place": the explore seeks a location whose own symbol is the explorer's location's, and places it at once, as it can go nowhere else. Its campaign guide's "Replacing Locations": the location on top takes the place of the one beneath, and every token, attachment, investigator, enemy and other card at the former location is now at the new one without having moved. The location on top is single-sided, so it enters play revealed with its clues, and its "after … enters play" abilities resolve for the explorer.
  Test: [`packages/engine/src/covering.test.ts › Explore seeking a matching symbol › places Templo Mayor on top of the Temple Ruins, alice, the serpent she is engaged with and the doom staying`](../../../packages/engine/src/covering.test.ts#L60)
  Test: [`packages/engine/src/covering.test.ts › Explore seeking a matching symbol › passes over the Sacred Woods, a square, and shuffles it back once Templo Mayor is found`](../../../packages/engine/src/covering.test.ts#L83)
  Test: [`packages/engine/src/covering.test.ts › Explore seeking a matching symbol › draws a treachery on top as an encounter card, the Temple Ruins staying uncovered`](../../../packages/engine/src/covering.test.ts#L96)
  Test: [`packages/engine/src/covering.test.ts › Explore seeking a matching symbol › opens Templo Mayor's enters-play window for alice, who explored it`](../../../packages/engine/src/covering.test.ts#L108)
  Test: [`packages/engine/src/covering.test.ts › A location's action exploring for its own symbol › places Templo Mayor on top of the Temple Ruins, whose action alice took`](../../../packages/engine/src/covering.test.ts#L236)
  - Its act and agenda 2 "search the exploration deck for a location with a matching location symbol … and place it on top of that location": a search, so treacheries are skipped and the deck is shuffled afterwards, also when nothing matched ([Search](https://arkhamdb.com/rules#Search)). A covered location that was still unrevealed is under a revealed one now. With different locations matching, the lead investigator picks which goes on top, as a searching player chooses among what matches; copies alike need no question.
    Test: [`packages/engine/src/covering.test.ts › CoverLocation › reveals Templo Mayor with its 2 clues on top of the unrevealed Temple Ruins`](../../../packages/engine/src/covering.test.ts#L128)
    Test: [`packages/engine/src/covering.test.ts › CoverLocation › only shuffles the searched deck when no location there prints the circle`](../../../packages/engine/src/covering.test.ts#L146)
    Test: [`packages/engine/src/covering.test.ts › CoverLocation with different matching locations in the deck › asks the lead which of the two goes on top of the Temple Ruins`](../../../packages/engine/src/covering.test.ts#L174)
    Test: [`packages/engine/src/covering.test.ts › CoverLocation with different matching locations in the deck › places the Canals, the one the lead picked, and leaves Templo Mayor in the deck`](../../../packages/engine/src/covering.test.ts#L189)
    Test: [`packages/engine/src/covering.test.ts › CoverLocation with different matching locations in the deck › asks nothing between two copies of Templo Mayor`](../../../packages/engine/src/covering.test.ts#L220)
    Test: [`packages/engine/src/covering.test.ts › CoverLocation with different matching locations in the deck › refuses the Sacred Woods, a square, as the one to go on top of the Temple Ruins`](../../../packages/engine/src/covering.test.ts#L203)
  - "If a location leaves play and there is another location underneath it, that location takes its place", with everything that was at the leaving location (into the victory display, or shuffled back into the exploration deck by Window to Another Time). The location that comes back was out of play, so it enters play unrevealed like any location ([Location Cards](https://arkhamdb.com/rules#Location_Cards)); the guide says nothing else, and the investigators already there don't enter it, so it stays unrevealed until someone does.
    Test: [`packages/engine/src/covering.test.ts › UncoverLocation › puts Templo Mayor into the victory display, the Temple Ruins back in its place with the doom and clues`](../../../packages/engine/src/covering.test.ts#L279)
    Test: [`packages/engine/src/covering.test.ts › UncoverLocation › shuffles Templo Mayor back into the exploration deck`](../../../packages/engine/src/covering.test.ts#L298)
    Test: [`packages/engine/src/covering.test.ts › UncoverLocation › brings the Temple Ruins back unrevealed, as a location enters play`](../../../packages/engine/src/covering.test.ts#L292)
