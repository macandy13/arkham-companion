import { record, victoryXp, type ResolutionStep, type ScenarioResolutions } from '@arkham/engine';
import { DUNWICH_STORY } from '../the_dunwich_legacy/story';
import { WHERE_DOOM_AWAITS_RESOLUTIONS } from './cards';

const story = DUNWICH_STORY;

/** Resolution 1: "the investigators entered the gate", then the victory display's experience. */
const enteredTheGate: readonly ResolutionStep[] = [
  record(story.investigatorsEnteredTheGate),
  victoryXp(),
];

/**
 * Resolution 2: Yog-Sothoth breaks through; "each surviving investigator is driven insane" and
 * "the investigators lose the campaign".
 */
const yogSothothEscaped: readonly ResolutionStep[] = [
  record(story.yogSothothBecameOneWithAllReality),
  { kind: 'markInsane', to: 'each' },
  { kind: 'endCampaign', result: 'lost' },
];

/**
 * Where Doom Awaits' resolutions. Act 3 ends the game with R1, agenda 2 with R2; no resolution
 * (everyone resigned or defeated) reads R2.
 */
export const whereDoomAwaitsResolutions: ScenarioResolutions = {
  none: yogSothothEscaped,
  byId: {
    [WHERE_DOOM_AWAITS_RESOLUTIONS.enteredTheGate]: enteredTheGate,
    [WHERE_DOOM_AWAITS_RESOLUTIONS.yogSothothEscaped]: yogSothothEscaped,
  },
};
