import { scenarioId, type ScenarioDefinition, type SetupStep, logSays } from '@arkham/engine';
import { returnToSetup } from '../return_to';
import { RETURN_TO_THE_CIRCLE_UNDONE_SET_SWAPS } from '../return_to_the_circle_undone/encounter_sets';
import { CIRCLE_STORY } from '../the_circle_undone/story';
import { WAGES_OF_SIN_CODES } from '../the_wages_of_sin/cards';
import { theWagesOfSin } from '../the_wages_of_sin/scenario';
import {
  NEW_HERETICS,
  RETURN_TO_THE_WAGES_OF_SIN_CODES,
  RETURN_TO_THE_WAGES_OF_SIN_SET,
} from './cards';
import { returnToTheWagesOfSinResolutions } from './resolutions';

const codes = RETURN_TO_THE_WAGES_OF_SIN_CODES;

/**
 * "If Erynn wants to meet, … use the new Act 1a … instead of the original act 1, and include both
 * versions of act 2"; the new act 2 waits set aside for the new act 1 to bring next to the act
 * deck. Otherwise the new acts are removed from the game, which leaving them out of every zone
 * does.
 */
const erynnsActs: SetupStep = {
  kind: 'when',
  condition: logSays(CIRCLE_STORY.erynnWantsToMeet),
  then: [
    {
      kind: 'replaceDeckCard',
      code: WAGES_OF_SIN_CODES.inPursuitOfTheDead,
      with: codes.inPursuitOfAnswers,
    },
    { kind: 'setAside', codes: [codes.inPursuitOfTheBeyond] },
  ],
};

/** One of The Wages of Sin's setup steps as the Return to scenario card changes it. */
function returnToStep(step: SetupStep): SetupStep[] {
  switch (step.kind) {
    case 'addMap':
      // "Randomly choose one of the two Hangman's Brook locations"; the other is removed from
      // the game.
      return [
        {
          ...step,
          locations: step.locations.map((location) =>
            location.code === WAGES_OF_SIN_CODES.hangmansBrook
              ? { ...location, versions: [codes.hangmansBrook] }
              : location,
          ),
        },
      ];
    case 'setAside':
      return [{ ...step, codes: [...step.codes, codes.erynnMacAoidh] }, erynnsActs];
    case 'scenarioDeck':
      // "Shuffle the 2 new Heretic enemies in with the original 6, for a total of 8
      // possibilities"; the setup still keeps 4.
      return [{ ...step, codes: [...step.codes, ...NEW_HERETICS] }];
    case 'moveInvestigators':
      // Setup moves the investigators to whichever version of the brook it picked.
      return [step, { kind: 'nextToDeck', code: codes.scenarioCard, deck: 'agenda' }];
    default:
      return [step];
  }
}

/**
 * Return to The Wages of Sin (Return to The Circle Undone, 2021): The Wages of Sin with the Return
 * to box's exceptions, as its scenario card lists them. One of two Hangman's Brooks is picked at
 * random, four of eight Heretics are kept, Erynn MacAoidh waits set aside, and the new sets replace
 * the City of Sins, Inexorable Fate, the Realm of Death, Trapped Spirits and Witchcraft. If Erynn
 * wants to meet, the new act 1 replaces the original and brings the new act 2, which leads to the
 * new R3, beside the original one. The scenario card waits next to the agenda deck as the reminder
 * of its rule for The Watcher's Grasp. Chaos bag, reference card and agendas are The Wages of Sin's.
 */
export const returnToTheWagesOfSin: ScenarioDefinition = {
  ...theWagesOfSin,
  id: scenarioId('return-to-the-wages-of-sin'),
  setup: returnToSetup(theWagesOfSin.setup, {
    setSwaps: RETURN_TO_THE_CIRCLE_UNDONE_SET_SWAPS,
    // The return set adds its two Witchweed; its other cards are placed or are no deck cards.
    addedSets: [RETURN_TO_THE_WAGES_OF_SIN_SET],
    change: returnToStep,
  }),
  resolutions: returnToTheWagesOfSinResolutions,
};
