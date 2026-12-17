import { scenarioId, type ScenarioDefinition, type SetupStep } from '@arkham/engine';
import { GATHERING_SETS } from '../the_gathering/cards';
import { MIDNIGHT_MASKS_CODES } from '../the_midnight_masks/cards';
import { midnightMasksResolutions } from '../the_midnight_masks/resolutions';
import { theMidnightMasks } from '../the_midnight_masks/scenario';
import { RETURN_TO_THE_MIDNIGHT_MASKS_CODES, RETURN_TO_THE_MIDNIGHT_MASKS_SETS } from './cards';

const codes = RETURN_TO_THE_MIDNIGHT_MASKS_CODES;
const core = MIDNIGHT_MASKS_CODES;
const sets = RETURN_TO_THE_MIDNIGHT_MASKS_SETS;

/** The eight unique Cultists the Cultist deck is shuffled from: the Core Set's five and the Return Cult. */
const cultistDeck = [
  core.wolfManDrew,
  core.hermanCollins,
  core.peterWarren,
  core.victoriaDevereux,
  core.ruthTurner,
  codes.jeremiahPierce,
  codes.billyCooper,
  codes.almaHill,
];

/** The Core Set's Easttown, Northside, Rivertown and Miskatonic University, each against its Return to version. */
const locationVersions = new Map([
  [core.easttown, codes.easttown],
  [core.northside, codes.northside],
  [core.rivertown, codes.rivertown],
  [core.miskatonicUniversity, codes.miskatonicUniversity],
]);

/**
 * `steps` with `change` applied to each placing step, inside the branches of `when` and
 * `oneAtRandom` steps too, so a step the Core Set setup nests (the Acolytes for 2 or more players)
 * changes like a top-level one.
 */
function mapSteps(
  steps: readonly SetupStep[],
  change: (step: SetupStep) => SetupStep[],
): SetupStep[] {
  return steps.flatMap((step): SetupStep[] => {
    if (step.kind === 'when')
      return [
        {
          ...step,
          then: mapSteps(step.then, change),
          ...(step.otherwise && { otherwise: mapSteps(step.otherwise, change) }),
        },
      ];
    if (step.kind === 'oneAtRandom')
      return [{ ...step, options: step.options.map((option) => mapSteps(option, change)) }];
    return change(step);
  });
}

/** One of The Midnight Masks' setup steps as the Return to box changes it. */
function returnToStep(step: SetupStep): SetupStep[] {
  switch (step.kind) {
    case 'addMap':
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
    case 'spawn':
      // "Search for any 1-health Cultist enemy" instead of an Acolyte: the Devourer's Cult's
      // Disciple is the deck's one. Its forced "after you spawn" ability triggers during setup as
      // the Acolyte's does, and with no clues yet its only choice is 1 doom: the Acolyte's tokens.
      return step.code === core.acolyte ? [{ ...step, code: codes.discipleOfTheDevourer }] : [step];
    case 'scenarioDeck':
      return [{ ...step, codes: cultistDeck }];
    case 'shuffle':
      return [{ ...step, keep: 5 }];
    case 'setAside':
      // Agenda 1's reverse side is the enemy of whichever version the setup picks.
      return [
        {
          kind: 'oneAtRandom',
          options: [
            [{ kind: 'setAside', codes: [core.theMaskedHunter] }],
            [
              { kind: 'replaceDeckCard', code: core.predatorOrPrey, with: codes.predatorOrPrey },
              { kind: 'setAside', codes: [codes.narogath] },
            ],
          ],
        },
      ];
    case 'buildEncounterDeck':
      return [
        {
          kind: 'buildEncounterDeck',
          sets: [
            sets.theMidnightMasks,
            sets.returnToTheMidnightMasks,
            GATHERING_SETS.chillingCold,
            sets.nightgaunts,
            sets.theDevourersCult,
            sets.lockedDoors,
          ],
          // Each agenda 1's reverse side is set aside or left out with its agenda, never shuffled in.
          exclude: [core.theMaskedHunter, codes.narogath],
        },
      ];
    default:
      return [step];
  }
}

/**
 * The Midnight Masks' resolutions counting the eight Cultists and the enemy behind either version
 * of agenda 1; R1 at either agenda 1 records The Masked Hunter, as the Core Set resolution prints.
 */
export const returnToTheMidnightMasksResolutions = midnightMasksResolutions({
  cultistDeck,
  hunters: [core.theMaskedHunter, codes.narogath],
  agendaOnes: [core.predatorOrPrey, codes.predatorOrPrey],
});

/**
 * Return to the Midnight Masks (Return to the Night of the Zealot, 2017): The Midnight Masks with
 * the Return to box's exceptions, as its scenario card lists them. Agenda 1 is the Core Set's or
 * the new Predator or Prey? at random, with The Masked Hunter or Narôgath set aside behind it;
 * Easttown, Northside, Rivertown and Miskatonic University are each the Core Set's or the new
 * version at random; the Cultist deck adds the Return Cult's three and keeps 5 of the 8 at random;
 * the Devourer's Cult replaces the Dark Cult, so the setup spawns a Disciple of the Devourer where
 * the Core Set's spawns an Acolyte ("any 1-health Cultist enemy"). Chaos bags, reference card and agenda 2 and act are The Midnight
 * Masks'; the resolutions count the new Cultists and Narôgath too.
 */
export const returnToTheMidnightMasks: ScenarioDefinition = {
  ...theMidnightMasks,
  id: scenarioId('return-to-the-midnight-masks'),
  setup: mapSteps(theMidnightMasks.setup, returnToStep),
  resolutions: returnToTheMidnightMasksResolutions,
};
