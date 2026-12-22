# Setup

[Setting up the game](https://arkhamdb.com/rules#Appendix_III_Setting_Up_The_Game), in order:

- Choose investigators; in a campaign each starts with damage equal to their physical trauma and horror equal to their mental trauma;
  Test: [`packages/engine/src/setup.test.ts › compileSetup in a campaign › starts each investigator with damage for physical and horror for mental trauma`](../../packages/engine/src/setup.test.ts#L660)
- Choose the lead investigator;
- Shuffle decks;
- Build the chaos bag from the campaign (or keep the previous scenario's bag);
  Test: [`packages/engine/src/setup.test.ts › compileSetup › copies identity, difficulty, seed and the chaos bag for the difficulty`](../../packages/engine/src/setup.test.ts#L65)
  Test: [`packages/engine/src/setup.test.ts › compileSetup in a campaign › takes the difficulty and the chaos bag from the log and passes the log on`](../../packages/engine/src/setup.test.ts#L646)
- Each investigator gains 5 resources and draws 5 cards with one optional mulligan (weaknesses drawn now are set aside, replaced, and shuffled back afterwards);
- Then the scenario setup (locations, starting positions, set-aside cards, encounter deck);
  - A step for "N or more investigators" counts the investigators chosen for this scenario.
    Test: [`packages/engine/src/setup.test.ts › compileSetup when on the number of investigators › spawns Acolytes at $acolytes with $players investigators`](../../packages/engine/src/setup.test.ts#L1628)
  - A step that asks the campaign log takes its "otherwise" steps when the log says no or never mentions the entry; a standalone game reads as an empty log.
    Test: [`packages/engine/src/setup.test.ts › compileSetup when on the campaign log › takes the otherwise steps in a standalone game`](../../packages/engine/src/setup.test.ts#L854)
  - A step that asks how many of a token the chaos bag holds reads the campaign log's bag in a campaign, and the scenario's bag for the chosen difficulty in a standalone game, as it was before the setup's own token additions (no guide yet counts tokens its setup just added).
    Test: [`packages/engine/src/setup.test.ts › compileSetup when on the chaos bag › reads the campaign bag, which holds 2 blood tokens on Standard`](../../packages/engine/src/setup.test.ts#L1719)
    Test: [`packages/engine/src/setup.test.ts › compileSetup when on the chaos bag › reads the standalone bag of $difficulty and puts $inPlay into play`](../../packages/engine/src/setup.test.ts#L1708)
  - A setup that has the investigators choose between setup versions as a group (New Horizons: search during the day for Setup v. I, or after dark for Setup v. II) asks them before the game starts and applies only the chosen version's steps; the app never picks for them.
    Test: [`packages/engine/src/setup.test.ts › compileSetup choose › builds the encounter deck from $deck when the players pick $picked`](../../packages/engine/src/setup.test.ts#L1166)
    Test: [`packages/engine/src/setup.test.ts › compileSetup choose › rejects a setup with $case`](../../packages/engine/src/setup.test.ts#L1178)
    Test: [`packages/engine/src/setup.test.ts › compileSetup choose › lists the questions a setup asks, also those only some branches take`](../../packages/engine/src/setup.test.ts#L1190)
  - An instruction the players carry out themselves at the table (The Devourer Below, past midnight: each player discards 2 random cards from their opening hand, after the mulligan, since opening hands come before the scenario setup) is asked as a group decision as the game starts. Answering it changes nothing in the game.
    Test: [`packages/engine/src/engine.test.ts › StartScenario › with a setup instruction the players carry out by hand › asks the group to do it, as the game starts, with "Done at the table" as the only answer`](../../packages/engine/src/engine.test.ts#L236)
    Test: [`packages/engine/src/engine.test.ts › StartScenario › with a setup instruction the players carry out by hand › changes nothing but the question when the players answer it`](../../packages/engine/src/engine.test.ts#L250)
    Test: [`packages/scenarios/src/the_devourer_below/the_devourer_below.test.ts › The Devourer Below setup in the campaign › asks each player to discard 2 random cards from their opening hand by hand when $when`](../../packages/scenarios/src/the_devourer_below/the_devourer_below.test.ts#L248)
  - A setup that builds the agenda deck from one of two versions of an agenda at random puts the chosen one in that agenda's place and leaves the other out of the game (Return to The Midnight Masks' Agenda 1a).
    Test: [`packages/engine/src/setup.test.ts › compileSetup replaceDeckCard › starts the agenda deck with $agenda and sets aside $setAside, seed $seed`](../../packages/engine/src/setup.test.ts#L1229)
    Test: [`packages/scenarios/src/return_to_the_midnight_masks/return_to_the_midnight_masks.test.ts › Return to the Midnight Masks setup › starts with the $version agenda 1 with seed $seed and sets aside $setAside behind it`](../../packages/scenarios/src/return_to_the_midnight_masks/return_to_the_midnight_masks.test.ts#L47)
  - A setup that shuffles a deck and removes some random cards without looking keeps the top cards and puts the rest out of the game, unrevealed (Return to The Midnight Masks' Cultist deck, cut to 5).
    Test: [`packages/engine/src/setup.test.ts › compileSetup shuffle keeping some cards › keeps the top 2 of the 4 shuffled cultists and takes the other 2 out of the game`](../../packages/engine/src/setup.test.ts#L1294)
    Test: [`packages/scenarios/src/return_to_the_midnight_masks/return_to_the_midnight_masks.test.ts › Return to the Midnight Masks setup › keeps 5 of the 8 Cultists in the Cultist deck with seed 1, the other 3 out of the game`](../../packages/scenarios/src/return_to_the_midnight_masks/return_to_the_midnight_masks.test.ts#L57)
  - A setup that puts one of two versions of a location into play at random leaves the other out of the game (Return to The Midnight Masks' Easttown, Northside, Rivertown and Miskatonic University).
    Test: [`packages/scenarios/src/return_to_the_midnight_masks/return_to_the_midnight_masks.test.ts › Return to the Midnight Masks setup › puts the Return to $returnToVersions and the Core Set others into play with seed $seed`](../../packages/scenarios/src/return_to_the_midnight_masks/return_to_the_midnight_masks.test.ts#L78)
  - A Return to scenario card's encounter set icon with an arrow to a new one replaces that Core Set set (The Devourer's Cult for the Dark Cult, Ghouls of Umôrdhoth for Ghouls), and its "any 1-health Cultist enemy" in place of an Acolyte spawns a Disciple of the Devourer where the Core Set setup spawns an Acolyte.
    Test: [`packages/scenarios/src/return_to_the_midnight_masks/return_to_the_midnight_masks.test.ts › Return to the Midnight Masks setup › builds the encounter deck with the Devourer's Cult and Masked Horrors, without the Dark Cult`](../../packages/scenarios/src/return_to_the_midnight_masks/return_to_the_midnight_masks.test.ts#L101)
    Test: [`packages/scenarios/src/return_to_the_midnight_masks/return_to_the_midnight_masks.test.ts › Return to the Midnight Masks setup › spawns a Disciple of the Devourer with 1 doom for the second investigator, no Acolyte`](../../packages/scenarios/src/return_to_the_midnight_masks/return_to_the_midnight_masks.test.ts#L91)
    Test: [`packages/scenarios/src/return_to_the_devourer_below/return_to_the_devourer_below.test.ts › Return to the Devourer Below setup › builds the encounter deck with Ghouls of Umôrdhoth, the Devourer's Cult and Umôrdhoth's Hunger, not their Core Set sets or the Vault`](../../packages/scenarios/src/return_to_the_devourer_below/return_to_the_devourer_below.test.ts#L77)
  - A Return to scenario card's "include the new locations … for a total of 10 possibilities" adds them to the Core Set setup's random pick (Return to The Devourer Below's Arkham Woods: 4 of 10); each picked location connects as printed, so a new Woods whose partner was left out connects only to the Main Path.
    Test: [`packages/scenarios/src/return_to_the_devourer_below/return_to_the_devourer_below.test.ts › Return to the Devourer Below setup › picks the 4 Woods of seed 8 from all 10: three new ones and Old House`](../../packages/scenarios/src/return_to_the_devourer_below/return_to_the_devourer_below.test.ts#L43)
    Test: [`packages/scenarios/src/return_to_the_devourer_below/return_to_the_devourer_below.test.ts › Return to the Devourer Below setup › connects Corpse-Ridden Clearing and Wooden Bridge once revealed, Lakeside without Great Willow only to the Main Path`](../../packages/scenarios/src/return_to_the_devourer_below/return_to_the_devourer_below.test.ts#L56)
  - A scenario card whose back is a card for play (Return to The Devourer Below's Vault of Earthly Demise) is attached at setup to the card it names, even one set aside, and enters play with it.
    Test: [`packages/engine/src/setup.test.ts › compileSetup attach › attaches the vault to the set-aside devourer`](../../packages/engine/src/setup.test.ts#L1263)
    Test: [`packages/engine/src/setup.test.ts › compileSetup attach › rejects attaching to a card the setup has not placed`](../../packages/engine/src/setup.test.ts#L1282)
    Test: [`packages/scenarios/src/return_to_the_devourer_below/return_to_the_devourer_below.test.ts › the Vault of Earthly Demise › is attached to the set-aside Umôrdhoth at setup, with no resources yet`](../../packages/scenarios/src/return_to_the_devourer_below/return_to_the_devourer_below.test.ts#L114)
  - A setup that picks one of two versions of a location at random sets the chosen one aside and leaves the other out of the game (Return to the Gathering's Attic and Cellar).
    Test: [`packages/scenarios/src/return_to_the_gathering/return_to_the_gathering.test.ts › Return to the Gathering setup › sets aside the $attic Attic and the $cellar Cellar with seed $seed, leaving the others out`](../../packages/scenarios/src/return_to_the_gathering/return_to_the_gathering.test.ts#L117)
  - A setup that deals random locations in front of the investigators in player order puts them on the map one at a time, starting with the lead investigator and going round again until all are dealt, and removes the rest from the game; each investigator then begins at one of their own, picked at random and revealed with its clues, as entering a location at setup reveals it (The Witching Hour's 5 Witch-Haunted Woods: 5 for 1 player, then 3/2, 2/2/1 and 2/1/1/1).
    Test: [`packages/engine/src/setup.test.ts › compileSetup dealInFront › deals 5 woods one each in player order with $players investigators`](../../packages/engine/src/setup.test.ts#L1547)
    Test: [`packages/engine/src/setup.test.ts › compileSetup dealInFront › deals other woods with another seed`](../../packages/engine/src/setup.test.ts#L1578)
    Test: [`packages/engine/src/setup.test.ts › compileSetup dealInFront › puts the dealt woods on the map with no cell of its layout, and leaves the other 2 out`](../../packages/engine/src/setup.test.ts#L1553)
    Test: [`packages/engine/src/setup.test.ts › compileSetup dealInFront › starts each investigator at one of the woods in front of them, revealed with its clue (seed %i)`](../../packages/engine/src/setup.test.ts#L1562)
    Test: [`packages/engine/src/engine.test.ts › StartScenario › a location dealt in front of an investigator by setup › starts in front of Alice`](../../packages/engine/src/engine.test.ts#L119)
- Agenda and act decks in order with 1a on top;
  Test: [`packages/engine/src/setup.test.ts › compileSetup › puts agendas and acts into their decks in order, side a up`](../../packages/engine/src/setup.test.ts#L85)
- Scenario reference card.

There are no player windows during setup.
[Surge](encounter-draws.md) still applies to cards drawn during setup.

Setup's own placements and engagements are not game events, so no "after" ability fires for them (our reading; no rule says so), with one ruled exception: a forced "after it enters play" ability still triggers for an enemy spawned during setup ([FAQ, Acolyte](https://arkhamdb.com/card/01169): it gets its 1 doom), so the setup step places those tokens itself. The Disciple of the Devourer spawned in its place (Return to The Midnight Masks) gets the same 1 doom: its forced "after you spawn" choice is doom or 1 of your clues, and nobody has clues during setup.
Test: [`packages/engine/src/triggers.test.ts › trigger bus › abilities after an engagement or a clue discovery › opens no window for an enemy engaged at setup`](../../packages/engine/src/triggers.test.ts#L1017)
Test: [`packages/engine/src/setup.test.ts › compileSetup › spawns an enemy with the doom its "after it enters play" ability places`](../../packages/engine/src/setup.test.ts#L218)
