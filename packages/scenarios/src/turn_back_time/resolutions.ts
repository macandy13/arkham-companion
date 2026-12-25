import type { ScenarioResolutions } from '@arkham/engine';
import { FORGOTTEN_AGE_STORY } from '../the_forgotten_age/story';
import { TURN_BACK_TIME_RESOLUTIONS } from './cards';

const story = FORGOTTEN_AGE_STORY;
const yes = { kind: 'flag', value: true } as const;

/**
 * Turn Back Time's endings, the last of The Forgotten Age: R1 seals the Relic of Ages forever,
 * earns the victory points and wins; with no resolution the fabric of time is unwoven, each
 * investigator is driven insane and the campaign is lost.
 */
export const turnBackTimeResolutions: ScenarioResolutions = {
  none: [
    { kind: 'record', key: story.fabricOfTimeUnwoven, value: yes },
    { kind: 'markInsane', to: 'each' },
    { kind: 'endCampaign', result: 'lost' },
  ],
  byId: {
    [TURN_BACK_TIME_RESOLUTIONS.sealedTheRelicOfAgesForever]: [
      { kind: 'record', key: story.sealedTheRelicOfAgesForever, value: yes },
      { kind: 'awardXp', to: 'each', amount: 0, victoryDisplay: true },
      { kind: 'endCampaign', result: 'won' },
    ],
  },
};
