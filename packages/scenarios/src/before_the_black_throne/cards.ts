import {
  cardCode,
  cardDbFrom,
  drawFromCosmosAction,
  encounterSetCode,
  endScenario,
  fixed,
  decisionId,
  leadDecides,
  resolutionId,
  whenAdvanced,
  whenTokensOnSelf,
  type AbilityCondition,
  type CardCode,
  type CardDb,
  type CardStats,
  type ChoiceOption,
  type CosmosInstruction,
  type EncounterSetCode,
  logSays,
} from '@arkham/engine';
import { decisionTextKey, setBuilders } from '../card_builders';
import {
  TWILIGHT_ESTATE_SETS,
  twilightEstateCardDefs,
} from '../disappearance_at_the_twilight_estate/cards';
import { GATHERING_SETS, theGatheringCardDefs } from '../the_gathering/cards';
import { MIDNIGHT_MASKS_SETS, theMidnightMasksCardDefs } from '../the_midnight_masks/cards';
import {
  WITCHING_HOUR_CODES,
  WITCHING_HOUR_SETS,
  witchingHourCardDefs,
} from '../the_witching_hour/cards';
import { CIRCLE_STORY } from '../the_circle_undone/story';

/**
 * ArkhamDB encounter set codes of Before the Black Throne, The Circle Undone's eighth and last
 * scenario: its own set, The Witching Hour's Agents of Azathoth, the prologue's Inexorable Fate
 * and the Core Set's Ancient Evils and Dark Cult.
 */
export const BLACK_THRONE_SETS = {
  beforeTheBlackThrone: encounterSetCode('before_the_black_throne'),
  agentsOfAzathoth: WITCHING_HOUR_SETS.agentsOfAzathoth,
  inexorableFate: TWILIGHT_ESTATE_SETS.inexorableFate,
  ancientEvils: GATHERING_SETS.ancientEvils,
  darkCult: MIDNIGHT_MASKS_SETS.darkCult,
} as const;

/** ArkhamDB card codes of the cards Before the Black Throne's definition refers to by name. */
export const BLACK_THRONE_CODES = {
  reference: cardCode('05325'),
  wheelOfFortune: cardCode('05326'),
  itAwaits: cardCode('05327'),
  theFinalCountdown: cardCode('05328'),
  theCosmosBeckons: cardCode('05329'),
  inAzathothsDomain: cardCode('05330'),
  whatMustBeDone: cardCode('05331'),
  cosmicIngress: cardCode('05332'),
  hideousPalace: cardCode('05333'),
  courtOfTheGreatOldOnes: cardCode('05334'),
  theBlackThrone: cardCode('05335'),
  dancersMist: cardCode('05336'),
  flightIntoOblivion: cardCode('05337'),
  infinityOfDarkness: cardCode('05338'),
  cosmicGate: cardCode('05339'),
  pathwayIntoVoid: cardCode('05340'),
  azathoth: cardCode('05346'),
  piperOfAzathoth: WITCHING_HOUR_CODES.piperOfAzathoth,
} as const;

/**
 * Before the Black Throne's resolutions as the campaign guide numbers them: R1 Azathoth wakes (10
 * doom on it, or no resolution), R2 the lead investigator joins the pipers, R3 the barrier is
 * woven, R4 the Black Book's offer, which leads to R5 (signed) or R1 (refused).
 */
export const BLACK_THRONE_RESOLUTIONS = {
  azathothWakes: resolutionId('R1'),
  joinThePipers: resolutionId('R2'),
  weaveTheBarrier: resolutionId('R3'),
  theBlackBook: resolutionId('R4'),
  signedTheBlackBook: resolutionId('R5'),
} as const;

const sets = BLACK_THRONE_SETS;
const codes = BLACK_THRONE_CODES;
const build = setBuilders(sets.beforeTheBlackThrone);
const otherworld = ['Otherworld'];
const voidTraits = ['Otherworld', 'Void'];

/** "Mesmerizing Flute" and the like, listed under "Mementos Discovered". */
export function memento(name: string): AbilityCondition {
  return {
    kind: 'story',
    story: { kind: 'listsName', key: CIRCLE_STORY.mementosDiscovered, name },
  };
}

