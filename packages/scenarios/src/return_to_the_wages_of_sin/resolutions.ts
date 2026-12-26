import type { ResolutionStep, ScenarioResolutions } from '@arkham/engine';
import { CIRCLE_STORY } from '../the_circle_undone/story';
import { WAGES_OF_SIN_CODES } from '../the_wages_of_sin/cards';
import {
  MEMENTOS,
  memento,
  upgradeDecks,
  victoryXp,
  wagesOfSinResolutionsWith,
} from '../the_wages_of_sin/resolutions';
import { RETURN_TO_THE_WAGES_OF_SIN_CODES, RETURN_TO_THE_WAGES_OF_SIN_RESOLUTIONS } from './cards';

const codes = RETURN_TO_THE_WAGES_OF_SIN_CODES;

/**
 * R3, from the new act 2: one heretic was unleashed (and no Wisp of Spectral Mist, which the guide
 * leaves out here), the Bloody Tree Carvings, and Erynn joins the investigators. "Any one
 * investigator may choose to add Erynn MacAoidh to their deck. This card does not count toward
 * that investigator's deck size": offered as the pick of who earns her, which the players skip if
 * nobody wants her; the by-hand line says so.
 */
const erynnJoins: readonly ResolutionStep[] = [
  { kind: 'record', key: CIRCLE_STORY.hereticsUnleashed, value: { kind: 'count', value: 1 } },
  memento(MEMENTOS.bloodyTreeCarvings),
  {
    kind: 'record',
    key: CIRCLE_STORY.erynnJoinedTheInvestigators,
    value: { kind: 'flag', value: true },
  },
  { kind: 'byHand', textKey: 'scenario.returnToTheWagesOfSin.resolution.erynn' },
  { kind: 'earnCard', to: 'each', choose: true, card: codes.erynnMacAoidh },
  victoryXp,
  upgradeDecks,
];

/** The Wages of Sin's resolutions, either act 1 counting as act 1. */
const wagesOfSinWithEitherAct1 = wagesOfSinResolutionsWith([
  WAGES_OF_SIN_CODES.inPursuitOfTheDead,
  codes.inPursuitOfAnswers,
]);

/**
 * Return to The Wages of Sin's resolutions: The Wages of Sin's, reading either act 1 as act 1
 * ("if it is act 1, instead record 4"), and R3, which the new act 2 advances to.
 */
export const returnToTheWagesOfSinResolutions: ScenarioResolutions = {
  ...wagesOfSinWithEitherAct1,
  byId: {
    ...wagesOfSinWithEitherAct1.byId,
    [RETURN_TO_THE_WAGES_OF_SIN_RESOLUTIONS.erynnJoins]: erynnJoins,
  },
};
