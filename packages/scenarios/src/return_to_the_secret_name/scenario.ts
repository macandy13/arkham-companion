import { scenarioId, type ScenarioDefinition, type SetupStep } from '@arkham/engine';
import { returnToSetup } from '../return_to';
import { RETURN_TO_THE_CIRCLE_UNDONE_SET_SWAPS } from '../return_to_the_circle_undone/encounter_sets';
import { SECRET_NAME_CODES, UNKNOWN_PLACES } from '../the_secret_name/cards';
import { theSecretName, UNKNOWN_PLACES_DECK } from '../the_secret_name/scenario';
import { NEW_UNKNOWN_PLACES } from './cards';

const codes = SECRET_NAME_CODES;

/** One of The Secret Name's setup steps as the Return to scenario card changes it. */
function returnToStep(step: SetupStep): SetupStep[] {
  switch (step.kind) {
    case 'scenarioDeck':
      // "Add the 4 new Unknown Places locations to the original 7" (the Witch House Ruins, which
      // the next step adds, among them).
      return step.deck === UNKNOWN_PLACES_DECK && !step.codes.includes(codes.witchHouseRuins)
        ? [{ ...step, codes: [...step.codes, ...NEW_UNKNOWN_PLACES] }]
        : [step];
    case 'shuffle':
      // "Set the Witch House Ruins aside and randomly remove 4 Unknown Places locations from the
      // game": the first shuffle, before the Ruins go in, keeps the original count.
      return step.zone.kind === 'scenarioDeck' &&
        step.zone.deck === UNKNOWN_PLACES_DECK &&
        step.bottom === undefined
        ? [{ ...step, keep: UNKNOWN_PLACES.length }]
        : [step];
    default:
      return [step];
  }
}

/**
 * Return to The Secret Name (Return to The Circle Undone, 2021): The Secret Name with the Return
 * to box's exceptions, as its scenario card lists them. The Unknown Places deck draws 6 of 10
 * places at random, the four new ones among the original six, then hides the Witch House Ruins
 * among its bottom four as before; the new sets replace the City of Sins, Inexorable Fate, the
 * Realm of Death and Witchcraft. Chaos bag, reference card, agendas, acts and resolutions are The
 * Secret Name's.
 */
export const returnToTheSecretName: ScenarioDefinition = {
  ...theSecretName,
  id: scenarioId('return-to-the-secret-name'),
  setup: returnToSetup(theSecretName.setup, {
    setSwaps: RETURN_TO_THE_CIRCLE_UNDONE_SET_SWAPS,
    change: returnToStep,
  }),
};
