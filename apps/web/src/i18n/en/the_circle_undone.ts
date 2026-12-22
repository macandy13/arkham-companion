import type { CampaignTexts } from '../index';

/** The Circle Undone's English strings: its name, its scenarios and the steps done by hand. */
export const theCircleUndoneTexts = {
  scenario: {
    disappearanceAtTheTwilightEstate: {
      setup: {
        missingPersons:
          'Each player sets up their missing person as the back of their card says: move to your starting room, search the encounter deck for the cards it names and put them into play, and take its resources. The cards it lists start in your play area and hand; you have no deck.',
        noWayOut:
          'No Way Out: there is no positive resolution. Ignore anything that would make you draw cards or use your deck, and remove from the game each player card that would be discarded.',
      },
      resolution: {
        piecesOfEvidence:
          'Write in the campaign log: "X pieces of evidence were left behind", where X is the number of clues on act 1a, The Disappearance.',
        fates:
          "Write each missing person's fate, as the agenda's back recorded it, next to their profile under Missing Persons. Cross off those nobody played.",
      },
    },
  },
  scenarios: { disappearanceAtTheTwilightEstate: 'Disappearance at the Twilight Estate' },
  campaigns: { theCircleUndone: 'The Circle Undone' },
  story: { theCircleUndone: {} },
} satisfies CampaignTexts;
