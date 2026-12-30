import {
  afterYouFail,
  advanceAct,
  advanceActByYou,
  shuffleRandomBasicWeaknessIntoDeck,
  afterAttacking,
  afterTheLastClueIsDiscovered,
  afterYouDefeatOrEvadeHere,
  afterYouDraw,
  alsoIf,
  amountForEach,
  anEnemy,
  atEndOfRound,
  cardCode,
  cardDbFrom,
  cluesToDiscoverAt,
  checkDoomThreshold,
  decisionId,
  drawCards,
  eachEnemy,
  direct,
  discardEncounterCardsUntil,
  discardAtRandom,
  discardHandDownTo,
  digForWeakness,
  discardTopOfDeck,
  shuffleWeaknessIntoDeck,
  whoeverResolvesIt,
  discoverClues,
  eachInZone,
  encounterDiscard,
  refillEncounterDeck,
  removeResourcesFromSelf,
  shuffleEncounterDiscard,
  tokensOn,
  eachInPlay,
  eachInvestigator,
  encounterSetCode,
  endScenario,
  explorationDeck,
  exploreAction,
  explores,
  fixed,
  flipYourCluesToDoom,
  loseActions,
  forEachCard,
  ifCondition,
  ifYouHave,
  reaction,
  locationOf,
  not,
  onChosen,
  onlyCopy,
  perInvestigator,
  placeDoomOn,
  placeDoomOnAgenda,
  placeDoomOnSelf,
  placeResourcesOnSelf,
  plusDifficultyIf,
  replaceStageDeck,
  resolutionId,
  scenarioDeck,
  self,
  skillTest,
  spawnEnemyAt,
  statOf,
  takeDamage,
  takeDamageAndHorror,
  takeHorror,
  thatCard,
  thereAre,
  thisIsReady,
  trait,
  victoryDisplay,
  whenAdvanced,
  whenEnemyDefeated,
  whenEntersPlay,
  whenRevealed,
  you,
  youMustEither,
  move,
  type Ability,
  type AbilityCondition,
  type AbilityEffect,
  type CardAction,
  type Modifier,
  type CardDb,
  type CardStats,
  type DifficultyChange,
} from '@arkham/engine';
import { DOOM_OF_EZTLI_CODES, doomOfEztliCardDefs } from '../the_doom_of_eztli/cards';
import { setBuilders, spawn } from '../card_builders';
import { harbingerReturns } from '../the_forgotten_age/harbinger';
import { MIDNIGHT_MASKS_SETS, theMidnightMasksCardDefs } from '../the_midnight_masks/cards';
import {
  FORGOTTEN_AGE_SETS,
  forgottenAgeEncounterCardDefs,
  poisonsWithItsAttack,
} from '../the_forgotten_age/encounter_sets';

/**
 * ArkhamDB encounter set codes of The Boundary Beyond, The Forgotten Age's fourth scenario: its own
 * set and the sets its setup gathers.
 */
export const BOUNDARY_BEYOND_SETS = {
  theBoundaryBeyond: encounterSetCode('the_boundary_beyond'),
  ...FORGOTTEN_AGE_SETS,
  darkCult: MIDNIGHT_MASKS_SETS.darkCult,
} as const;

