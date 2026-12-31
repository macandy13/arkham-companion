import {
  cardCode,
  cardDbWith,
  decisionId,
  eachInPlay,
  encounterSetCode,
  fixed,
  forEachPoint,
  GRID_CELLS_PER_CARD,
  investigatorNearestTo,
  itsLocation,
  locationOf,
  move,
  onlyCopy,
  parleyAction,
  placeCluesOnSelf,
  playAreaOf,
  setAsideCopy,
  skillTestOfEither,
  takeHorror,
  type Ability,
  type AbilityEffect,
  type CardAction,
  type CardDb,
  type CardStats,
} from '@arkham/engine';
import { setBuilders } from '../card_builders';
import { returnToTheForgottenAgeEncounterCardDefs } from '../return_to_the_forgotten_age/encounter_sets';
import {
  RETURN_TO_THE_DOOM_OF_EZTLI_CODES,
  returnToTheDoomOfEztliCardDefs,
} from '../return_to_the_doom_of_eztli/cards';
import { harbingerSentFromAnotherTime } from '../the_forgotten_age/harbinger';
import { MIDNIGHT_MASKS_CODES } from '../the_midnight_masks/cards';
import {
  cluesOnBystander,
  joinsNearest,
  lastActOfAll,
  putsBystanderIn,
  putsOntoTheMap,
  storyAsset,
  THREADS_OF_FATE_CODES,
  threadsOfFateCards,
} from '../threads_of_fate/cards';

/** ArkhamDB encounter set code of Return to Threads of Fate's own set. */
const RETURN_TO_THREADS_OF_FATE_SET = encounterSetCode('return_to_threads_of_fate');

/**
 * ArkhamDB card codes of Return to Threads of Fate's own cards: the fourth "g/h" act deck and
 * Veda Whitsley. Four acts have a reverse side of their own (the `b` cards, a location or a
 * Bystander), set aside until the act advances, as in Threads of Fate.
 */
export const RETURN_TO_THREADS_OF_FATE_CODES = {
  searchForTheMeaning: cardCode('53029'),
  theHastingsEstate: cardCode('53029b'),
  searchForTheSource: cardCode('53030'),
  merleGarvin: cardCode('53030b'),
  theOvergrownEstateHarbinger: cardCode('53031'),
  theOvergrownEstateFreeman: cardCode('53032'),
  clintonFreeman: cardCode('53032b'),
  seekingTroubleHarbinger: cardCode('53033'),
  seekingTroubleDocks: cardCode('53034'),
  loadingDocks: cardCode('53034b'),
  discoverTheTruth: cardCode('53035'),
  impossiblePursuit: cardCode('53036'),
  vedaWhitsley: cardCode('53037'),
} as const;

const codes = RETURN_TO_THREADS_OF_FATE_CODES;
const set = RETURN_TO_THREADS_OF_FATE_SET;
const build = setBuilders(set);

/**
 * Where The Hastings Estate goes on Arkham's map: the free place below Velma's Diner, beside the
 * row of Threads of Fate's own locations (`THREADS_OF_FATE_CELLS`).
 */
const HASTINGS_ESTATE_CELL = { column: 16, row: 2 * GRID_CELLS_PER_CARD };

/** The investigator's pick of the skill to test as they Parley with Clinton Freeman. */
const CLINTON_FREEMAN_DECISION = decisionId('clintonFreeman');

/** "Advance" on an act of the "g/h" deck, the fourth one (`furtherActDecks`). */
const advanceGhDeck: AbilityEffect = { type: 'Advance', deck: 'act', number: 4 };

/**
 * Clinton Freeman's "[action] Parley. Test [willpower] or [intellect] (3). If you succeed, place 1
 * clue on Clinton Freeman and take 1 horror. If you fail, take 1 horror for each point you failed
 * by.": Discover the Truth counts his clues.
 */
const parleyWithClintonFreeman: CardAction = parleyAction({
  effects: [
    skillTestOfEither(CLINTON_FREEMAN_DECISION, ['willpower', 'intellect'], 3, {
      onPass: [placeCluesOnSelf(1), takeHorror(1)],
      onFail: [forEachPoint(takeHorror(1))],
    }),
  ],
});

/**
 * Act 3g's "Objective - If the Harbinger of Valusia leaves play, advance.", defeated or vanished,
 * with its reverse side's "The investigator nearest to the Harbinger of Valusia takes control of
 * the set-aside Veda Whitsley.": only as the Harbinger leaves does the game still know where it
 * was, so Veda is handed over here, just before the act advances. An act advanced by hand leaves
 * her to the players.
 */
const harbingerGone: Ability = {
  window: {
    on: 'leftPlay',
    of: 'currentActOrAgenda',
    filter: { code: RETURN_TO_THE_DOOM_OF_EZTLI_CODES.harbingerOfValusia },
  },
  effects: [
    move(setAsideCopy(codes.vedaWhitsley), playAreaOf(investigatorNearestTo(itsLocation()))),
    advanceGhDeck,
  ],
};

