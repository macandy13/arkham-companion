import {
  cardCode,
  cardDbWith,
  encounterSetCode,
  fixed,
  rememberThat,
  discardEachNonWeakness,
  drawHandUpTo,
  skillTest,
  type CardDb,
  type CardStats,
} from '@arkham/engine';
import { setBuilders, spawn } from '../card_builders';
import {
  CITY_OF_ARCHIVES_CODES,
  CITY_OF_ARCHIVES_TASKS,
  HALLS_OF_PNAKOTUS_MOVE,
  SET_ASIDE_LOCATION_CELLS,
  advancesOnceThreeAreTrue,
  cardCell,
  cityOfArchivesCardDefs,
  cityOfArchivesCards,
  exploringPnakotus,
  huntsOnceRemembered,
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

/**
 * Translation keys of the two tasks Unrestricted Access adds to act 2's list, as the table
 * remembers them (`rememberThat`): Cyclopean Vaults' and the Alien Conservatory's.
 */
export const RETURN_TO_THE_CITY_OF_ARCHIVES_TASKS = {
  readAboutEarth: 'scenario.theCityOfArchives.tasks.readAboutEarth',
  sawAFamiliarSpecimen: 'scenario.theCityOfArchives.tasks.sawAFamiliarSpecimen',
} as const;

const original = CITY_OF_ARCHIVES_CODES;
const tasks = RETURN_TO_THE_CITY_OF_ARCHIVES_TASKS;
const codes = RETURN_TO_THE_CITY_OF_ARCHIVES_CODES;
const build = setBuilders(RETURN_TO_THE_CITY_OF_ARCHIVES_SET);
const vaultsKey = 'scenario.theCityOfArchives.cyclopeanVaults';
const pnakotus = ['Ancient', 'Pnakotus'];

/**
 * Where act 1b puts each set-aside location into play: The City of Archives' cells, and our own
 * for the two new locations, which the guide doesn't place. Cyclopean Vaults and the Alien
 * Conservatory connect to each other and to the Southern Corridors, so they go below and right of
 * it.
 */
const RETURN_TO_SET_ASIDE_LOCATION_CELLS = {
  ...SET_ASIDE_LOCATION_CELLS,
  [codes.cyclopeanVaults]: cardCell(1, 4),
  [codes.alienConservatory]: cardCell(2, 3),
} as const;

/**
 * The set's cards as printed, entered by hand from ArkhamDB, the connection symbols read from the
 * card pictures (both sides print the same). The Southern Corridors' printed "connected to Halls of
 * Pnakotus (Eastern Corridors) and Halls of Pnakotus (Western Corridors), and vice versa" is
 * connections to their symbols, and the "vice versa" theirs back to its plus (`returnToCorridors`).
 * Cyclopean Vaults' second and third action are offered whatever the investigator holds: their "If
 * you have no cards" and "fewer than 5 cards in your hand" are the players' to check, as the game
 * holds no hands. The scenario card only changes the setup and stays out of play.
 */
const returnToTheCityOfArchivesOwnCardDefs: readonly CardStats[] = [
  build.act({
    code: codes.unrestrictedAccess,
    name: 'Unrestricted Access',
    stage: 2,
    abilities: advancesOnceThreeAreTrue([
      ...Object.values(CITY_OF_ARCHIVES_TASKS),
      ...Object.values(tasks),
    ]),
  }),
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
    actions: [HALLS_OF_PNAKOTUS_MOVE],
  },
  {
    ...build.location({
      code: codes.cyclopeanVaults,
      name: 'Cyclopean Vaults',
      traits: pnakotus,
      shroud: 5,
      cluesPerInvestigator: 1,
      victory: 1,
      symbol: 'hourglass',
      connectsTo: ['plus', 'heart'],
    }),
    actions: [
      { label: `${vaultsKey}.discard`, effects: [discardEachNonWeakness()] },
      { label: `${vaultsKey}.readAboutEarth`, effects: [rememberThat(tasks.readAboutEarth)] },
      { label: `${vaultsKey}.draw`, actions: 2, effects: [drawHandUpTo(5)] },
    ],
  },
  {
    ...build.location({
      code: codes.alienConservatory,
      name: 'Alien Conservatory',
      traits: pnakotus,
      shroud: 2,
      cluesPerInvestigator: 1,
      symbol: 'heart',
      connectsTo: ['plus', 'hourglass'],
    }),
    modifiers: [{ value: 'handSize', of: 'investigatorsHere', by: -2 }],
    actions: [
      {
        effects: [
          skillTest('willpower', 1, {
            onPass: [
              skillTest('agility', 2, {
                onPass: [
                  skillTest('intellect', 3, {
                    onPass: [rememberThat(tasks.sawAFamiliarSpecimen)],
                  }),
                ],
              }),
            ],
          }),
        ],
      },
    ],
  },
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
    keywordGrants: huntsOnceRemembered(tasks.readAboutEarth, tasks.sawAFamiliarSpecimen),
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
