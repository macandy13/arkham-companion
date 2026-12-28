import {
  atLocation,
  cardCode,
  cardDbWith,
  eachInPlay,
  encounterSetCode,
  fixed,
  forEachCard,
  haunted,
  move,
  nextToDeck,
  onlyCopy,
  perInvestigator,
  placeCluesOnSelf,
  resolutionId,
  setAsideCopy,
  thatCard,
  trait,
  whenAdvanced,
  type CardCode,
  type CardDb,
  type CardStats,
} from '@arkham/engine';
import { picturesOf, scenarioCard, setBuilders } from '../card_builders';
import { returnToTheCircleUndoneEncounterCardDefs } from '../return_to_the_circle_undone/encounter_sets';
import { heretic, hillLocation, wagesOfSinCards } from '../the_wages_of_sin/cards';

/** The encounter set of Return to The Wages of Sin's own cards. */
export const RETURN_TO_THE_WAGES_OF_SIN_SET = encounterSetCode('return_to_the_wages_of_sin');

/** ArkhamDB card codes of Return to The Wages of Sin's own cards that its definition names. */
export const RETURN_TO_THE_WAGES_OF_SIN_CODES = {
  scenarioCard: cardCode('54034'),
  inPursuitOfAnswers: cardCode('54035'),
  inPursuitOfTheBeyond: cardCode('54036'),
  hangmansBrook: cardCode('54037'),
  hangmansBrookSpectral: cardCode('54037b'),
  witchweed: cardCode('54040'),
  erynnMacAoidh: cardCode('54041'),
} as const;

/** The resolution the new act 2 advances to: Erynn joins the investigators. */
export const RETURN_TO_THE_WAGES_OF_SIN_RESOLUTIONS = {
  erynnJoins: resolutionId('R3'),
} as const;

/** The two new Heretics by their enemy side, each paired with the Unfinished Business on its back. */
export const NEW_HERETIC_SIDES: readonly (readonly [CardCode, CardCode])[] = (
  [
    ['54038', '54038b'],
    ['54039', '54039b'],
  ] as const
).map(([enemy, story]) => [cardCode(enemy), cardCode(story)] as const);

/** The two new Heretics, shuffled in with the original six before four are kept. */
export const NEW_HERETICS: readonly CardCode[] = NEW_HERETIC_SIDES.map(([enemy]) => enemy);

const codes = RETURN_TO_THE_WAGES_OF_SIN_CODES;
const set = RETURN_TO_THE_WAGES_OF_SIN_SET;
const build = setBuilders(set);

/**
 * The new act 1's back, The Barrier Crossed, up to the Heretics: 2 clues per investigator on each
 * location, as printed (the original act 1 gives the other three locations 1); Erynn MacAoidh
 * comes into play at the Haunted Fields under no player's control; and the new act 2 comes from
 * beside the scenario to wait next to the act deck ("When advancing to act 2a, put both act cards
 * into play; the text on both cards is active"), where its rules are played from its details
 * beside the original act 2. Spawning a set-aside Heretic at each haunt and the Spectral Webs are
 * done by hand, as on the original act 1.
 */
const theBarrierCrossed = whenAdvanced(
  forEachCard(eachInPlay({ typeCode: 'location' }), {
    type: 'MoveTokens',
    token: 'clue',
    amount: perInvestigator(2),
    from: 'pool',
    to: { card: thatCard() },
  }),
  // Named, not by code: agenda 1 may have turned the fields to their Spectral side, a card of its
  // own, before act 1 advances.
  forEachCard(
    eachInPlay({ typeCode: 'location', name: ['Haunted Fields'] }),
    move(setAsideCopy(codes.erynnMacAoidh), atLocation(thatCard())),
  ),
  move(onlyCopy(codes.inPursuitOfTheBeyond), nextToDeck('act')),
);

/**
 * Return to The Wages of Sin's own cards as printed, entered by hand from ArkhamDB, the brook's
 * symbols read from its picture; the new brook's Spectral side runs its Haunted ability. The scenario card waits next to the agenda deck as the reminder
 * of its rule for The Watcher's Grasp, which the players resolve by hand. By hand, from the cards'
 * texts, like the original's: the new act 1's ban on turning locations to their Spectral side, the
 * new act 2's reaction, Parley and objective (which leads to R3), the new Heretics' flips and their Unfinished Business, Witchweed and Erynn MacAoidh's abilities.
 */
export const returnToTheWagesOfSinCardDefs: readonly CardStats[] = [
  scenarioCard({
    code: codes.scenarioCard,
    name: 'Return to The Wages of Sin',
    set,
    abilities: [],
  }),
  {
    ...build.act({
      code: codes.inPursuitOfAnswers,
      name: 'In Pursuit of Answers',
      stage: 1,
      cluesPerInvestigator: 3,
    }),
    abilities: [theBarrierCrossed],
  },
  build.act({ code: codes.inPursuitOfTheBeyond, name: 'In Pursuit of the Beyond', stage: 2 }),
  ...hillLocation({
    name: "Hangman's Brook",
    symbol: 'tilde',
    connectsTo: ['circle', 'plus'],
    front: { code: codes.hangmansBrook, shroud: 4, cluesPerInvestigator: 1 },
    spectralSide: {
      code: codes.hangmansBrookSpectral,
      shroud: 3,
      abilities: [haunted(placeCluesOnSelf(1))],
    },
    set,
  }),
  ...NEW_HERETIC_SIDES.flatMap((sides) => heretic(sides, set)),
  build.treachery({
    set,
    byHand: true,
    code: codes.witchweed,
    name: 'Witchweed',
    usualPlaces: { threatArea: false, location: false },
    revelationTests: [],
    revelationWounds: [],
    revelationDoom: [],
    traits: ['Curse'],
    quantity: 2,
    keywords: [{ name: 'peril' }],
  }),
  {
    code: codes.erynnMacAoidh,
    name: 'Erynn MacAoidh',
    typeCode: 'asset',
    unique: true,
    traits: [trait('Ally'), trait('Witch')],
    // Her printed sanity (2) isn't entered: no rule reads an ally's sanity yet.
    health: fixed(2),
    encounterCode: set,
    quantity: 1,
    ...picturesOf(codes.erynnMacAoidh, 'front'),
  },
];

/**
 * Card data for Return to The Wages of Sin: The Wages of Sin's cards, the shared Return to sets and
 * its own cards. Put it in the `EngineContext` to play it.
 */
export const returnToTheWagesOfSinCards: CardDb = cardDbWith(wagesOfSinCards, [
  ...returnToTheCircleUndoneEncounterCardDefs,
  ...returnToTheWagesOfSinCardDefs,
]);