/** ArkhamDB card codes of the scenario's cards that its definition refers to by name. */
export const BOUNDARY_BEYOND_CODES = {
  reference: cardCode('04161'),
  theBoundaryBroken: cardCode('04162'),
  theBarrierIsThin: cardCode('04163'),
  timeCollapsing: cardCode('04164'),
  crossingTheThreshold: cardCode('04165'),
  pastAndPresent: cardCode('04166'),
  theReturnTrip: cardCode('04167'),
  templeRuins: cardCode('04168'),
  metropolitanCathedral: cardCode('04169'),
  chapultepecPark: cardCode('04170'),
  zocalo: cardCode('04171'),
  xochimilco: cardCode('04172'),
  coyoacan: cardCode('04173'),
  temploMayorSerpents: cardCode('04174'),
  temploMayorWeakness: cardCode('04175'),
  templesOfTenochtitlanDamage: cardCode('04176'),
  templesOfTenochtitlanDoom: cardCode('04177'),
  chapultepecHillDiscard: cardCode('04178'),
  chapultepecHillHex: cardCode('04179'),
  canalsOfTenochtitlanExhausted: cardCode('04180'),
  canalsOfTenochtitlanResources: cardCode('04181'),
  lakeXochimilcoActions: cardCode('04182'),
  lakeXochimilcoHorror: cardCode('04183'),
  sacredWoodsDeck: cardCode('04184'),
  sacredWoodsAssets: cardCode('04185'),
  padmaAmrita: cardCode('04186'),
  serpentOfTenochtitlan: cardCode('04187'),
  handOfTheBrotherhood: cardCode('04188'),
  windowToAnotherTime: cardCode('04189'),
  timelineDestabilization: cardCode('04190'),
  aTearInTime: cardCode('04090'),
  lostInTime: cardCode('04091'),
} as const;

/** The Boundary Beyond's resolutions: R1 back through the rift (act 3), R2 left behind (agenda 3). */
export const BOUNDARY_BEYOND_RESOLUTIONS = {
  backThroughTheRift: resolutionId('R1'),
  leftBehind: resolutionId('R2'),
} as const;

const sets = BOUNDARY_BEYOND_SETS;
const codes = BOUNDARY_BEYOND_CODES;
const build = setBuilders(sets.theBoundaryBeyond);
const exploration = scenarioDeck(explorationDeck);
const ancient = trait('Ancient');
const tenochtitlan = trait('Tenochtitlán');
const presentDay = trait('Present-Day');
const windowKey = 'scenario.theBoundaryBeyond.windowToAnotherTime';
const coyoacanKey = 'scenario.theBoundaryBeyond.coyoacan';

/** The Present-Day locations' Explore: for an Ancient location with their own symbol, on top. */
const exploreOnTop = (): CardAction => exploreAction(explorationDeck, 'matchingSymbol');

/** "+1 difficulty for each [[Ancient]] location in play" (at most six are). */
const plusOnePerAncientLocation: DifficultyChange[] = [1, 2, 3, 4, 5, 6].map((count) =>
  plusDifficultyIf(
    thereAre(eachInPlay({ typeCode: 'location', trait: ancient }), { min: count }),
    1,
  ),
);

/**
 * There are clues on the location its action's taker can discover: an ability that would change
 * nothing can't be initiated, so its cost isn't paid for nothing.
 */
const cluesHere: AbilityCondition = { kind: 'valueOf', value: cluesToDiscoverAt(self()), min: 1 };

/** "(Group limit once per round.)" on an Ancient location's action. */
const groupLimitOncePerRound = { limit: { per: 'round', group: true } } as const;

/**
 * "While you are investigating [this location], if you have 3 or fewer remaining [health /
 * sanity], [it] gets -2 shroud" (Temples of Tenochtitlán, Lake Xochimilco).
 */
const lowersItsShroudAt3OrFewer = (remaining: 'remainingHealth' | 'remainingSanity'): Modifier => ({
  value: 'shroud',
  of: 'self',
  whileInvestigating: true,
  by: -2,
  while: { kind: 'valueOf', value: statOf(you(), remaining), max: 3 },
});

/** "While [this enemy] is at an [[Ancient]] location with clues on it" (Serpent of Tenochtitlán). */
const atAncientLocationWithClues = thereAre(
  eachInPlay({
    typeCode: 'location',
    trait: ancient,
    at: locationOf(self()),
    holding: { token: 'clue', min: 1 },
  }),
  { min: 1 },
);

