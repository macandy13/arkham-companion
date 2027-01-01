import {
  aLocation,
  amountForEach,
  cluesHere,
  crossOffSupply,
  discoverClues,
  atEndOfRound,
  atLocation,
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
  payWith,
  placeCluesOnSelf,
  placeTokens,
  playAreaOf,
  removeTokens,
  self,
  setAsideCopy,
  skillTest,
  skillTestOfEither,
  takeHorror,
  thereAre,
  tokensOn,
  whenAdvanced,
  yourLocation,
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
import { mayHave } from '../the_forgotten_age/supply_checks';
import { FORGOTTEN_AGE_SUPPLIES } from '../the_forgotten_age/supplies';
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
 * Where The Hastings Estate or the Loading Docks goes on Arkham's map: the free place below Velma's
 * Diner, beside the row of Threads of Fate's own locations (`THREADS_OF_FATE_CELLS`). A game has
 * only one of the two, by which version of the "g/h" deck setup built.
 */
const GH_LOCATION_CELL = { column: 16, row: 2 * GRID_CELLS_PER_CARD };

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
 * "Move him N locations away from you": Merle Garvin goes to a location exactly `connections`
 * connections from yours, which the investigator who Parleyed with him picks.
 */
const movesAway = (connections: number): AbilityEffect =>
  move(
    self(),
    atLocation(
      aLocation({
        connectionsFrom: { location: yourLocation(), min: connections, max: connections },
      }),
    ),
  );

/**
 * The Hastings Estate's "[action] Cross medicine off from your supplies: Discover all of the clues on
 * The Hastings Estate.", offered while there are clues to discover, so that no medicine is crossed
 * off for nothing.
 */
const searchWithMedicine: CardAction = {
  condition: {
    kind: 'allOf',
    conditions: [mayHave(FORGOTTEN_AGE_SUPPLIES.medicine, 'you'), cluesHere()],
  },
  cost: payWith(crossOffSupply(FORGOTTEN_AGE_SUPPLIES.medicine)),
  effects: [amountForEach(tokensOn(self(), 'clue'), discoverClues(1, self()))],
};

/**
 * Merle Garvin's "[action]: Parley. Test [agility] (2). If you succeed, place 1 clue on Merle
 * Garvin and move him 1 location away from you. If you fail, move him 2 locations away from you.":
 * the act 2s (Seeking Trouble) count his clues.
 */
const parleyWithMerleGarvin: CardAction = parleyAction({
  effects: [
    skillTest('agility', 2, {
      onPass: [placeCluesOnSelf(1), movesAway(1)],
      onFail: [movesAway(2)],
    }),
  ],
});

/**
 * Discover the Truth's "Objective - If Loading Docks is in play and there are no clues remaining on
 * it: You must immediately advance.", checked after each clue discovered.
 */
const loadingDocksCleared: Ability = {
  window: { on: 'cluesDiscovered', of: 'currentActOrAgenda' },
  condition: thereAre(
    eachInPlay({ code: codes.loadingDocks, holding: { token: 'clue', max: 0 } }),
    { min: 1 },
  ),
  effects: [advanceGhDeck],
};

/**
 * The set's cards as printed, entered by hand from ArkhamDB, the connection symbols read from the
 * card pictures. Rules are printed values, the stage 1 and 2 acts' clue spends at their location,
 * the act 1s' reverse sides putting The Hastings Estate onto the map or Merle Garvin into play at
 * Miskatonic University, the act 2s' putting Clinton Freeman into play at Velma's Diner or the
 * Loading Docks onto the map with 4 resources, or spawning the Harbinger of Valusia (Sent from
 * Another Time), both Bystanders' Parleys and the acts that advance with their clues, the Loading
 * Docks' resources, act 3g (Impossible Pursuit) advancing as the Harbinger leaves play, act 3g
 * (Discover the Truth) handing Veda Whitsley to the investigator nearest to Clinton Freeman or the
 * Loading Docks, and each act 3 leading to Resolution 1 when it is the last act card in play. By
 * hand, from the card's details: Veda Whitsley's ability. The
 * scenario card (53028) only changes the setup, so it isn't entered: it stays in the box.
 */
const returnToThreadsOfFateOwnCardDefs: readonly CardStats[] = [
  build.act({
    code: codes.searchForTheMeaning,
    reverseCard: codes.theHastingsEstate,
    name: 'Search for the Meaning',
    stage: 1,
    cluesPerInvestigator: 1,
    spentAt: MIDNIGHT_MASKS_CODES.rivertown,
    abilities: [putsOntoTheMap(codes.theHastingsEstate, GH_LOCATION_CELL)],
  }),
  build.act({
    code: codes.searchForTheSource,
    reverseCard: codes.merleGarvin,
    name: 'Search for the Source',
    stage: 1,
    cluesPerInvestigator: 1,
    spentAt: MIDNIGHT_MASKS_CODES.northside,
    abilities: [putsBystanderIn(codes.merleGarvin, MIDNIGHT_MASKS_CODES.miskatonicUniversity)],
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
    reverseCard: codes.clintonFreeman,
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
    abilities: [
      cluesOnBystander(codes.merleGarvin, advanceGhDeck),
      ...harbingerSentFromAnotherTime(locationOf(onlyCopy(codes.merleGarvin))),
    ],
  }),
  build.act({
    code: codes.seekingTroubleDocks,
    reverseCard: codes.loadingDocks,
    name: 'Seeking Trouble',
    stage: 2,
    abilities: [
      cluesOnBystander(codes.merleGarvin, advanceGhDeck),
      putsOntoTheMap(codes.loadingDocks, GH_LOCATION_CELL),
      whenAdvanced(placeTokens(onlyCopy(codes.loadingDocks), 'resource', 4)),
    ],
  }),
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
      loadingDocksCleared,
      joinsNearest(
        codes.vedaWhitsley,
        eachInPlay({ code: codes.loadingDocks }),
        onlyCopy(codes.loadingDocks),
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
    actions: [searchWithMedicine],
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
    restrictions: [
      {
        cannot: 'discoverClues',
        of: 'self',
        while: { kind: 'valueOf', value: tokensOn(self(), 'resource'), max: 0 },
      },
    ],
    abilities: [atEndOfRound(removeTokens(self(), 'resource', 1))],
  }),
  {
    ...storyAsset(codes.merleGarvin, 'Merle Garvin', ['Bystander', 'Wayfarer'], set),
    actions: [parleyWithMerleGarvin],
  },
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
