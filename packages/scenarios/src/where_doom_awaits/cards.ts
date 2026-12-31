import {
  advanceAct,
  amountForEach,
  atEndOfPhase,
  cardCode,
  cardDbFrom,
  discard,
  discardEncounterCardsUntil,
  discardTopOfDeck,
  eachInPlay,
  eachInZone,
  encounterDiscard,
  encounterSetCode,
  endScenario,
  endYourTurn,
  fixed,
  forEachCard,
  forEachInvestigator,
  ifThereAre,
  ifValue,
  investigateInstead,
  loseActions,
  mapId,
  move,
  moveEnemyTowards,
  onChosen,
  onlyCopy,
  outOfGame,
  perInvestigator,
  placeDoomOnAgenda,
  placeTokens,
  putLocationIntoPlay,
  randomCard,
  refillEncounterDeck,
  removeDoomFrom,
  removeTokens,
  resignAction,
  resolutionId,
  revealLocation,
  scenarioId,
  self,
  setAside,
  setAsideCopy,
  shuffleEncounterDiscard,
  skillTest,
  spawnEnemyAt,
  statOf,
  takeDamage,
  takeHorror,
  thatCard,
  timesValueOf,
  trait,
  whenAdvanced,
  whenAnInvestigatorEnters,
  whenRevealed,
  you,
  type Ability,
  type AbilityEffect,
  type CardAction,
  type CardCode,
  type CardFilter,
  type CardDb,
  type CardRestriction,
  type CardStats,
  type GridCell,
  type LocationSymbol,
} from '@arkham/engine';
import { setBuilders, spawn } from '../card_builders';
import { GATHERING_SETS, theGatheringCardDefs } from '../the_gathering/cards';
import {
  DUNWICH_CODES,
  DUNWICH_SETS,
  dunwichEncounterCardDefs,
} from '../the_dunwich_legacy/encounter_sets';

/**
 * ArkhamDB encounter set codes of Where Doom Awaits, The Dunwich Legacy's Scenario VI: its own set
 * and the sets its setup gathers (Beast Thralls, Sorcery and Bishop's Thralls from The Dunwich
 * Legacy, Striking Fear, Ancient Evils and Chilling Cold from the Core Set), and Hideous
 * Abominations, which joins them when the investigators killed Silas Bishop.
 */
export const WHERE_DOOM_AWAITS_SETS = {
  whereDoomAwaits: encounterSetCode('where_doom_awaits'),
  beastThralls: DUNWICH_SETS.beastThralls,
  sorcery: DUNWICH_SETS.sorcery,
  bishopsThralls: DUNWICH_SETS.bishopsThralls,
  strikingFear: GATHERING_SETS.strikingFear,
  ancientEvils: GATHERING_SETS.ancientEvils,
  chillingCold: GATHERING_SETS.chillingCold,
  hideousAbominations: DUNWICH_SETS.hideousAbominations,
} as const;

/** Codes of the scenario's own cards, and the Hideous Abominations its setup may name. */
export const WHERE_DOOM_AWAITS_CODES = {
  reference: cardCode('02274'),
  callingForthTheOldOnes: cardCode('02275'),
  beckoningForPower: cardCode('02276'),
  thePathToTheHill: cardCode('02277'),
  ascendingTheHillV1: cardCode('02278'),
  ascendingTheHillV2: cardCode('02279'),
  ascendingTheHillV3: cardCode('02280'),
  theGateOpens: cardCode('02281'),
  baseOfTheHill: cardCode('02282'),
  ascendingPath: cardCode('02283'),
  sentinelPeak: cardCode('02284'),
  slaughteredWoods: cardCode('02285'),
  eerieGlade: cardCode('02286'),
  destroyedPath: cardCode('02287'),
  frozenSpring: cardCode('02288'),
  dimensionalGap: cardCode('02289'),
  aTearInThePath: cardCode('02290'),
  uprootedWoods: cardCode('02291'),
  lostMemories: cardCode('02292'),
  sethBishop: cardCode('02293'),
  devoteeOfTheKey: cardCode('02294'),
  crazedShoggoth: cardCode('02295'),
  ritesHowled: cardCode('02296'),
  spacesBetween: cardCode('02297'),
  vortexOfTime: cardCode('02298'),
  conglomerationOfSpheres: DUNWICH_CODES.conglomerationOfSpheres,
  servantOfTheLurker: DUNWICH_CODES.servantOfTheLurker,
} as const;

