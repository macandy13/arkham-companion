# Playtest: The Midnight Masks

A checklist for playing _The Midnight Masks_ (scenario II of _Night of the Zealot_) at the table with the app, from setup to resolution.
The app runs the scenario side; the players play their own cards and tell the app what they did.
The scripted golden game is [`end_to_end.test.ts`](../../packages/scenarios/src/the_midnight_masks/end_to_end.test.ts) (Roland and Daisy, seed 40, from the campaign log to past midnight); every unit test run replays it, and the play tester's whole-campaign run ([`campaign_run.test.ts`](../../packages/play_tester/src/campaign_run.test.ts)) plays it between _The Gathering_ and _The Devourer Below_, so a regression there shows before the table does.

## Before the game

- Continue the _Night of the Zealot_ campaign after _The Gathering_ (or start a standalone game, which plays as if Your House burned down).
- Set up the physical table as the app shows it: Arkham's 3×3 grid with Rivertown in the middle, one of the two Southsides and Downtowns, Your House only if it still stands; the five Cultists shuffled into the Cultist deck and The Masked Hunter set aside.
- Check the chaos bag the app lists against the campaign guide for your difficulty.

## What to check, in game order

**Setup**

- [ ] The investigators start at Your House while it still stands, otherwise at Rivertown.
- [ ] The encounter deck holds the gathered sets without the Ghoul Priest and without the Cultist deck's cards.
- [ ] The skull token is minus the highest doom on a Cultist enemy (Easy and Standard) or all doom in play, the agenda's included (Hard and Expert).

**Agenda 1, Predator or Prey?**

- [ ] Its resign action works.
- [ ] Its reverse side is The Masked Hunter: spawning the set-aside Hunter engages it with the investigator with the most clues (the lead picks on a tie), and it hunts. While engaged with it, an investigator can't discover or spend clues.

**Agenda 2, Time Is Running Short**

- [ ] Its resign action works; when it advances, the scenario ends with resolution 2 (past midnight).

**Act, Uncovering the Conspiracy**

- [ ] Its action spends 2 clues per investigator from the group and spawns the top card of the Cultist deck at its spawn location; with the Cultist deck empty it is refused and nobody pays.
- [ ] The sixth unique Cultist in the victory display ends the scenario with resolution 1.

**Locations**

- [ ] Your House takes the Ghoul Priest when he spawns, wherever he would have spawned; its action is once per turn.
- [ ] Entering the Graveyard tests willpower (3); a fail asks for 2 horror or a move to Rivertown.
- [ ] Northside's action trades 5 resources for 2 clues, once per game for the whole group.
- [ ] Southside, St. Mary's Hospital and Downtown offer their once-per-game actions; Miskatonic University's search has no limit.

**Cultists and encounter cards**

- [ ] Herman Collins, Peter Warren and Victoria Devereux each go to the victory display for their Parley's payment, without an attack of opportunity; Herman's 4 discards are listed under "Do this by hand".
- [ ] Ruth Turner goes to the victory display once evaded.
- [ ] "Wolf-Man" Drew heals 1 damage when he attacks.
- [ ] An Acolyte gets 1 doom as it enters play; the Wizard of the Order gets 1 doom as each mythos phase ends.
- [ ] Mysterious Chanting places 2 doom on the nearest Cultist, or draws a Cultist from the encounter deck and discard pile when none is in play.
- [ ] False Lead surges for a drawer without clues; otherwise each point of a failed intellect (4) test moves one of their clues to their location.
- [ ] On Wings of Darkness deals 1 damage and 1 horror on a fail, then disengages the drawer from non-Nightgaunt enemies and moves them to a Central location.
- [ ] Hunting Shadow asks for 1 clue or 2 damage.
- [ ] Locked Door attaches to the location with the most clues; its action breaks it down with combat or agility (4).

**Resolution**

- [ ] The campaign log records the Cultists interrogated and those who got away (The Masked Hunter too while it is out or set aside at resolution 1), and "it is past midnight" after resolution 2.
- [ ] The Ghoul Priest in the victory display crosses out "the Ghoul Priest is still alive".

## Left to the players

- Flipping agenda 1 into The Masked Hunter: spawn the set-aside Hunter on the board when the agenda advances.
- Easttown's Ally discount: the app doesn't see your cards.
- Hunting Nightgaunt's doubled negative modifiers when evading it (#585).
- Which Cultist Mysterious Chanting finds when several match: the app takes the first (#346).
- Player-card effects: Herman Collins' discards, the location actions' draws, searches, heals and resources.

## Reporting a problem

Note the round, the phase and what the app showed against what the rules say, and open an issue under [MC1.13 (#587)](https://github.com/macandy13/arkham-companion/issues/587).
