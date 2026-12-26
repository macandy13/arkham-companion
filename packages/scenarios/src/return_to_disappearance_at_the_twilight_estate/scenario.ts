import {
  GRID_CELLS_PER_CARD,
  scenarioId,
  type ScenarioDefinition,
  type SetupStep,
} from '@arkham/engine';
import { TWILIGHT_ESTATE_CODES } from '../disappearance_at_the_twilight_estate/cards';
import { disappearanceAtTheTwilightEstate } from '../disappearance_at_the_twilight_estate/scenario';
import { returnToSetup } from '../return_to';
import {
  RETURN_TO_THE_CIRCLE_UNDONE_CODES,
  returnToSets,
} from '../return_to_the_circle_undone/encounter_sets';
import { RETURN_TO_TWILIGHT_ESTATE_CODE } from './cards';

const codes = TWILIGHT_ESTATE_CODES;
const wineCellar = RETURN_TO_THE_CIRCLE_UNDONE_CODES.spectralWineCellar;

/**
 * The guide's layout sets the Wine Cellar and the Entry Hall half a card apart under the row of
 * rooms, the cellar between the Trophy Room and the Victorian Halls. The grid has thirds of a card,
 * so they sit a third off: the cellar at column 4, the Entry Hall at 7, under the halls at 6.
 */
const WINE_CELLAR_CELL = { column: 4, row: 2 * GRID_CELLS_PER_CARD };
const ENTRY_HALL_CELL = { column: 7, row: 2 * GRID_CELLS_PER_CARD };

/** One of the prologue's setup steps as the Return to scenario card changes it. */
function returnToStep(step: SetupStep): SetupStep[] {
  switch (step.kind) {
    case 'addMap':
      return [
        {
          ...step,
          locations: [
            ...step.locations.map((location) =>
              location.code === codes.entryHall ? { ...location, at: ENTRY_HALL_CELL } : location,
            ),
            { code: wineCellar, at: WINE_CELLAR_CELL },
          ],
          connections: [
            ...(step.connections ?? []),
            // "Victorian Halls is connected to Wine Cellar": the halls print no hourglass.
            { from: codes.victorianHalls, to: wineCellar, oneWay: true },
          ],
        },
      ];
    case 'buildEncounterDeck':
      return [{ ...step, sets: returnToSets(step.sets) }];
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
    ...returnToSetup(disappearanceAtTheTwilightEstate.setup, returnToStep),
    { kind: 'nextToDeck', code: RETURN_TO_TWILIGHT_ESTATE_CODE, deck: 'agenda' },
  ],
};
