import {
  cardCode,
  cardDbWith,
  encounterSetCode,
  fixed,
  investigatorNearestTo,
  itsLocation,
  locationOf,
  move,
  onlyCopy,
  playAreaOf,
  setAsideCopy,
  type Ability,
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
import { lastActOfAll, storyAsset, threadsOfFateCards } from '../threads_of_fate/cards';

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
    { type: 'Advance', deck: 'act', number: 4 },
  ],
};

/**
 * The set's cards as printed, entered by hand from ArkhamDB, the connection symbols read from the
 * card pictures. Rules are printed values, the stage 1 and 2 acts' clue spends at their location
 * and each act 3 leading to Resolution 1 when it is the last act card in play, act 2's reverse side
 * Sent from Another Time spawning the Harbinger of Valusia, and act 3g advancing as the Harbinger
 * leaves play. By hand, from the
 * cards' details, as in Threads of Fate: the reverse sides that put their set-aside card into
 * play (The Hastings Estate, Merle Garvin at Miskatonic University, Clinton Freeman at Velma's
 * Diner, Loading Docks with 4 resources), the
 * acts that advance with clues on Merle Garvin or Clinton Freeman, Loading Docks' resources, Veda
 * Whitsley passing to the investigator nearest to Clinton Freeman or the Loading Docks (act 3g,
 * Discover the Truth), the Bystanders' Parleys, The Hastings Estate's medicine and Veda Whitsley's
 * ability. The scenario card (53028)
 * only changes the setup, so it isn't entered: it stays in the box.
 */
const returnToThreadsOfFateOwnCardDefs: readonly CardStats[] = [
  build.act({
    code: codes.searchForTheMeaning,
    name: 'Search for the Meaning',
    stage: 1,
    cluesPerInvestigator: 1,
    spentAt: MIDNIGHT_MASKS_CODES.rivertown,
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
    abilities: [lastActOfAll],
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
  storyAsset(codes.clintonFreeman, 'Clinton Freeman', ['Bystander', 'Wayfarer'], set),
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
