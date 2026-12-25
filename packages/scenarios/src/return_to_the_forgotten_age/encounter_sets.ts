import { cardCode, encounterSetCode, type CardStats, type EncounterSetCode } from '@arkham/engine';
import { setBuilders } from '../card_builders';
import { FORGOTTEN_AGE_SETS } from '../the_forgotten_age/encounter_sets';

/**
 * ArkhamDB encounter set codes of the Return to The Forgotten Age box's sets that several of its
 * scenarios gather: the Return to the Rainforest's four [[Jungle]] locations and the Doomed
 * Expedition, which replaces the Expedition set.
 */
export const RETURN_TO_THE_FORGOTTEN_AGE_SETS = {
  returnToTheRainforest: encounterSetCode('return_to_the_rainforest'),
  doomedExpedition: encounterSetCode('doomed_expedition'),
} as const;

/** ArkhamDB card codes of the shared Return to cards that setups name. */
export const RETURN_TO_THE_FORGOTTEN_AGE_CODES = {
  riversideTemple: cardCode('53067'),
  waterfall: cardCode('53068'),
  trailOfTheDead: cardCode('53069'),
  cloudForest: cardCode('53070'),
} as const;

/**
 * The Forgotten Age's sets each Return to scenario gathers a new set for instead, as the Return
 * to scenario cards and the ArkhamCards guides list them: the Doomed Expedition for the Expedition.
 */
const SET_SWAPS: ReadonlyMap<EncounterSetCode, EncounterSetCode> = new Map([
  [FORGOTTEN_AGE_SETS.expedition, RETURN_TO_THE_FORGOTTEN_AGE_SETS.doomedExpedition],
]);

/** A base scenario's encounter sets with each one the Return to box replaces swapped for its new set. */
export function returnToSets(sets: readonly EncounterSetCode[]): EncounterSetCode[] {
  return sets.map((set) => SET_SWAPS.get(set) ?? set);
}

const sets = RETURN_TO_THE_FORGOTTEN_AGE_SETS;
const codes = RETURN_TO_THE_FORGOTTEN_AGE_CODES;
const build = setBuilders(sets.returnToTheRainforest);
const jungle = ['Jungle'];

/**
 * The shared Return to sets' cards as printed, entered by hand from ArkhamDB, the connection
 * symbols read from the card pictures: each new [[Jungle]] location has the symbol and connections
 * of the Rainforest location it pairs with in the exploration deck (Riverside Temple with Path of
 * Thorns, Waterfall with Rope Bridge, Trail of the Dead with Serpent's Haven, Cloud Forest with
 * Circuitous Trail). Their "check your supplies" abilities are played from the cards' details, and
 * both treacheries are marked `byHand` (`docs/tasks/README.md`, the recipe's first pass).
 */
export const returnToTheForgottenAgeEncounterCardDefs: readonly CardStats[] = [
  build.location({
    code: codes.riversideTemple,
    name: 'Riverside Temple',
    singleSided: true,
    traits: ['Ancient', 'Jungle'],
    shroud: 1,
    cluesPerInvestigator: 1,
    symbol: 'square',
    connectsTo: ['circle', 'diamond', 'triangle', 'tilde'],
  }),
  build.location({
    code: codes.waterfall,
    name: 'Waterfall',
    singleSided: true,
    traits: jungle,
    shroud: 4,
    cluesPerInvestigator: 1,
    symbol: 'moon',
    connectsTo: ['circle', 'diamond', 'heart', 't'],
  }),
  build.location({
    code: codes.trailOfTheDead,
    name: 'Trail of the Dead',
    singleSided: true,
    traits: jungle,
    shroud: 2,
    cluesPerInvestigator: 1,
    victory: 1,
    symbol: 'triangle',
    connectsTo: ['tilde', 'square', 'diamond', 'hourglass'],
  }),
  build.location({
    code: codes.cloudForest,
    name: 'Cloud Forest',
    singleSided: true,
    traits: jungle,
    shroud: 3,
    cluesPerInvestigator: 2,
    victory: 1,
    symbol: 'heart',
    connectsTo: ['hourglass', 'diamond', 'moon', 't'],
  }),
  build.treachery({
    code: '53074',
    name: 'Resentful Wilds',
    set: sets.doomedExpedition,
    traits: ['Hazard'],
    quantity: 2,
    vengeance: 1,
    byHand: true,
  }),
  build.treachery({
    code: '53075',
    name: 'Best-Laid Plans',
    set: sets.doomedExpedition,
    traits: ['Blunder'],
    quantity: 3,
    keywords: [{ name: 'peril' }],
    byHand: true,
  }),
];
