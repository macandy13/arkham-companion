import {
  cardCode,
  cardDbWith,
  encounterSetCode,
  move,
  nextToDeck,
  onlyCopy,
  resolutionId,
  whenAdvanced,
  type CardCode,
  type CardDb,
  type CardStats,
} from '@arkham/engine';
import { scenarioCard, setBuilders } from '../card_builders';
import { returnToTheCircleUndoneEncounterCardDefs } from '../return_to_the_circle_undone/encounter_sets';
import {
  arkhamWoods,
  RETURN_TO_THE_DEVOURER_BELOW_CODES,
  returnToTheDevourerBelowCardDefs,
} from '../return_to_the_devourer_below/cards';
import {
  pathsIntoTwilight,
  witchHauntedWoods,
  witchingHourCards,
} from '../the_witching_hour/cards';

/** ArkhamDB encounter set code of Return to The Witching Hour's own set. */
const RETURN_TO_THE_WITCHING_HOUR_SET = encounterSetCode('return_to_the_witching_hour');

/** ArkhamDB card codes of Return to The Witching Hour's own cards that its definition names. */
export const RETURN_TO_THE_WITCHING_HOUR_CODES = {
  scenarioCard: cardCode('54017'),
  /** The second act 4, played beside the original one. */
  aCircleUnbroken: cardCode('54018'),
  witchTree: cardCode('54019'),
  unmarkedGraveyard: cardCode('54020'),
  hiddenPath: cardCode('54021'),
  placeOfPower: cardCode('54022'),
  bootleggingOperation: cardCode('54023'),
} as const;

/** The resolution the new act 4 advances to: the witches finish their spell and Erynn stays behind. */
export const RETURN_TO_THE_WITCHING_HOUR_RESOLUTIONS = {
  erynnWantsToMeet: resolutionId('R5'),
} as const;

const codes = RETURN_TO_THE_WITCHING_HOUR_CODES;
const build = setBuilders(RETURN_TO_THE_WITCHING_HOUR_SET);
const set = RETURN_TO_THE_WITCHING_HOUR_SET;

/**
 * Act 3, Paths into Twilight, with the Return to rule "When advancing to act 4a, put both act cards
 * into play; the text on both cards is active": as it advances, the new act 4 comes from beside
 * the scenario to wait next to the act deck, where its objective is played from its details beside
 * the original act 4.
 */
const pathsIntoTwilightToBothActs: CardStats = {
  ...pathsIntoTwilight,
  abilities: [
    ...(pathsIntoTwilight.abilities ?? []),
    whenAdvanced(move(onlyCopy(codes.aCircleUnbroken), nextToDeck('act'))),
  ],
};

/**
 * Return to The Witching Hour's own cards as printed, entered by hand from ArkhamDB, the symbols
 * read from the pictures. The scenario card's rules are all setup. The new act 4's objective (more
 * than 1 exhausted [[Witch]] enemy per investigator at the Witches' Circle, then clues spent there
 * as a group, to R5) is played by hand, beside the original act 4, whose objectives the app runs.
 * The Woods' abilities are played from the cards' details like the original ones'. ArkhamDB's
 * picture of the Arkham Woods' unrevealed sides shows a Witch-Haunted Woods; their flavour text is
 * the Core Set Arkham Woods', which they share.
 */
export const returnToTheWitchingHourCardDefs: readonly CardStats[] = [
  scenarioCard({
    code: codes.scenarioCard,
    name: 'Return to The Witching Hour',
    set,
    abilities: [],
  }),
  build.act({ code: codes.aCircleUnbroken, name: 'A Circle Unbroken', stage: 4 }),
  witchHauntedWoods(codes.witchTree, 4, 1, set),
  witchHauntedWoods(codes.unmarkedGraveyard, 1, 2, set),
  arkhamWoods(codes.hiddenPath, {
    set,
    symbol: 'spade',
    connectsTo: ['tilde', 'clover'],
    shroud: 2,
  }),
  arkhamWoods(codes.placeOfPower, {
    set,
    symbol: 'clover',
    connectsTo: ['tilde', 'spade'],
    shroud: 3,
  }),
  arkhamWoods(codes.bootleggingOperation, {
    set,
    symbol: 'moon',
    connectsTo: ['tilde', 'double_slash', 'hourglass'],
    shroud: 1,
  }),
];

/** Return to the Devourer Below's four Arkham Woods, which the players may set aside too. */
export const DEVOURER_WOODS: readonly CardCode[] = [
  RETURN_TO_THE_DEVOURER_BELOW_CODES.arkhamWoodsGreatWillow,
  RETURN_TO_THE_DEVOURER_BELOW_CODES.arkhamWoodsLakeside,
  RETURN_TO_THE_DEVOURER_BELOW_CODES.arkhamWoodsCorpseRiddenClearing,
  RETURN_TO_THE_DEVOURER_BELOW_CODES.arkhamWoodsWoodenBridge,
];

/**
 * Card data for Return to The Witching Hour: The Witching Hour's cards with act 3 bringing the new
 * act 4, the shared Return to sets, its own cards and Return to the Devourer Below's Arkham Woods.
 * Put it in the `EngineContext` to play it.
 */
export const returnToTheWitchingHourCards: CardDb = cardDbWith(witchingHourCards, [
  ...returnToTheCircleUndoneEncounterCardDefs,
  ...returnToTheWitchingHourCardDefs,
  ...returnToTheDevourerBelowCardDefs.filter((card) => DEVOURER_WOODS.includes(card.code)),
  pathsIntoTwilightToBothActs,
]);
