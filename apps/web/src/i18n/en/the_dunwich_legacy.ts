import type { CampaignTexts } from '../index';

/** The Dunwich Legacy's English strings: its name, its scenarios and its log. */
export const theDunwichLegacyTexts = {
  scenario: {
    theDunwichLegacy: {
      pushedIntoTheBeyond: {
        prompt:
          '{{card}}: was a copy of the asset you shuffled in among the 3 cards you discarded?',
        copy: 'Yes: take 2 horror',
        noCopy: 'No',
      },
      terrorFromBeyond: {
        prompt:
          '{{card}}: choose a card type. Each player discards each card of that type in their hand.',
        asset: 'Assets',
        event: 'Events',
        skill: 'Skills',
      },
      terrorFromBeyondTwoTypes: {
        prompt:
          '{{card}}: not the first copy drawn this phase, so choose two card types. Each player discards each card of those types in their hand.',
        assetEvent: 'Assets and events',
        assetSkill: 'Assets and skills',
        eventSkill: 'Events and skills',
      },
      twistOfFate: {
        prompt: '{{card}}: reveal a random token from the chaos bag. Which did you reveal?',
        elderSignOrPositive:
          'Elder sign, a positive number, or a bless, curse or frost token: nothing happens',
        otherNumber: 'Any other number: take 1 damage',
        symbol: 'Skull, cultist, tablet, elder thing or auto-fail: take 2 horror',
      },
    },
    theHouseAlwaysWins: {
      resolution: {
        cheated: {
          question: 'Did any player "cheat" during the game?',
          yes: 'Yes: add 1 elder thing token to the chaos bag for the rest of the campaign',
          no: 'No',
        },
        allyHolder:
          "Someone was defeated, so the app can't tell who left with whom. If an investigator resigned with Dr. Francis Morgan under their control, pick Resolution 2; with Peter Clover, Resolution 3; otherwise Resolution 1.",
      },
    },
    theMiskatonicMuseum: {
      passageIntoTheVeil: {
        prompt: '{{card}}: you must either',
        discard: 'Discard the top 5 cards of your deck',
        damage: 'Take 1 direct damage and deal 1 damage to each of your Ally assets',
      },
      theNecronomicon: {
        prompt: 'You have found the Necronomicon. What do you do with it?',
        destroy: 'Destroy it: it must never fall into the wrong hands (Resolution 1)',
        keep: 'Keep it safe and use it against the forces it describes (Resolution 2)',
      },
      resolution: {
        allyLeftPlay: {
          question:
            'Did Harold Walsted or Adam Lynch leave play? (In play, add his tablet token for this scenario only: the answer here keeps it for the campaign.)',
          yes: 'Yes: add 1 tablet token to the chaos bag for the rest of the campaign',
          no: 'No',
        },
      },
    },
    theEssexCountyExpress: {
      resolution: {
        necronomicon: {
          question:
            'Did a defeated investigator have The Necronomicon (Olaus Wormius Translation) in their deck?',
          yes: 'Yes: the Necronomicon was stolen',
          no: 'No',
          removeFromDeck:
            "Remove The Necronomicon (Olaus Wormius Translation) from that investigator's deck.",
        },
        henryArmitage: {
          question: 'Did a defeated investigator have Dr. Henry Armitage in their deck?',
          yes: 'Yes: Dr. Henry Armitage was kidnapped',
          no: 'No',
          removeFromDeck: "Remove Dr. Henry Armitage from that investigator's deck.",
        },
        francisMorgan: {
          question: 'Did a defeated investigator have Dr. Francis Morgan in their deck?',
          yes: 'Yes: Dr. Francis Morgan was kidnapped',
          no: 'No',
          removeFromDeck: "Remove Dr. Francis Morgan from that investigator's deck.",
        },
        warrenRice: {
          question: 'Did a defeated investigator have Professor Warren Rice in their deck?',
          yes: 'Yes: Professor Warren Rice was kidnapped',
          no: 'No',
          removeFromDeck: "Remove Professor Warren Rice from that investigator's deck.",
        },
      },
    },
    bloodOnTheAltar: {
      necronomicon: {
        prompt: 'Is The Necronomicon (Olaus Wormius Translation) in play?',
        inPlay: 'Yes: Silas Bishop is restored (Resolution 2)',
        notInPlay: 'No: Silas Bishop is banished (Resolution 3)',
      },
      kidnappedAlly: {
        prompt:
          'Is an ally of yours among the potential sacrifices (added by Kidnapped!), or is a Kidnapped! attached to this agenda?',
        noAlly: 'No: the app places one potential sacrifice at random underneath the agenda deck',
        noAllyTooFew: 'No: there are too few potential sacrifices, so none is placed',
        byHand:
          "Yes: resolve Kidnapped!'s forced effect, count your allies among the potential sacrifices, and pick at random by hand. Move a picked Zebulon, Earl or kidnapped ally from the Potential sacrifices pile to Underneath the agenda deck in the app, so the resolution records it",
      },
      resolution: {
        removeTheSacrificed:
          "Remove each card recorded under Sacrificed to Yog-Sothoth from every investigator's deck: no deck may include them for the rest of the campaign. Record any unique ally of yours that was underneath the agenda deck too.",
        necronomicon: {
          question:
            'Did a defeated investigator have The Necronomicon (Olaus Wormius Translation) in their deck?',
          yes: 'Yes: the Necronomicon was stolen',
          no: 'No',
          removeFromDeck:
            "Remove The Necronomicon (Olaus Wormius Translation) from that investigator's deck.",
        },
      },
    },
    undimensionedAndUnseen: {
      setup: {
        townsfolk: 'The townsfolk of Dunwich are in a panic. What do you do?',
        calm: 'Try to calm down the townsfolk in order to learn more.',
        warn: 'Try to warn the townsfolk and convince them to evacuate.',
        powder:
          'An investigator with the Powder of Ibn-Ghazi in their deck may search their deck for it and put it into play.',
        weakness:
          'Each investigator searches the collection for a random basic Madness, Injury or Pact weakness and adds it to their deck for the rest of the campaign.',
      },
      toweringBeasts: {
        prompt: 'Did Towering Beasts attach to the Brood of Yog-Sothoth at your location?',
        here: 'Yes: take 1 damage',
        elsewhere: 'No: it attached to a Brood elsewhere',
      },
      creaturesTracks: {
        prompt: "The Creatures' Tracks: what do you do?",
        horror: 'Take 2 horror',
        spawn: 'Spawn a set-aside Brood of Yog-Sothoth at a random location',
      },
      resolution: {
        removePowder:
          "If an investigator's deck contains the Powder of Ibn-Ghazi, remove it from that investigator's deck.",
      },
    },
    whereDoomAwaits: {
      setup: {
        naomiOneClue:
          "Naomi has the investigators' back: the lead investigator gains 1 clue from the token bank.",
        naomiTwoClues:
          "Naomi has the investigators' back: the lead investigator gains 2 clues from the token bank.",
      },
    },
    lostInTimeAndSpace: {
      tearThroughSpace: {
        prompt: 'The round ends: place 1 doom on Tear Through Space, or discard it?',
        doom: 'Place 1 doom on it',
        discard: 'Discard it: whoever is there moves to Another Dimension',
      },
      dimensionalDoorway: {
        prompt: 'Your turn ends at Dimensional Doorway: spend 2 resources, or shuffle it away?',
        resources: 'Spend 2 resources',
        shuffle: 'Shuffle it into the encounter deck: whoever is there moves to Another Dimension',
      },
    },
    returnToBloodOnTheAltar: {
      setup: {
        hiredGun:
          "The O'Bannion gang has a bone to pick: spawn one set-aside Hired Gun at a location not connected to Village Commons (your pick). The other one is already shuffled into the encounter deck.",
      },
    },
    returnToWhereDoomAwaits: {
      setup: {
        naomi:
          "Naomi has the investigators' back: the lead investigator may choose an investigator to add the set-aside Naomi O'Bannion asset to their deck (it doesn't count toward deck size). Take her out of the set-aside cards if you do.",
      },
    },
    returnToLostInTimeAndSpace: {
      toweringLuminosity: {
        prompt: 'Towering Luminosity: place 1 doom on it, or take 2 damage?',
        doom: 'Place 1 doom on it',
        damage: 'Take 2 damage',
        afterFailing:
          'You failed a test at Towering Luminosity: flip 1 of its clues, or discard it?',
        flip: 'Flip 1 clue on it to its doom side',
        discard: 'Discard it: whoever is there leaves with it',
      },
      unstableVortex: {
        prompt:
          'Your turn ends at Unstable Vortex: draw the top card of the encounter deck, or shuffle it away?',
        draw: 'Draw the top encounter card',
        shuffle: 'Shuffle it into the encounter deck: whoever is there leaves with it',
      },
    },
  },
  scenarios: {
    extracurricularActivity: 'Extracurricular Activity',
    theHouseAlwaysWins: 'The House Always Wins',
    theMiskatonicMuseum: 'The Miskatonic Museum',
    theEssexCountyExpress: 'The Essex County Express',
    bloodOnTheAltar: 'Blood on the Altar',
    undimensionedAndUnseen: 'Undimensioned and Unseen',
    whereDoomAwaits: 'Where Doom Awaits',
    lostInTimeAndSpace: 'Lost in Time and Space',
    returnToExtracurricularActivity: 'Return to Extracurricular Activity',
    returnToTheHouseAlwaysWins: 'Return to The House Always Wins',
    returnToTheMiskatonicMuseum: 'Return to The Miskatonic Museum',
    returnToTheEssexCountyExpress: 'Return to The Essex County Express',
    returnToBloodOnTheAltar: 'Return to Blood on the Altar',
    returnToUndimensionedAndUnseen: 'Return to Undimensioned and Unseen',
    returnToWhereDoomAwaits: 'Return to Where Doom Awaits',
    returnToLostInTimeAndSpace: 'Return to Lost in Time and Space',
  },
  campaigns: {
    theDunwichLegacy: 'The Dunwich Legacy',
    returnToTheDunwichLegacy: 'Return to The Dunwich Legacy',
  },
  // The campaign notes in our own words, not the campaign guide's.
  story: {
    theDunwichLegacy: {
      epilogueOne:
        'You win the campaign. You calmed the townsfolk: read Epilogue 1 in the campaign guide.',
      epilogueTwo:
        'You win the campaign. You did not calm the townsfolk: read Epilogue 2 in the campaign guide.',
      interludes: {
        'dunwich-prologue': 'Prologue',
        'the-survivors': 'The Survivors',
        'armitages-fate': "Armitage's Fate",
      },
      prologue: {
        question: 'Which missing professor do you look for first?',
        rice: 'Professor Warren Rice, at Miskatonic University: play Extracurricular Activity first',
        morgan: 'Dr. Francis Morgan, at the Clover Club: play The House Always Wins first',
      },
      warrenRiceKidnapped: { yes: 'Professor Warren Rice was kidnapped.' },
      rescuedWarrenRice: { yes: 'You rescued Professor Warren Rice.' },
      studentsWereRescued: { yes: 'The students were rescued.' },
      experimentWasDefeated: { yes: 'The Experiment was defeated.' },
      failedToSaveTheStudents: { yes: 'You failed to save the students.' },
      unconsciousForSeveralHours: { yes: 'You were unconscious for several hours.' },
      oBannionGangHasABoneToPick: { yes: "The O'Bannion gang has a bone to pick with you." },
      francisMorganKidnapped: { yes: 'Dr. Francis Morgan was kidnapped.' },
      rescuedFrancisMorgan: { yes: 'You rescued Dr. Francis Morgan.' },
      henryArmitageKidnapped: { yes: 'Dr. Henry Armitage was kidnapped.' },
      rescuedHenryArmitage: { yes: 'You rescued Dr. Henry Armitage.' },
      naomiHasTheInvestigatorsBack: { yes: 'Naomi has your back.' },
      failedToRecoverTheNecronomicon: { yes: 'You failed to recover the Necronomicon.' },
      destroyedTheNecronomicon: { yes: 'You destroyed the Necronomicon.' },
      tookCustodyOfTheNecronomicon: { yes: 'You took custody of the Necronomicon.' },
      necronomiconWasStolen: { yes: 'The Necronomicon was stolen.' },
      investigatorsWereDelayed: { yes: 'You were delayed on your way to Dunwich.' },
      ritualWasCompleted: { yes: 'The ritual was completed.' },
      putSilasBishopOutOfHisMisery: { yes: 'You put Silas Bishop out of his misery.' },
      restoredSilasBishop: { yes: 'You restored Silas Bishop.' },
      banishedSilasBishop: { yes: 'You banished Silas Bishop.' },
      henryArmitageSurvived: { yes: 'Dr. Henry Armitage survived The Dunwich Legacy.' },
      warrenRiceSurvived: { yes: 'Professor Warren Rice survived The Dunwich Legacy.' },
      francisMorganSurvived: { yes: 'Dr. Francis Morgan survived The Dunwich Legacy.' },
      zebulonWhateleySurvived: { yes: 'Zebulon Whateley survived The Dunwich Legacy.' },
      earlSawyerSurvived: { yes: 'Earl Sawyer survived The Dunwich Legacy.' },
      calmedTheTownsfolk: { yes: 'You calmed the townsfolk.' },
      warnedTheTownsfolk: { yes: 'You warned the townsfolk.' },
      investigatorsEnteredTheGate: { yes: 'You entered the gate.' },
      investigatorsClosedTheTear: { yes: 'You closed the tear in reality.' },
      yogSothothFled: { yes: 'Yog-Sothoth fled to another dimension.' },
      yogSothothBecameOneWithAllReality: {
        yes: 'Yog-Sothoth tore apart the barrier between worlds and became one with all reality.',
      },
      noBroodEscapedIntoTheWild: { yes: 'No brood escaped into the wild.' },
      sacrificedToYogSothoth: 'Sacrificed to Yog-Sothoth',
      broodEscapedIntoTheWild: 'Brood escaped into the wild',
    },
  },
} satisfies CampaignTexts;
