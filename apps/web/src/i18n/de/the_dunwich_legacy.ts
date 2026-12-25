import type { CampaignTexts } from '../index';

/** The Dunwich Legacy's German strings: its name, its scenarios and its log. */
export const theDunwichLegacyTexts = {
  scenario: {},
  scenarios: {
    extracurricularActivity: 'Aktivitäten außerhalb des Lehrplans',
  },
  campaigns: { theDunwichLegacy: 'Das Vermächtnis von Dunwich' },
  // The campaign notes in our own words, not the campaign guide's.
  story: {
    theDunwichLegacy: {
      warrenRiceKidnapped: { yes: 'Professor Warren Rice wurde entführt.' },
      rescuedWarrenRice: { yes: 'Ihr habt Professor Warren Rice gerettet.' },
      studentsWereRescued: { yes: 'Die Studenten wurden gerettet.' },
      experimentWasDefeated: { yes: 'Das Experiment wurde besiegt.' },
      failedToSaveTheStudents: { yes: 'Ihr konntet die Studenten nicht retten.' },
      unconsciousForSeveralHours: { yes: 'Ihr wart mehrere Stunden bewusstlos.' },
    },
  },
} satisfies CampaignTexts;