/**
 * Act and agenda 2's reverse sides, up to removing the other deck: the [[Tenochtitlán]] locations
 * `leaving` names go to the victory display, the Present-Day ones beneath taking their place; an
 * Ancient location with the matching symbol is placed on top of each Present-Day location; each
 * investigator loses their clues; Padma Amrita spawns in Templo Mayor, whichever version of it
 * is in play.
 */
function intoThePast(leaving: Parameters<typeof eachInPlay>[0]): AbilityEffect[] {
  return [
    forEachCard(eachInPlay(leaving), {
      type: 'UncoverLocation',
      locationId: thatCard(),
      to: victoryDisplay,
    }),
    forEachCard(eachInPlay({ typeCode: 'location', trait: presentDay }), {
      type: 'CoverLocation',
      locationId: thatCard(),
      deck: explorationDeck,
    }),
    {
      type: 'MoveTokens',
      token: 'clue',
      amount: 'all',
      from: { investigator: eachInvestigator() },
      to: 'pool',
    },
    spawnEnemyAt(onlyCopy(codes.padmaAmrita), {
      ref: 'pick',
      among: eachInPlay({ typeCode: 'location', name: 'Templo Mayor' }),
      chooser: 'lead',
    }),
  ];
}

/**
 * Crossing the Threshold's objective, "After the first [[Tenochtitlán]] location enters play by
 * exploring successfully, advance": heard as an exploration ends with its explorer moved to the
 * place found (`explored`, whose subject is that place), here a Tenochtitlán location put on top
 * of a Present-Day one. The act is gone once it advances, so only the first one counts.
 */
const firstTenochtitlanExplored: Ability = {
  window: { on: 'explored', filter: { typeCode: 'location', trait: tenochtitlan } },
  effects: [advanceActByYou()],
};

/**
 * Crossing the Threshold's reverse side: "The investigator who just put a [[Tenochtitlán]] location
 * into play by exploring successfully must test [willpower] (4). If he or she fails, he or she must
 * search the collection for a random basic [[Madness]] or [[Injury]] weakness and shuffle it into
 * his or her deck." An act advanced by hand names no explorer, so the group picks who tests.
 */
const explorerTestsWillpower: Ability = whenAdvanced(
  onChosen(
    whoeverResolvesIt(),
    skillTest('willpower', 4, {
      onFail: [shuffleRandomBasicWeaknessIntoDeck(trait('Madness'), trait('Injury'))],
    }),
  ),
);

/**
 * Past and Present's objective, "If there are 6 [[Tenochtitlán]] locations in play with no clues
 * on them, advance": read as a clue is discovered and as the act turns up, the moments the count
 * can change. The Tenochtitlán locations are single-sided and enter play revealed with their
 * clues, so `revealed` changes nothing here; it keeps the count to locations that got their clues.
 */
const sixTenochtitlanCleared: readonly Ability[] = (() => {
  const cleared = thereAre(
    eachInPlay({
      typeCode: 'location',
      trait: tenochtitlan,
      revealed: true,
      holding: { token: 'clue', max: 0 },
    }),
    { min: 6 },
  );
  return [
    { window: { on: 'becameCurrent' }, condition: cleared, effects: [advanceAct()] },
    {
      window: { on: 'cluesDiscovered', of: 'currentActOrAgenda' },
      condition: cleared,
      effects: [advanceAct()],
    },
  ];
})();

