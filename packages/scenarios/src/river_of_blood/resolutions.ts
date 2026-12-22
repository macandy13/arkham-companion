import type { ResolutionStep, ScenarioResolutions, StoryValue } from '@arkham/engine';
import { CHILDREN_OF_BLOOD_CODES } from '../children_of_blood/cards';
import { BLOOD_STORY } from '../children_of_blood/story';
import { RIVER_OF_BLOOD_CODES, RIVER_OF_BLOOD_RESOLUTIONS } from './cards';

const yes: StoryValue = { kind: 'flag', value: true };

/** Translation key prefix for the steps the players do by hand. */
const byHandKeyPrefix = 'scenario.riverOfBlood.resolution';

const failedToStopJulia: ResolutionStep = {
  kind: 'record',
  key: BLOOD_STORY.failedToStopJuliaStern,
  value: yes,
};
const victoryDisplayXp: ResolutionStep = {
  kind: 'awardXp',
  to: 'each',
  amount: 0,
  victoryDisplay: true,
};

/**
 * Resolution 4, which every other one ends with: Detective Reynolds joins (the players choose his
 * bearer). Who carries Fang of Zburamoarte depends on a dagger found during play, and The Blood
 * Blight goes to each investigator who ended with 3 sealed blood tokens, which the log doesn't
 * keep: both by hand. Releasing the sealed tokens changes nothing in the campaign's bag, which
 * still holds them.
 */
const reynoldsJoins: readonly ResolutionStep[] = [
  {
    kind: 'earnCard',
    to: 'each',
    card: RIVER_OF_BLOOD_CODES.detectiveReynolds,
    choose: true,
  },
  { kind: 'byHand', textKey: `${byHandKeyPrefix}.fangOfZburamoarte` },
  { kind: 'byHand', textKey: `${byHandKeyPrefix}.sealedBlood` },
];

/** River of Blood's resolutions, in the campaign guide's order of steps (pp. 10–11). */
export const riverOfBloodResolutions: ScenarioResolutions = {
  none: [
    failedToStopJulia,
    { kind: 'addChaosToken', token: 'blood' },
    { kind: 'earnCard', to: 'each', card: CHILDREN_OF_BLOOD_CODES.theBloodBlight },
    // "… also earns 3 bonus experience as they learn from their mistakes."
    { kind: 'awardXp', to: 'each', amount: 3, victoryDisplay: true },
    ...reynoldsJoins,
  ],
  byId: {
    [RIVER_OF_BLOOD_RESOLUTIONS.sparedJulia]: [
      { kind: 'record', key: BLOOD_STORY.sparedJuliaStern, value: yes },
      victoryDisplayXp,
      // "The investigators may decide to spend 2 total experience, as a group, to remove 1 blood
      // token": a choice of the group the proposal can't ask yet.
      { kind: 'byHand', textKey: `${byHandKeyPrefix}.spendToRemoveBlood` },
      ...reynoldsJoins,
    ],
    [RIVER_OF_BLOOD_RESOLUTIONS.killedJulia]: [
      { kind: 'record', key: BLOOD_STORY.killedJuliaStern, value: yes },
      { kind: 'removeChaosToken', token: 'blood' },
      victoryDisplayXp,
      ...reynoldsJoins,
    ],
    [RIVER_OF_BLOOD_RESOLUTIONS.juliaGotAway]: [
      failedToStopJulia,
      // "Each investigator earns 2 bonus experience as they are better prepared."
      { kind: 'awardXp', to: 'each', amount: 2, victoryDisplay: true },
      ...reynoldsJoins,
    ],
  },
};
