import {
  cardCode,
  cardDbWith,
  encounterSetCode,
  fixed,
  type CardDb,
  type CardStats,
} from '@arkham/engine';
import { setBuilders, spawn } from '../card_builders';
import {
  CITY_OF_ARCHIVES_CODES,
  SET_ASIDE_LOCATION_CELLS,
  cardCell,
  cityOfArchivesCardDefs,
  cityOfArchivesCards,
  exploringPnakotus,
} from '../the_city_of_archives/cards';
import { returnToTheForgottenAgeEncounterCardDefs } from '../return_to_the_forgotten_age/encounter_sets';

/** ArkhamDB encounter set code of Return to The City of Archives' own set. */
export const RETURN_TO_THE_CITY_OF_ARCHIVES_SET = encounterSetCode(
  'return_to_the_city_of_archives',
);

/** ArkhamDB card codes of Return to The City of Archives' own cards. */
export const RETURN_TO_THE_CITY_OF_ARCHIVES_CODES = {
  unrestrictedAccess: cardCode('53054'),
  southernCorridors: cardCode('53055'),
  cyclopeanVaults: cardCode('53056'),
  alienConservatory: cardCode('53057'),
  captiveSubjects: cardCode('53058'),
} as const;

const original = CITY_OF_ARCHIVES_CODES;
const codes = RETURN_TO_THE_CITY_OF_ARCHIVES_CODES;
const build = setBuilders(RETURN_TO_THE_CITY_OF_ARCHIVES_SET);
const pnakotus = ['Ancient', 'Pnakotus'];

/**
 * Where act 1b puts each set-aside location into play. The guide's layout puts the Southern
 * Corridors in the cell The City of Archives leaves for the Towers of Pnakotus, between the Western
 * and Eastern Corridors, so the Towers move above the Western Corridors, the only location they
 * connect to. Cyclopean Vaults and the Alien Conservatory, which connect to each other and to the
 * Southern Corridors, go below it side by side.
 */
const RETURN_TO_SET_ASIDE_LOCATION_CELLS = {
  ...SET_ASIDE_LOCATION_CELLS,
  [original.towersOfPnakotus]: cardCell(0, 1),
  [codes.cyclopeanVaults]: cardCell(1, 3),
  [codes.alienConservatory]: cardCell(2, 3),
} as const;

/**
 * The set's cards as printed, entered by hand from ArkhamDB, the connection symbols read from the
 * card pictures (both sides print the same). The Southern Corridors' printed "connected to Halls of
 * Pnakotus (Eastern Corridors) and Halls of Pnakotus (Western Corridors), and vice versa" is
 * connections to their symbols, and the "vice versa" theirs back to its plus (`returnToCorridors`).
 * By hand, from the cards' details, as for The City of Archives' own locations: the Southern
 * Corridors' discard to move to another Halls of Pnakotus, Cyclopean Vaults' three actions, the
 * Alien Conservatory's hand size and its three tests (the tasks act 2 lists are remembered at the
 * table), act 2's objective, and the Captive Subjects' loss of aloof and gain of hunter once an
 * investigator "read about Earth" or "saw a familiar specimen". The scenario card only changes the
 * setup and stays out of play.
 */
const returnToTheCityOfArchivesOwnCardDefs: readonly CardStats[] = [
  build.act({ code: codes.unrestrictedAccess, name: 'Unrestricted Access', stage: 2 }),
  {
    ...build.location({
      code: codes.southernCorridors,
      name: 'Halls of Pnakotus',
      traits: pnakotus,
      shroud: 3,
      cluesPerInvestigator: 0,
      symbol: 'plus',
      connectsTo: ['square', 'diamond', 'heart', 'hourglass'],
    }),
    clues: fixed(1),
  },
  build.location({
    code: codes.cyclopeanVaults,
    name: 'Cyclopean Vaults',
    traits: pnakotus,
    shroud: 5,
    cluesPerInvestigator: 1,
    victory: 1,
    symbol: 'hourglass',
    connectsTo: ['plus', 'heart'],
  }),
  build.location({
    code: codes.alienConservatory,
    name: 'Alien Conservatory',
    traits: pnakotus,
    shroud: 2,
    cluesPerInvestigator: 1,
    symbol: 'heart',
    connectsTo: ['plus', 'hourglass'],
  }),
  build.enemy({
    code: codes.captiveSubjects,
    name: 'Captive Subjects',
    traits: ['Monster'],
    quantity: 2,
    fight: 2,
    evade: 4,
    health: fixed(5),
    damage: 0,
    horror: 2,
    keywords: [spawn('Alien Conservatory'), { name: 'aloof' }, { name: 'retaliate' }],
  }),
];

/**
 * The Eastern and Western Corridors as Return to The City of Archives plays them: connected to the
 * Southern Corridors too, the "and vice versa" of its printed text.
 */
const returnToCorridors: readonly CardStats[] = cityOfArchivesCardDefs
  .filter(({ code }) => code === original.easternCorridors || code === original.westernCorridors)
  .map((card) => ({ ...card, connectsTo: [...(card.connectsTo ?? []), 'plus'] }));

/** The set's own cards, for the ArkhamDB check. */
export { returnToTheCityOfArchivesOwnCardDefs as returnToTheCityOfArchivesCardDefs };

/**
 * Card data for Return to The City of Archives: The City of Archives' cards with its act 1 putting
 * the two new locations into play too and its corridors connecting to the Southern Corridors, the
 * shared Return to sets and the set's own cards. Put it in the `EngineContext` to play it.
 */
export const returnToTheCityOfArchivesCards: CardDb = cardDbWith(cityOfArchivesCards, [
  ...returnToTheForgottenAgeEncounterCardDefs,
  ...returnToTheCityOfArchivesOwnCardDefs,
  exploringPnakotus(RETURN_TO_SET_ASIDE_LOCATION_CELLS),
  ...returnToCorridors,
]);
