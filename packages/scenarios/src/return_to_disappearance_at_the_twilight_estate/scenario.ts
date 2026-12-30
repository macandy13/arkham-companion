import { scenarioId, type ScenarioDefinition, type SetupStep } from '@arkham/engine';
import { TWILIGHT_ESTATE_CODES } from '../disappearance_at_the_twilight_estate/cards';
import { disappearanceAtTheTwilightEstate } from '../disappearance_at_the_twilight_estate/scenario';
import { returnToSetup } from '../return_to';
import {
  RETURN_TO_THE_CIRCLE_UNDONE_CODES,
  RETURN_TO_THE_CIRCLE_UNDONE_SET_SWAPS,
} from '../return_to_the_circle_undone/encounter_sets';
import { withWineCellar } from '../return_to_the_circle_undone/meiger_manor';
import { RETURN_TO_TWILIGHT_ESTATE_CODE } from './cards';

const codes = TWILIGHT_ESTATE_CODES;

/** One of the prologue's setup steps as the Return to scenario card changes it. */
function returnToStep(step: SetupStep): SetupStep[] {
  switch (step.kind) {
    case 'addMap':
      return [
        withWineCellar(step, {
          victorianHalls: codes.victorianHalls,
          entryHall: codes.entryHall,
          wineCellar: RETURN_TO_THE_CIRCLE_UNDONE_CODES.spectralWineCellar,
        }),
      ];
    default:
      return [step];
  }
}

/**
 * Return to Disappearance at the Twilight Estate (Return to The Circle Undone, 2021): the prologue
 * with the Return to box's exceptions, as its scenario card lists them. The eighth Spectral room,
 * the Wine Cellar, joins the map below the house, and the new sets replace Inexorable Fate, the
 * Realm of Death, Trapped Spirits and Chilling Cold. The scenario card waits next to the agenda
 * deck as the reminder of its rule for The Watcher's Grasp, which the players resolve by hand.
 * Chaos bag, reference card, agenda, act and resolutions are the prologue's.
 */
export const returnToDisappearanceAtTheTwilightEstate: ScenarioDefinition = {
  ...disappearanceAtTheTwilightEstate,
  id: scenarioId('return-to-disappearance-at-the-twilight-estate'),
  setup: [
    ...returnToSetup(disappearanceAtTheTwilightEstate.setup, {
      setSwaps: RETURN_TO_THE_CIRCLE_UNDONE_SET_SWAPS,
      change: returnToStep,
    }),
    { kind: 'nextToDeck', code: RETURN_TO_TWILIGHT_ESTATE_CODE, deck: 'agenda' },
  ],
};