/** At least two of the three conditions hold. */
function twoOf(a: AbilityCondition, b: AbilityCondition, c: AbilityCondition): AbilityCondition {
  return {
    kind: 'anyOf',
    conditions: [
      { kind: 'allOf', conditions: [a, b] },
      { kind: 'allOf', conditions: [a, c] },
      { kind: 'allOf', conditions: [b, c] },
    ],
  };
}

/** Act 3's way to R2: two of "You accepted your fate", the Mesmerizing Flute, the Ritual Components. */
const towardsThePipers = twoOf(
  logSays(CIRCLE_STORY.acceptedYourFate),
  memento('Mesmerizing Flute'),
  memento('Ritual Components'),
);

/** Act 3's way to R3: two of "You rejected your fate", the Scrap of Torn Shadow, the Wisp of Spectral Mist. */
const towardsTheBarrier = twoOf(
  logSays(CIRCLE_STORY.rejectedYourFate),
  memento('Scrap of Torn Shadow'),
  memento('Wisp of Spectral Mist'),
);

/**
 * Act 3's back: "you may proceed to (→R2)", "you may proceed to (→R3)", "Otherwise, (→R4)". Both
 * "may" can hold at once, so the players pick; an option shows only while its two-of-three holds,
 * and R4 stays offered because "may" lets them decline (our reading). With neither, R4 applies.
 */
export const WHAT_MUST_BE_DONE_DECISION = decisionId('beforeTheBlackThrone.whatMustBeDone');
const whatMustBeDone = decisionTextKey(WHAT_MUST_BE_DONE_DECISION);

/**
 * One agenda: "Each location is connected to each location adjacent to it. Do not remove doom
 * from enemies when this agenda advances." Its back (the Cultists' doom to Azathoth, Daemonic
 * Piping, the memento's test) is by hand.
 */
function agenda(code: CardCode, name: string, stage: number, doom: number): CardStats {
  return {
    ...build.agenda({ code, name, stage, doom, onAdvance: { keepsDoomOn: ['enemy'] } }),
    connections: { link: 'adjacent' },
  };
}

/**
 * Acts 1 and 2: the Cosmos draw, and the objective spent only by those at the act's location. The
 * back (leaving the grid behind and laying out the next one) is by hand.
 */
function cosmosAct(
  code: CardCode,
  name: string,
  stage: number,
  cluesPerInvestigator: number,
  spentAt: CardCode,
): CardStats {
  return build.act({
    code,
    name,
    stage,
    cluesPerInvestigator,
    spentAt,
    actions: [drawFromCosmosAction()],
  });
}

/**
 * Act 3: the Cosmos draw and, as it advances, the lead's pick among the resolutions the log opens
 * (`WHAT_MUST_BE_DONE_DECISION`). `moreWays` are a later version's further ways out, offered
 * before the Black Book (Return to Before the Black Throne's v. II and its R6).
 */
export function whatMustBeDoneAct(
  code: CardCode,
  name: string,
  moreWays: readonly ChoiceOption[] = [],
  set: EncounterSetCode = sets.beforeTheBlackThrone,
): CardStats {
  return {
    ...setBuilders(set).act({ code, name, stage: 3, actions: [drawFromCosmosAction()] }),
    abilities: [
      whenAdvanced(
        leadDecides(WHAT_MUST_BE_DONE_DECISION, `${whatMustBeDone}.prompt`, [
          {
            id: 'pipers',
            label: `${whatMustBeDone}.pipers`,
            when: towardsThePipers,
            effects: [endScenario(BLACK_THRONE_RESOLUTIONS.joinThePipers)],
          },
          {
            id: 'barrier',
            label: `${whatMustBeDone}.barrier`,
            when: towardsTheBarrier,
            effects: [endScenario(BLACK_THRONE_RESOLUTIONS.weaveTheBarrier)],
          },
          ...moreWays,
          {
            id: 'blackBook',
            label: `${whatMustBeDone}.blackBook`,
            effects: [endScenario(BLACK_THRONE_RESOLUTIONS.theBlackBook)],
          },
        ]),
      ),
    ],
  };
}

