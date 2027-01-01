import { record, victoryXp, type ResolutionStep, type ScenarioResolutions } from '@arkham/engine';
import { yogSothothBreaksThrough } from '../the_dunwich_legacy/resolution_steps';
import { DUNWICH_STORY } from '../the_dunwich_legacy/story';
import { WHERE_DOOM_AWAITS_RESOLUTIONS } from './cards';

const story = DUNWICH_STORY;

/** Resolution 1: "the investigators entered the gate", then the victory display's experience. */
const enteredTheGate: readonly ResolutionStep[] = [
  record(story.investigatorsEnteredTheGate),
  victoryXp(),
];

/**
 * Where Doom Awaits' resolutions. Act 3 ends the game with R1, agenda 2 with R2; no resolution
 * (everyone resigned or defeated) reads R2.
 */
export const whereDoomAwaitsResolutions: ScenarioResolutions = {
  none: yogSothothBreaksThrough,
  byId: {
    [WHERE_DOOM_AWAITS_RESOLUTIONS.enteredTheGate]: enteredTheGate,
    [WHERE_DOOM_AWAITS_RESOLUTIONS.yogSothothEscaped]: yogSothothBreaksThrough,
  },
};
