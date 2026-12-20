# Playtest: Return to The Gathering

A checklist for playing _Return to The Gathering_ (_Return to the Night of the Zealot_) at the table with the app, from setup to resolution.
The app runs the scenario side; the players play their own cards and tell the app what they did.
Everything in [The Gathering's checklist](the-gathering.md) holds too, except where the new cards below replace it. The play tester's run of the whole Return to campaign ([`campaign_run.test.ts`](../../packages/play_tester/src/campaign_run.test.ts), Roland and Wendy, seed 1) plays this scenario in every unit test run, so a regression there shows before the table does.

## Before the game

- Pick _Return to the Night of the Zealot_ as the campaign (it shows only when the Return to box is in your collection), or _Return to The Gathering_ as a standalone game.
- Set up the physical table as the app shows it: the Study, Guest Hall, Bedroom and Bathroom in play with the investigators in the Study; the new Hallway (Hole in the Wall), the Parlor, one Attic and one Cellar (core or Return to, at random), Far Above and Deep Below Your House, the Ghoul Priest and Lita Chantler set aside.

## What to check, in game order

**Setup and act 1, Mysterious Gateway**

- [ ] Act 1 is Mysterious Gateway: only investigators in the Guest Hall may spend its clues. Its reverse side puts the Hole in the Wall into play and moves one investigator from the Guest Hall into it, who tests willpower (4) and discards 1 random card per point failed by, by hand.
- [ ] Unrevealed locations show their unrevealed names (Hole in the Wall, Far Above Your House, Deep Below Your House) on the board and in the log.

**Locations**

- [ ] Study: only the lead investigator gets its two-action draw. When an enemy would spawn at a set-aside house room, the Study puts that room into play and spawns the enemy there.
- [ ] Guest Hall: nobody there can take a draw action; the Draw button is off.
- [ ] Bedroom: failing a test while investigating it discards 1 random card, listed under "Do this by hand".
- [ ] Hallway: revealing it puts the Attic, Cellar and Parlor into play; revealing the Return to Attic puts Far Above Your House into play, the Return to Cellar Deep Below Your House.
- [ ] Field of Graves: revealing it tests willpower (4); each point failed by discards 1 random card from each player's hand, by hand.
- [ ] Ghoul Pits: revealing it tests agility (3); each point failed by draws a Swarm of Rats from the encounter deck or discard, and the deck is shuffled.

**Enemies and encounter cards**

- [ ] Corpse-Hungry Ghoul spawns in the Bedroom and hunts; Ghoul from the Depths spawns in the Bathroom and retaliates.
- [ ] Grave-Eater's attack makes its target discard 1 random card, by hand.
- [ ] The Zealot's Seal asks each investigator whether they hold 3 or fewer cards (1 damage and 1 horror) or 4 or more (willpower (2), 2 random discards on a fail).
- [ ] Investigating the Bathroom with the app's chaos bag: a skull, cultist, tablet or auto-fail ends the investigator's turn after the test, with no actions left.
- [ ] Chill from Below asks, for each point its willpower (3) test fails by, for a random discard or 1 damage with an empty hand.

## Left to the players

- Bathroom: losing the remaining actions after a skull, cultist, tablet or auto-fail revealed while investigating it, when the tokens come from a real bag; the app's own draw ends the turn itself.
- Acolyte of Umôrdhoth: it can't be evaded while engaged with an investigator with an empty hand; the app doesn't see hands (#643).
- Everything The Gathering's checklist leaves to the players.

## Reporting a problem

Note the round, the phase and what the app showed against what the rules say, and open an issue under [MC1.13 (#587)](https://github.com/macandy13/arkham-companion/issues/587).
