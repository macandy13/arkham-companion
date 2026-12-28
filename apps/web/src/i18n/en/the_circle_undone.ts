import type { CampaignTexts } from '../index';

/** The Circle Undone's English strings: its name, its scenarios and the steps done by hand. */
export const theCircleUndoneTexts = {
  scenario: {
    disappearanceAtTheTwilightEstate: {
      billiardsRoom: {
        prompt: '{{card}}: either',
        asset: 'Discard an asset you control',
        damage: 'Take 1 damage',
      },
      setup: {
        missingPersons:
          'Each player sets up their missing person as the back of their card says: move to your starting room, search the encounter deck for the cards it names and put them into play, and take its resources. The cards it lists start in your play area and hand; you have no deck.',
        noWayOut:
          'No Way Out: there is no positive resolution. Ignore anything that would make you draw cards or use your deck, and remove from the game each player card that would be discarded.',
      },
      resolution: {
        piecesOfEvidence:
          'Write in the campaign log: "X pieces of evidence were left behind", where X is the number of clues on act 1a, The Disappearance.',
        fates:
          "Write each missing person's fate, as the agenda's back recorded it, next to their profile under Missing Persons. Cross off those nobody played.",
      },
    },
    theWitchingHour: {
      resolution: {
        nightHowls:
          'If The Night Howls advanced: each investigator it defeated adds a random basic Omen or Curse weakness to their deck, or suffers 1 mental trauma if they cannot.',
        upgradeDecks: 'Each investigator spends experience on deck upgrades.',
      },
    },
    returnToTheWitchingHour: {
      setup: {
        devourerWoods:
          'You may also set aside the four Arkham Woods of Return to the Devourer Below, if your collection includes them.',
        withDevourerWoods: 'Set them aside as well.',
        withoutDevourerWoods: 'Play without them.',
      },
    },
    atDeathsDoorstep: {
      trophyRoom: {
        prompt: '{{card}}: either',
        resources: 'Gain 2 resources',
        clue: 'Spend 2 resources to gain 1 clue',
      },
      setup: {
        missingPersons:
          'Check "Missing Persons" in the campaign log. Place 6 clues on the Entry Hall if Gavriella Mizrah\'s profile is not crossed off, on the Office for Jerome Davids, on the Billiards Room for Valentino Rivas and on the Balcony for Penny White. Then, as evenly as possible, remove as many of those clues as pieces of evidence were left behind.',
      },
      resolution: {
        overTheThreshold:
          'If Over the Threshold advanced: each investigator who had not resigned suffers 1 physical trauma.',
        upgradeDecks: 'Each investigator spends experience on deck upgrades.',
      },
    },
    theSecretName: {
      joeMazurewiczsRoom: {
        prompt: '{{card}}: either',
        horror: 'Take 1 horror',
        asset: 'Discard an asset you control',
      },
      frankElwoodsRoom: {
        prompt: '{{card}}: either',
        clue: 'Place 1 of your clues on it',
        doom: 'Place 1 doom on the current agenda',
      },
      resolution: {
        upgradeDecks: 'Each investigator spends experience on deck upgrades.',
        theBlackBook:
          'Any one investigator may add The Black Book to their deck; it does not count toward deck size. Pick them, or take The Black Book and the skull token out of the list if nobody wants it.',
        familiarAndWitch:
          'If Brown Jenkin was defeated at least once, each investigator earns 1 bonus experience. The same for Nahab.',
      },
    },
    theWagesOfSin: {
      resolution: {
        upgradeDecks: 'Each investigator spends experience on deck upgrades.',
      },
    },
    returnToTheWagesOfSin: {
      resolution: {
        erynn:
          'Any one investigator may add Erynn MacAoidh to their deck; she does not count toward deck size. Pick them, or take Erynn MacAoidh out of the list if nobody wants her.',
      },
    },
    forTheGreaterGood: {
      resolution: {
        upgradeDecks: 'Each investigator spends experience on deck upgrades.',
        thePuzzleBox:
          'Any one investigator may add the Puzzle Box to their deck; it does not count toward deck size. Pick them, or take the Puzzle Box out of the list if nobody wants it.',
      },
    },
    unionAndDisillusion: {
      forbiddingShore: {
        prompt: '{{card}}: either',
        action: 'Lose 1 action',
        resources: 'Lose 2 resources',
      },
      setup: {
        missingPersons:
          'Check "Missing Persons" in the campaign log. For each missing person whose profile is crossed off, remove their story asset and their Fate card from the game. Place the Fate card of each other one beneath the scenario reference card.',
      },
      resolution: {
        isSanfordGood: {
          question: 'Anette asks whether you believe Carl Sanford will use this power for good.',
          yes: '“Yes.” (Resolution 2)',
          no: '“No.” (Resolution 3)',
        },
        removeCultistTokens:
          'If act 3, Beyond the Mist (v. II), advanced: remove every [cultist] token from the chaos bag for the rest of the campaign.',
        removePuzzleBox:
          "If an investigator's deck contains the Puzzle Box, remove it from that deck.",
        missingPersons:
          'Check "Missing Persons" in the campaign log. For each missing person who disappeared into the mist, whose trail you are on, and who left the island alive, record next to their profile that they are alive; any one investigator may add their story asset to their deck (it does not count toward deck size). Record each other one who was in the game as dead.',
        upgradeDecks: 'Each investigator spends experience on deck upgrades.',
      },
    },
    beforeTheBlackThrone: {
      whatMustBeDone: {
        prompt: 'What Must Be Done: the investigators may choose',
        pipers: 'Join the pipers in their dance (Resolution 2)',
        barrier: 'Weave a barrier against Azathoth (Resolution 3)',
        blackBook: 'Neither: turn to the Black Book (Resolution 4)',
        incantation: 'Bind Azathoth with the incantation and the carvings (Resolution 6)',
      },
      setup: {
        emptySpace:
          'Lay a facedown card from the top of the lead investigator’s deck on each empty space of the map.',
        pathWinds:
          'Place 1 resource on the scenario reference card for each tally mark next to “the path winds before you” in the campaign log.',
      },
      resolution: {
        finalChoice: {
          question:
            'Keziah’s Black Book offers a way out: sign it with your blood and take a new secret name. The investigators must decide:',
          sign: '“It must be done.” (This will doom you.)',
          refuse: '“I refuse!” (This will doom the universe.)',
        },
        upgradeDecks: 'Each investigator spends experience on deck upgrades.',
      },
    },
    returnToBeforeTheBlackThrone: {
      setup: {
        nightgauntSteeds:
          'The investigators may remove 2 resources from the scenario reference card to have each investigator begin the game with a Nightgaunt Steed in play. Remove each remaining Nightgaunt Steed from the game.',
      },
    },
    returnToUnionAndDisillusion: {
      resolution: {
        keziahsOffer: {
          question: 'Keziah offers you power and immortality. What do you do?',
          accept: "Step forward and accept Keziah's offer. (Resolution 9)",
          escape: 'Escape with Sanford and the Lodge. (Resolution 10)',
        },
      },
    },
    inTheClutchesOfChaos: {
      toilAndTrouble: {
        prompt: '{{card}}: you must either',
        revelation:
          'Resolve the revelation ability on the topmost Power treachery in the encounter discard pile',
        incursion: 'Resolve an incursion at your location',
      },
      resolution: {
        anettesFate: {
          question:
            'Anette Mason is free of the spirit that possessed her. The investigators must decide:',
          alone: '“You’ve done enough harm. We’ll handle this from here.”',
          askForHelp: '“We will need your help to fix this.”',
          underArrest:
            '“You are under arrest.” (Only if an investigator has the Detective, Police or Agency trait.)',
          learnSpells:
            '“Then teach me how to be stronger.” (Only if an investigator has the Sorcerer, Miskatonic or Scholar trait.)',
        },
        sanfordsFate: {
          question: 'Carl Sanford is defeated. The investigators must decide:',
          alone: '“You’ve done enough harm. We’ll handle this from here.”',
          askForHelp: '“We will need your help to fix this.”',
          underArrest:
            '“You are under arrest.” (Only if an investigator has the Detective, Police or Agency trait.)',
          seizeControl:
            '“You don’t deserve to lead us.” (Only if an investigator has the Sorcerer, Silver Twilight or Cultist trait.)',
        },
      },
    },
  },
  scenarios: {
    disappearanceAtTheTwilightEstate: 'Disappearance at the Twilight Estate',
    theWitchingHour: 'The Witching Hour',
    atDeathsDoorstep: "At Death's Doorstep",
    theSecretName: 'The Secret Name',
    theWagesOfSin: 'The Wages of Sin',
    forTheGreaterGood: 'For the Greater Good',
    unionAndDisillusion: 'Union and Disillusion',
    inTheClutchesOfChaos: 'In the Clutches of Chaos',
    beforeTheBlackThrone: 'Before the Black Throne',
    returnToDisappearanceAtTheTwilightEstate: 'Return to Disappearance at the Twilight Estate',
    returnToTheWitchingHour: 'Return to The Witching Hour',
    returnToAtDeathsDoorstep: "Return to At Death's Doorstep",
    returnToTheSecretName: 'Return to The Secret Name',
    returnToTheWagesOfSin: 'Return to The Wages of Sin',
    returnToForTheGreaterGood: 'Return to For the Greater Good',
    returnToUnionAndDisillusion: 'Return to Union and Disillusion',
    returnToInTheClutchesOfChaos: 'Return to In the Clutches of Chaos',
    returnToBeforeTheBlackThrone: 'Return to Before the Black Throne',
  },
  campaigns: {
    theCircleUndone: 'The Circle Undone',
    returnToTheCircleUndone: 'Return to The Circle Undone',
  },
  story: {
    theCircleUndone: {
      interludes: {
        'your-fate': 'The Tarot Reading',
        'the-price-of-progress': 'The Price of Progress',
        'tell-the-lodge': 'The Lodge Asks About the Witches',
        'the-inner-circle': 'The Inner Circle',
        'twist-of-fate': 'Twist of Fate',
        'the-point-of-no-return': 'The Point of No Return',
      },
      yourFate: {
        question: 'Anna Kaslow has read your fate in the cards. The lead investigator must decide:',
        accept: '“What can I do to avoid this fate?” (accept your fate)',
        reject: '“This is nonsense.” (reject your fate)',
        addTarot:
          'Both cards go to the lead investigator: pick them for both. Before drawing their opening hand for The Witching Hour, they add The Tower · XVI and Ace of Rods to their deck, if they have them. They do not count toward deck size.',
      },
      priceOfProgress: {
        whereIsJosef: 'Where is Josef Meiger?',
        victoryDisplay: 'In the victory display.',
        beneathEntryHall: 'Beneath the Entry Hall.',
        neither: 'Neither.',
        compareSilverTwilight:
          'Compare the number of Silver Twilight enemies in the victory display and beneath the Entry Hall:',
        moreInVictoryDisplay: 'More in the victory display.',
        equal: 'An equal number in each.',
        moreBeneathEntryHall: 'More beneath the Entry Hall.',
        lodge:
          'Carl Sanford offers you a place in the Silver Twilight Lodge. The investigators must decide:',
        refuse: '“I refuse to be a part of this.”',
        agree: '“I agree.”',
        lie: '“I agree.” (You are lying.)',
      },
      tellTheLodge: {
        question:
          'Carl Sanford asks whether the creature could be connected to anything you have seen. The investigators must decide:',
        tell: 'Tell the Lodge of the witches in the woods.',
        lie: 'Tell him you know of no possible connection. (You are lying.)',
      },
      innerCircle: {
        question:
          'Carl Sanford asks to see the evidence you have found. The investigators must decide:',
        give: 'Give Mr. Sanford everything you have found.',
        lie: 'Tell him you have nothing to show. (You are lying.)',
      },
      twistOfFate: { upgradeDecks: 'Each investigator spends experience on deck upgrades.' },
      pointOfNoReturn: {
        question:
          'This is a point of no return: you will not get the chance to change your mind later. The investigators must decide:',
        help: '“We have to help complete the Lodge’s ritual.”',
        stop: '“We have to stop the Lodge’s ritual.”',
      },
      acceptedYourFate: { yes: 'You have accepted your fate.' },
      rejectedYourFate: { yes: 'You have rejected your fate.' },
      witchesSpellWasBroken: {
        yes: "The witches' spell was broken.",
        no: "The witches' spell was cast.",
      },
      erynnWantsToMeet: { yes: 'Erynn wants to meet you.' },
      escapedTheSpectralRealm: { yes: 'The investigators escaped the spectral realm.' },
      learnedNothingOfTheLodgesSchemes: {
        yes: "The investigators learned nothing of the Lodge's schemes.",
      },
      neverSeenOrHeardFromAgain: { yes: 'The investigators are never seen or heard from again.' },
      josefDisappearedIntoTheMist: { yes: 'Josef disappeared into the mist.' },
      rescuedJosef: { yes: 'The investigators rescued Josef.' },
      josefIsAlive: { yes: 'Josef is alive and well.' },
      enemiesOfTheLodge: { yes: 'The investigators are enemies of the Lodge.' },
      membersOfTheLodge: { yes: 'The investigators are members of the Lodge.' },
      deceivingTheLodge: { yes: 'The investigators are deceiving the Lodge.' },
      toldTheLodgeAboutTheCoven: { yes: 'The investigators told the Lodge about the coven.' },
      hidTheirKnowledgeOfTheCoven: { yes: 'The investigators hid their knowledge of the coven.' },
      survivedTheWatchersEmbrace: { yes: "The investigators survived the watcher's embrace." },
      erynnJoinedTheInvestigators: { yes: 'Erynn joined the investigators.' },
      guardianOfTheTrapEmerged: { yes: 'The guardian of the trap emerged.' },
      guardianOfTheTrapEmergedAndWasDefeated: {
        yes: 'The guardian of the trap emerged and was defeated.',
      },
      discoveredHowToOpenThePuzzleBox: {
        yes: 'The investigators discovered how to open the puzzle box.',
      },
      inductedIntoTheInnerCircle: { yes: 'The investigators were inducted into the Inner Circle.' },
      keptTheirMementosHidden: { yes: 'The investigators kept their mementos hidden.' },
      sidedWithTheLodge: { yes: 'The investigators sided with the Lodge.' },
      sidedWithTheCoven: { yes: 'The investigators sided with the coven.' },
      trueWorkOfTheLodgeHasBegun: {
        yes: 'The true work of the Silver Twilight Lodge has begun.',
      },
      carlSanfordPossessesTheSecretsOfTheUniverse: {
        yes: 'Carl Sanford possesses the secrets of the universe.',
      },
      anetteMasonIsPossessedByEvil: { yes: 'Anette Mason is possessed by evil.' },
      covenOfKeziahHoldsTheWorldInItsGrasp: {
        yes: 'The coven of Keziah holds the world in its grasp.',
      },
      continuedAlone: { yes: 'The investigators continued alone.' },
      askedAnetteForAssistance: { yes: 'The investigators asked Anette for assistance.' },
      arrestedAnette: { yes: 'The investigators arrested Anette.' },
      anetteTaughtYouTheSpellsOfOld: { yes: 'Anette taught you the spells of old.' },
      askedSanfordForAssistance: { yes: 'The investigators asked Sanford for assistance.' },
      arrestedSanford: { yes: 'The investigators arrested Sanford.' },
      assumedControlOfTheSilverTwilightLodge: {
        yes: 'The investigators assumed control of the Silver Twilight Lodge.',
      },
      doomDrawsEverCloser: { yes: 'Doom draws ever closer.' },
      azathothDevouredTheUniverse: { yes: 'Azathoth devoured the universe.' },
      azathothSlumbers: { yes: 'Azathoth slumbers… for now.' },
      leadInvestigatorJoinedThePipers: {
        yes: 'The lead investigator has joined the pipers of Azathoth.',
      },
      signedTheBlackBook: { yes: 'The investigators signed the Black Book of Azathoth.' },
      mementosDiscovered: 'Mementos Discovered',
      hereticsUnleashed: 'Heretics Unleashed unto Arkham',
      pathWindsBeforeYou: 'The Path Winds Before You',
    },
    returnToTheCircleUndone: {
      twistOfFate: {
        spellsOfOld:
          'Each investigator may add a basic Pact, Curse, Omen or Silver Twilight weakness of their choice to their deck. Each who does earns 4 bonus experience, to spend only on Spell, Ritual, Sorcerer or Witch cards.',
        controlOfTheLodge:
          'Each investigator begins the next scenario with 2 more resources and 2 more cards in their opening hand.',
      },
    },
  },
} satisfies CampaignTexts;