/**
 * The scenario's own cards as printed, entered by hand from ArkhamDB, the connection symbols read
 * from the card pictures (both sides of a Present-Day location print the same). Rules are printed
 * values, keywords, the Present-Day locations' Explore actions (their costs where the game tracks
 * them), Chapultepec Park's horror after a failed [willpower] test there, the Cathedral's "take 1 horror: draw 2 cards" (the drawing left to the players), act 1's reverse side's [willpower] test (its weakness left to the players), act and agenda 2's reverse sides, agenda 1's reverse side bringing back the Harbinger of Valusia while the log says it is still alive (`harbingerReturns`), act 3's Padma Amrita objective, the agendas' and act
 * 3's resolutions, the acts' objectives (act 1's first Tenochtitlán location explored, act 2's 6
 * cleared Tenochtitlán locations, act 3's clue spend in either Templo Mayor), Window to Another
 * Time, Timeline Destabilization and the Ancient locations' "after it enters play" effects on the
 * investigators there (the discards left to the players), an enemy or the location itself, one
 * Templo Mayor's dig for a Serpent enemy and the other's for a weakness (left to the players),
 * the Canals' shroud and evade changes and resource discard, Chapultepec Hill's -2
 * [willpower] and its clue after a drawn Hex, Templo Mayor's clue after a defeated or evaded
 * Serpent, the Serpent of Tenochtitlán's changing keywords and its poison, Padma Amrita's
 * lock on the Ancient locations' clues and what follows her attack, the Hand of the
 * Brotherhood's doom and its lock on the abilities of the locations around it, Xochimilco's
 * ban on gaining resources, and Sacred Woods' higher card costs. By hand:
 * - the Present-Day locations' costs on player cards (6 cards in hand at the Cathedral, discards
 *   at the Zócalo);
 * - Sacred Woods' -1 shroud for each asset its investigator controls. The
 *   actions of Templo Mayor ("Shuffle a weakness from your discard pile into your deck"),
 *   Chapultepec Hill ("Discard your hand of at least 3 cards") and Sacred Woods ("If you
 *   have no cards remaining in your deck") are offered whatever the investigator holds, as the game
 *   holds no player cards.
 */
