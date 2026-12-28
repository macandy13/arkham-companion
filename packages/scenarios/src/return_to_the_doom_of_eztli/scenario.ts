import { scenarioId, type CardCode, type ScenarioDefinition, type SetupStep } from '@arkham/engine';
import { returnToSetup } from '../return_to';
import { returnToSets } from '../return_to_the_forgotten_age/encounter_sets';
import { FORGOTTEN_AGE_CODES } from '../the_forgotten_age/encounter_sets';
import { DOOM_OF_EZTLI_CODES } from '../the_doom_of_eztli/cards';
import { theDoomOfEztli } from '../the_doom_of_eztli/scenario';
import { RETURN_TO_THE_DOOM_OF_EZTLI_CODES } from './cards';

const original = DOOM_OF_EZTLI_CODES;
const codes = RETURN_TO_THE_DOOM_OF_EZTLI_CODES;

/** The original cards the Return to set replaces with its new versions, by original code. */
const replacements = new Map([
  [original.entryway, codes.entryway],
  [original.chamberOfTime, codes.chamberOfTime],
  [original.harbingerOfValusia, codes.harbingerOfValusia],
]);

/**
 * "If the Harbinger of Valusia would enter play during this scenario, use this version instead of
 * the original one" (Return to The Boundary Beyond, Return to Heart of the Elders Part 2): `step`
 * with the new Harbinger (The Sleeper Returns) wherever it sets aside the original or places tokens
 * on it (`setAsideHarbinger`).
 */
export function withTheNewHarbinger(step: SetupStep): SetupStep {
  const swap = (code: CardCode): CardCode =>
    code === original.harbingerOfValusia ? codes.harbingerOfValusia : code;
  switch (step.kind) {
    case 'setAside':
      return { ...step, codes: step.codes.map(swap) };
    case 'placeTokens':
      return { ...step, target: swap(step.target) };
    default:
      return step;
  }
}

/** The three set-aside Pit Vipers of the Serpents set, which Snake Pit spawns. */
const pitVipers = [
  FORGOTTEN_AGE_CODES.pitViper,
  FORGOTTEN_AGE_CODES.pitViper,
  FORGOTTEN_AGE_CODES.pitViper,
];

/**
 * One of The Doom of Eztli's setup steps as the Return to scenario card changes it. Return to Turn
 * Back Time's scenario card makes the same changes to Turn Back Time's steps, which reuse The Doom
 * of Eztli's ruins.
 */
export function returnToTheDoomOfEztliStep(step: SetupStep): SetupStep[] {
  switch (step.kind) {
    case 'addMap':
      return [
        {
          ...step,
          locations: step.locations.map((location) => ({
            ...location,
            code: replacements.get(location.code) ?? location.code,
          })),
        },
      ];
    case 'moveInvestigators':
      return [
        typeof step.to === 'string' ? { ...step, to: replacements.get(step.to) ?? step.to } : step,
      ];
    case 'scenarioDeck':
      // "Use only Sealed Passage, Mosaic Chamber, Tomb of the Ancients, Throne Room, Snake Pit,
      // Ancient Hall, and Grand Chamber. Do not include any of the other encounter cards", so the
      // treacheries the original deck took stay in the encounter deck, and Burial Pit,
      // Underground Ruins and Secret Passage, which leave the game, are in no zone.
      return [
        {
          ...step,
          codes: [
            codes.sealedPassage,
            codes.mosaicChamber,
            codes.tombOfTheAncients,
            codes.throneRoom,
            codes.snakePit,
            codes.ancientHall,
            codes.grandChamber,
          ],
        },
      ];
    case 'setAside':
      return [
        {
          ...step,
          codes: [...step.codes.map((code) => replacements.get(code) ?? code), ...pitVipers],
        },
      ];
    case 'buildEncounterDeck':
      // The original Harbinger is in the Doom of Eztli's set the deck takes; the new one waits set aside.
      return [
        {
          ...step,
          sets: returnToSets(step.sets),
          exclude: [...(step.exclude ?? []), original.harbingerOfValusia],
        },
      ];
    default:
      return [step];
  }
}

/**
 * Return to The Doom of Eztli (Return to The Forgotten Age, 2020): The Doom of Eztli with the
 * Return to box's exceptions, as its scenario card lists them. The new Entryway, Ancient Hall,
 * Grand Chamber, Chamber of Time and Harbinger of Valusia replace the original ones; Burial Pit,
 * Underground Ruins and Secret Passage leave the game. The exploration deck is the set's seven
 * [[Ancient]] locations, without treacheries, so the treacheries the original deck took stay in the
 * encounter deck. The 3 Pit Vipers wait set aside for Snake Pit. Venomous Hate and the Temporal
 * Hunters replace Yig's Venom and Temporal Flux. The scenario card waits next to the agenda deck
 * (the card asks to be attached to the reference card, which the board has no place on) and
 * shuffles the top encounter card into the exploration deck after each successful exploration.
 * Chaos bags, reference card, agendas, acts and resolutions are The Doom of Eztli's.
 */
export const returnToTheDoomOfEztli: ScenarioDefinition = {
  ...theDoomOfEztli,
  id: scenarioId('return-to-the-doom-of-eztli'),
  setup: [
    ...returnToSetup(theDoomOfEztli.setup, returnToTheDoomOfEztliStep),
    { kind: 'nextToDeck', code: codes.scenarioCard, deck: 'agenda' },
  ],
};