/**
 * Where Doom Awaits' resolutions as the campaign guide numbers them: R1 the investigators step
 * into the gate, R2 Yog-Sothoth breaks through.
 */
export const WHERE_DOOM_AWAITS_RESOLUTIONS = {
  enteredTheGate: resolutionId('R1'),
  yogSothothEscaped: resolutionId('R2'),
} as const;

/** The scenario's id. */
export const WHERE_DOOM_AWAITS_ID = scenarioId('where-doom-awaits');

/** Sentinel Hill and the paths around it, the scenario's map. */
export const SENTINEL_HILL = mapId('sentinelHill');

const codes = WHERE_DOOM_AWAITS_CODES;
const sets = WHERE_DOOM_AWAITS_SETS;
const resolutions = WHERE_DOOM_AWAITS_RESOLUTIONS;
const build = setBuilders(sets.whereDoomAwaits);
const altered = trait('Altered');

/**
 * Where the three Sentinel Hill locations go, one above the other from Base of the Hill to
 * Sentinel Peak. The paths come into play during the game without a place of their own: the map
 * puts each beside the location it connects to.
 */
export const SENTINEL_HILL_CELLS = {
  sentinelPeak: { column: 3, row: 0 },
  ascendingPath: { column: 3, row: 3 },
  baseOfTheHill: { column: 3, row: 6 },
} as const satisfies Record<string, GridCell>;

/** The four Diverging Paths: the Woods that are not Altered. */
export const DIVERGING_PATHS: readonly CardCode[] = [
  codes.slaughteredWoods,
  codes.eerieGlade,
  codes.destroyedPath,
  codes.frozenSpring,
];

/** The four Altered Paths. */
export const ALTERED_PATHS: readonly CardCode[] = [
  codes.dimensionalGap,
  codes.aTearInThePath,
  codes.uprootedWoods,
  codes.lostMemories,
];

/**
 * "[action]: Investigate. If you succeed, instead of discovering clues, put a random set-aside
 * Diverging Path into play. (Limit once per round.)" (Base of the Hill; Ascending Path with the
 * Altered Paths): the path enters connected to `from`, as `from` prints "is connected to each copy
 * of …" and the path's unrevealed side prints no connection. The limit is each investigator's own
 * (RR "Limits and Maximums": limits are player specific unless they say "group limit"), and a
 * failed test uses it up too (ArkhamDB FAQ on Base of the Hill).
 */
function findAPath(from: CardCode, paths: CardFilter): CardAction {
  return {
    limit: { per: 'round' },
    effects: [
      investigateInstead(
        onChosen(
          randomCard(eachInZone(setAside, { typeCode: 'location', ...paths })),
          ...putLocationIntoPlay(thatCard(), SENTINEL_HILL, { connectedTo: [from] }),
        ),
      ),
    ],
  };
}

/** "If you have no actions remaining", read as the location is revealed. */
function withNoActionsRemaining(ability: Ability): Ability {
  return ifValue(statOf(you(), 'remainingActions'), { max: 0 }, ability);
}

/**
 * "… for each action you have remaining", read as the location is revealed: one amount of horror
 * (`amountForEach`), so the investigator assigns it at once; the discards come in twos.
 */
const actionsRemaining = statOf(you(), 'remainingActions');

/** What a path prints on both sides alike, read from the cards' pictures. */
export interface PathCard {
  code: CardCode;
  name: string;
  shroud: number;
  clues: number;
  symbol: LocationSymbol;
  connectsTo: readonly LocationSymbol[];
  abilities: Ability[];
  actions?: readonly CardAction[];
}

/**
 * A Diverging or Altered Path: its unrevealed side, the same on the four of its kind so the
 * players can't tell which one entered play, shows an empty disc, no connections and only the
 * name of its kind.
 */
export function path(kind: 'Diverging Path' | 'Altered Path', card: PathCard): CardStats {
  return build.location({
    code: card.code,
    name: card.name,
    unrevealedName: kind,
    shroud: card.shroud,
    cluesPerInvestigator: card.clues,
    traits: kind === 'Altered Path' ? ['Dunwich', 'Woods', 'Altered'] : ['Dunwich', 'Woods'],
    symbol: card.symbol,
    unrevealedSymbol: 'blank',
    connectsTo: card.connectsTo,
    unrevealedConnectsTo: [],
    abilities: card.abilities,
    ...(card.actions && { actions: card.actions }),
  });
}

