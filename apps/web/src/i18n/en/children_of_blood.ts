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
  },
  scenarios: { riverOfBlood: 'River of Blood' },
  campaigns: { childrenOfBlood: 'Children of Blood' },
  story: {
    childrenOfBlood: {
      sparedJuliaStern: { yes: 'You spared Julia Stern.' },
      killedJuliaStern: { yes: 'You killed Julia Stern.' },
      failedToStopJuliaStern: { yes: 'You failed to stop Julia Stern.' },
    },
  },
} satisfies CampaignTexts;
