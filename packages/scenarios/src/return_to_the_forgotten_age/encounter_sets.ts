import {
  cardCode,
  encounterSetCode,
  fixed,
  type CardStats,
  type EncounterSetCode,
} from '@arkham/engine';
import { setBuilders, spawn } from '../card_builders';
import { FORGOTTEN_AGE_SETS } from '../the_forgotten_age/encounter_sets';

/**
 * ArkhamDB encounter set codes of the Return to The Forgotten Age box's sets that several of its
 * scenarios gather: the Return to the Rainforest's four [[Jungle]] locations, and the Doomed
 * Expedition, the Temporal Hunters and Venomous Hate, which replace the Expedition, Temporal Flux
 * and Yig's Venom.
 */
export const RETURN_TO_THE_FORGOTTEN_AGE_SETS = {
  returnToTheRainforest: encounterSetCode('return_to_the_rainforest'),
  doomedExpedition: encounterSetCode('doomed_expedition'),
  temporalHunters: encounterSetCode('temporal_hunters'),
  venomousHate: encounterSetCode('venomous_hate'),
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
 * to scenario cards and the ArkhamCards guides list them: the Doomed Expedition for the Expedition,
 * the Temporal Hunters for Temporal Flux and Venomous Hate for Yig's Venom.
 */
const SET_SWAPS: ReadonlyMap<EncounterSetCode, EncounterSetCode> = new Map([
  [FORGOTTEN_AGE_SETS.expedition, RETURN_TO_THE_FORGOTTEN_AGE_SETS.doomedExpedition],
  [FORGOTTEN_AGE_SETS.flux, RETURN_TO_THE_FORGOTTEN_AGE_SETS.temporalHunters],
  [FORGOTTEN_AGE_SETS.venom, RETURN_TO_THE_FORGOTTEN_AGE_SETS.venomousHate],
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
 * Circuitous Trail). Their "check your supplies" abilities are played from the cards' details, the
 * treacheries are marked `byHand` (`docs/tasks/README.md`, the recipe's first pass), and so are the
 * enemies' forced abilities: Tindalos Alpha shuffling an asset away and being discarded, Vengeful
 * Serpent drawing its copies from the victory display, Serpent Guardian's +2 shroud and its hunter
 * once Yig's Fury has 3 vengeance points in the display.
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
  build.treachery({
    code: '53076',
    name: 'Merging Timelines',
    set: sets.temporalHunters,
    traits: ['Hex'],
    quantity: 3,
    byHand: true,
  }),
  build.enemy({
    code: '53077',
    name: 'Tindalos Alpha',
    set: sets.temporalHunters,
    traits: ['Monster', 'Extradimensional', 'Tindalos'],
    fight: 4,
    evade: 4,
    health: fixed(3),
    damage: 1,
    horror: 1,
    quantity: 2,
    keywords: [{ name: 'alert' }, { name: 'retaliate' }],
  }),
  build.enemy({
    code: '53078',
    name: 'Vengeful Serpent',
    set: sets.venomousHate,
    traits: ['Humanoid', 'Monster', 'Serpent'],
    fight: 2,
    evade: 2,
    health: fixed(2),
    damage: 1,
    horror: 1,
    // Vengeance 0 sends a defeated copy to the victory display without adding to Yig's Fury.
    vengeance: 0,
    quantity: 3,
    keywords: [{ name: 'hunter' }],
  }),
  build.enemy({
    code: '53079',
    name: 'Serpent Guardian',
    set: sets.venomousHate,
    traits: ['Construct', 'Serpent'],
    fight: 4,
    evade: 1,
    health: fixed(5),
    damage: 2,
    horror: 0,
    keywords: [spawn('Nearest location with at least 1 clue'), { name: 'aloof' }],
  }),
  build.treachery({
    code: '53080',
    name: 'Wrath of Yig',
    set: sets.venomousHate,
    traits: ['Power'],
    quantity: 1,
    byHand: true,
  }),
];
