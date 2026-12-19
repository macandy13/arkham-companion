# Playtest: Return to The Midnight Masks

A checklist for playing _Return to The Midnight Masks_ at the table with the app, from setup to resolution.
The app runs the scenario side; the players play their own cards and tell the app what they did.
Everything in [The Midnight Masks' checklist](the-midnight-masks.md) holds too, except where the new cards below replace it; its Acolyte, Wizard of the Order and Mysterious Chanting lines don't apply. The play tester's run of the whole Return to campaign ([`campaign_run.test.ts`](../../packages/play_tester/src/campaign_run.test.ts)) plays this scenario in every unit test run.

## Before the game

- Continue _Return to the Night of the Zealot_ after _Return to The Gathering_, or start a standalone game.
- Set up the physical table as the app shows it: agenda 1 is either Predator or Prey? (The Masked Hunter) or its Return to version (Narôgath), picked at random; Easttown, Northside, Rivertown and Miskatonic University are their Return to versions or the core ones as the app shows; the Cultist deck has 5 of the 8 Cultists (the core 5 plus Jeremiah Pierce, Billy Cooper and Alma Hill).

## What to check, in game order

**Agenda 1**

- [ ] With the Return to agenda 1, its reverse side is Narôgath, set aside like The Masked Hunter (+3 health per investigator, hunter); while it is ready, investigators at its location or a connecting one can't Parley with Cultist enemies.

**Locations**

- [ ] Northside (Return to): a once-per-game move to any Arkham location.
- [ ] Miskatonic University (Return to): take 2 horror to gain 1 clue, once per game.
- [ ] Rivertown (Return to): discard a card with 1 to 4 willpower icons to remove that much doom from a Cultist, once per game for the group.

**Cultists**

- [ ] Jeremiah Pierce spawns at Your House or else Rivertown; his Parley adds him to the victory display, then a willpower (4) test places 1 doom on the agenda per point failed by, which can advance it.
- [ ] Billy Cooper goes to the victory display after a Monster is defeated at his location.
- [ ] Alma Hill's Parley draws the top 3 encounter cards one at a time, in the order the drawer picks, then adds her to the victory display; if the drawer is defeated in between, the cards left go back on top of the deck and Alma stays.
- [ ] The Devourer's Cult replaces the Dark Cult: setup spawns a Disciple of the Devourer with 1 doom where the core game spawns an Acolyte, and no Acolyte, Wizard of the Order or Mysterious Chanting is in the game.
- [ ] A Disciple of the Devourer spawns at the farthest empty location and asks for 1 doom on it or 1 of your clues on its location (both, past agenda 1).
- [ ] Corpse-Taker gets 1 doom as each mythos phase ends and moves once toward Rivertown (or the Main Path) as each enemy phase ends; already there, it moves its doom to the agenda instead.
- [ ] Mask of Umôrdhoth attaches to the farthest Cultist and places 1 doom on it (or draws a Cultist when none is in play); the masked enemy gets +2 health and gains aloof, or retaliate if it is unique.

**Encounter cards**

- [ ] Masked Horrors gives 2 horror to each investigator with 2 or more clues; if none is dealt, 1 doom goes on the agenda.

**Resolution**

- [ ] The resolutions count the new Cultists and Narôgath like the core ones.

## Left to the players

- Easttown (Return to): adding supply or ammo tokens to your own asset.
- Everything The Midnight Masks' checklist leaves to the players.

## Reporting a problem

Note the round, the phase and what the app showed against what the rules say, and open an issue under [MC1.13 (#587)](https://github.com/macandy13/arkham-companion/issues/587).
