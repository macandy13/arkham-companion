import {
  atStage,
  byHand,
  record,
  victoryXp,
  type ResolutionStep,
  type ScenarioResolutions,
} from '@arkham/engine';
import { INNSMOUTH_STORY } from '../the_innsmouth_conspiracy/story';
import { LIGHT_IN_THE_FOG_RESOLUTIONS } from './cards';

const story = INNSMOUTH_STORY;

/** Translation key prefix of the resolutions' questions and by-hand steps. */
const keyPrefix = 'scenario.aLightInTheFog.resolution';

/**
 * "Was the [key] key on the current act when the game ended?": the players answer, as the log
 * keeps no key positions; yes records what the key stands for.
 */
function keyOnTheAct(
  key: 'black' | 'red',
  storyKey: typeof story.possessAMapOfYhanthlei | typeof story.possessTheKeyToYhanthlei,
): ResolutionStep {
  return {
    kind: 'decide',
    questionKey: `${keyPrefix}.${key}Key.question`,
    options: [
      { labelKey: `${keyPrefix}.${key}Key.yes`, steps: [record(storyKey)] },
      { labelKey: `${keyPrefix}.${key}Key.no`, steps: [] },
    ],
  };
}

/**
 * What R1, R2 and R4 share: the keys on the act, the Relics added to a hand going into a deck
 * (by hand), and "Each investigator earns experience equal to the Victory X value of each card in
 * the victory display … but do not spend any of it yet".
 */
const theKeysAndTheExperience: readonly ResolutionStep[] = [
  keyOnTheAct('black', story.possessAMapOfYhanthlei),
  keyOnTheAct('red', story.possessTheKeyToYhanthlei),
  byHand(`${keyPrefix}.relics`),
  victoryXp(),
  byHand(`${keyPrefix}.doNotSpend`),
];

/**
 * R1: someone resigned from the Moon Room, and "each investigator that resigned at the Moon Room
 * records in the Campaign Log that they possess a diving suit", which the players write by hand,
 * as the game doesn't know who resigned where.
 */
const throughTheMoonRoom: readonly ResolutionStep[] = [
  byHand(`${keyPrefix}.divingSuit`),
  ...theKeysAndTheExperience,
];

/** R3: "Each investigator is killed. The investigators lose the campaign." */
const drowned: readonly ResolutionStep[] = [
  { kind: 'markKilled', to: 'each' },
  { kind: 'endCampaign', result: 'lost' },
];

/**
 * No resolution, each investigator defeated: "What agenda was active when the scenario ended?"
 * R3 under agenda 4, R4 under any other.
 */
const noResolution: readonly ResolutionStep[] = [
  {
    kind: 'when',
    condition: atStage('agenda', [4]),
    then: drowned,
    otherwise: theKeysAndTheExperience,
  },
];

/** A Light in the Fog's endings: R1 and R2 from act 3b, R3 from agenda 4b, R4 or R3 for no resolution. */
export const lightInTheFogResolutions: ScenarioResolutions = {
  none: noResolution,
  byId: {
    [LIGHT_IN_THE_FOG_RESOLUTIONS.throughTheMoonRoom]: throughTheMoonRoom,
    [LIGHT_IN_THE_FOG_RESOLUTIONS.intoTheWoods]: theKeysAndTheExperience,
    [LIGHT_IN_THE_FOG_RESOLUTIONS.drowned]: drowned,
  },
};
