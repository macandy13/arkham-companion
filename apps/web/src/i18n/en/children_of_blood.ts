import type { CampaignTexts } from '../index';

/** Children of Blood's English strings: its name, its scenarios, the steps done by hand and its log. */
export const childrenOfBloodTexts = {
  scenario: {
    riverOfBlood: {
      setup: {
        beneathTheLairs:
          'Shuffle the top 2 cards of the encounter deck together with the set-aside Julia Stern. Place 1 of these cards facedown, at random, beneath each Lair location.',
        prologueExperience:
          'Prologue on Hard or Expert: each investigator may begin the campaign with 5 bonus experience and upgrade their deck before this scenario.',
      },
      resolution: {
        spendToRemoveBlood:
          'The investigators may spend 2 experience in total, as a group, to remove 1 blood token from the chaos bag.',
        fangOfZburamoarte:
          'If you found a sacrificial dagger on Unvisited Isle, choose an investigator to become the bearer of the Fang of Zburamoarte story asset.',
        sealedBlood:
          'Each investigator who ended the scenario with 3 blood tokens sealed on them becomes the bearer of The Blood Blight weakness, if they are not already. Then return all sealed blood tokens to the chaos bag.',
      },
    },
    newHorizons: {
      setup: {
        searchTime: 'When do the investigators search the facility?',
        duringTheDay: 'During the day',
        afterDark: 'After dark',
        startingFactoryFloor:
          'Each investigator begins play at a Factory Floor location of their choice: move those who choose Factory Floor (East) there, engaged with its Factory Worker instead of the one at Factory Floor (West).',
      },
      resolution: {
        spendToRemoveBlood:
          'The investigators may spend 2 experience per investigator in total, as a group, to remove 1 blood token from the chaos bag.',
        sanguineSong:
          'If the investigators found a sheet of arcane symbols, choose an investigator to become the bearer of the Sanguine Song story asset.',
        forgedPermit:
          'If the investigators found forged permits, choose an investigator to become the bearer of the Forged Permit story asset.',
        sealedBlood:
          'Each investigator who ended the scenario with 2 blood tokens sealed on them becomes the bearer of The Blood Blight weakness, if they are not already. Then return all sealed blood tokens to the chaos bag.',
      },
    },
    bloodMoney: {
      resolution: {
        civilianXp:
          'Each investigator earns 1 bonus experience for each Civilian enemy beneath the scenario reference card when the scenario ended.',
        sealedBlood:
          'Each investigator who ended the scenario with 2 blood tokens sealed on them becomes the bearer of The Blood Blight weakness, if they are not already. If at least 1 investigator has The Blood Blight in their deck, add the Chosen of Zburamoarte reward to the player card pool.',
        sealedBloodOnly:
          'Each investigator who ended the scenario with 2 blood tokens sealed on them becomes the bearer of The Blood Blight weakness, if they are not already.',
        epilogueOne: 'Read Epilogue 1 in the campaign guide.',
        epilogueTwo: 'Read Epilogue 2 in the campaign guide.',
        epilogueTwoAndFour: 'Read Epilogues 2 and 4 in the campaign guide.',
        epilogueThree: 'Read Epilogue 3 in the campaign guide.',
      },
    },
  },
  scenarios: {
    riverOfBlood: 'River of Blood',
    newHorizons: 'New Horizons',
    bloodMoney: 'Blood Money',
  },
  campaigns: { childrenOfBlood: 'Children of Blood' },
  story: {
    childrenOfBlood: {
      interludes: { 'friends-in-low-places': 'Friends in Low Places' },
      friendsInLowPlaces: {
        charlie: {
          question: 'The lead investigator decides what to tell Charlie Kane.',
          thank: 'Thank Charlie for the help',
          join: 'Ask Charlie to come with you',
        },
        bearer: {
          question: 'Does one investigator become the bearer of the Charlie Kane story asset?',
          take: 'One investigator takes Charlie Kane',
          nobody: 'Nobody takes him',
        },
        bloodBlight: {
          question: 'Does any investigator have The Blood Blight weakness in their deck?',
          nobody: 'No investigator has it',
          someone: 'At least one investigator has it',
        },
      },
      sparedJuliaStern: { yes: 'You spared Julia Stern.' },
      killedJuliaStern: { yes: 'You killed Julia Stern.' },
      failedToStopJuliaStern: { yes: 'You failed to stop Julia Stern.' },
      didNotCompleteTheirSearch: { yes: 'You did not complete your search.' },
      completedTheirSearch: { yes: 'You completed your search.' },
      leftZburamoarteAlive: { yes: 'You left Zburamoarte alive.' },
      defeatedZburamoarte: { yes: 'You defeated Zburamoarte.' },
      leftToTheCultsMercy: { yes: "You were left to the cult's mercy." },
      stoppedTheChildrenOfBlood: { yes: 'You stopped the children of blood.' },
      failedToStopTheChildrenOfBlood: { yes: 'You failed to stop the children of blood.' },
    },
  },
} satisfies CampaignTexts;
