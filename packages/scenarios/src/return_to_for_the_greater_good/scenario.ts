import { scenarioId, type ScenarioDefinition, type SetupStep } from '@arkham/engine';
import { GREATER_GOOD_CODES } from '../for_the_greater_good/cards';
import { forTheGreaterGood } from '../for_the_greater_good/scenario';
import { returnToSetup } from '../return_to';
import { RETURN_TO_THE_CIRCLE_UNDONE_SET_SWAPS } from '../return_to_the_circle_undone/encounter_sets';
import { RETURN_TO_FOR_THE_GREATER_GOOD_CODES } from './cards';

const codes = RETURN_TO_FOR_THE_GREATER_GOOD_CODES;

/** One of For the Greater Good's setup steps as the Return to scenario card changes it. */
function returnToStep(step: SetupStep): SetupStep[] {
  switch (step.kind) {
    case 'addMap':
      // "Choose 1 of the 2 Lounge locations at random"; the other is removed from the game.
      return [
        {
          ...step,
          locations: step.locations.map((location) =>
            location.code === GREATER_GOOD_CODES.lounge
              ? { ...location, versions: [codes.lounge] }
              : location,
          ),
        },
      ];
    case 'setAside':
      // "Set the new Hidden Passageway and Sanctum Doorway locations aside, out of play."
      return [
        { ...step, codes: [...step.codes, codes.relicStorage, codes.shroudedArchive] },
        { kind: 'nextToDeck', code: codes.scenarioCard, deck: 'agenda' },
      ];
    default:
      return [step];
  }
}

/**
 * Return to For the Greater Good (Return to The Circle Undone, 2021): For the Greater Good with
 * the Return to box's exceptions, as its scenario card lists them. One of two Lounges is picked at
 * random, the new Hidden Passageway and Sanctum Doorway wait set aside, and the new sets replace
 * the City of Sins and the Core Set's Ancient Evils. The scenario card waits next to the agenda
 * deck as the reminder of its rules: act 3's objective is optional, and (+/-) chaos tokens stand in
 * for keys once all four are in play, each worth Victory 1 at the end. Chaos bag, reference card,
 * acts, agendas and resolutions are For the Greater Good's.
 */
export const returnToForTheGreaterGood: ScenarioDefinition = {
  ...forTheGreaterGood,
  id: scenarioId('return-to-for-the-greater-good'),
  setup: returnToSetup(forTheGreaterGood.setup, {
    setSwaps: RETURN_TO_THE_CIRCLE_UNDONE_SET_SWAPS,
    change: returnToStep,
  }),
};
