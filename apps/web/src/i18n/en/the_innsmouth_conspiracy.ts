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
  },
  scenarios: {
    thePitOfDespair: 'The Pit of Despair',
  },
  campaigns: { theInnsmouthConspiracy: 'The Innsmouth Conspiracy' },
  // The campaign notes in our own words, not the campaign guide's.
  story: {
    theInnsmouthConspiracy: {
      memoriesRecovered: 'Memories Recovered',
      interludes: { 'puzzle-pieces': 'Puzzle Pieces' },
      puzzlePieces: {
        doNotSpend:
          "Record the experience from the memories under Unspent Experience too, but don't spend any of it yet: the campaign guide tells you when.",
      },
    },
  },
} satisfies CampaignTexts;
