import {
  cardCode,
  cardDbWith,
  cardStats,
  type CardCode,
  fixed,
  placeDoomOnSelf,
  whenEntersPlay,
  type CardDb,
  type CardStats,
} from '@arkham/engine';
import { scenarioCard, setBuilders, spawn } from '../card_builders';
import {
  DEATHS_DOORSTEP_CODES,
  deathsDoorstepCards,
  hiddenAgendasBack,
  MANOR_ROOMS,
  REALM_OF_DEATH_SHUFFLED_IN,
} from '../at_deaths_doorstep/cards';
import {
  RETURN_TO_THE_CIRCLE_UNDONE_CODES,
  RETURN_TO_THE_CIRCLE_UNDONE_SETS,
  returnToTheCircleUndoneEncounterCardDefs,
} from '../return_to_the_circle_undone/encounter_sets';

/** ArkhamDB card codes of Return to At Death's Doorstep's own cards that its definition names. */
export const RETURN_TO_DEATHS_DOORSTEP_CODES = {
  scenarioCard: cardCode('54024'),
  senatorNathanielRhodes: cardCode('54025'),
  dmitriKonstantinov: cardCode('54026'),
  wineCellar: cardCode('54027'),
} as const;

const codes = RETURN_TO_DEATHS_DOORSTEP_CODES;
const core = DEATHS_DOORSTEP_CODES;
const shared = RETURN_TO_THE_CIRCLE_UNDONE_CODES;

/**
 * The Realm of Death's cards the original sets aside for act 1's back, each with the Unstable
 * Realm's card that waits instead ("Set the Unstable Realm encounter set aside … instead of the
 * Realm of Death encounter set"): both sets hold two cards of two copies each.
 */
export const UNSTABLE_REALM_FOR: ReadonlyMap<CardCode, CardCode> = new Map([
  [core.realmOfTorment, shared.unstableEnergies],
  [core.shapesInTheMist, shared.fromTheOtherSide],
]);

/**
 * Hidden Agendas with Return to's act 1 back: the Wine Cellar swaps for its Spectral version with
 * the other rooms, and the Unstable Realm, set aside instead of the Realm of Death, is shuffled in.
 */
const hiddenAgendasWithWineCellar: CardStats = {
  ...cardStats(deathsDoorstepCards, core.hiddenAgendas),
  abilities: [
    hiddenAgendasBack(
      [...MANOR_ROOMS, { room: codes.wineCellar, spectral: shared.spectralWineCellar }],
      REALM_OF_DEATH_SHUFFLED_IN.map((code) => UNSTABLE_REALM_FOR.get(code) ?? code),
    ),
  ],
};
const set = RETURN_TO_THE_CIRCLE_UNDONE_SETS.returnToAtDeathsDoorstep;
const build = setBuilders(set);
const silverTwilight = ['Humanoid', 'Cultist', 'Silver Twilight'];

/**
 * Return to At Death's Doorstep's own cards as printed, entered by hand from ArkhamDB, the Wine
 * Cellar's symbols read from its picture; the Spectral Wine Cellar is the shared one. Hidden
 * Agendas comes first, with the act 1 back this box changes. The
 * scenario card waits next to the agenda deck as the reminder of its rule for The Watcher's Grasp,
 * which the players resolve by hand. Dmitri Konstantinov places his 2 doom as he enters play; his
 * spawn location ("the location with no other Silver Twilight enemies farthest from you") is no
 * instruction the engine reads, so the players pick it. The Senator's Parley, Dmitri's reaction
 * and the Wine Cellar's action are played from the cards' details: the recipe's first pass
 * (`docs/tasks/README.md`).
 */
export const returnToDeathsDoorstepCardDefs: readonly CardStats[] = [
  hiddenAgendasWithWineCellar,
  scenarioCard({
    code: codes.scenarioCard,
    name: "Return to At Death's Doorstep",
    set,
    abilities: [],
  }),
  build.enemy({
    code: codes.senatorNathanielRhodes,
    name: 'Senator Nathaniel Rhodes',
    traits: silverTwilight,
    unique: true,
    fight: 1,
    evade: 1,
    health: fixed(2),
    damage: 0,
    horror: 1,
    keywords: [{ name: 'aloof' }],
  }),
  build.enemy({
    code: codes.dmitriKonstantinov,
    name: 'Dmitri Konstantinov',
    traits: silverTwilight,
    unique: true,
    fight: 4,
    evade: 2,
    health: fixed(3),
    damage: 1,
    horror: 0,
    keywords: [spawn('The location with no other Silver Twilight enemies farthest from you')],
    abilities: [whenEntersPlay(placeDoomOnSelf(2))],
  }),
  build.location({
    code: codes.wineCellar,
    name: 'Wine Cellar',
    traits: [],
    shroud: 5,
    cluesPerInvestigator: 1,
    symbol: 'hourglass',
    connectsTo: ['t'],
  }),
];

/**
 * Card data for Return to At Death's Doorstep: At Death's Doorstep's cards, the shared Return to
 * sets and its own cards. Put it in the `EngineContext` to play it.
 */
export const returnToDeathsDoorstepCards: CardDb = cardDbWith(deathsDoorstepCards, [
  ...returnToTheCircleUndoneEncounterCardDefs,
  ...returnToDeathsDoorstepCardDefs,
]);
