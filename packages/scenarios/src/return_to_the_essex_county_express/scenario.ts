import { scenarioId, type ScenarioDefinition, type SetupStep } from '@arkham/engine';
import { returnToSetup } from '../return_to';
import { RETURN_TO_THE_DUNWICH_LEGACY_SET_SWAPS } from '../return_to_the_dunwich_legacy/encounter_sets';
import {
  ENGINE_CARS,
  ESSEX_COUNTY_EXPRESS_CODES,
  TRAIN_CARS,
} from '../the_essex_county_express/cards';
import { theEssexCountyExpress } from '../the_essex_county_express/scenario';
import {
  RETURN_TO_ENGINE_CARS,
  RETURN_TO_THE_ESSEX_COUNTY_EXPRESS_CODES,
  RETURN_TO_THE_ESSEX_COUNTY_EXPRESS_SET,
} from './cards';

const core = ESSEX_COUNTY_EXPRESS_CODES;
const codes = RETURN_TO_THE_ESSEX_COUNTY_EXPRESS_CODES;

/** One of The Essex County Express' setup steps as the Return to scenario card changes it. */
function returnToStep(step: SetupStep): SetupStep[] {
  switch (step.kind) {
    case 'addMap':
      // "Include the 2 new Train Car locations … for a total of 10 possible cards", and the new
      // Engine Car "for a total of 4 possible cards".
      return [
        {
          ...step,
          locations: step.locations.map((location) =>
            location.code === ENGINE_CARS[0]
              ? { ...location, versions: RETURN_TO_ENGINE_CARS.slice(1) }
              : location,
          ),
          ...(step.atRandom && {
            atRandom: {
              ...step.atRandom,
              codes: [...TRAIN_CARS, codes.freightCar, codes.baggageCar],
            },
          }),
        },
      ];
    case 'setAside':
      return [{ ...step, codes: [...step.codes, codes.theConductor, codes.engineer] }];
    default:
      return [step];
  }
}

/**
 * Return to The Essex County Express (Return to The Dunwich Legacy, 2018): The Essex County
 * Express with the Return to box's exceptions, as its scenario card lists them. Agenda 0 (Where
 * There's Smoke) and agenda 1 (v. II) take the original agenda 1's place; the six Train Cars come
 * from ten, the new Freight Car and Baggage Car among them, and the Engine Car from four. The
 * Conductor (agenda 0's reverse side) and the Engineer are set aside. Beyond the Threshold, Erratic
 * Fear and Resurgent Evils replace The Beyond, Striking Fear and Ancient Evils, and the scenario's
 * own set joins them. Chaos bag, reference card, acts and resolutions are The Essex County
 * Express'.
 */
export const returnToTheEssexCountyExpress: ScenarioDefinition = {
  ...theEssexCountyExpress,
  id: scenarioId('return-to-the-essex-county-express'),
  agendaDeck: theEssexCountyExpress.agendaDeck.flatMap((agenda) =>
    agenda === core.aTearInReality ? [codes.whereTheresSmoke, codes.aTearInRealityV2] : [agenda],
  ),
  setup: returnToSetup(theEssexCountyExpress.setup, {
    setSwaps: RETURN_TO_THE_DUNWICH_LEGACY_SET_SWAPS,
    addedSets: [RETURN_TO_THE_ESSEX_COUNTY_EXPRESS_SET],
    change: returnToStep,
  }),
};