/**
 * A location of the scenario's own, or of the Return to's `set`: no symbols, as the agendas
 * connect adjacent locations.
 */
export function otherworldLocation(
  code: CardCode,
  name: string,
  shroud: number,
  clues: number,
  options: {
    unrevealedName?: string;
    quantity?: number;
    cosmos?: CosmosInstruction;
    set?: EncounterSetCode;
  } = {},
): CardStats {
  const location = setBuilders(options.set ?? sets.beforeTheBlackThrone).location({
    code,
    name,
    shroud,
    cluesPerInvestigator: 0,
    traits: options.cosmos ? voidTraits : otherworld,
    ...(options.unrevealedName === undefined ? {} : { unrevealedName: options.unrevealedName }),
  });
  return {
    ...location,
    // Every location but the Black Throne prints a fixed clue value.
    clues: fixed(clues),
    ...(options.quantity === undefined ? {} : { quantity: options.quantity }),
    ...(options.cosmos ? { cosmos: options.cosmos } : {}),
  };
}

/**
 * Before the Black Throne's own cards as printed, entered by hand from ArkhamDB. Rules are the
 * printed values and keywords, the agendas' adjacency and kept enemy doom, the acts' Cosmos draw
 * and clue objectives, act 3's way to R2, R3 or R4 by the log, each Void location's "Cosmos –"
 * instruction (its priced alternative paid by the players) and Azathoth's end of the world at 10
 * doom. By hand, from the cards' texts: the agendas' and acts' backs, the locations' forced and
 * action abilities, The Black Throne's shroud and haunted ability, act 3's objective, Mindless
 * Dancer's spawn and moves through empty space, the reference card's resources and every
 * treachery.
 */
