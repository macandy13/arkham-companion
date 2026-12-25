import type { CampaignTexts } from '../index';

/** The Dunwich Legacy's English strings: its name, its scenarios and its log. */
export const theDunwichLegacyTexts = {
  scenario: {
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
  },
  scenarios: {
    extracurricularActivity: 'Extracurricular Activity',
    theHouseAlwaysWins: 'The House Always Wins',
  },
  campaigns: { theDunwichLegacy: 'The Dunwich Legacy' },
  // The campaign notes in our own words, not the campaign guide's.
  story: {
    theDunwichLegacy: {
      interludes: {
        'dunwich-prologue': 'Prologue',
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
    },
  },
} satisfies CampaignTexts;