const boundaryBeyondOwnCardDefs: readonly CardStats[] = [
  build.agenda({
    code: codes.theBoundaryBroken,
    name: 'The Boundary, Broken',
    stage: 1,
    doom: 8,
    abilities: harbingerReturns(6),
  }),
  build.agenda({
    code: codes.theBarrierIsThin,
    name: 'The Barrier Is Thin',
    stage: 2,
    doom: 5,
    abilities: [
      whenAdvanced(
        ...intoThePast({
          typeCode: 'location',
          trait: tenochtitlan,
          holding: { token: 'clue', max: 0 },
        }),
        replaceStageDeck('act', onlyCopy(codes.theReturnTrip)),
      ),
    ],
  }),
  build.agenda({
    code: codes.timeCollapsing,
    name: 'Time Collapsing',
    stage: 3,
    doom: 6,
    abilities: [whenAdvanced(endScenario(BOUNDARY_BEYOND_RESOLUTIONS.leftBehind))],
  }),
  build.act({
    code: codes.crossingTheThreshold,
    name: 'Crossing the Threshold',
    stage: 1,
    abilities: [firstTenochtitlanExplored, explorerTestsWillpower],
  }),
  build.act({
    code: codes.pastAndPresent,
    name: 'Past and Present',
    stage: 2,
    abilities: [
      ...sixTenochtitlanCleared,
      whenAdvanced(
        ...intoThePast({ typeCode: 'location', trait: tenochtitlan }),
        replaceStageDeck('agenda', onlyCopy(codes.timeCollapsing)),
      ),
    ],
  }),
  build.act({
    code: codes.theReturnTrip,
    name: 'The Return Trip',
    stage: 3,
    cluesPerInvestigator: 2,
    spentAt: [codes.temploMayorSerpents, codes.temploMayorWeakness],
    abilities: [
      whenEnemyDefeated(codes.padmaAmrita, advanceAct()),
      whenAdvanced(endScenario(BOUNDARY_BEYOND_RESOLUTIONS.backThroughTheRift)),
    ],
  }),
  build.location({
    code: codes.templeRuins,
    name: 'Temple Ruins',
    traits: ['Mexico City', 'Present-Day'],
    shroud: 4,
    cluesPerInvestigator: 0,
    symbol: 'circle',
    connectsTo: ['diamond', 'star'],
    actions: [{ ...exploreOnTop(), actions: 2 }],
  }),
  build.location({
    code: codes.metropolitanCathedral,
    name: 'Metropolitan Cathedral',
    traits: ['Mexico City', 'Present-Day'],
    shroud: 3,
    cluesPerInvestigator: 0,
    symbol: 'square',
    connectsTo: ['diamond'],
    actions: [
      { effects: [takeHorror(1), drawCards(2)] },
      // "If you have 6 or more cards in your hand": the players check their hand.
      exploreOnTop(),
    ],
  }),
  build.location({
    code: codes.chapultepecPark,
    name: 'Chapultepec Park',
    traits: ['Mexico City', 'Present-Day'],
    shroud: 1,
    cluesPerInvestigator: 0,
    symbol: 'triangle',
    connectsTo: ['star'],
    abilities: [afterYouFail('willpower', takeHorror(1))],
    actions: [
      {
        effects: [
          skillTest('willpower', 3, { onPass: [explores(explorationDeck, 'matchingSymbol')] }),
        ],
      },
    ],
  }),
  build.location({
    code: codes.zocalo,
    name: 'Zócalo',
    traits: ['Mexico City', 'Present-Day'],
    shroud: 3,
    cluesPerInvestigator: 0,
    symbol: 'diamond',
    connectsTo: ['heart', 'square', 'star', 'circle'],
    // "Discard cards with a total combined cost of at least 5 from your hand": by the players.
    actions: [exploreOnTop()],
  }),
  build.location({
    code: codes.xochimilco,
    name: 'Xochimilco',
    traits: ['Mexico City', 'Present-Day'],
    shroud: 4,
    cluesPerInvestigator: 0,
    symbol: 'heart',
    connectsTo: ['diamond', 'star'],
    // "While you are at Xochimilco, you cannot gain resources."
    restrictions: [{ cannot: ['gain'], what: 'resources', of: 'investigatorsHere' }],
    actions: [{ ...exploreOnTop(), cost: { spend: 'resources', amount: fixed(3) } }],
  }),
  build.location({
    code: codes.coyoacan,
    name: 'Coyoacán',
    traits: ['Mexico City', 'Present-Day'],
    shroud: 2,
    cluesPerInvestigator: 0,
    symbol: 'star',
    connectsTo: ['diamond', 'triangle', 'circle', 'heart'],
    actions: [
      {
        effects: [
          youMustEither(decisionId('coyoacan'), `${coyoacanKey}.prompt`, [
            {
              id: 'damage',
              label: `${coyoacanKey}.damage`,
              effects: [takeDamage(1), explores(explorationDeck, 'matchingSymbol')],
            },
            {
              id: 'horror',
              label: `${coyoacanKey}.horror`,
              effects: [takeHorror(1), explores(explorationDeck, 'matchingSymbol')],
            },
          ]),
        ],
      },
    ],
  }),
  ancientLocation({
    code: codes.temploMayorSerpents,
    name: 'Templo Mayor',
    shroud: 4,
    cluesPerInvestigator: 1,
    symbol: 'circle',
    connectsTo: ['square', 'triangle'],
    abilities: [
      serpentSpawnsInTemploMayor(),
      reaction(
        ifCondition(
          cluesHere,
          afterYouDefeatOrEvadeHere({ trait: trait('Serpent') }, discoverClues(1, self())),
        ),
        { per: 'phase', group: true },
      ),
    ],
  }),
  ancientLocation({
    code: codes.temploMayorWeakness,
    name: 'Templo Mayor',
    shroud: 2,
    cluesPerInvestigator: 2,
    symbol: 'circle',
    connectsTo: ['square', 'triangle'],
    abilities: [whenEntersPlay(digForWeakness(whoeverResolvesIt()))],
    // "Shuffle a weakness from your discard pile into your deck": the players check their pile.
    actions: [
      {
        ...groupLimitOncePerRound,
        condition: cluesHere,
        effects: [shuffleWeaknessIntoDeck(), discoverClues(2, self())],
      },
    ],
  }),
  ancientLocation({
    code: codes.templesOfTenochtitlanDamage,
    name: 'Temples of Tenochtitlán',
    shroud: 3,
    cluesPerInvestigator: 1,
    symbol: 'square',
    connectsTo: ['diamond', 'circle'],
    abilities: [whenEntersPlay(direct(takeDamage(1, eachInvestigator({ at: self() }))))],
    modifiers: [lowersItsShroudAt3OrFewer('remainingHealth')],
  }),
  ancientLocation({
    code: codes.templesOfTenochtitlanDoom,
    name: 'Temples of Tenochtitlán',
    shroud: 2,
    cluesPerInvestigator: 2,
    symbol: 'square',
    connectsTo: ['diamond', 'circle'],
    // "The nearest enemy" from this location: act and agenda 2 place it with no explorer there.
    abilities: [
      whenEntersPlay(
        placeDoomOn(
          {
            ref: 'pick',
            among: eachEnemy(),
            best: { measure: { kind: 'distance', from: 'self' }, extreme: 'fewest' },
            chooser: 'lead',
          },
          1,
        ),
      ),
    ],
    actions: [
      {
        ...groupLimitOncePerRound,
        condition: {
          kind: 'allOf',
          conditions: [cluesHere, thereAre(eachEnemy({ takesDoom: true }), { min: 1 })],
        },
        effects: [
          onChosen(
            anEnemy({ takesDoom: true }),
            placeDoomOn(thatCard(), 1),
            discoverClues(2, self()),
          ),
        ],
      },
    ],
  }),
  ancientLocation({
    code: codes.chapultepecHillDiscard,
    name: 'Chapultepec Hill',
    shroud: 2,
    cluesPerInvestigator: 2,
    symbol: 'triangle',
    connectsTo: ['star', 'circle'],
    abilities: [whenEntersPlay(discardAtRandom(2, eachInvestigator({ at: self() })))],
    // "Discard your hand of at least 3 cards": the players check their hand.
    actions: [
      {
        ...groupLimitOncePerRound,
        condition: cluesHere,
        effects: [discardHandDownTo(0), discoverClues(2, self())],
      },
    ],
  }),
  ancientLocation({
    code: codes.chapultepecHillHex,
    name: 'Chapultepec Hill',
    shroud: 4,
    cluesPerInvestigator: 1,
    symbol: 'triangle',
    connectsTo: ['star', 'circle'],
    modifiers: [{ value: 'willpower', of: 'investigatorsHere', by: -2 }],
    abilities: [
      reaction(
        ifCondition(cluesHere, afterYouDraw({ trait: trait('Hex') }, discoverClues(1, self()))),
        { per: 'phase', group: true },
      ),
    ],
  }),
  ancientLocation({
    code: codes.canalsOfTenochtitlanExhausted,
    name: 'Canals of Tenochtitlán',
    shroud: 5,
    cluesPerInvestigator: 1,
    symbol: 'diamond',
    connectsTo: ['heart', 'square'],
    modifiers: [
      { value: 'evade', of: 'enemiesHere', by: 2 },
      {
        value: 'shroud',
        of: 'self',
        by: -3,
        while: thereAre(eachEnemy({ at: self(), exhausted: true }), { min: 1 }),
      },
    ],
  }),
  ancientLocation({
    code: codes.canalsOfTenochtitlanResources,
    name: 'Canals of Tenochtitlán',
    shroud: 2,
    cluesPerInvestigator: 1,
    symbol: 'diamond',
    connectsTo: ['heart', 'square'],
    abilities: [whenEntersPlay(placeResourcesOnSelf(4)), atEndOfRound(removeResourcesFromSelf(1))],
    modifiers: [{ value: 'shroud', of: 'self', by: { per: tokensOn(self(), 'resource'), by: 1 } }],
  }),
  ancientLocation({
    code: codes.lakeXochimilcoActions,
    name: 'Lake Xochimilco',
    shroud: 2,
    cluesPerInvestigator: 1,
    symbol: 'heart',
    connectsTo: ['diamond', 'star'],
    abilities: [
      { ...whenEntersPlay(loseActions('all')), forEach: eachInvestigator({ at: self() }) },
    ],
    modifiers: [
      {
        value: 'shroud',
        of: 'self',
        whileInvestigating: true,
        by: { per: statOf(you(), 'remainingActions'), by: 2 },
      },
    ],
  }),
  ancientLocation({
    code: codes.lakeXochimilcoHorror,
    name: 'Lake Xochimilco',
    shroud: 4,
    cluesPerInvestigator: 2,
    symbol: 'heart',
    connectsTo: ['diamond', 'star'],
    abilities: [whenEntersPlay(direct(takeHorror(1, eachInvestigator({ at: self() }))))],
    modifiers: [lowersItsShroudAt3OrFewer('remainingSanity')],
  }),
  ancientLocation({
    code: codes.sacredWoodsDeck,
    name: 'Sacred Woods',
    shroud: 4,
    cluesPerInvestigator: 1,
    symbol: 'star',
    connectsTo: ['heart', 'triangle'],
    abilities: [whenEntersPlay(discardTopOfDeck(10, eachInvestigator({ at: self() })))],
    // "If you have no cards remaining in your deck": the players check their deck.
    actions: [
      {
        condition: cluesHere,
        effects: [amountForEach(tokensOn(self(), 'clue'), discoverClues(1, self()))],
      },
    ],
  }),
  ancientLocation({
    code: codes.sacredWoodsAssets,
    name: 'Sacred Woods',
    shroud: 6,
    cluesPerInvestigator: 1,
    symbol: 'star',
    connectsTo: ['heart', 'triangle'],
    // "While you are investigating Sacred Woods, it gets -1 shroud for each asset you control": the
    // players count their assets, which the app only partly knows.
    modifiers: [{ value: 'cardCost', of: 'investigatorsHere', by: 2 }],
  }),
  build.enemy({
    code: codes.padmaAmrita,
    name: 'Padma Amrita',
    traits: ['Humanoid', 'Serpent', 'Servitor', 'Elite'],
    unique: true,
    fight: 5,
    evade: 3,
    health: perInvestigator(3),
    damage: 0,
    horror: 0,
    victory: 2,
    vengeance: 2,
    keywords: [{ name: 'alert' }, { name: 'retaliate' }, { name: 'hunter' }],
    restrictions: [
      {
        cannot: 'discoverClues',
        of: 'eachLocation',
        matching: { trait: ancient },
        whileReady: true,
      },
    ],
    abilities: [
      ifYouHave('clue', { min: 1 }, afterAttacking(flipYourCluesToDoom(1))),
      ifYouHave('clue', { max: 0 }, afterAttacking(takeHorror(3))),
    ],
  }),
  build.enemy({
    code: codes.serpentOfTenochtitlan,
    name: 'Serpent of Tenochtitlán',
    traits: ['Humanoid', 'Monster', 'Serpent'],
    fight: 3,
    evade: 3,
    health: fixed(5),
    damage: 1,
    horror: 1,
    victory: 1,
    vengeance: 1,
    keywordGrants: [
      { gains: 'retaliate', of: 'self', while: atAncientLocationWithClues },
      { gains: 'alert', of: 'self', while: atAncientLocationWithClues },
      { gains: 'hunter', of: 'self', while: not(atAncientLocationWithClues) },
    ],
    abilities: [poisonsWithItsAttack],
  }),
  build.enemy({
    code: codes.handOfTheBrotherhood,
    name: 'Hand of the Brotherhood',
    traits: ['Humanoid', 'Cultist'],
    fight: 2,
    evade: 2,
    health: fixed(2),
    damage: 0,
    horror: 1,
    quantity: 2,
    keywords: [spawn('Any empty location')],
    restrictions: [
      {
        cannot: ['trigger'],
        what: 'actions',
        of: 'investigatorsHereOrConnecting',
        with: { typeCode: 'location' },
        whileReady: true,
      },
      {
        cannot: ['trigger'],
        what: 'reactions',
        of: 'investigatorsHereOrConnecting',
        with: { typeCode: 'location' },
        whileReady: true,
      },
    ],
    abilities: [
      alsoIf(thisIsReady(), afterTheLastClueIsDiscovered({ trait: ancient }, placeDoomOnSelf(1))),
    ],
  }),
  build.treachery({
    code: codes.windowToAnotherTime,
    name: 'Window to Another Time',
    traits: ['Hex'],
    quantity: 3,
    keywords: [{ name: 'peril' }],
    abilities: [
      whenRevealed(
        youMustEither(decisionId('windowToAnotherTime'), `${windowKey}.prompt`, [
          {
            id: 'shuffleBack',
            label: `${windowKey}.shuffleBack`,
            when: thereAre(eachInPlay({ typeCode: 'location', trait: ancient }), { min: 1 }),
            effects: [
              {
                type: 'UncoverLocation',
                locationId: {
                  ref: 'pick',
                  among: eachInPlay({ typeCode: 'location', trait: ancient }),
                  chooser: 'you',
                },
                to: exploration,
              },
            ],
          },
          {
            id: 'doom',
            label: `${windowKey}.doom`,
            effects: [placeDoomOnAgenda(1), checkDoomThreshold()],
          },
        ]),
      ),
    ],
  }),
  build.treachery({
    code: codes.timelineDestabilization,
    name: 'Timeline Destabilization',
    traits: ['Hex'],
    quantity: 3,
    abilities: [
      whenRevealed(
        skillTest('willpower', 1, {
          difficultyChanges: plusOnePerAncientLocation,
          onFail: [
            takeDamageAndHorror({ damage: 1, horror: 1 }),
            move(self(), exploration, 'shuffled'),
          ],
        }),
      ),
    ],
  }),
];

