import {
  byHand,
  record,
  victoryXp,
  type ResolutionStep,
  type ScenarioResolutions,
} from '@arkham/engine';
import { CHILDREN_OF_BLOOD_CODES } from '../children_of_blood/cards';
import { BLOOD_STORY } from '../children_of_blood/story';
import { RIVER_OF_BLOOD_CODES, RIVER_OF_BLOOD_RESOLUTIONS } from './cards';

/** Translation key prefix for the steps the players do by hand. */
const byHandKeyPrefix = 'scenario.riverOfBlood.resolution';

const failedToStopJulia: ResolutionStep = record(BLOOD_STORY.failedToStopJuliaStern);
const victoryDisplayXp: ResolutionStep = victoryXp();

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
  byHand(`${byHandKeyPrefix}.fangOfZburamoarte`),
  byHand(`${byHandKeyPrefix}.sealedBlood`),
];

/** River of Blood's resolutions, in the campaign guide's order of steps (pp. 10–11). */
export const riverOfBloodResolutions: ScenarioResolutions = {
  none: [
    failedToStopJulia,
    { kind: 'addChaosToken', token: 'blood' },
    { kind: 'earnCard', to: 'each', card: CHILDREN_OF_BLOOD_CODES.theBloodBlight },
    // "… also earns 3 bonus experience as they learn from their mistakes."
    victoryXp(3),
    ...reynoldsJoins,
  ],
  byId: {
    [RIVER_OF_BLOOD_RESOLUTIONS.sparedJulia]: [
      record(BLOOD_STORY.sparedJuliaStern),
      victoryDisplayXp,
      // "The investigators may decide to spend 2 total experience, as a group, to remove 1 blood
      // token": a choice of the group the proposal can't ask yet.
      byHand(`${byHandKeyPrefix}.spendToRemoveBlood`),
      ...reynoldsJoins,
    ],
    [RIVER_OF_BLOOD_RESOLUTIONS.killedJulia]: [
      record(BLOOD_STORY.killedJuliaStern),
      { kind: 'removeChaosToken', token: 'blood' },
      victoryDisplayXp,
      ...reynoldsJoins,
    ],
    [RIVER_OF_BLOOD_RESOLUTIONS.juliaGotAway]: [
      failedToStopJulia,
      // "Each investigator earns 2 bonus experience as they are better prepared."
      victoryXp(2),
      ...reynoldsJoins,
    ],
  },
};
