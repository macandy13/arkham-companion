import type { ResolutionStep, ScenarioResolutions } from '@arkham/engine';
import { FORGOTTEN_AGE_STORY } from '../the_forgotten_age/story';
import { SHATTERED_AEONS_RESOLUTIONS } from './cards';

const story = FORGOTTEN_AGE_STORY;
const yes = { kind: 'flag', value: true } as const;

/** Translation key prefix for the steps the players do by hand. */
const byHandKeyPrefix = 'scenario.shatteredAeons.resolution';

const byHand = (textKey: string): ResolutionStep => ({
  kind: 'byHand',
  textKey: `${byHandKeyPrefix}.${textKey}`,
});

/**
 * "Each location attached to the Relic of Ages with Victory X is added to the victory display",
 * then its victory points as experience. The app doesn't follow what the relic holds, so the
 * players add those locations' points to the proposed experience by hand.
 */
const victoryWithTheRelic: readonly ResolutionStep[] = [
  byHand('relicLocations'),
  { kind: 'awardXp', to: 'each', amount: 0, victoryDisplay: true },
];

/**
 * Resolution 2 and 3: the Earth is saved in another time, the campaign won, but these
 * investigators can't join another campaign (by hand: the app keeps no such mark).
 */
const anotherTime = (key: string): readonly ResolutionStep[] => [
  { kind: 'record', key, value: yes },
  byHand('anotherTime'),
  { kind: 'endCampaign', result: 'won' },
];

/** Resolution 4, also read with no resolution: each investigator is driven insane, the campaign lost. */
const unwoven: readonly ResolutionStep[] = [
  { kind: 'record', key: story.fabricOfTimeUnwoven, value: yes },
  { kind: 'markInsane', to: 'each' },
  { kind: 'endCampaign', result: 'lost' },
];

/**
 * Shattered Aeons' endings, the end of The Forgotten Age but for Resolution 5: R1 mends the tear in
 * time, each investigator suffering 2 physical and 2 mental trauma and earning the victory points
 * plus 5, and wins; R2 and R3 save the Serpents or the Yithians in another time and win
 * (`anotherTime`); R4 unweaves time and loses (`unwoven`); R5 records that the investigators turned
 * back time and earns the victory points, so the epilogue leads on to Turn Back Time.
 */
export const shatteredAeonsResolutions: ScenarioResolutions = {
  none: unwoven,
  byId: {
    [SHATTERED_AEONS_RESOLUTIONS.mendedTheTearInTime]: [
      { kind: 'record', key: story.mendedTheTearInTime, value: yes },
      { kind: 'addTrauma', to: 'each', trauma: 'physical', amount: 2 },
      { kind: 'addTrauma', to: 'each', trauma: 'mental', amount: 2 },
      ...victoryWithTheRelic,
      { kind: 'awardXp', to: 'each', amount: 5 },
      { kind: 'endCampaign', result: 'won' },
    ],
    [SHATTERED_AEONS_RESOLUTIONS.savedTheSerpents]: anotherTime(story.savedTheSerpents),
    [SHATTERED_AEONS_RESOLUTIONS.savedTheYithians]: anotherTime(story.savedTheYithians),
    [SHATTERED_AEONS_RESOLUTIONS.fabricOfTimeUnwoven]: unwoven,
    [SHATTERED_AEONS_RESOLUTIONS.turnedBackTime]: [
      { kind: 'record', key: story.turnedBackTime, value: yes },
      ...victoryWithTheRelic,
    ],
  },
};
