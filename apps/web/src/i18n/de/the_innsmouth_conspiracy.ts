import type { CampaignTexts } from '../index';

/** The Innsmouth Conspiracy's German strings: its name, its scenarios and its log. */
export const theInnsmouthConspiracyTexts = {
  scenario: {
    thePitOfDespair: {
      resolution: {
        doNotSpend:
          'Notiert die Erfahrung unter „Nicht ausgegebene Erfahrung“, gebt aber noch nichts davon aus: Der Kampagnenleitfaden sagt euch, wann.',
      },
    },
  },
  scenarios: {
    thePitOfDespair: 'Die Grube der Verzweiflung',
  },
  campaigns: { theInnsmouthConspiracy: 'Die Innsmouth-Verschwörung' },
  // The campaign notes in our own words, not the campaign guide's.
  story: {
    theInnsmouthConspiracy: {
      memoriesRecovered: 'Wiedererlangte Erinnerungen',
      interludes: { 'puzzle-pieces': 'Puzzleteile' },
      puzzlePieces: {
        doNotSpend:
          'Notiert auch die Erfahrung aus den Erinnerungen unter „Nicht ausgegebene Erfahrung“, gebt aber noch nichts davon aus: Der Kampagnenleitfaden sagt euch, wann.',
      },
    },
  },
} satisfies CampaignTexts;