/**
 * "Clues cannot be placed on non-[[Altered]] locations." (each version of act 2). Sentinel Peak is
 * left out: the act's objective, "When an investigator enters Sentinel Peak, advance", resolves
 * before the entering reveals the Peak (RR "Nested Sequences"), so act 2 has left play by the
 * time the Peak's clues are placed; that reveal is the usual way clues reach the Peak while act 2
 * is current.
 */
const noCluesOffTheAlteredPaths: readonly CardRestriction[] = [
  {
    cannot: 'placeClues',
    of: 'eachLocation',
    matching: { withoutTrait: altered, withoutName: 'Sentinel Peak' },
  },
];

/**
 * Act 1, The Path to the Hill, whose reverse side removes every clue from the locations and reveals
 * Ascending Path, the copy of code `ascendingPath` in play (the new one in Return to Where Doom
 * Awaits).
 */
export function thePathToTheHill(ascendingPath: CardCode): CardStats {
  return build.act({
    code: codes.thePathToTheHill,
    name: 'The Path to the Hill',
    stage: 1,
    cluesPerInvestigator: 2,
    atOnce: true,
    abilities: [
      whenAdvanced(
        removeTokens(eachInPlay({ typeCode: 'location' }), 'clue', 'all'),
        revealLocation(onlyCopy(ascendingPath)),
      ),
    ],
  });
}

/**
 * One version of act 2, Ascending the Hill: "Objective – When an investigator enters Sentinel
 * Peak, advance", and its reverse side, which tells what becomes of Seth Bishop.
 */
function ascendingTheHill(code: CardCode, name: string, sethBishop: AbilityEffect[]): CardStats {
  return {
    ...build.act({
      code,
      name,
      stage: 2,
      abilities: [
        whenAnInvestigatorEnters(codes.sentinelPeak, advanceAct()),
        whenAdvanced(...sethBishop),
      ],
    }),
    restrictions: noCluesOffTheAlteredPaths,
  };
}

/** "Put the set-aside Seth Bishop enemy into play at Sentinel Peak." */
const sethAtThePeak = spawnEnemyAt(setAsideCopy(codes.sethBishop), onlyCopy(codes.sentinelPeak));

/** "Sentinel Peak", where a Devotee of the Key stands once it got there. */
const devoteeAtThePeak = eachInPlay({ itself: true, at: onlyCopy(codes.sentinelPeak) });

/**
 * Where Doom Awaits' own cards as printed, entered by hand from ArkhamDB, with the locations'
 * connection symbols read from their pictures. Rules are printed values, keywords and:
 * - agenda 1's reverse side shuffling the encounter discard pile into the deck, agenda 2's ending
 *   the game with R2;
 * - act 1's clues, spent as soon as the group holds them, and its reverse side removing all
 *   clues from the locations and revealing Ascending Path; act 2 (setup picks one of three
 *   versions) keeping clues off non-Altered locations, advancing as an investigator enters
 *   Sentinel Peak, and removing Seth Bishop (v. I) or putting him into play at the Peak (v. II),
 *   with 1 damage per investigator (v. III); act 3's clues spent at Sentinel Peak, ending the game
 *   with R1;
 * - Base of the Hill's and Ascending Path's investigations that put a random set-aside Diverging
 *   or Altered Path into play, once per round for each investigator, Base of the Hill's resign,
 *   Ascending Path closed while unrevealed and Sentinel Peak's 2 clues per investigator to enter
 *   while unrevealed;
 * - each path's forced effect as you reveal it (horror, damage and discards by the actions you
 *   have left, doom per investigator, Frozen Spring ending your turn, Dimensional Gap's enemy
 *   spawning there) and Destroyed Path's investigation that removes its doom;
 * - Devotee of the Key moving toward Sentinel Peak at the end of the enemy phase, or discarded
 *   there for 2 doom on the agenda; Rites Howled's discards and Vortex of Time's tests.
 *
 * By hand, from the cards' details: Sentinel Peak's damage for a Hex card drawn there, Crazed
 * Shoggoth killing whom its attack would defeat, Rites Howled's weaknesses shuffled back in at an
 * Altered location, and Spaces Between.
 */
