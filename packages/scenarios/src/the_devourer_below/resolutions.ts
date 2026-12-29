import {
  byHand,
  record,
  victoryXp,
  type ResolutionStep,
  type ScenarioResolutions,
} from '@arkham/engine';
import { ZEALOT_STORY } from '../night_of_the_zealot/story';
import { DEVOURER_BELOW_RESOLUTIONS } from './cards';

/** Translation key prefix for the steps the players do by hand. */
const byHandKeyPrefix = 'scenario.theDevourerBelow.resolution';

const upgradeDecks: ResolutionStep = byHand(`${byHandKeyPrefix}.upgradeDecks`);

/** "Each investigator suffers 2 physical and 2 mental trauma" (R2 and R3). */
const twoAndTwoTrauma: readonly ResolutionStep[] = [
  { kind: 'addTrauma', to: 'each', trauma: 'physical', amount: 2 },
  { kind: 'addTrauma', to: 'each', trauma: 'mental', amount: 2 },
];

/**
 * The Devourer Below's resolutions, in the campaign guide's order of steps. As the campaign's
 * last scenario, each one ends the campaign: won (R1, R2), lost (no resolution: Arkham
 * succumbs and each surviving investigator is killed) or survived (R3). R3's Madness
 * weakness and taking Lita Chantler out of the decks are done by hand.
 */
export const theDevourerBelowResolutions: ScenarioResolutions = {
  none: [
    record(ZEALOT_STORY.arkhamSuccumbed),
    { kind: 'markKilled', to: 'each' },
    { kind: 'endCampaign', result: 'lost' },
  ],
  byId: {
    [DEVOURER_BELOW_RESOLUTIONS.ritualBroken]: [
      record(ZEALOT_STORY.ritualBroken),
      { kind: 'addTrauma', to: 'each', trauma: 'mental', amount: 2 },
      victoryXp(5),
      upgradeDecks,
      { kind: 'endCampaign', result: 'won' },
    ],
    [DEVOURER_BELOW_RESOLUTIONS.umordhothRepelled]: [
      record(ZEALOT_STORY.umordhothRepelled),
      ...twoAndTwoTrauma,
      victoryXp(10),
      upgradeDecks,
      { kind: 'endCampaign', result: 'won' },
    ],
    [DEVOURER_BELOW_RESOLUTIONS.litaSacrificed]: [
      record(ZEALOT_STORY.litaSacrificed),
      byHand(`${byHandKeyPrefix}.removeLita`),
      ...twoAndTwoTrauma,
      byHand(`${byHandKeyPrefix}.madnessWeakness`),
      victoryXp(0),
      upgradeDecks,
      { kind: 'endCampaign', result: 'survived' },
    ],
  },
};
