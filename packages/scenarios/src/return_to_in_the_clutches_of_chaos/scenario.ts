import { scenarioId, type ScenarioDefinition, type SetupStep } from '@arkham/engine';
import { inTheClutchesOfChaos } from '../in_the_clutches_of_chaos/scenario';
import { returnToSetup } from '../return_to';
import { RETURN_TO_THE_CIRCLE_UNDONE_SET_SWAPS } from '../return_to_the_circle_undone/encounter_sets';
import { NEW_NEIGHBOURHOODS } from './cards';

/** One of In the Clutches of Chaos's setup steps as the Return to scenario card changes it. */
function returnToStep(step: SetupStep): SetupStep[] {
  switch (step.kind) {
    case 'addMap':
      // "Choose at random one of the three copies of each … Remove the chosen locations from the
      // game. Use the rest throughout setup, as normal": the original setup then picks one of the
      // two left, so each copy comes into play with the same chance as picking one of three.
      return [
        {
          ...step,
          locations: step.locations.map((location) => {
            const added = NEW_NEIGHBOURHOODS.get(location.code);
            return added === undefined
              ? location
              : { ...location, versions: [...(location.versions ?? []), added] };
          }),
        },
      ];
    default:
      return [step];
  }
}

/**
 * Return to In the Clutches of Chaos (Return to The Circle Undone, 2021): In the Clutches of
 * Chaos with the Return to box's exceptions, as its scenario card lists them. Each of six
 * neighbourhoods comes in one of three copies, picked at random, and the new sets replace the City
 * of Sins and Witchcraft in Anette's version. Chaos bag, acts, agendas, breaches and resolutions
 * are In the Clutches of Chaos's.
 */
export const returnToInTheClutchesOfChaos: ScenarioDefinition = {
  ...inTheClutchesOfChaos,
  id: scenarioId('return-to-in-the-clutches-of-chaos'),
  setup: returnToSetup(inTheClutchesOfChaos.setup, {
    setSwaps: RETURN_TO_THE_CIRCLE_UNDONE_SET_SWAPS,
    change: returnToStep,
  }),
};