export const blackThroneOwnCardDefs: readonly CardStats[] = [
  agenda(codes.wheelOfFortune, 'WHEEL OF FORTUNE · X', 1, 4),
  agenda(codes.itAwaits, 'It Awaits', 2, 6),
  {
    ...agenda(codes.theFinalCountdown, 'The Final Countdown', 3, 8),
    // "There is no longer an agenda deck, but the scenario is not over": Azathoth's 10 doom ends it.
    goesOnWithoutAgenda: { doomOn: codes.azathoth },
  },
  cosmosAct(codes.theCosmosBeckons, 'The Cosmos Beckons', 1, 1, codes.hideousPalace),
  cosmosAct(codes.inAzathothsDomain, "In Azathoth's Domain", 2, 2, codes.courtOfTheGreatOldOnes),
  whatMustBeDoneAct(codes.whatMustBeDone, 'What Must Be Done'),
  otherworldLocation(codes.cosmicIngress, 'Cosmic Ingress', 2, 3),
  otherworldLocation(codes.hideousPalace, 'Hideous Palace', 3, 4, { unrevealedName: 'Cosmos' }),
  otherworldLocation(codes.courtOfTheGreatOldOnes, 'Court of the Great Old Ones', 4, 6, {
    unrevealedName: 'Cosmos',
  }),
  build.location({
    code: codes.theBlackThrone,
    name: 'The Black Throne',
    unrevealedName: 'Cosmos',
    shroud: 1,
    cluesPerInvestigator: 2,
    traits: otherworld,
  }),
  otherworldLocation(codes.dancersMist, "Dancer's Mist", 3, 2, {
    unrevealedName: 'Cosmos',
    quantity: 3,
    cosmos: {
      connect: 'right',
      otherwise: { connect: 'anyDirection', price: { pay: 'resource', amount: 2 } },
    },
  }),
  otherworldLocation(codes.flightIntoOblivion, 'Flight into Oblivion', 2, 1, {
    unrevealedName: 'Cosmos',
    quantity: 3,
    cosmos: {
      connect: 'above',
      otherwise: { connect: 'topmostRevealed', price: { pay: 'horror', amount: 2 } },
    },
  }),
  otherworldLocation(codes.infinityOfDarkness, 'Infinity of Darkness', 2, 1, {
    unrevealedName: 'Cosmos',
    quantity: 3,
    cosmos: {
      connect: 'below',
      otherwise: { connect: 'bottommostRevealed', price: { pay: 'damage', amount: 2 } },
    },
  }),
  otherworldLocation(codes.cosmicGate, 'Cosmic Gate', 1, 1, {
    unrevealedName: 'Cosmos',
    cosmos: { connect: 'anyRevealed' },
  }),
  otherworldLocation(codes.pathwayIntoVoid, 'Pathway into Void', 4, 2, {
    unrevealedName: 'Cosmos',
    quantity: 2,
    cosmos: { connect: 'anyDirection' },
  }),
  build.enemy({
    code: '05341',
    name: 'Mindless Dancer',
    traits: ['Monster'],
    quantity: 3,
    fight: 6,
    evade: 3,
    health: fixed(5),
    damage: 2,
    horror: 1,
    keywords: [{ name: 'spawn', detail: 'Farthest empty space' }, { name: 'hunter' }],
  }),
  build.treachery({
    code: '05342',
    name: 'Ultimate Chaos',
    traits: ['Power'],
    quantity: 3,
    byHand: true,
    usualPlaces: { threatArea: false, location: false },
    revelationTests: [{ skill: 'willpower', difficulty: 4 }],
    revelationWounds: [{ damage: 1, horror: 1 }],
    revelationDoom: [],
  }),
  build.treachery({
    code: '05343',
    name: 'Whispered Bargain',
    traits: ['Pact'],
    quantity: 2,
    keywords: [{ name: 'peril' }],
    byHand: true,
    usualPlaces: { threatArea: false, location: false },
    revelationTests: [],
    revelationWounds: [],
    revelationDoom: [],
  }),
  build.treachery({
    code: '05344',
    name: 'The End is Nigh!',
    traits: ['Endtimes'],
    quantity: 2,
    byHand: true,
    usualPlaces: { threatArea: false, location: false },
    revelationTests: [{ skill: 'willpower', difficulty: 1 }],
    revelationWounds: [],
    revelationDoom: [],
  }),
  build.treachery({
    code: '05345',
    name: 'A World in Darkness',
    traits: ['Endtimes'],
    quantity: 2,
    byHand: true,
    usualPlaces: { threatArea: false, location: false },
    revelationTests: [],
    revelationWounds: [
      { damage: 0, horror: 1 },
      { damage: 1, horror: 0 },
    ],
    revelationDoom: [],
  }),
  {
    // Azathoth prints no fight, evade or health: it is immune to investigator actions and cannot
    // be defeated, so it stays next to the agenda deck for the whole game.
    ...build.enemy({
      code: codes.azathoth,
      name: 'Azathoth',
      traits: ['Ancient One', 'Elite'],
      unique: true,
      damage: 3,
      horror: 3,
    }),
    abilities: [
      whenTokensOnSelf('doom', fixed(10), endScenario(BLACK_THRONE_RESOLUTIONS.azathothWakes)),
    ],
  },
];

/** The sets Before the Black Throne plays whole from cards defined for earlier scenarios. */
const SHARED_SETS = [sets.agentsOfAzathoth, sets.inexorableFate, sets.ancientEvils, sets.darkCult];

/**
 * Every card Before the Black Throne plays: its own, The Witching Hour's Agents of Azathoth, the
 * prologue's Inexorable Fate and the Core Set's Ancient Evils and Dark Cult.
 */
export const blackThroneCardDefs: readonly CardStats[] = [
  ...blackThroneOwnCardDefs,
  ...[
    ...witchingHourCardDefs,
    ...twilightEstateCardDefs,
    ...theGatheringCardDefs,
    ...theMidnightMasksCardDefs,
  ].filter((card) => SHARED_SETS.some((set) => card.encounterCode === set)),
];

/** Card data for Before the Black Throne; put it in the `EngineContext` to play it. */
export const blackThroneCards: CardDb = cardDbFrom(blackThroneCardDefs);