/**
 * The set's cards as printed, entered by hand from ArkhamDB, the connection symbols read from the
 * card pictures. Rules are printed values, the stage 1 and 2 acts' clue spends at their location,
 * Search for the Meaning's reverse side putting The Hastings Estate onto the map and The Overgrown
 * Estate's putting Clinton Freeman into play at Velma's Diner, his Parley, act 2's reverse side
 * Sent from Another Time spawning the Harbinger of Valusia, act 3g (Impossible Pursuit) advancing
 * as the Harbinger leaves play, act 3g (Discover the Truth) advancing with clues on Clinton Freeman and
 * handing Veda Whitsley to the investigator nearest to him, and each act 3 leading to Resolution 1
 * when it is the last act card in play. By hand, from the cards' details, as in Threads of Fate:
 * the reverse sides that put Merle Garvin and the Loading Docks (with 4 resources) into play, the
 * acts that advance with clues on Merle Garvin, his Parley, Loading Docks' resources, act 3g
 * advancing with no clues on the Loading Docks and Veda Whitsley passing to the investigator
 * nearest to them, The Hastings Estate's medicine and Veda Whitsley's ability. The scenario card
 * (53028) only changes the setup, so it isn't entered: it stays in the box.
 */
const returnToThreadsOfFateOwnCardDefs: readonly CardStats[] = [
  build.act({
    code: codes.searchForTheMeaning,
    name: 'Search for the Meaning',
    stage: 1,
    cluesPerInvestigator: 1,
    spentAt: MIDNIGHT_MASKS_CODES.rivertown,
    abilities: [putsOntoTheMap(codes.theHastingsEstate, HASTINGS_ESTATE_CELL)],
  }),
  build.act({
    code: codes.searchForTheSource,
    name: 'Search for the Source',
    stage: 1,
    cluesPerInvestigator: 1,
    spentAt: MIDNIGHT_MASKS_CODES.northside,
  }),
  build.act({
    code: codes.theOvergrownEstateHarbinger,
    name: 'The Overgrown Estate',
    stage: 2,
    cluesPerInvestigator: 2,
    spentAt: codes.theHastingsEstate,
    abilities: harbingerSentFromAnotherTime(onlyCopy(codes.theHastingsEstate)),
  }),
  build.act({
    code: codes.theOvergrownEstateFreeman,
    name: 'The Overgrown Estate',
    stage: 2,
    cluesPerInvestigator: 2,
    spentAt: codes.theHastingsEstate,
    abilities: [putsBystanderIn(codes.clintonFreeman, THREADS_OF_FATE_CODES.velmasDiner)],
  }),
  build.act({
    code: codes.seekingTroubleHarbinger,
    name: 'Seeking Trouble',
    stage: 2,
    abilities: harbingerSentFromAnotherTime(locationOf(onlyCopy(codes.merleGarvin))),
  }),
  build.act({ code: codes.seekingTroubleDocks, name: 'Seeking Trouble', stage: 2 }),
  build.act({
    code: codes.discoverTheTruth,
    name: 'Discover the Truth',
    stage: 3,
    abilities: [
      cluesOnBystander(codes.clintonFreeman, advanceGhDeck),
      joinsNearest(
        codes.vedaWhitsley,
        eachInPlay({ code: codes.clintonFreeman }),
        onlyCopy(codes.clintonFreeman),
      ),
      lastActOfAll,
    ],
  }),
  build.act({
    code: codes.impossiblePursuit,
    name: 'Impossible Pursuit',
    stage: 3,
    abilities: [harbingerGone, lastActOfAll],
  }),
  build.location({
    code: codes.theHastingsEstate,
    name: 'The Hastings Estate',
    singleSided: true,
    traits: ['Arkham'],
    shroud: 3,
    cluesPerInvestigator: 2,
    victory: 1,
    symbol: 'square',
    connectsTo: ['diamond', 'circle'],
  }),
  build.location({
    code: codes.loadingDocks,
    name: 'Loading Docks',
    singleSided: true,
    traits: ['Arkham'],
    shroud: 4,
    cluesPerInvestigator: 2,
    victory: 1,
    symbol: 'tilde',
    connectsTo: ['circle'],
  }),
  storyAsset(codes.merleGarvin, 'Merle Garvin', ['Bystander', 'Wayfarer'], set),
  {
    ...storyAsset(codes.clintonFreeman, 'Clinton Freeman', ['Bystander', 'Wayfarer'], set),
    actions: [parleyWithClintonFreeman],
  },
  {
    ...storyAsset(codes.vedaWhitsley, 'Veda Whitsley', ['Ally', 'Wayfarer'], set),
    // Her printed sanity (3) isn't entered: no rule reads an ally's sanity yet.
    health: fixed(3),
  },
];

/** Every card the set adds: its own cards. */
export const returnToThreadsOfFateCardDefs: readonly CardStats[] = returnToThreadsOfFateOwnCardDefs;

/**
 * Card data for Return to Threads of Fate: Threads of Fate's cards, the shared Return to sets, the
 * set's own cards and Return to The Doom of Eztli's Harbinger of Valusia, which two of the "g/h"
 * acts bring into play. Put it in the `EngineContext` to play it.
 */
export const returnToThreadsOfFateCards: CardDb = cardDbWith(threadsOfFateCards, [
  ...returnToTheForgottenAgeEncounterCardDefs,
  ...returnToThreadsOfFateCardDefs,
  ...returnToTheDoomOfEztliCardDefs.filter(
    (card) => card.code === RETURN_TO_THE_DOOM_OF_EZTLI_CODES.harbingerOfValusia,
  ),
]);
