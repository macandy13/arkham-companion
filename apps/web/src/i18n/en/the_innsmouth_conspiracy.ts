import type { CampaignTexts } from '../index';

/** The Innsmouth Conspiracy's English strings: its name, its scenarios and its log. */
export const theInnsmouthConspiracyTexts = {
  scenario: {
    theInnsmouthConspiracy: {
      riptide: {
        prompt: '{{card}}: you must',
        asset: 'Choose and discard 1 asset you control',
        resources: 'If you control no asset: lose 1 resource for each point you failed by',
      },
    },
    thePitOfDespair: {
      resolution: {
        doNotSpend:
          'Record the experience under Unspent Experience, but do not spend any of it yet: the campaign guide tells you when.',
      },
    },
    theVanishingOfElinaHarper: {
      setup: {
        spendExperience:
          'Before you set up: each investigator may now spend the experience recorded under Unspent Experience.',
      },
      resolution: {
        doNotSpend:
          'Record the experience under Unspent Experience, but do not spend any of it yet: the campaign guide tells you when.',
      },
      leads: {
        prompt: 'How many Leads do you reveal? Each costs 1 clue per investigator, as a group.',
        top1: 'Reveal the top card of the Leads deck',
        top2: 'Reveal the top 2 cards of the Leads deck',
        top3: 'Reveal the top 3 cards of the Leads deck',
      },
      accuse: {
        prompt: 'The round ends. Do you make the accusation now?',
        now: 'Make the accusation',
        wait: 'Not yet',
      },
      accuseSuspect: 'Which Suspect kidnapped Elina Harper?',
      accuseHideout: 'Where is Elina Harper held?',
      suspect: {
        brianBurnham: 'Brian Burnham',
        otheraGilman: 'Othera Gilman',
        joyceLittle: 'Joyce Little',
        barnabasMarsh: 'Barnabas Marsh',
        zadokAllen: 'Zadok Allen',
        robertFriendly: 'Robert Friendly',
      },
      hideout: {
        innsmouthJail: 'Innsmouth Jail',
        shorewardSlums: 'Shoreward Slums',
        sawboneAlley: 'Sawbone Alley',
        theHouseOnWaterStreet: 'The House on Water Street',
        esotericOrderOfDagon: 'Esoteric Order of Dagon',
        newChurchGreen: 'New Church Green',
      },
      kidnapper: {
        brianBurnham: 'Brian Burnham is the kidnapper.',
        otheraGilman: 'Othera Gilman is the kidnapper.',
        joyceLittle: 'Joyce Little is the kidnapper.',
        barnabasMarsh: 'Barnabas Marsh is the kidnapper.',
        zadokAllen: 'Zadok Allen is the kidnapper.',
        robertFriendly: 'Robert Friendly is the kidnapper.',
      },
    },
    inTooDeep: {
      resolution: {
        doNotSpend:
          'Record the experience under Unspent Experience, but do not spend any of it yet: the campaign guide tells you when.',
      },
      jailbreak: {
        prompt: 'Which token do you remove from the chaos bag for the rest of the campaign?',
        cultist: 'Remove a cultist token',
        tablet: 'Remove a tablet token',
        elderThing: 'Remove an elder thing token',
      },
      teachings: {
        prompt:
          'Does any one investigator add Teachings of the Order to their deck, putting it into play under their control at once? It does not count against the deck size.',
        take: 'Yes, one investigator takes it and adds it to their deck',
        leave: 'No, leave it out',
      },
    },
    devilReef: {
      setup: {
        removeElina:
          'Search each investigator’s deck for Elina Harper and remove her from the game for this scenario.',
        dawsonInHand:
          'The mission was successful: search the collection for Thomas Dawson and add him to any investigator’s opening hand as an additional card.',
        dawsonInDeck:
          'Search the collection for Thomas Dawson and shuffle him into any investigator’s deck for this scenario.',
      },
      resolution: {
        doNotSpend:
          'Record the experience under Unspent Experience, but do not spend any of it yet: the campaign guide tells you when.',
        keepTheKeys:
          'Leave the purple, white and black keys where they are: the next interlude asks where each of them ended.',
      },
    },
    horrorInHighGear: {
      setup: {
        vehicles: {
          question:
            'Which car do you board? Thomas Dawson’s Car and Elina Harper’s Car are alike but for their names, and each takes up to two investigators.',
          thomas: 'Thomas Dawson’s Car',
          elina: 'Elina Harper’s Car',
          oneEach: 'One car each, the lead investigator in Thomas Dawson’s Car',
        },
        whoRidesAlone: {
          question:
            'Each car takes at most two investigators. Who rides alone, in Elina Harper’s Car? The other two board Thomas Dawson’s Car.',
          lead: 'The lead investigator',
          second: 'The second investigator in player order',
          third: 'The third investigator in player order',
        },
        whoRidesWithTheLead: {
          question:
            'Each car takes two investigators. Who rides with the lead investigator in Thomas Dawson’s Car? The other two board Elina Harper’s Car.',
          second: 'The second investigator in player order',
          third: 'The third investigator in player order',
          fourth: 'The fourth investigator in player order',
        },
        drivers:
          'Choose the driver of each car that two investigators share: the first of them in player order drives until you hand the wheel over in the car’s details.',
      },
    },
    aLightInTheFog: {
      setup: {
        idol: 'The idol was brought to the lighthouse: search the collection for the Waveworn Idol and set it aside, out of play.',
        mantle:
          'The mantle was brought to the lighthouse: search the collection for the Awakened Mantle and set it aside, out of play.',
        headdress:
          'The headdress was brought to the lighthouse: search the collection for the Headdress of Y’ha-nthlei and set it aside, out of play.',
      },
      flashbackToken: {
        prompt: 'Which token do you remove from the chaos bag for the rest of the campaign?',
        cultist: 'Remove a cultist token',
        tablet: 'Remove a tablet token',
        elderThing: 'Remove an elder thing token',
      },
      resignedFromTheMoonRoom:
        'Remember that an investigator resigned from the Moon Room: note who, as each of them possesses a diving suit.',
      resolution: {
        blackKey: {
          question: 'Was the black key on the current act when the game ended?',
          yes: 'Yes: the investigators possess a map of Y’ha-nthlei',
          no: 'No',
        },
        redKey: {
          question: 'Was the red key on the current act when the game ended?',
          yes: 'Yes: the investigators possess the key to Y’ha-nthlei',
          no: 'No',
        },
        relics:
          'For each set-aside Relic story asset added to an investigator’s hand during this scenario, any investigator may add it to their deck. It does not count toward their deck size.',
        divingSuit:
          'Each investigator who resigned at the Moon Room records in the campaign log that they possess a diving suit.',
        doNotSpend:
          'Record the experience under Unspent Experience, but do not spend any of it yet: the campaign guide tells you when.',
      },
    },
    theLairOfDagon: {
      setup: {
        elina:
          'Search each investigator’s deck for Elina Harper and remove her from the game for this scenario.',
        dawson:
          'Search the collection for Thomas Dawson and put him into play under any investigator’s control.',
        suspect: {
          question: 'Which Suspect is underlined under Possible Suspects? Set it aside.',
          brianBurnham: 'Brian Burnham',
          otheraGilman: 'Othera Gilman',
          joyceLittle: 'Joyce Little',
          barnabasMarsh: 'Barnabas Marsh',
          zadokAllen: 'Zadok Allen',
          robertFriendly: 'Robert Friendly',
        },
      },
      unlockedTheEntranceToTheCaves: 'The investigators have unlocked the entrance to the caves.',
      unlockedTheThirdFloor: 'The investigators have unlocked the third floor.',
      unlockedTheFinalDepths: 'The investigators have unlocked the final depths.',
      lairKey: {
        prompt: 'Spend 1 key to place 1 more of your clues on the current act?',
        none: 'Spend no key',
      },
      resolution: {
        doNotSpend:
          'Record the experience under Unspent Experience, but do not spend any of it yet: the campaign guide tells you when.',
        oceiros: {
          question: 'The lead investigator decides: what do you tell Oceiros?',
          nothing: 'Tell Oceiros nothing: an elder thing token for the campaign',
          lie: 'Lie to Oceiros: a tablet token for the campaign',
          everything: 'Tell Oceiros everything: a cultist token for the campaign',
        },
      },
    },
    intoTheMaelstrom: {
      setup: {
        divingSuits:
          'Each investigator who possesses a diving suit (campaign log) begins play with a Diving Suit story asset in their play area. Remove the other Diving Suits from the game.',
      },
      tablet: {
        prompt: 'You failed: increase the flood level of your location or take 1 damage?',
        flood: 'Increase the flood level of your location',
        damage: 'Take 1 damage',
      },
      soothe: {
        prompt: 'You soothed the Ancient One: exhaust it or remove 1 doom from it?',
        exhaust: 'Exhaust it',
        doom: 'Remove 1 doom from it',
      },
      lairOfHydraKey: {
        prompt: 'Which key do you place on the Lair of Hydra?',
        black: 'The black key',
        purple: 'The purple key',
        white: 'The white key',
      },
      lairOfHydraTarget: {
        prompt: 'Which awake Ancient One takes 3 damage?',
        dagon: 'Dagon',
        hydra: 'Hydra',
      },
      continue: {
        prompt:
          'The lead investigator decides: keep playing for the objective of the other act, or escape now (→R1)?',
        continue: 'Keep playing for the other act',
        escape: 'Escape now (→R1)',
      },
      agentHarper: {
        prompt: 'After Flashback XIV, Agent Harper asks: are you going to get in her way?',
        help: 'Help Agent Harper complete her mission: City of the Deep (v. II)',
        defy: 'Defy Agent Harper: City of the Deep (v. III). Remove Elina Harper from every hand, deck, discard pile and play area',
      },
    },
  },
  scenarios: {
    thePitOfDespair: 'The Pit of Despair',
    theVanishingOfElinaHarper: 'The Vanishing of Elina Harper',
    inTooDeep: 'In Too Deep',
    devilReef: 'Devil Reef',
    horrorInHighGear: 'Horror in High Gear',
    aLightInTheFog: 'A Light in the Fog',
    theLairOfDagon: 'The Lair of Dagon',
    intoTheMaelstrom: 'Into the Maelstrom',
  },
  campaigns: { theInnsmouthConspiracy: 'The Innsmouth Conspiracy' },
  // The campaign notes in our own words, not the campaign guide's.
  story: {
    theInnsmouthConspiracy: {
      memoriesRecovered: 'Memories Recovered',
      theMissionFailed: { yes: 'The mission failed.' },
      theMissionWasSuccessful: { yes: 'The mission was successful.' },
      brianBurnhamIsOutForBlood: { yes: 'Brian Burnham is out for blood.' },
      otheraGilmanIsOutForBlood: { yes: 'Othera Gilman is out for blood.' },
      joyceLittleIsOutForBlood: { yes: 'Joyce Little is out for blood.' },
      barnabasMarshIsOutForBlood: { yes: 'Barnabas Marsh is out for blood.' },
      zadokAllenIsOutForBlood: { yes: 'Zadok Allen is out for blood.' },
      robertFriendlyIsOutForBlood: { yes: 'Robert Friendly is out for blood.' },
      innsmouthJailIsUnderlined: {
        yes: 'Possible Hideouts: Innsmouth Jail is underlined, where Elina Harper was held.',
      },
      shorewardSlumsIsUnderlined: {
        yes: 'Possible Hideouts: Shoreward Slums is underlined, where Elina Harper was held.',
      },
      sawboneAlleyIsUnderlined: {
        yes: 'Possible Hideouts: Sawbone Alley is underlined, where Elina Harper was held.',
      },
      theHouseOnWaterStreetIsUnderlined: {
        yes: 'Possible Hideouts: The House on Water Street is underlined, where Elina Harper was held.',
      },
      esotericOrderOfDagonIsUnderlined: {
        yes: 'Possible Hideouts: Esoteric Order of Dagon is underlined, where Elina Harper was held.',
      },
      newChurchGreenIsUnderlined: {
        yes: 'Possible Hideouts: New Church Green is underlined, where Elina Harper was held.',
      },
      madeItSafelyToTheirVehicles: { yes: 'The investigators made it safely to their vehicles.' },
      innsmouthWasConsumedByTheRisingTide: { yes: 'Innsmouth was consumed by the rising tide.' },
      theTideHasGrownStronger: { yes: 'The tide has grown stronger.' },
      theTerrorOfDevilReefIsStillAlive: { yes: 'The Terror of Devil Reef is still alive.' },
      theTerrorOfDevilReefIsDead: { yes: 'The Terror of Devil Reef is dead.' },
      theIdolWasBroughtToTheLighthouse: { yes: 'The idol was brought to the lighthouse.' },
      theMantleWasBroughtToTheLighthouse: { yes: 'The mantle was brought to the lighthouse.' },
      theHeaddressWasBroughtToTheLighthouse: {
        yes: 'The headdress was brought to the lighthouse.',
      },
      reachedFalconPointBeforeSunrise: {
        yes: 'The investigators reached Falcon Point before sunrise.',
      },
      reachedFalconPointAfterSunrise: {
        yes: 'The investigators reached Falcon Point after sunrise.',
      },
      possessAMapOfYhanthlei: { yes: 'The investigators possess a map of Y’ha-nthlei.' },
      possessTheKeyToYhanthlei: { yes: 'The investigators possess the key to Y’ha-nthlei.' },
      dagonHasAwakened: { yes: 'Dagon has awakened.' },
      dagonStillSlumbers: { yes: 'Dagon still slumbers.' },
      theOrdersRitualWasDisrupted: { yes: 'The Order’s ritual was disrupted.' },
      theGatekeeperHasBeenDefeated: { yes: 'The gatekeeper has been defeated.' },
      theGuardianOfYhanthleiIsDispatched: { yes: 'The guardian of Y’ha-nthlei is dispatched.' },
      theGatewayRecognizesYouAsItsRightfulKeeper: {
        yes: 'The gateway to Y’ha-nthlei recognizes the investigators as its rightful keepers.',
      },
      escapedYhanthlei: { yes: 'The investigators escaped Y’ha-nthlei.' },
      thePlotOfTheDeepOnesWasThwarted: { yes: 'The plot of the Deep Ones was thwarted.' },
      theFloodHasBegun: { yes: 'The flood has begun.' },
      agentHarpersMissionIsComplete: { yes: 'Agent Harper’s mission is complete.' },
      theRichesOfTheDeepAreLostForever: { yes: 'The riches of the deep are lost forever.' },
      agentHarpersMissionIsCompleteAtWhatCost: {
        yes: 'Agent Harper’s mission is complete… but at what cost?',
      },
      theRichesOfTheDeepAreDestroyedAtWhatCost: {
        yes: 'The riches of the deep are destroyed… but at what cost?',
      },
      theDeepOnesHaveFloodedTheEarth: { yes: 'The Deep Ones have flooded the Earth.' },
      interludes: {
        'puzzle-pieces': 'Puzzle Pieces',
        'the-syzygy': 'The Syzygy',
        'beneath-the-waves': 'Beneath the Waves',
        'hidden-truths': 'Hidden Truths',
        'the-innsmouth-conspiracy-epilogue': 'Epilogue',
      },
      beneathTheWaves: {
        purpleKey: {
          question:
            'Was the purple key on the current act or controlled by an investigator when Devil Reef ended?',
          yes: 'Yes: 2 experience each, a cultist token, the idol was brought to the lighthouse',
          no: 'No',
        },
        whiteKey: {
          question:
            'Was the white key on the current act or controlled by an investigator when Devil Reef ended?',
          yes: 'Yes: 2 experience each, a tablet token, the mantle was brought to the lighthouse',
          no: 'No',
        },
        blackKey: {
          question:
            'Was the black key on the current act or controlled by an investigator when Devil Reef ended?',
          yes: 'Yes: 2 experience each, an elder thing token, the headdress was brought to the lighthouse',
          no: 'No',
        },
        returnThomasDawson:
          'Return Thomas Dawson to the collection. An investigator who earned Elina Harper may add her back to their deck.',
        spendExperience:
          'Each investigator may now spend the experience recorded under Unspent Experience.',
      },
      hiddenTruths: {
        relic: {
          question:
            'Does an investigator’s deck contain the Waveworn Idol, the Awakened Mantle or the Headdress of Y’ha-nthlei?',
          yes: 'Yes: the gateway to Y’ha-nthlei recognizes you as its rightful keeper',
          no: 'No',
        },
        returnThomasDawson:
          'Return Thomas Dawson to the collection. An investigator who earned Elina Harper may add her back to their deck.',
        spendExperience:
          'Each investigator may now spend the experience recorded under Unspent Experience.',
      },
      theSyzygy: {
        elinaHarper: {
          question:
            'Elina Harper joins you: does any one investigator add the Elina Harper story asset to their deck? It does not count against the deck size.',
          take: 'Yes, one investigator takes her',
          nobody: 'No, leave her out',
        },
        spendExperience:
          'Each investigator may now spend the experience recorded under Unspent Experience.',
      },
      epilogue: {
        one: 'Read Epilogue 1 in the campaign guide.',
        flashbackFifteen:
          'All fourteen memories are recovered: read Flashback XV in the campaign guide. The horrible truth joins Memories Recovered.',
        two: 'Read Epilogue 2 in the campaign guide.',
      },
      puzzlePieces: {
        doNotSpend:
          "Record the experience from the memories under Unspent Experience too, but don't spend any of it yet: the campaign guide tells you when.",
      },
    },
  },
} satisfies CampaignTexts;
