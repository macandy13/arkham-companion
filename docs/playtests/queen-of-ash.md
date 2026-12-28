# Playtest: Queen of Ash

A checklist for playing _Queen of Ash_ (Core Set (2026), scenario III of _Brethren of Ash_) at the table with the app, from setup to the campaign end.
The app runs the scenario side; the players play their own cards and tell the app what they did.
The scripted golden game is [`end_to_end.test.ts`](../../packages/scenarios/src/queen_of_ash/end_to_end.test.ts) (Roland and Daisy, seed 1, from the campaign log that _Smoke and Mirrors'_ golden game wrote to resolution 3: the whole campaign in one run); every unit test run replays it, so a regression there shows before the table does.

## Before the game

- Continue the _Brethren of Ash_ campaign after _Smoke and Mirrors_ (or start a standalone game of _Queen of Ash_, which sets up as if the cult's whereabouts were not discovered and the Servant of Flame was not killed).
- Set up the physical table as the app shows it: Underground Cistern above the five Sewer Tunnels, shuffled and unrevealed, above Sewer Culvert; Sluice Control, the Fire! copies, both Collectors, Elokoss, Queen's Knight and Herald of Flame set aside.
- Check the chaos bag the app lists: the campaign's bag plus the intro's tokens for your difficulty (Easy: elder thing; Standard: elder thing, tablet; Hard: elder thing, tablet, skull; Expert: elder thing, tablet, cultist, skull).

## What to check, in game order

**Setup**

- [ ] The investigators start at Sewer Culvert, which connects to each Sewer Tunnels.
- [ ] A Gathering has 1 doom unless the cult's whereabouts were discovered, and 1 more with 3 or 4 investigators.
- [ ] With "scoured Arkham for answers" in the log each investigator starts with 1 clue; with "stirred up trouble" 1 Cultist enemy per investigator spawns at different tunnels (a Zealot with 1 doom on it).
- [ ] The Servant of Flame is set aside unless it was killed in _Smoke and Mirrors_; then it is out of the game.
- [ ] The skull token is -1 for each Fire! in play (-2 each on Hard and Expert); the tablet is -2, or -4 at a Ritual Site (Easy and Standard).

**Agenda 1, A Gathering**

- [ ] While it is the agenda, an enemy at a location with Fire! attached takes no damage: a fight's hit or Fire!'s damage as the investigation phase ends deals it none.
- [ ] When it advances, a set-aside Servant of Flame spawns at Underground Cistern, then each investigator tests willpower (4), lead first, taking 1 horror on a fail.

**Agenda 2, A Ritual**

- [ ] Enemies at a location with Fire! attached take no damage, as under agenda 1.
- [ ] If it advances during act 1, Underground Cistern is revealed and Elokoss spawns there.
- [ ] Its reverse side makes agenda 3 the act and the agenda at once.

**Agenda 3, Brethren of Ash**

- [ ] Defeating Elokoss ends the scenario with resolution 1.

**Act 1, Search the Sewers**

- [ ] An investigator entering Underground Cistern advances the act.
- [ ] Its reverse side spawns Elokoss at the Cistern, attaches a Fire! there, shuffles the other Fire! copies, Queen's Knight and Herald of Flame into the encounter deck, and puts Sluice Control into play.

**Act 2, Stop the Rite**

- [ ] As the round ends, each Cultist enemy moves one step toward Underground Cistern, engaged ones too (they disengage).
- [ ] Defeating Elokoss advances the act to resolution 1.
- [ ] At a location with a Fire!, the act's fast ability spends 1 clue per investigator as a group and discards that Fire!; without one there, it isn't offered.

**Locations and enemies**

- [ ] Moving into the unrevealed Underground Cistern costs 3 clues per investigator as a group, the unrevealed Sluice Control 1 per investigator, and once revealed nothing: with a split to choose the app asks who pays, and with too few clues between them both move buttons are off.
- [ ] Sluice Control's action tests agility or combat (5); on a pass the scenario ends with resolution 3 and each enemy is defeated.
- [ ] An investigator who enters the revealed Sewer Tunnels with the square (Overgrown Tunnels) loses 1 action.
- [ ] Entering Infested Pipes (spade) discards from the encounter deck until an enemy, which the entering investigator draws.
- [ ] Ending a turn in Flooded Crypt (star) gives 1 horror, in Toxic Waste Pit (double slash) asks for a card discarded from hand, and in Smuggler's Cache (clover) offers its reaction to gain 1 resource, which the investigator may use or pass.
- [ ] Sewer Culvert's resign action works.
- [ ] Discovering the last clue at Underground Cistern places 2 per investigator there again; as the investigation phase ends, each ready non-Elite Cultist there is discarded with 1 doom on the agenda for each.
- [ ] Elokoss's fast ability costs the investigator at her location 1 clue per investigator, from their own clues, and places 1 clue on her; her fifth clue ends the scenario with resolution 2.
- [ ] Elokoss is massive and retaliates and has 5 plus 5 per investigator health; the Servant of Flame, Queen's Knight, Herald of Flame and Dark Magician hunt; Zealots are aloof.
- [ ] A Zealot places 1 doom on itself as it enters play. After Herald of Flame attacks, it and each other enemy at its location heal 1 damage. As the round ends, the Dark Magician places 1 doom on the nearest enemy without doom (the lead picks among equally near ones).
- [ ] Elokoss never moves, not even when a card effect would move her, and an action taken while engaged with her provokes no attack of opportunity from her.

**Encounter cards**

- [ ] Putrid Vapors: 1 horror on a failed agility (3) test.
- [ ] Languor goes to the drawer's threat area; its two-action discard counts off two actions. A second copy drawn by the same investigator is discarded.
- [ ] As its holder's turn begins, the app asks what the top card of their deck was; naming a card type puts "cannot play or commit … this round" in the game log, and the round's end lifts it.
- [ ] Blasphemous Invocation: willpower (3); each point failed places 1 doom on a Cultist enemy without doom, the drawer picking among several; with no such Cultist in play, a fail draws a Cultist enemy from the encounter deck or discard pile.
- [ ] Ashen Rebirth: willpower (4); a fail deals 2 direct damage or 2 direct horror, whichever the drawer has more of, and asks only on a tie.
- [ ] Cosmic Evils, Noxious Smoke, Extraplanar Visions and Fire! work as in _Spreading Flames_.

**Resolution and campaign end**

- [ ] Resolution 1 and 2: each investigator earns the victory display plus 5 experience and 2 mental and 2 physical trauma; the campaign is won.
- [ ] Resolution 3: each investigator who did not resign is killed; those who resigned earn the victory display plus 3 experience and 3 mental trauma; the campaign is won.
- [ ] Without a resolution Elokoss is reborn, each investigator is killed and the campaign is lost.
- [ ] The Collector earned as a campaign reward shows under "At the table" on the resolution screen.

## Left to the players

These are done by hand at the table; the app does not do them.

- Agenda 3a's damage instead of doom.
- Elokoss's Mother of Flame side.
- Queen's Knight's damage to Elokoss and the Servant of Flame's codex entry as it is defeated.
- Unnatural Decay's doom on an asset, offered even to an investigator without one, who must take the 2 damage instead.
- Blasphemous Invocation's Cultist drawn after a fail by 0 (only possible once a player card lowered its difficulty to 0) while a Cultist without doom is in play, the discards of the card type Dissonance's and Torment's drawer chooses, and Putrid Vapors' asset discard.
- Languor's discard of the top card of its holder's deck, drawing it when it is a weakness, and keeping to the card type they cannot play or commit.
- The cultist's "reveal another token" against a Cultist enemy, the tablet's automatic failure at a Ritual Site on Hard and Expert, and the elder thing's Fire! draw.
- Adding both Collectors to the player card pool.

## Reporting a problem

Note the round, the phase and what the app showed against what the rules say, and open an issue under [MC2.10 (#596)](https://github.com/macandy13/arkham-companion/issues/596).
