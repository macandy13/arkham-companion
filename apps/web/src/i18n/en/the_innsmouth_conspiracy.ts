import type { CampaignTexts } from '../index';

/** The Innsmouth Conspiracy's English strings: its name, its scenarios and its log. */
export const theInnsmouthConspiracyTexts = {
  scenario: {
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
  },
  scenarios: {
    thePitOfDespair: 'The Pit of Despair',
    theVanishingOfElinaHarper: 'The Vanishing of Elina Harper',
    inTooDeep: 'In Too Deep',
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
      interludes: { 'puzzle-pieces': 'Puzzle Pieces', 'the-syzygy': 'The Syzygy' },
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
      puzzlePieces: {
        doNotSpend:
          "Record the experience from the memories under Unspent Experience too, but don't spend any of it yet: the campaign guide tells you when.",
      },
    },
  },
} satisfies CampaignTexts;
