import type { ScenarioResolutions } from '@arkham/engine';
import { FORGOTTEN_AGE_STORY } from '../the_forgotten_age/story';
import { CITY_OF_ARCHIVES_RESOLUTIONS } from './cards';

const story = FORGOTTEN_AGE_STORY;

/** The counts of act 2b's tasks a Resolution 1 can follow: act 2 advances only with 3 done. */
const possibleTaskCounts = [6, 5, 4, 3];

/**
 * The City of Archives' endings. With no resolution the investigators had their memories
 * expunged: each is driven insane and the campaign is lost. Resolution 1 records how many of act
 * 2b's six tasks were completed, a count the players enter, and the victory points as experience.
 * The guide's Resolution 1 goes on to record what the count means (the process perfected,
 * successful, backfired or backfired spectacularly) with its bonus experience, but a resolution's
 * later steps read the log as it was before the resolution, not the count it records. So the app
 * reads that part at the start of Those Held Captive, the interlude that always follows
 * Resolution 1, before anyone spends experience.
 */
export const cityOfArchivesResolutions: ScenarioResolutions = {
  none: [
    { kind: 'record', key: story.hadMemoriesExpunged, value: { kind: 'flag', value: true } },
    { kind: 'markInsane', to: 'each' },
    { kind: 'endCampaign', result: 'lost' },
  ],
  byId: {
    [CITY_OF_ARCHIVES_RESOLUTIONS.backToTheFuture]: [
      {
        kind: 'recordChoice',
        key: story.tasksCompleted,
        values: possibleTaskCounts.map((value) => ({ kind: 'count', value })),
      },
      { kind: 'awardXp', to: 'each', amount: 0, victoryDisplay: true },
    ],
  },
};
