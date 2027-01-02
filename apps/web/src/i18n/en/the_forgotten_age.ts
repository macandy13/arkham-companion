import type { CampaignTexts } from '../index';

/** The Forgotten Age's English strings: its name, its scenarios, the steps done by hand and its log. */
export const theForgottenAgeTexts = {
  scenario: {
    theForgottenAge: {
      lowOnSupplies: {
        prompt: '{{card}}: you must decide',
        resources: 'Each investigator loses 2 resources',
        damage: 'Each investigator takes 1 damage',
        asset: 'Each investigator chooses and discards an asset they control',
      },
      ancestralFear: {
        prompt: '{{card}}: you must either',
        doom: 'Place 1 doom on your location and discard Ancestral Fear',
        victory: 'Place Ancestral Fear in the victory display',
      },
      serpentsCall: {
        prompt: '{{card}}: you must either',
        poisoned: 'Put a set-aside Poisoned weakness into play in your threat area',
        draw: 'Draw the top 2 cards of the encounter deck',
      },
      aTearInTime: {
        prompt: '{{card}}: for this point you failed by, you must either',
        action: 'Lose 1 action',
        horror: 'Take 1 horror',
      },
      lostInTime: {
        prompt: '{{card}}: do you control a non-story asset?',
        asset:
          'Shuffle a non-story asset you control into your deck, moving its damage and horror to you',
        hand: 'You control none: choose and discard 3 cards from your hand',
      },
      snakeBite: {
        prompt: '{{card}}: you must either',
        ally: 'Deal 5 damage to an Ally asset you control',
        direct: 'Take 1 direct damage',
      },
      riverCanyon: {
        prompt: '{{card}}: check your supplies',
        canteen: 'You have a canteen: heal 3 damage from an investigator here',
        none: 'You have no canteen: heal 1 damage from an investigator here',
      },
      bestLaidPlans: {
        prompt: '{{card}}: you must either',
        actions: 'Lose 2 actions',
        shuffle: 'Shuffle the top card of the encounter deck into the exploration deck',
      },
      mergingTimelines: {
        prompt:
          '{{card}}: discard the top 5 cards of your deck. Then discard each card in your hand with the same title as one of them. Shuffle each weakness you discarded this way into your deck. How many cards did you discard from your hand?',
        none: 'None',
        matching1: '1 card: lose 1 action',
        matching2: '2 cards: lose 2 actions',
        matching3: '3 cards: lose 3 actions',
        matching4: '4 cards: lose 4 actions',
        matching5: '5 or more: lose all actions',
      },
      wrathOfYig: {
        prompt: '{{card}}: you failed the test',
        poisoned: 'Put a set-aside Poisoned weakness into play in your threat area',
        damage: 'Take 2 damage',
      },
      riversideTemple: {
        prompt: '{{card}}: check your supplies',
        chalk: 'An investigator here has chalk: nothing happens',
        none: 'Nobody here has chalk: shuffle as many cards from the top of the encounter deck as you discovered clues into the exploration deck',
      },
      waterfall: {
        prompt: '{{card}}: use a rope to investigate here?',
        rope: 'An investigator here has rope: reduce the shroud by 3 for this investigation',
        none: 'Investigate without a rope',
      },
      trailOfTheDead: {
        prompt: '{{card}}: check your supplies',
        binoculars: 'An investigator here has binoculars: nothing happens',
        none: 'Nobody here has binoculars: take 1 horror',
      },
      circuitousTrail: {
        prompt: '{{card}}: check your supplies',
        compass: 'An investigator here has a compass: no additional cost',
        none: 'Nobody here has a compass: spend 3 resources',
        cannotPay: 'Nobody here has a compass: without 3 resources, nothing happens',
      },
      arrowsFromTheTrees: {
        prompt: '{{card}}: how many Ally assets do you control?',
        allies0: 'None: take 1 damage',
        allies1: '1 Ally: take 2 damage',
        allies2: '2 Allies: take 3 damage',
        allies3: '3 Allies: take 4 damage',
      },
    },
    theUntamedWilds: {
      expeditionCamp: {
        prompt: '{{card}}: check your supplies',
        map: 'You have a map: look at the top 3 cards of the exploration deck, place 1 on the bottom and the other 2 on top, in any order',
        none: 'You have no map, or the exploration deck is empty',
      },
      actTwo: {
        ichtacaLeadsTheWay: 'Remember that “Ichtaca is leading the way”.',
        foughtWithIchtaca: 'Remember that “you fought with Ichtaca”.',
      },
      resolution: {
        poisoned:
          'Each investigator who had a Poisoned weakness in their threat area at the end, or as they left the game, adds it to their deck (limit 1 per deck). If agenda 2, Intruders, ended the game, that includes everyone it defeated. It does not count toward deck size.',
      },
    },
    theDoomOfEztli: {
      intoTheRuins: {
        prompt: '{{card}}: check your supplies',
        chalk: 'An investigator has chalk: remove this act from the game',
        none: 'Nobody has chalk: place this act in the victory display (Vengeance 1)',
      },
      relicHolder: {
        prompt: '{{card}}: did the investigator who held the Relic of Ages resign?',
        resigned: 'They resigned with the relic (Resolution 1)',
        defeated: 'They were defeated with it (Resolution 3)',
      },
      entryway: {
        prompt: '{{card}}: check your supplies',
        torches:
          'You have torches: discard each treachery among the top 2 cards of the exploration deck, then shuffle it',
        none: 'You have no torches',
      },
      secretPassage: {
        prompt: '{{card}}: you must',
        wounds: 'Take 1 damage and 1 horror',
        doom: 'Place 1 doom on Secret Passage',
        rope: 'You or an investigator there has a rope: ignore this',
      },
      ancientHall: {
        prompt: '{{card}}: at the end of the round',
        flip: 'Flip 1 of its clues to its doom side',
        cancel: 'An investigator there spends 3 resources to cancel the flip',
      },
      burialPit: {
        prompt: '{{card}}: you must',
        draw: 'Draw the top 2 cards of the encounter deck',
        mixed: 'Draw the top card of the encounter deck and place 1 doom on Burial Pit',
        doom: 'Place 2 doom on Burial Pit',
      },
      setup: {
        fromTheLog:
          'Read the first introduction if you had to wait for more supplies, otherwise the second. An investigator Low on Rations begins with 3 fewer resources. Each investigator with a Poisoned weakness in their deck is poisoned from the start: move a set-aside Poisoned into their threat area. After a replay (Resolution 4), place 1 doom on the Entryway for each time it was reached.',
      },
      resolution: {
        poisoned:
          'Each investigator who had a Poisoned weakness in their threat area at the end, or as they left the game, adds it to their deck (limit 1 per deck). It does not count toward deck size.',
        goBackOrDestroy:
          "Decide as a group. Go back in (Resolution 4): replay The Doom of Eztli from its setup; skip everything proposed above for the log, Yig's Fury marks included, keeping only this game's trauma, and earn no experience; anyone killed or insane picks a new investigator; each investigator who had a Poisoned weakness in their threat area at the end, or as they left the game, adds it to their deck (limit 1 per deck). Or destroy the temple (Resolution 5): record that you recovered the Relic of Ages (one investigator adds it to their deck, where it does not count toward deck size); if the Harbinger of Valusia is still in play or set aside, record that it is still alive with its damage; add one mark under Yig's Fury for each vengeance point in the victory display and ten more; each investigator earns experience equal to the victory points in the victory display; each investigator who had a Poisoned weakness in their threat area at the end, or as they left the game, adds it to their deck (limit 1 per deck).",
      },
    },
    threadsOfFate: {
      setup: {
        relic: 'Who did the investigators give custody of the relic to?',
        relicWithAlejandro: 'To Alejandro.',
        relicWithHarlan: 'To Harlan Earnstone.',
        ichtaca: 'Ichtaca rises to leave. What does the lead investigator say?',
        stopHer:
          '“You’re not going anywhere until you tell me what is going on.” (In a campaign, 1 cultist token joins the chaos bag for the rest of the campaign.)',
        letHerGo: '“Have it your way.”',
        ownPath:
          'You did not trust Alejandro with the relic and let Ichtaca leave without questioning her. Are you just being paranoid?',
        beWary:
          '“We should be wary of them.” (You forge your own path: no one may include Alejandro Vela or Ichtaca for the rest of the campaign; whenever you would be offered either of them, each investigator earns 2 experience instead. In a campaign, every cultist and tablet token leaves the chaos bag for 1 elder thing token.)',
        listenAfterAll: '“Maybe I should listen to them after all…”',
        alejandro: 'How do the investigators look for Alejandro?',
        goToThePolice: 'Go to the police to report his disappearance.',
        searchAlone: 'Search for him on your own.',
        fromTheDecks:
          "Before drawing opening hands, take Alejandro Vela and the Relic of Ages out of each player's deck and set them aside. The players choose which act deck to advance. When fewer than three act decks are in play, place the extra doom agendas 1 and 2 call for on the next agenda by hand as it is revealed.",
      },
      resolution: {
        removeRelic:
          'The relic is missing: remove the Relic of Ages from the deck it is in for the rest of the campaign.',
        removeAlejandro:
          'Alejandro is missing: remove Alejandro Vela from the deck he is in for the rest of the campaign.',
      },
    },
    theBoundaryBeyond: {
      setup: {
        twoFewerCards:
          'Ichtaca is in the dark: each investigator begins this scenario with 2 fewer cards in their opening hand.',
        swapRelic:
          'You found the missing relic: the investigator with Relic of Ages (…A Device, of Some Sort) in their deck swaps it for Relic of Ages (Forestalling the Future).',
        removeRelic:
          'The relic is missing: remove Relic of Ages (Forestalling the Future) from the game.',
        twoExtraResources:
          'You rescued Alejandro: each investigator begins this scenario with 2 additional resources.',
        noMulligan:
          'You ran out of gas: when drawing opening hands, investigators cannot take a mulligan.',
        zocaloOrCoyoacan:
          'Each investigator begins in either the Zócalo or Coyoacán, their choice: move yours to Coyoacán if you want to start there.',
        poisoned:
          'Each investigator with a Poisoned weakness in their deck is poisoned from the start: move a set-aside Poisoned into their threat area.',
      },
      coyoacan: {
        prompt: '{{card}}: you must either',
        damage: 'Take 1 damage',
        horror: 'Take 1 horror',
      },
      windowToAnotherTime: {
        prompt: '{{card}}: you must either',
        shuffleBack: 'Shuffle an Ancient location in play back into the exploration deck',
        doom: 'Place 1 doom on the current agenda',
      },
      resolution: {
        harbinger:
          'If the log says the Harbinger is still alive: cross that out if the Harbinger of Valusia is in the victory display; if it is still in play or set aside, replace the damage in parentheses with the damage on it now.',
        poisoned:
          'Each investigator who had a Poisoned weakness in their threat area at the end, or as they left the game, adds it to their deck (limit 1 per deck). It does not count toward deck size.',
      },
    },
    heartOfTheEldersPartOne: {
      ants: {
        prompt: '{{card}}: for this point you failed by',
        hand: 'Discard a random card from your hand',
        playArea: 'Choose and discard a card from your play area',
      },
      pitfall: {
        prompt: '{{card}}: you must either',
        jump: 'Test agility (3) to attempt to jump the gap. Take 1 damage for each point you fail by',
        shuffle: 'Shuffle this card into the exploration deck',
      },
      mouthOfKnYan: {
        prompt: '{{card}}: check your supplies',
        compass:
          'You have a compass: look at the top 3 cards of the exploration deck, place 1 on the bottom and the other 2 on top, in any order',
        none: 'You have no compass, or the exploration deck is empty',
      },
      lookout: {
        prompt: 'You are the group’s lookout: check your supplies',
        binoculars: 'You have binoculars: nothing happens to you',
        none: 'You have no binoculars: discard cards from the encounter deck until an enemy is discarded, and spawn that enemy at your location',
      },
      strangleweed: {
        prompt:
          '{{card}} made an attack of opportunity: check your supplies. Do you have a pocketknife?',
        pocketknife: 'A pocketknife: nothing happens',
        none: 'None: lose all remaining actions and end your turn. This action still takes effect',
      },
      stoneAltar: {
        prompt:
          '{{card}}: reveal a random chaos token from the chaos bag, your own or the app’s (lower this page to reach it). Which token is it?',
        loseAnAction: 'Elder sign, skull, cultist, tablet, elder thing or auto-fail: lose 1 action',
        takeHorror:
          'Elder sign, skull, cultist, tablet, elder thing or auto-fail: take 1 horror, as you have no action to lose',
        noSymbol: 'Another token: nothing happens',
      },
      setup: {
        consult:
          'Read the introduction. If you are replaying this scenario, consult the same one as before. Who do you consult? Ichtaca (if an investigator has her in their deck), Alejandro Vela (if an investigator has him in their deck) or the Expedition Journal (if an investigator has it in their deck), or nobody: the investigator with that card begins the scenario with that card in play.',
        fromTheLog:
          'Each investigator with a Poisoned weakness in their deck is poisoned from the start: move a set-aside Poisoned into their threat area. An investigator Low on Rations begins with 3 fewer resources.',
        noMulligan:
          'You ran out of gas on the way back to the jungle: when drawing opening hands, investigators cannot take a mulligan.',
        canteenClue:
          'Each investigator who has a canteen begins this scenario with 1 clue from the token bank.',
        reachedActTwo:
          'You reached act 2 before: advance act 1 at once, so its other side, The Winged Serpent, is in play at the Mouth of K’n-yan.',
        pathsKnown:
          'How many paths are known to you? The more, the quicker and easier the scenario: 4 or 5 for a quick and simple game, 2 or 3 for an average one, 0 or 1 for the ultimate challenge.',
        pathsKnown0: 'No path.',
        pathsKnown1: '1 path: 1 pillar token on the Mouth of K’n-yan.',
        pathsKnown2: '2 paths: 2 pillar tokens on the Mouth of K’n-yan.',
        pathsKnown3: '3 paths: 3 pillar tokens on the Mouth of K’n-yan.',
        pathsKnown4: '4 paths: 4 pillar tokens on the Mouth of K’n-yan.',
        pathsKnown5: '5 paths: 5 pillar tokens on the Mouth of K’n-yan.',
      },
      resolution: {
        poisoned:
          'Each investigator who had a Poisoned weakness in their threat area at the end, or as they left the game, adds it to their deck (limit 1 per deck). It does not count toward deck size.',
        noDeckChanges:
          'Investigators may not spend experience or change their decks between Part 1 and Part 2, except to take level 0 cards to keep a legal deck size.',
      },
    },
    heartOfTheEldersPartTwo: {
      depthsBeneath: {
        prompt: '{{card}}: check your supplies',
        map: 'You have a map: discard each treachery among the top 2 cards of the exploration deck, then shuffle it',
        none: 'You have no map',
      },
      darkHollow: {
        prompt: '{{card}}: check the supplies of all investigators',
        map: 'An investigator has a map: nothing happens',
        none: 'Nobody has a map: place 1 more clue per investigator on it',
      },
      perilousGulch: {
        prompt: '{{card}}: check the supplies of the investigators there',
        rope: 'An investigator there has rope: nothing happens',
        none: 'Nobody there has rope: place 1 doom on it',
      },
      vastPassages: {
        binoculars: 'Explore (binoculars here)',
        none: 'Explore (no binoculars here)',
      },
      scout: {
        prompt: 'You are the group’s scout: check your supplies',
        chalk: 'You have chalk: nothing happens to you',
        none: 'You have no chalk: place 1 clue on each location; then, unless you are at the Mouth of K’n-yan, shuffle your location into the exploration deck and move everyone there to a connecting location nearest to the Mouth',
      },
      noTurningBack: {
        prompt: '{{card}}: test or check your supplies',
        pickaxe: 'You have a pickaxe: discard No Turning Back',
        test: 'Test combat (3) and discard it if you succeed',
      },
      setup: {
        fromTheLog:
          'Each investigator with a Poisoned weakness in their deck is poisoned from the start: move a set-aside Poisoned into their threat area.',
      },
      resolution: {
        harbinger:
          'If the log says the Harbinger is still alive: cross that out if the Harbinger of Valusia is in the victory display; if it is still in play or set aside, replace the damage in parentheses with the damage on it now.',
        poisoned:
          'Each investigator who had a Poisoned weakness in their threat area at the end, or as they left the game, adds it to their deck (limit 1 per deck). It does not count toward deck size.',
      },
    },
    returnToTheDoomOfEztli: {
      snakePit: {
        prompt: '{{card}}: move there or not?',
        move: 'Move there',
        stay: 'An investigator at your location has binoculars: stay where you are',
      },
    },
    returnToHeartOfTheEldersPartTwo: {
      depthsBeneath: {
        prompt: '{{card}}: check your supplies',
        map: 'You have a map: discard each treachery and enemy among the top 2 cards of the exploration deck, then shuffle it',
        none: 'You have no map',
      },
      ruinsOfKnYan: {
        prompt: '{{card}}: check your supplies',
        compass: 'You have a compass: discover 2 clues here',
        none: 'You have no compass',
      },
      swampCanteen: {
        prompt: '{{card}}: check your supplies',
        canteen: 'You have a canteen: place 1 doom here and record “sticky goop” in your supplies',
        none: 'You have no canteen',
      },
      swampPocketknife: {
        prompt: '{{card}}: check your supplies',
        pocketknife: 'You have a pocketknife: nothing happens',
        none: 'You have no pocketknife: lose all remaining actions and end your turn',
      },
      chthonianDepths: {
        prompt: '{{card}}: check the supplies of the investigators there',
        torches: 'An investigator there has torches: nothing happens',
        none: 'Nobody there has torches: place 1 doom on it',
      },
      treacherousDescent: {
        prompt: '{{card}}: check your supplies',
        pickaxe: 'You have a pickaxe: it gets -2 shroud for the rest of the game',
        none: 'You have no pickaxe',
      },
    },
    theCityOfArchives: {
      setup: {
        setAsideItems:
          'Before drawing opening hands, each investigator sets aside, out of play, every unique Item asset from their deck and play area, and Alejandro Vela if he is in their deck. They do not exist in this time period.',
        captivity: 'The creatures question you. What do the investigators decide?',
        cooperate: 'Cooperate and tell the creatures everything you know.',
        resist: 'Refuse and resist captivity.',
      },
      lostHumanity: {
        prompt:
          'Count the cards in your hand, deck and discard pile together, after removing any. Do you have fewer than 10?',
        enough: '10 or more: nothing happens.',
        insane: 'Fewer than 10: you are driven insane.',
      },
      handsOfTen: {
        prompt: 'Does each surviving investigator hold 10 or more cards in hand?',
        afterUpkeepDraw:
          'Right after this round’s upkeep draw, before discarding down to hand size: did each surviving investigator hold 10 or more cards?',
        notYet: 'Not yet.',
        tenEach: 'Yes, 10 or more each: advance act 3.',
      },
      repossession: {
        action: 'Draw 2 (1 clue)',
        prompt: 'Draw 2 cards, then count your hand. Is it more than your maximum hand size?',
        within: 'No more than your maximum: nothing else.',
        over: 'More than your maximum: draw 1 additional card.',
      },
      cyclopeanVaults: {
        discard: 'Discard non-weakness hand',
        readAboutEarth: 'Remember (no cards in hand)',
        draw: 'Draw up to 5',
      },
      tasks: {
        foundTheProcess: 'Remember that you have “found the process”.',
        dissectedAnOrgan: 'Remember that you “dissected an organ”.',
        interviewedASubject: 'Remember that you “interviewed a subject”.',
        realizedWhatYearItIs: 'Remember that you “realized what year it is”.',
        activatedTheDevice: 'Remember that you “activated the device”.',
        readAboutEarth: 'Remember that you “read about Earth”.',
        sawAFamiliarSpecimen: 'Remember that you “saw a familiar specimen”.',
      },
    },
    theDepthsOfYoth: {
      setup: {
        yigsFury:
          "How many tally marks are under Yig's Fury? The lower the number, the safer and easier the scenario.",
        yigsFury0: '0 marks: Yig and each Pit Warden leave the game.',
        yigsFury5: '5 marks.',
        yigsFury10: '10 marks: the game begins at agenda 2.',
        yigsFury14: '14 marks: the game begins at agenda 3.',
        yigsFury17: '17 marks: the game begins at agenda 4.',
        yigsFury20: '20 marks: the game begins at agenda 5.',
        yigsFury21: '21 marks: the game begins at agenda 6, with Yig in pursuit.',
        removeIchtaca:
          'Ichtaca is set against you: remove Ichtaca from the deck she is in for the rest of the campaign.',
        removeRelic:
          'Ichtaca took the relic: remove Relic of Ages (Forestalling the Future) from the deck it is in for the rest of the campaign.',
        poisoned:
          'Each investigator with a Poisoned weakness in their deck is poisoned from the start: move a set-aside Poisoned into their threat area.',
        noMulligan:
          'The way is shut: when drawing opening hands, investigators cannot take a mulligan.',
      },
      journeyToTheNexus: {
        prompt:
          'End of the round: the investigators at Steps of Yoth hold the clues act 1 asks for. Advance to the next depth level? Beware: each investigator not at Steps of Yoth will be defeated.',
        advance: 'Advance act 1: go one level deeper.',
        stay: 'Not yet.',
      },
      ropeAtTheSteps: {
        prompt:
          'The investigators at Steps of Yoth hold 5 clues per investigator. Does an investigator there cross off rope to go one more level deeper (once per game)?',
        crossOffRope: 'Cross off rope: add 1 more to the current depth level.',
        noRope: 'Keep the rope.',
        crossedOff: 'The rope at Steps of Yoth was used: it works only once per game.',
      },
      strangeLiquid: {
        prompt: 'You have a canteen. What do you do about the strange liquid?',
        collect: 'This could be useful: remember that you have “collected a strange liquid”.',
        leave: 'I’m not going anywhere near that: no ill effects.',
        remembered: 'Remember that you have “collected a strange liquid”.',
      },
      oneLevelDeeper: {
        prompt: 'One level deeper:',
        nexus: 'The nexus is near: the game ends with Resolution 2.',
        deeper:
          'The level is reset: each investigator not at Steps of Yoth is left behind and defeated, the others lose their clues, each enemy in play goes to the pursuit area, and the locations are set aside. A random location becomes the new start, with a new exploration deck, and act 1 flips back over.',
      },
      resolution: {
        harbinger:
          'If the Harbinger of Valusia is in play, set aside or in the pursuit area, write in the log that the Harbinger is still alive, with the damage on it in parentheses. If it is in the victory display, cross that out.',
        poisoned:
          'Each investigator who had a Poisoned weakness in their threat area at the end, or as they left the game, adds it to their deck (limit 1 per deck). It does not count toward deck size.',
        injury:
          'Each investigator adds a random basic Injury weakness from the collection to their deck.',
      },
    },
    shatteredAeons: {
      setup: {
        twoFewerCards:
          'The braziers remain unlit: each investigator draws 2 fewer cards for their opening hand.',
        vengeance:
          "For every 10 tally marks under Yig's Fury, place the top card of the lead investigator's deck facedown in the victory display. Each of those cards has Vengeance 1.",
        poisoned:
          'Each investigator with a Poisoned weakness in their deck is poisoned from the start: move a set-aside Poisoned into their threat area.',
      },
      creepingDarkness: {
        prompt: '{{card}}: test or check your supplies',
        torches: 'You have torches: discard Creeping Darkness',
        test: 'Test willpower (3) and discard it if you succeed',
      },
      relicLost: {
        prompt:
          'Did an investigator who was just eliminated have the Relic of Ages in their hand, deck, discard pile or play area?',
        lost: 'Yes: advance to agenda 3b, Resolution 4.',
        safe: 'No: the game goes on.',
      },
      itIsDone: {
        prompt: 'Act 4b, It Is Done: which Relic of Ages do the investigators control?',
        repossessThePast: 'Relic of Ages (Repossess the Past): Resolution 5.',
        otherRelic: 'Another version of the Relic of Ages: Resolution 1.',
        acceptedAnOffer:
          "Neither: we accepted Ichtaca's or Alejandro's offer and advance to Paradise Lost or Timelock.",
      },
      offer: {
        ichtaca: {
          accepted:
            'Remember that you accepted Ichtaca’s offer: Serpent enemies do not engage or attack you.',
          prompt: 'Ichtaca listens: join her and return Valusia to glory?',
          refuse:
            'Refuse: Ichtaca stays, exhausted and unengaged, and you cannot parley with her again.',
          accept:
            'Accept: Ichtaca and Mend the Shatter leave the game, and you advance to Paradise Lost. You cannot parley with Alejandro Vela any more. Serpent enemies do not engage or attack you.',
        },
        alejandro: {
          accepted:
            'Remember that you accepted Alejandro Vela’s offer: Cultist enemies do not engage or attack you.',
          prompt: 'Alejandro Vela makes you an offer: join him?',
          refuse:
            'Refuse: Alejandro Vela stays, exhausted and unengaged, and you cannot parley with him again.',
          accept:
            'Accept: Alejandro Vela and Mend the Shatter leave the game, and you advance to Timelock. You cannot parley with Ichtaca any more. Cultist enemies do not engage or attack you.',
        },
      },
      resolution: {
        anotherTime:
          'These investigators now live in another time: they cannot be used in another campaign.',
      },
    },
    turnBackTime: {
      setup: {
        crossOff:
          'In the campaign log, cross off every entry after the first three: your actions have undone them.',
        relics:
          'Take Relic of Ages (Repossess the Past) out of its owner’s deck: the app has set it aside. Remove Relic of Ages (…A Device, of Some Sort) from the game.',
        poisoned:
          'Each investigator with a Poisoned weakness in their deck is poisoned from the start: move a set-aside Poisoned into their threat area.',
      },
    },
    returnToThreadsOfFate: {
      setup: {
        anotherExpedition:
          'The investigators choose how they follow this morning’s Arkham Advertiser story about the Hastings estate in French Hill:',
        findTheSource: 'Find the source named in the Advertiser’s story.',
        findTheRoot: 'Find the root of the problem.',
      },
      resolution: {
        harbinger:
          'If the Harbinger of Valusia is in the victory display, cross off “the Harbinger is still alive” in the campaign log. If it is still in play or set aside, record the damage on it in parentheses next to that entry, replacing the number recorded there.',
        actExperience:
          'The 1 experience each investigator earned for every act completed can’t buy cards: it may only remove poison or cure trauma, or become supply points at the Resupply Point, where it is spent first. There each investigator may convert up to 10 experience into supply points, 1 point for every 2 experience: add those points to the shop by hand.',
      },
    },
    returnToShatteredAeons: {
      unknowablePast: {
        prompt: '{{card}}: you must either',
        reveal:
          'Reveal 4 chaos tokens and take 1 damage and 1 horror for each symbol among them but the elder sign',
        discard:
          'Choose and discard 1 card from your hand and shuffle this card into the exploration deck',
      },
      unknowablePastSymbols: {
        prompt:
          '{{card}}: reveal 4 chaos tokens from the chaos bag, your own or the app’s (lower this page to reach it). How many skull, cultist, tablet, elder thing and auto-fail symbols are among them?',
        none: 'None: nothing happens',
        symbols1: '1: take 1 damage and 1 horror',
        symbols2: '2: take 2 damage and 2 horror',
        symbols3: '3: take 3 damage and 3 horror',
        symbols4: '4: take 4 damage and 4 horror',
      },
    },
    returnToTheDepthsOfYoth: {
      perilsOfYoth: {
        prompt: '{{card}}: you must either',
        fail: 'Set it aside: this exploration fails',
        horror: 'Set it aside, take horror equal to the current depth level and continue exploring',
        damage: 'Set it aside, take damage equal to the current depth level and continue exploring',
      },
      resolution: {
        strangeLiquid: {
          question: 'Do you remember that you “collected a strange liquid”?',
          collected: 'Yes: it dissolves the sticky goop and reveals the Key of Eztli.',
          notCollected: 'No: nothing happens.',
        },
      },
    },
  },
  scenarios: {
    theUntamedWilds: 'The Untamed Wilds',
    theDoomOfEztli: 'The Doom of Eztli',
    threadsOfFate: 'Threads of Fate',
    theBoundaryBeyond: 'The Boundary Beyond',
    heartOfTheEldersPartOne: 'Heart of the Elders, Part 1',
    heartOfTheEldersPartTwo: 'Heart of the Elders, Part 2',
    theCityOfArchives: 'The City of Archives',
    theDepthsOfYoth: 'The Depths of Yoth',
    shatteredAeons: 'Shattered Aeons',
    turnBackTime: 'Turn Back Time',
    returnToTheUntamedWilds: 'Return to The Untamed Wilds',
    returnToTheDoomOfEztli: 'Return to The Doom of Eztli',
    returnToThreadsOfFate: 'Return to Threads of Fate',
    returnToTheBoundaryBeyond: 'Return to The Boundary Beyond',
    returnToHeartOfTheEldersPartOne: 'Return to Heart of the Elders, Part 1',
    returnToHeartOfTheEldersPartTwo: 'Return to Heart of the Elders, Part 2',
    returnToTheCityOfArchives: 'Return to The City of Archives',
    returnToTheDepthsOfYoth: 'Return to The Depths of Yoth',
    returnToShatteredAeons: 'Return to Shattered Aeons',
    returnToTurnBackTime: 'Return to Turn Back Time',
  },
  campaigns: {
    theForgottenAge: 'The Forgotten Age',
    returnToTheForgottenAge: 'Return to The Forgotten Age',
  },
  // The campaign notes in our own words, not the campaign guide's.
  story: {
    theForgottenAge: {
      interludes: {
        'the-forgotten-age-prologue': 'Prologue',
        'restless-nights': 'Restless Nights',
        'expeditions-end': "Expedition's End",
        'resupply-point': 'Resupply Point',
        'the-drive-south': 'The Drive South',
        'the-jungle-beckons': 'The Jungle Beckons',
        'six-paths-known': 'Six Paths Known',
        'those-held-captive': 'Those Held Captive',
        'the-darkness': 'The Darkness',
        'the-forgotten-age-epilogue': 'Epilogue',
      },
      epilogue:
        'Read the epilogue in the campaign guide: the investigators turned back time, and Turn Back Time follows.',
      theDarkness: {
        swapRelic:
          'Final Dawning: the investigator with Relic of Ages (Forestalling the Future) in their deck swaps it for Relic of Ages (Repossess the Past).',
      },
      thoseHeldCaptive: {
        revealOneToken:
          'The process backfired: each investigator reveals a random chaos token. Elder sign or +1: no ill effects. Skull or any other number: add Out of Body Experience to your deck. Cultist, tablet, elder thing or auto-fail: add Out of Body Experience to your deck, and use the Body of a Yithian as your investigator card for the rest of the campaign.',
        revealTwoTokens:
          'The process backfired spectacularly: each investigator reveals two random chaos tokens and resolves the one lower on this list. Elder sign or +1: no ill effects. Skull or any other number: add Out of Body Experience to your deck. Cultist, tablet, elder thing or auto-fail: add Out of Body Experience to your deck, and use the Body of a Yithian as your investigator card for the rest of the campaign.',
        removeAlejandro:
          'If Alejandro Vela is in an investigator’s deck, remove him from it for the rest of the campaign.',
        custodian: {
          question:
            'Was The Custodian under an investigator’s control when The City of Archives ended?',
          controlled: 'Yes, an investigator controlled The Custodian.',
          notControlled: 'No.',
        },
      },
      sixPathsKnown: {
        jungleBeckons:
          "The Jungle Beckons' effects on the next scenario (Low on Rations' 3 fewer resources, a canteen's clue, no mulligan when out of gas) were meant for Part 1. The guide doesn't say whether they carry over to Part 2: decide as a group.",
      },
      resupplyPoint: {
        hospital:
          "Before leaving Arkham, a visit to St. Mary's Hospital: each investigator with a Poisoned weakness in their deck may spend 3 experience to remove it, and each investigator may spend 5 experience to remove 1 physical or mental trauma.",
      },
      expeditionsEnd: {
        relic: 'Back in Arkham, the lead investigator decides what happens to the Relic of Ages:',
        museum: 'It belongs in a museum: give it to Alejandro to study.',
        hide: 'It is too dangerous to show: hide it with Harlan Earnstone.',
        removeAlejandro: 'If Alejandro Vela is in an investigator’s deck, remove him from it.',
      },
      lowOnRations:
        'Low on Rations: choose an investigator who begins the next scenario with 3 fewer resources.',
      medicineAndPoison:
        "Each investigator with medicine may cross it off (in the log's supplies) to remove a Poisoned weakness from any investigator's deck. Each investigator who still has a Poisoned weakness in their deck suffers 1 physical trauma.",
      expeditionLeader:
        'If Ursula Downs, Leo Anderson or Monterey Jack plays in this campaign, choose one of them as the expedition leader: they begin the first two scenarios as the lead investigator.',
      pathsKnown: 'Paths known to you',
      harbingerDamage: 'Damage on the Harbinger of Valusia',
      harbingerIsStillAlive: {
        yes: 'The Harbinger is still alive.',
        no: 'The Harbinger of Valusia was defeated.',
      },
      theJungleWatches: 'The jungle watches',
      outOfGas: { yes: 'You ran out of gas on the drive south.' },
      ichtacaHasConfidence: { yes: 'Ichtaca has confidence in you.' },
      outOfGasInTheJungle: { yes: 'You ran out of gas on the way back to the jungle.' },
      mappedOutTheWayForward: { yes: 'You mapped out the way forward.' },
      ichtacasFaithRestored: { yes: 'Ichtaca’s faith is restored.' },
      yigsFury: "Yig's Fury",
      waitedForAdditionalSupplies: { yes: 'You had to wait for more supplies.' },
      ichtacaObservedYourProgress: { yes: 'Ichtaca watched your progress closely.' },
      earnedIchtacasTrust: { yes: "You earned Ichtaca's trust." },
      ichtacaIsWary: { yes: 'Ichtaca is wary of you.' },
      alejandroFollowedIntoTheRuins: {
        yes: 'Alejandro followed you into the ruins.',
        no: 'Alejandro stayed at the camp.',
      },
      clearedAPathToTheRuins: { yes: 'You cleared a path to the Eztli ruins.' },
      investigatorsRecoveredTheRelic: { yes: 'You recovered the Relic of Ages.' },
      alejandroRecoveredTheRelic: { yes: 'Alejandro recovered the Relic of Ages.' },
      gaveRelicToAlejandro: { yes: 'You gave the relic to Alejandro.' },
      gaveRelicToHarlan: { yes: 'You gave the relic to Harlan Earnstone.' },
      earnedAlejandrosTrust: { yes: "You earned Alejandro's trust." },
      alejandroOnHisOwn: { yes: 'Alejandro carries on his research alone.' },
      listenedToIchtaca: { yes: "You listened to Ichtaca's story." },
      ichtacaLeftWithoutYou: { yes: 'Ichtaca left without you.' },
      recruitedHelpOfAnotherExpedition: { yes: 'You recruited the help of another expedition.' },
      forgingOwnPath: { yes: 'You are forging your own path.' },
      foundTheMissingRelic: { yes: 'You found the missing relic.' },
      relicIsMissing: { yes: 'The relic is missing.' },
      rescuedAlejandro: { yes: 'You rescued Alejandro.' },
      alejandroIsMissing: { yes: 'Alejandro is missing.' },
      forgedABondWithIchtaca: { yes: 'You forged a bond with Ichtaca.' },
      ichtacaIsInTheDark: { yes: 'Ichtaca is in the dark.' },
      tasksCompleted: 'Tasks completed on act 2',
      cooperatedWithYithians: { yes: 'You cooperated with the Yithians.' },
      resistedCaptivity: { yes: 'You resisted captivity.' },
      hadMemoriesExpunged: { yes: 'You had your memories expunged.' },
      processWasPerfected: { yes: 'The process was perfected.' },
      processWasSuccessful: { yes: 'The process was successful.' },
      processBackfired: { yes: 'The process backfired.' },
      processBackfiredSpectacularly: { yes: 'The process backfired spectacularly.' },
      alejandroRemembersEverything: { yes: 'Alejandro remembers everything.' },
      alejandroIsSetAgainstYou: { yes: 'Alejandro is set against you.' },
      theWayIsShut: { yes: 'The way is shut: no mulligan in the next scenario.' },
      ichtacaIsSetAgainstYou: { yes: 'Ichtaca is set against you.' },
      fellIntoTheDepths: { yes: 'You fell into the depths.' },
      theNexusIsNear: { yes: 'The nexus is near.' },
      braziersAreLit: { yes: 'The braziers are lit.' },
      braziersRemainUnlit: { yes: 'The braziers remain unlit.' },
      mendedTheTearInTime: { yes: 'You mended the tear in time.' },
      savedTheSerpents: { yes: 'You saved the Serpents in another time.' },
      savedTheYithians: { yes: 'You saved the Yithians in another time.' },
      fabricOfTimeUnwoven: { yes: 'The fabric of time is unwoven.' },
      turnedBackTime: { yes: 'You turned back time.' },
      sealedTheRelicOfAgesForever: { yes: 'You sealed the Relic of Ages forever.' },
    },
  },
} satisfies CampaignTexts;
