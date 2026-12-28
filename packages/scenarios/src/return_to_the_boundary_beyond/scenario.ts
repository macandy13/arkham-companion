import { setAsideHarbinger } from '../the_forgotten_age/harbinger';
import { scenarioId, type ScenarioDefinition, type SetupStep } from '@arkham/engine';
import { returnToSetup } from '../return_to';
import { RETURN_TO_THE_DOOM_OF_EZTLI_CODES } from '../return_to_the_doom_of_eztli/cards';
import { returnToSets } from '../return_to_the_forgotten_age/encounter_sets';
import { BOUNDARY_BEYOND_CODES } from '../the_boundary_beyond/cards';
import { theBoundaryBeyond } from '../the_boundary_beyond/scenario';
import { RETURN_TO_THE_BOUNDARY_BEYOND_CODES } from './cards';

const original = BOUNDARY_BEYOND_CODES;
const codes = RETURN_TO_THE_BOUNDARY_BEYOND_CODES;

/** Each original Present-Day location against the new one of its name, by original code. */
const locationVersions = new Map([
  [original.templeRuins, codes.templeRuins],
  [original.metropolitanCathedral, codes.metropolitanCathedral],
  [original.chapultepecPark, codes.chapultepecPark],
  [original.zocalo, codes.zocalo],
  [original.xochimilco, codes.xochimilco],
  [original.coyoacan, codes.coyoacan],
]);

/** The treacheries the original exploration deck takes besides its twelve Ancient locations. */
const explorationTreacheries = new Set([
  original.windowToAnotherTime,
  original.timelineDestabilization,
  original.aTearInTime,
  original.lostInTime,
]);

/** One of The Boundary Beyond's setup steps as the Return to scenario card changes it. */
function returnToStep(step: SetupStep): SetupStep[] {
  switch (step.kind) {
    case 'addMap':
      // "Remove 1 of the 2 copies of each of these locations from the game at random": a version
      // the setup doesn't pick is in no zone, and the steps naming the original (everyone in the
      // Zócalo) name the picked one.
      return [
        {
          ...step,
          locations: step.locations.map((location) => {
            const version = locationVersions.get(location.code);
            return version === undefined
              ? location
              : { ...location, versions: [...(location.versions ?? []), version] };
          }),
        },
      ];
    case 'scenarioDeck':
      // "Use only the 12 single-sided Ancient locations. Do not include any of the other encounter
      // cards": all copies of Window to Another Time and Timeline Destabilization stay in the
      // encounter deck with their set, and A Tear in Time and Lost in Time leave with Temporal
      // Flux, which the Temporal Hunters replace.
      return [{ ...step, codes: step.codes.filter((code) => !explorationTreacheries.has(code)) }];
    case 'setAside':
      return [step, ...setAsideHarbinger(RETURN_TO_THE_DOOM_OF_EZTLI_CODES.harbingerOfValusia)];
    case 'buildEncounterDeck':
      return [{ ...step, sets: returnToSets(step.sets) }];
    default:
      return [step];
  }
}

/**
 * Return to The Boundary Beyond (Return to The Forgotten Age, 2020): The Boundary Beyond with the
 * Return to box's exceptions, as its scenario card lists them. Each of the six Present-Day
 * locations is the original or the new one of its name, picked at random; the exploration deck is
 * the twelve Ancient locations only; the new Harbinger of Valusia waits set aside for agenda 1's
 * reverse side, which the players play by hand; the Temporal Hunters, Venomous Hate and the Cult of
 * Pnakotus replace Temporal Flux, Yig's Venom and the Dark Cult. The scenario card only changes the
 * setup. Chaos bags, reference card, agendas, acts and resolutions are The Boundary Beyond's.
 */
export const returnToTheBoundaryBeyond: ScenarioDefinition = {
  ...theBoundaryBeyond,
  id: scenarioId('return-to-the-boundary-beyond'),
  setup: returnToSetup(theBoundaryBeyond.setup, returnToStep),
};
