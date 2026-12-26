import {
  cardCode,
  cardDbWith,
  cardStats,
  encounterSetCode,
  GRID_CELLS_PER_CARD,
  perInvestigator,
  placeRandomKey,
  whenRevealed,
  type CardDb,
  type CardStats,
  type GridCell,
} from '@arkham/engine';
import { scenarioCard, setBuilders } from '../card_builders';
import {
  GREATER_GOOD_CODES,
  greaterGoodCards,
  LATER_CELLS,
  unlessInPlay,
} from '../for_the_greater_good/cards';
import { returnToTheCircleUndoneEncounterCardDefs } from '../return_to_the_circle_undone/encounter_sets';

/** The encounter set of Return to For the Greater Good's own cards. */
const RETURN_TO_FOR_THE_GREATER_GOOD_SET = encounterSetCode('return_to_for_the_greater_good');

/** ArkhamDB card codes of Return to For the Greater Good's own cards that its definition names. */
export const RETURN_TO_FOR_THE_GREATER_GOOD_CODES = {
  scenarioCard: cardCode('54042'),
  lounge: cardCode('54043'),
  relicStorage: cardCode('54044'),
  shroudedArchive: cardCode('54045'),
} as const;

const oneCard = GRID_CELLS_PER_CARD;

/**
 * Where the new locations go once the game puts them into play: the Hidden Passageway below the
 * Lodge Catacombs, beside the Vault and next to the Lounge's column it connects to, and the new
 * Sanctum Doorway above the column of the other Sanctum locations. The guide shows no layout for
 * them.
 */
export const RETURN_TO_LATER_CELLS = {
  relicStorage: { column: 2 * oneCard, row: 3 * oneCard },
  shroudedArchive: { column: 3 * oneCard, row: 0 },
} as const satisfies Record<string, GridCell>;

const codes = RETURN_TO_FOR_THE_GREATER_GOOD_CODES;
const set = RETURN_TO_FOR_THE_GREATER_GOOD_SET;
const build = setBuilders(set);

/**
 * The Lodge Catacombs as Return to For the Greater Good plays them: "Put the set-aside Inner
 * Sanctum and each of the set-aside Sanctum Doorway locations into play", which takes in the new
 * Sanctum Doorway the scenario card sets aside.
 */
const lodgeCatacombs: CardStats = (() => {
  const original = cardStats(greaterGoodCards, GREATER_GOOD_CODES.lodgeCatacombs);
  return {
    ...original,
    abilities: [
      ...(original.abilities ?? []),
      whenRevealed(unlessInPlay(codes.shroudedArchive, RETURN_TO_LATER_CELLS.shroudedArchive)),
    ],
  };
})();

/**
 * Return to For the Greater Good's own cards as printed, entered by hand from ArkhamDB, the
 * symbols read from the pictures. The new Lounge brings the Vault and the Library but not August
 * Lindquist, and its action puts the Hidden Passageway into play. Relic Storage places a random
 * key as it is revealed. By hand, from the cards' texts: the Hidden Passageway's forced test,
 * Relic Storage's connection to the Lodge Catacombs while the skull key is held, the Shrouded
 * Archive's key swap, and the scenario card's rules for the (+/-) chaos tokens, which it waits
 * next to the agenda deck to remind of.
 */
export const returnToForTheGreaterGoodCardDefs: readonly CardStats[] = [
  scenarioCard({
    code: codes.scenarioCard,
    name: 'Return to For the Greater Good',
    set,
    abilities: [],
  }),
  build.location({
    code: codes.lounge,
    name: 'Lounge',
    traits: ['Lodge'],
    shroud: 2,
    cluesPerInvestigator: 2,
    symbol: 'moon',
    connectsTo: ['circle', 'heart', 'plus', 'clover'],
    abilities: [
      whenRevealed(
        unlessInPlay(GREATER_GOOD_CODES.vault, LATER_CELLS.vault),
        unlessInPlay(GREATER_GOOD_CODES.library, LATER_CELLS.library),
      ),
    ],
    actions: [
      {
        cost: { spend: 'groupClues', amount: perInvestigator(1), at: codes.lounge },
        effects: [unlessInPlay(codes.relicStorage, RETURN_TO_LATER_CELLS.relicStorage)],
      },
    ],
  }),
  build.location({
    code: codes.relicStorage,
    name: 'Relic Storage',
    unrevealedName: 'Hidden Passageway',
    traits: ['Lodge'],
    shroud: 5,
    cluesPerInvestigator: 1,
    symbol: 'clover',
    unrevealedSymbol: 'clover',
    connectsTo: ['moon'],
    abilities: [whenRevealed(placeRandomKey())],
  }),
  build.location({
    code: codes.shroudedArchive,
    name: 'Shrouded Archive',
    unrevealedName: 'Sanctum Doorway',
    traits: ['Lodge', 'Sanctum'],
    shroud: 4,
    cluesPerInvestigator: 0,
    symbol: 'star',
    unrevealedSymbol: 'star',
    connectsTo: ['tilde'],
  }),
];

/**
 * Card data for Return to For the Greater Good: For the Greater Good's cards with the Lodge
 * Catacombs bringing the new Sanctum Doorway, the shared Return to sets and its own cards. Put it
 * in the `EngineContext` to play it.
 */
export const returnToForTheGreaterGoodCards: CardDb = cardDbWith(greaterGoodCards, [
  ...returnToTheCircleUndoneEncounterCardDefs,
  ...returnToForTheGreaterGoodCardDefs,
  lodgeCatacombs,
]);
