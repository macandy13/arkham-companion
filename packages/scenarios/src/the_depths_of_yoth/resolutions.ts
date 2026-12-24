import {
  counterOf,
  type AbilityCondition,
  type ResolutionStep,
  type ScenarioResolutions,
} from '@arkham/engine';
import { FORGOTTEN_AGE_STORY } from '../the_forgotten_age/story';
import { CURRENT_DEPTH, DEPTHS_OF_YOTH_RESOLUTIONS } from './cards';

const story = FORGOTTEN_AGE_STORY;
const yes = { kind: 'flag', value: true } as const;

/** Translation key prefix for the steps the players do by hand. */
const byHandKeyPrefix = 'scenario.theDepthsOfYoth.resolution';

/** The current depth level as the game ended is `depth`. */
const atDepth = (depth: number): AbilityCondition => ({
  kind: 'valueOf',
  value: counterOf(CURRENT_DEPTH),
  min: depth,
  max: depth,
});

/**
 * What both endings read after their own steps: the Harbinger of Valusia's fate and damage (by
 * hand: the app records no number beside a sentence), the vengeance in the victory display raising
 * Yig's Fury, the victory points as experience, and each Poisoned weakness added to its
 * investigator's deck (by hand: the app keeps no decks).
 */
const endOfScenario: readonly ResolutionStep[] = [
  { kind: 'byHand', textKey: `${byHandKeyPrefix}.harbinger` },
  { kind: 'addVengeance', key: story.yigsFury },
  { kind: 'awardXp', to: 'each', amount: 0, victoryDisplay: true },
  { kind: 'byHand', textKey: `${byHandKeyPrefix}.poisoned` },
];

/**
 * Resolution 1, the fall, by the current depth level: at 1 it is fatal, each investigator is
 * killed and the campaign lost; at 2 each suffers 2 physical trauma and adds a random basic
 * Injury weakness (by hand) and earns 2 experience; at 3, 1 physical trauma and 3 experience; at 4,
 * 4 experience. At 5 or more (standalone only, as Campaign Mode goes to R2 there) nothing more.
 */
const theFall: readonly ResolutionStep[] = [
  { kind: 'record', key: story.fellIntoTheDepths, value: yes },
  {
    kind: 'when',
    condition: atDepth(1),
    then: [
      { kind: 'markKilled', to: 'each' },
      { kind: 'endCampaign', result: 'lost' },
    ],
  },
  {
    kind: 'when',
    condition: atDepth(2),
    then: [
      { kind: 'addTrauma', to: 'each', trauma: 'physical', amount: 2 },
      { kind: 'byHand', textKey: `${byHandKeyPrefix}.injury` },
      { kind: 'awardXp', to: 'each', amount: 2 },
    ],
  },
  {
    kind: 'when',
    condition: atDepth(3),
    then: [
      { kind: 'addTrauma', to: 'each', trauma: 'physical', amount: 1 },
      { kind: 'awardXp', to: 'each', amount: 3 },
    ],
  },
  { kind: 'when', condition: atDepth(4), then: [{ kind: 'awardXp', to: 'each', amount: 4 }] },
  ...endOfScenario,
];

/**
 * The Depths of Yoth's endings. Resolution 1, the fall, comes from agenda 7 or with no resolution,
 * which the guide reads as Resolution 1 (`theFall`). Resolution 2 records that the nexus is near
 * and gives 5 bonus experience, 6 at depth 6 (Steps of Yoth's rope can add the sixth level).
 */
export const depthsOfYothResolutions: ScenarioResolutions = {
  none: theFall,
  byId: {
    [DEPTHS_OF_YOTH_RESOLUTIONS.fellIntoTheDepths]: theFall,
    [DEPTHS_OF_YOTH_RESOLUTIONS.theNexusIsNear]: [
      { kind: 'record', key: story.theNexusIsNear, value: yes },
      { kind: 'awardXp', to: 'each', amount: 5 },
      {
        kind: 'when',
        condition: { kind: 'valueOf', value: counterOf(CURRENT_DEPTH), min: 6 },
        then: [{ kind: 'awardXp', to: 'each', amount: 1 }],
      },
      ...endOfScenario,
    ],
  },
};