/**
 * Templo Mayor's (04174) "Forced - After Templo Mayor enters play: Shuffle the encounter discard
 * pile into the encounter deck. Discard cards from the top of the encounter deck until a
 * [[Serpent]] enemy is discarded. Spawn that enemy here." The discard pile was just shuffled away,
 * so the only Serpent enemy in it is the one the dig stopped at; a deck with none is dug through
 * and refilled, spawning nothing.
 */
function serpentSpawnsInTemploMayor(): Ability {
  const serpent = { typeCode: 'enemy', trait: trait('Serpent') } as const;
  return whenEntersPlay(
    shuffleEncounterDiscard(),
    discardEncounterCardsUntil(serpent),
    forEachCard(
      eachInZone(encounterDiscard, { ...serpent, first: fixed(1) }),
      spawnEnemyAt(thatCard(), self()),
    ),
    refillEncounterDeck(),
  );
}

/** An Ancient [[Tenochtitlán]] location of the exploration deck: single-sided, of this set. */
function ancientLocation(
  options: Omit<Parameters<typeof build.location>[0], 'singleSided' | 'traits'>,
): CardStats {
  return build.location({ ...options, singleSided: true, traits: ['Ancient', 'Tenochtitlán'] });
}

/**
 * Every card the scenario plays with: its own, the shared Forgotten Age sets and the Core Set's
 * Dark Cult, which its setup may gather.
 */
export const boundaryBeyondCardDefs: readonly CardStats[] = [
  ...boundaryBeyondOwnCardDefs,
  ...forgottenAgeEncounterCardDefs,
  ...theMidnightMasksCardDefs.filter((card) => card.encounterCode === sets.darkCult),
  ...doomOfEztliCardDefs.filter((card) => card.code === DOOM_OF_EZTLI_CODES.harbingerOfValusia),
];

/** Card data for The Boundary Beyond; put it in the `EngineContext` to play it. */
export const boundaryBeyondCards: CardDb = cardDbFrom(boundaryBeyondCardDefs);
