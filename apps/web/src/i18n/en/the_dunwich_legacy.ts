import type { CampaignTexts } from '../index';

/** The Dunwich Legacy's English strings: its name, its scenarios and its log. */
export const theDunwichLegacyTexts = {
  scenario: {},
  scenarios: {
    extracurricularActivity: 'Extracurricular Activity',
  },
  campaigns: { theDunwichLegacy: 'The Dunwich Legacy' },
  // The campaign notes in our own words, not the campaign guide's.
  story: {
    theDunwichLegacy: {
      warrenRiceKidnapped: { yes: 'Professor Warren Rice was kidnapped.' },
      rescuedWarrenRice: { yes: 'You rescued Professor Warren Rice.' },
      studentsWereRescued: { yes: 'The students were rescued.' },
      experimentWasDefeated: { yes: 'The Experiment was defeated.' },
      failedToSaveTheStudents: { yes: 'You failed to save the students.' },
      unconsciousForSeveralHours: { yes: 'You were unconscious for several hours.' },
    },
  },
} satisfies CampaignTexts;
