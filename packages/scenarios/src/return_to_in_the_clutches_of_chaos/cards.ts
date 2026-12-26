import {
  cardCode,
  cardDbWith,
  encounterSetCode,
  resignAction,
  type CardCode,
  type CardDb,
  type CardStats,
} from '@arkham/engine';
import { scenarioCard } from '../card_builders';
import {
  CLUTCHES_OF_CHAOS_CODES,
  clutchesOfChaosCards,
  neighbourhood,
} from '../in_the_clutches_of_chaos/cards';
import { returnToTheCircleUndoneEncounterCardDefs } from '../return_to_the_circle_undone/encounter_sets';

/** The encounter set of Return to In the Clutches of Chaos's own cards. */
const RETURN_TO_IN_THE_CLUTCHES_OF_CHAOS_SET = encounterSetCode(
  'return_to_in_the_clutches_of_chaos',
);

/** ArkhamDB card codes of Return to In the Clutches of Chaos's own cards that its definition names. */
export const RETURN_TO_IN_THE_CLUTCHES_OF_CHAOS_CODES = {
  scenarioCard: cardCode('54049'),
  frenchHill: cardCode('54050'),
  rivertown: cardCode('54051'),
  southside: cardCode('54052'),
  uptown: cardCode('54053'),
  southChurch: cardCode('54054'),
  merchantDistrict: cardCode('54055'),
} as const;

const codes = RETURN_TO_IN_THE_CLUTCHES_OF_CHAOS_CODES;
const original = CLUTCHES_OF_CHAOS_CODES;
const set = RETURN_TO_IN_THE_CLUTCHES_OF_CHAOS_SET;
const arkham = ['Arkham'];

/**
 * Each new neighbourhood with the original whose place on the map it may take: the guide's
 * "one of the three copies" of each.
 */
export const NEW_NEIGHBOURHOODS: ReadonlyMap<CardCode, CardCode> = new Map([
  [original.frenchHill, codes.frenchHill],
  [original.rivertown, codes.rivertown],
  [original.southside, codes.southside],
  [original.uptown, codes.uptown],
  [original.southChurch, codes.southChurch],
  [original.merchantDistrict, codes.merchantDistrict],
]);

/**
 * Return to In the Clutches of Chaos's own cards as printed, entered by hand from ArkhamDB. The
 * third copy of each neighbourhood prints the same name and symbols as the other two; its action
 * that moves breaches to the current act is played by hand like theirs, only South Church's
 * Resign is in the data. The scenario card only changes setup, so it never enters play.
 */
export const returnToInTheClutchesOfChaosCardDefs: readonly CardStats[] = [
  scenarioCard({
    code: codes.scenarioCard,
    name: 'Return to In the Clutches of Chaos',
    set,
    abilities: [],
  }),
  neighbourhood(codes.frenchHill, 'French Hill', 2, 't', ['circle', 'square', 'star'], arkham, set),
  neighbourhood(
    codes.rivertown,
    'Rivertown',
    2,
    'circle',
    ['square', 'triangle', 't'],
    arkham,
    set,
  ),
  neighbourhood(
    codes.southside,
    'Southside',
    3,
    'square',
    ['circle', 'triangle', 'plus', 't', 'diamond'],
    [...arkham, 'Central'],
    set,
  ),
  neighbourhood(codes.uptown, 'Uptown', 2, 'plus', ['square', 'triangle', 'moon'], arkham, set),
  {
    ...neighbourhood(codes.southChurch, 'South Church', 3, 'diamond', ['square'], arkham, set),
    actions: [resignAction()],
  },
  neighbourhood(
    codes.merchantDistrict,
    'Merchant District',
    4,
    'triangle',
    ['circle', 'square', 'plus'],
    arkham,
    set,
  ),
];

/**
 * Card data for Return to In the Clutches of Chaos: In the Clutches of Chaos's cards, the shared
 * Return to sets and its own cards. Put it in the `EngineContext` to play it.
 */
export const returnToInTheClutchesOfChaosCards: CardDb = cardDbWith(clutchesOfChaosCards, [
  ...returnToTheCircleUndoneEncounterCardDefs,
  ...returnToInTheClutchesOfChaosCardDefs,
]);
