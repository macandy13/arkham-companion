import { record, victoryXp, type ResolutionStep, type ScenarioResolutions } from '@arkham/engine';
import {
  defeatedGoInsane,
  trauma,
  blackThroneResolutions,
  upgradeDecks,
} from '../before_the_black_throne/resolutions';
import { CIRCLE_STORY } from '../the_circle_undone/story';
import { RETURN_TO_BEFORE_THE_BLACK_THRONE_RESOLUTIONS } from './cards';

/**
 * R6: the investigators bind Azathoth with the incantation and the carvings and go home: Azathoth
 * slumbers, each earns the Victory X value plus 5 experience and suffers 1 physical and 1 mental
 * trauma, and the campaign is won.
 */
const bindAzathoth: readonly ResolutionStep[] = [
  defeatedGoInsane,
  record(CIRCLE_STORY.azathothSlumbers),
  victoryXp(5),
  trauma('physical', 1),
  trauma('mental', 1),
  upgradeDecks,
  { kind: 'endCampaign', result: 'won' },
];

/** Return to Before the Black Throne's resolutions: Before the Black Throne's and R6. */
export const returnToBeforeTheBlackThroneResolutions: ScenarioResolutions = {
  ...blackThroneResolutions,
  byId: {
    ...blackThroneResolutions.byId,
    [RETURN_TO_BEFORE_THE_BLACK_THRONE_RESOLUTIONS.incantation]: bindAzathoth,
  },
};
