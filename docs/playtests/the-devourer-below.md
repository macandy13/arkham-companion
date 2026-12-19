# Playtest: The Devourer Below

A checklist for playing _The Devourer Below_ (scenario III of _Night of the Zealot_) at the table with the app, from setup to the campaign's end.
The app runs the scenario side; the players play their own cards and tell the app what they did.
The scripted golden games are [`end_to_end.test.ts`](../../packages/scenarios/src/the_devourer_below/end_to_end.test.ts) (Roland and Daisy, seed 9, to resolution 1) and [`umordhoth_end_to_end.test.ts`](../../packages/scenarios/src/the_devourer_below/umordhoth_end_to_end.test.ts) (seed 7, Umôrdhoth rises and falls, resolution 2); every unit test run replays them, and the play tester's whole-campaign run ([`campaign_run.test.ts`](../../packages/play_tester/src/campaign_run.test.ts)) ends the campaign with this scenario.

## Before the game

- Continue the _Night of the Zealot_ campaign after _The Midnight Masks_ (or start a standalone game, which plays as if no Cultist got away and the Ghoul Priest is dead).
- Set up the physical table as the app shows it: the Main Path in the middle of four of the six Arkham Woods, picked at random and unrevealed; the Ritual Site and Umôrdhoth set aside, with every Cultist who got away.
- Check the chaos bag the app lists: the campaign's bag plus an elder thing token.

## What to check, in game order

**Setup**

- [ ] The investigators start on the Main Path; agenda 1 has 1 doom for 1 or 2 Cultists who got away, 2 for 3 or 4, and 3 for 5 or 6 (a standalone game starts with none).
- [ ] One of the four Agents sets, picked at random, is in the encounter deck.
- [ ] If it is past midnight, the app reminds each player to discard 2 random cards from their opening hand.
- [ ] With the Ghoul Priest still alive he is shuffled into the encounter deck.
- [ ] The skull token is minus the Monster enemies in play (Easy and Standard).

**Agenda 1, The Arkham Woods**

- [ ] When it advances, the encounter discard is shuffled back, cards are discarded until a Monster comes up, and that Monster spawns at the Main Path with 1 doom.

**Agenda 2, The Ritual Begins**

- [ ] While it is the agenda each enemy gets +1 fight and +1 evade.
- [ ] When it advances, each investigator, lead first, tests willpower (6); each who fails takes a random basic Madness weakness, listed under "Do this by hand".

**Agenda 3, Vengeance Awaits**

- [ ] At act 1 it puts the Ritual Site above the Main Path and spawns Umôrdhoth there; at act 2 or 3 it discards the enemies at the Ritual Site first. The card becomes The Devourer Below, act and agenda at once.
- [ ] Defeating Umôrdhoth ends the scenario with resolution 2.

**Act 1, Investigating the Trail**

- [ ] Its reverse side puts the Ritual Site into play if it isn't already and spawns each Cultist who got away at the Main Path.

**Act 2, Into the Darkness**

- [ ] An investigator entering the Ritual Site advances it.
- [ ] Its reverse side shuffles the discard back and discards until 1 enemy (2 with 3 or more investigators still in the game) comes up; each spawns at the Ritual Site. An emptied deck is refilled after.

**Act 3, Disrupting the Ritual**

- [ ] Its action spends 1 clue and tests willpower or agility (3); a pass places a clue on the act, and 2 clues per investigator advance it to resolution 1.

**Locations**

- [ ] Main Path connects to every Woods location; its resign action works.
- [ ] Arkham Woods (Unhallowed Ground): entering tests willpower (4), a fail costs 1 damage and 1 horror.
- [ ] Arkham Woods with another skill: Old House willpower, Cliffside Path agility, Tangled Thicket combat replace the investigate skill.
- [ ] Arkham Woods (Quiet Glade): its action heals 1 damage or 1 horror once per turn, offering only what the investigator has.
- [ ] Ritual Site: as the round ends it fills up to 2 clues per investigator.

**Enemies and encounter cards**

- [ ] Umôrdhoth is massive, hunts, has +4 health per investigator and readies at the end of each investigator's turn; its action asks whether you control Lita Chantler and ends with resolution 3 if so.
- [ ] Goat Spawn's defeat gives 1 horror to each investigator at its location; Young Deep One gives 1 horror to the investigator it engages; Relentless Dark Young heals 2 damage as each round ends.
- [ ] Screeching Byakhee gets +1 fight and +1 evade while engaged with an investigator with 4 or less sanity left.
- [ ] Yithian Observer's attack asks whether a random card was discarded first or the hand was empty (+1 damage and +1 horror); cancelling the attack skips both.
- [ ] Umôrdhoth's Wrath asks, per point failed by on its willpower (5) test, for a discard or 1 damage and 1 horror.
- [ ] Dreams of R'lyeh in a threat area gives -1 willpower and -1 sanity; its action (willpower 3) discards it.
- [ ] The Yellow Sign: willpower (4), 2 horror and a Madness weakness drawn by hand on a fail.
- [ ] Offer of Power: 2 horror, or 2 cards drawn by hand and 2 doom on the agenda.

**Resolution**

- [ ] The campaign log records how the campaign ended (ritual broken, Umôrdhoth repelled, Lita sacrificed, or Arkham lost with each investigator killed) and the trauma and experience each resolution gives.

## Left to the players

- Past midnight's 2 random discards from each opening hand (the app reminds you).
- Arkham Woods (Twisting Paths): its intellect (3) test when moving out, which cancels the move on a fail.
- The Madness weaknesses and Offer of Power's draws: the app doesn't hold your decks.
- Player-card discards (Umôrdhoth's Wrath, Yithian Observer), listed under "Do this by hand".

## Reporting a problem

Note the round, the phase and what the app showed against what the rules say, and open an issue under [MC1.13 (#587)](https://github.com/macandy13/arkham-companion/issues/587).