const whereDoomAwaitsOwnCardDefs: readonly CardStats[] = [
  build.agenda({
    code: codes.callingForthTheOldOnes,
    name: 'Calling Forth the Old Ones',
    stage: 1,
    doom: 12,
    abilities: [whenAdvanced(shuffleEncounterDiscard())],
  }),
  build.agenda({
    code: codes.beckoningForPower,
    name: 'Beckoning for Power',
    stage: 2,
    doom: 10,
    abilities: [whenAdvanced(endScenario(resolutions.yogSothothEscaped))],
  }),
  thePathToTheHill(codes.ascendingPath),
  ascendingTheHill(codes.ascendingTheHillV1, 'Ascending the Hill (v. I)', [
    move(setAsideCopy(codes.sethBishop), outOfGame),
  ]),
  ascendingTheHill(codes.ascendingTheHillV2, 'Ascending the Hill (v. II)', [sethAtThePeak]),
  ascendingTheHill(codes.ascendingTheHillV3, 'Ascending the Hill (v. III)', [
    sethAtThePeak,
    placeTokens(onlyCopy(codes.sethBishop), 'damage', perInvestigator(1)),
  ]),
  build.act({
    code: codes.theGateOpens,
    name: 'The Gate Opens',
    stage: 3,
    cluesPerInvestigator: 2,
    spentAt: codes.sentinelPeak,
    abilities: [whenAdvanced(endScenario(resolutions.enteredTheGate))],
  }),
  build.location({
    code: codes.baseOfTheHill,
    name: 'Base of the Hill',
    shroud: 3,
    cluesPerInvestigator: 0,
    traits: ['Dunwich', 'Sentinel Hill'],
    symbol: 'triangle',
    connectsTo: ['square', 'plus', 'tilde', 'hourglass'],
    actions: [findAPath(codes.baseOfTheHill, { withoutTrait: altered }), resignAction()],
  }),
  build.location({
    code: codes.ascendingPath,
    name: 'Ascending Path',
    shroud: 3,
    cluesPerInvestigator: 0,
    traits: ['Dunwich', 'Sentinel Hill'],
    symbol: 'square',
    connectsTo: ['triangle', 'diamond', 't', 'double_slash', 'moon'],
    actions: [findAPath(codes.ascendingPath, { trait: altered })],
    restrictions: [{ cannot: 'moveInto', of: 'self', unrevealed: true }],
  }),
  build.location({
    code: codes.sentinelPeak,
    name: 'Sentinel Peak',
    shroud: 4,
    cluesPerInvestigator: 2,
    traits: ['Dunwich', 'Sentinel Hill'],
    victory: 2,
    symbol: 'diamond',
    connectsTo: ['square'],
    enterCost: { spend: 'groupClues', amount: perInvestigator(2) },
  }),
  path('Diverging Path', {
    code: codes.slaughteredWoods,
    name: 'Slaughtered Woods',
    shroud: 2,
    clues: 1,
    symbol: 'plus',
    connectsTo: ['triangle', 'hourglass'],
    abilities: [withNoActionsRemaining(whenRevealed(takeHorror(2)))],
  }),
  path('Diverging Path', {
    code: codes.eerieGlade,
    name: 'Eerie Glade',
    shroud: 4,
    clues: 1,
    symbol: 'hourglass',
    connectsTo: ['triangle', 'plus'],
    abilities: [whenRevealed(timesValueOf(actionsRemaining, discardTopOfDeck(2)))],
  }),
  path('Diverging Path', {
    code: codes.destroyedPath,
    name: 'Destroyed Path',
    shroud: 3,
    clues: 0,
    symbol: 'tilde',
    connectsTo: ['triangle', 'double_slash'],
    abilities: [whenRevealed(placeTokens(self(), 'doom', perInvestigator(1)))],
    actions: [{ effects: [investigateInstead(removeDoomFrom(self(), 1))] }],
  }),
  path('Diverging Path', {
    code: codes.frozenSpring,
    name: 'Frozen Spring',
    shroud: 3,
    clues: 1,
    symbol: 'plus',
    connectsTo: ['triangle', 'hourglass'],
    abilities: [whenRevealed(loseActions('all'), endYourTurn())],
  }),
  path('Altered Path', {
    code: codes.dimensionalGap,
    name: 'Dimensional Gap',
    shroud: 3,
    clues: 1,
    symbol: 't',
    connectsTo: ['square', 'moon'],
    abilities: [
      whenRevealed(
        discardEncounterCardsUntil({ typeCode: 'enemy' }),
        forEachCard(
          eachInZone(encounterDiscard, { typeCode: 'enemy', first: fixed(1) }),
          spawnEnemyAt(thatCard(), self()),
        ),
        refillEncounterDeck(),
      ),
    ],
  }),
  path('Altered Path', {
    code: codes.aTearInThePath,
    name: 'A Tear in the Path',
    shroud: 3,
    clues: 1,
    symbol: 'double_slash',
    connectsTo: ['square', 'tilde'],
    abilities: [withNoActionsRemaining(whenRevealed(takeDamage(2)))],
  }),
  path('Altered Path', {
    code: codes.uprootedWoods,
    name: 'Uprooted Woods',
    shroud: 2,
    clues: 1,
    symbol: 'moon',
    connectsTo: ['square', 't'],
    abilities: [withNoActionsRemaining(whenRevealed(discardTopOfDeck(5)))],
  }),
  path('Altered Path', {
    code: codes.lostMemories,
    name: 'Lost Memories',
    shroud: 2,
    clues: 1,
    symbol: 't',
    connectsTo: ['square', 'moon'],
    abilities: [whenRevealed(amountForEach(actionsRemaining, takeHorror(1)))],
  }),
  build.enemy({
    code: codes.sethBishop,
    name: 'Seth Bishop',
    unique: true,
    traits: ['Humanoid', 'Sorcerer', 'Elite'],
    fight: 5,
    evade: 5,
    health: perInvestigator(3),
    damage: 1,
    horror: 1,
    victory: 1,
    keywords: [{ name: 'retaliate' }],
  }),
  build.enemy({
    code: codes.devoteeOfTheKey,
    name: 'Devotee of the Key',
    traits: ['Humanoid', 'Sorcerer'],
    quantity: 2,
    fight: 3,
    evade: 3,
    health: fixed(3),
    damage: 1,
    horror: 1,
    keywords: [spawn('Base of the Hill')],
    abilities: [
      // Both read where it stands as the phase ends, so one reaching the Peak waits there a round.
      ifThereAre(
        devoteeAtThePeak,
        { max: 0 },
        atEndOfPhase(
          'enemy',
          moveEnemyTowards(self(), onlyCopy(codes.sentinelPeak), { forced: true }),
        ),
      ),
      ifThereAre(
        devoteeAtThePeak,
        { min: 1 },
        atEndOfPhase('enemy', discard(self()), placeDoomOnAgenda(2)),
      ),
    ],
  }),
  build.enemy({
    code: codes.crazedShoggoth,
    name: 'Crazed Shoggoth',
    traits: ['Monster', 'Shoggoth'],
    fight: 3,
    evade: 4,
    health: fixed(6),
    damage: 2,
    horror: 2,
    victory: 1,
    keywords: [spawn('Nearest [[Altered]] location')],
  }),
  build.treachery({
    code: codes.ritesHowled,
    name: 'Rites Howled',
    traits: ['Hex'],
    quantity: 3,
    abilities: [forEachInvestigator(whenRevealed(discardTopOfDeck(3)))],
  }),
  build.treachery({
    code: codes.spacesBetween,
    name: 'Spaces Between',
    traits: ['Hex', 'Hazard'],
    quantity: 3,
    byHand: true,
    usualPlaces: { threatArea: false, location: false },
    revelationTests: [],
    revelationWounds: [],
    revelationDoom: [],
  }),
  build.treachery({
    code: codes.vortexOfTime,
    name: 'Vortex of Time',
    traits: ['Hex', 'Hazard'],
    quantity: 3,
    abilities: [
      forEachInvestigator(whenRevealed(skillTest('willpower', 4, { onFail: [takeDamage(2)] })), {
        atLocationWith: { trait: trait('Sentinel Hill') },
      }),
    ],
  }),
];

/**
 * Every card the scenario plays with: its own, the shared Dunwich sets, and Striking Fear, Ancient
 * Evils and Chilling Cold as the Core Set's scenarios play them.
 */
export const whereDoomAwaitsCardDefs: readonly CardStats[] = [
  ...whereDoomAwaitsOwnCardDefs,
  ...dunwichEncounterCardDefs,
  ...theGatheringCardDefs.filter(
    (card) =>
      card.encounterCode === sets.strikingFear ||
      card.encounterCode === sets.ancientEvils ||
      card.encounterCode === sets.chillingCold,
  ),
];

/** Card data for Where Doom Awaits; put it in the `EngineContext` to play it. */
export const whereDoomAwaitsCards: CardDb = cardDbFrom(whereDoomAwaitsCardDefs);
