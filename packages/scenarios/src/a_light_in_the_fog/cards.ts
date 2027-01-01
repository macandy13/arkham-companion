import {
  addToStoryList,
  advanceAct,
  afterAttacking,
  atStage,
  keysControlled,
  readFlashback,
  removeChaosToken,
  thereAre,
  youMustEither,
  advanceAgenda,
  capture,
  cardCode,
  cardDbFrom,
  cardSteps,
  chaosTokensInBagOrSealed,
  changeFloodLevel,
  duringPhase,
  eachInPlay,
  eachInvestigator,
  eachInZone,
  encounterDeck,
  encounterSetCode,
  endScenario,
  fixed,
  flipBackOver,
  forEachCard,
  freeInvestigator,
  ifCondition,
  lead,
  loseClues,
  mapId,
  move,
  onChosen,
  onlyCopy,
  perInvestigator,
  placeYourKeysOn,
  putLocationIntoPlay,
  raiseBottommostFloods,
  randomCard,
  rememberThat,
  rememberedOf,
  whenAnInvestigatorEnters,
  resignAction,
  resolutionId,
  revealLocation,
  self,
  setAside,
  setAsideCopy,
  skillTest,
  skillTestOfEither,
  trait,
  victoryDisplay,
  decisionId,
  skipToStage,
  spawnEnemyAt,
  spawnEnemyEngagedWith,
  spawnEnemyExhaustedAt,
  thatCard,
  whenAdvanced,
  whenAnInvestigatorIsCaptured,
  whenEachUndefeatedInvestigatorResigned,
  whenRevealed,
  type Ability,
  type AbilityCondition,
  type AbilityEffect,
  type CardAction,
  type CardDb,
  type CardStats,
  type GridCell,
  type Key,
  type RelativeCard,
} from '@arkham/engine';
import { setBuilders } from '../card_builders';
import { GATHERING_SETS, theGatheringCardDefs } from '../the_gathering/cards';
import {
  INNSMOUTH_CODES,
  INNSMOUTH_SETS,
  innsmouthEncounterCardDefs,
  TIDAL_TUNNEL,
} from '../the_innsmouth_conspiracy/encounter_sets';
import { investigatorsHere, youControl } from '../the_innsmouth_conspiracy/keys';
import {
  INNSMOUTH_MEMORIES,
  INNSMOUTH_STORY,
  type InnsmouthMemory,
} from '../the_innsmouth_conspiracy/story';

/** ArkhamDB encounter set code of A Light in the Fog, The Innsmouth Conspiracy's sixth scenario. */
const LIGHT_IN_THE_FOG_SET = encounterSetCode('a_light_in_the_fog');

/** ArkhamDB card codes of the scenario's cards that its definition refers to by name. */
export const LIGHT_IN_THE_FOG_CODES = {
  reference: cardCode('07231'),
  fogOnTheBay: cardCode('07232'),
  unchangingAsTheSea: cardCode('07233'),
  theTideRises: cardCode('07234'),
  terrorAtFalconPoint: cardCode('07235'),
  theLighthouse: cardCode('07236'),
  findingThePath: cardCode('07237'),
  worshippersOfTheDeep: cardCode('07238'),
  falconPointGatehouse: cardCode('07239'),
  lighthouseStairwell: cardCode('07240'),
  lanternRoom: cardCode('07241'),
  falconPointCliffside: cardCode('07242'),
  lighthouseKeepersCottage: cardCode('07243'),
  upperDepths: cardCode('07244'),
  lowerDepths: cardCode('07245'),
  finalDepths: cardCode('07246'),
  shrineToHydra: cardCode('07247'),
  deepOneNursery: cardCode('07248'),
  theMoonRoom: cardCode('07249'),
  sunkenArchives: cardCode('07250'),
  pumpRoom: cardCode('07251'),
  holdingCells: cardCode('07252b'),
  oceirosMarsh: cardCode('07253'),
  deepOneNursemaid: cardCode('07254'),
  deepOneHatchling: cardCode('07255'),
  hideousLullaby: cardCode('07256'),
  kissOfBrine: cardCode('07257'),
  totality: cardCode('07258'),
  worthHisSalt: cardCode('07259'),
  takenCaptive: cardCode('07260'),
} as const;

/**
 * The scenario's resolutions: R1 once someone resigned from the Moon Room, R2 once everyone who
 * resigned did so from the Gatehouse, R3 once the tide can rise no further under agenda 4.
 */
export const LIGHT_IN_THE_FOG_RESOLUTIONS = {
  throughTheMoonRoom: resolutionId('R1'),
  intoTheWoods: resolutionId('R2'),
  drowned: resolutionId('R3'),
} as const;

const codes = LIGHT_IN_THE_FOG_CODES;
const build = setBuilders(LIGHT_IN_THE_FOG_SET);

/** Falcon Point and the caves beneath it, one map with the guide's rows. */
export const FALCON_POINT = mapId('falconPoint');

/** The guide's layout: the Lantern Room above the Stairwell, the Grottos in the same column below. */
export const LIGHTHOUSE_CELLS = {
  lanternRoom: cardSteps(2, 0),
  gatehouse: cardSteps(0, 1),
  cliffside: cardSteps(1, 1),
  stairwell: cardSteps(2, 1),
  cottage: cardSteps(3, 1),
  upperDepths: cardSteps(2, 2),
  lowerDepths: cardSteps(2, 3),
  finalDepths: cardSteps(2, 4),
} as const;

/**
 * "Put random set-aside Tidal Tunnel locations into play until there are exactly 4 locations on
 * each row, except for the row with the Lantern Room": the three places beside each Grotto, in
 * the guide's diagram two to the left and one to the right.
 */
export const TIDAL_TUNNEL_CELLS: readonly GridCell[] = [2, 3, 4].flatMap((row) =>
  [0, 1, 3].map((column) => cardSteps(column, row)),
);

/**
 * Holding Cells' place: "It is not on any existing row or column, and is only connected to Sunken
 * Grotto locations through its connection icons", so half a card off every row and column, right
 * of the caves.
 */
export const HOLDING_CELLS_CELL: GridCell = cardSteps(4.5, 3.5);

/**
 * The Tidal Tunnels of the scenario, one entry per copy: its own five and the Flooded Caverns'
 * four left once "the 2 Underground River locations" are removed, exactly the nine places of
 * `TIDAL_TUNNEL_CELLS`.
 */
export const TIDAL_TUNNELS = [
  codes.shrineToHydra,
  codes.deepOneNursery,
  codes.theMoonRoom,
  codes.sunkenArchives,
  codes.pumpRoom,
  INNSMOUTH_CODES.underwaterCavern,
  INNSMOUTH_CODES.underwaterCavern,
  INNSMOUTH_CODES.tidalPool,
  INNSMOUTH_CODES.tidalPool,
] as const;

/** The revealed names of the Tidal Tunnels, to draw them from among the set-aside locations. */
const TIDAL_TUNNEL_NAMES = [
  'Shrine to Hydra',
  'Deep One Nursery',
  'The Moon Room',
  'Sunken Archives',
  'Pump Room',
  'Underwater Cavern',
  'Tidal Pool',
];

/** The translation key prefix of the scenario's reminders. */
const texts = 'scenario.aLightInTheFog';

/** What the game remembers once an investigator resigns from the Moon Room, for act 3b. */
const RESIGNED_FROM_THE_MOON_ROOM = `${texts}.resignedFromTheMoonRoom`;

/** Every agenda's "Locations on the same row are connected to one another." */
const rowsConnect = { link: 'wholeRow' } as const;

/** An agenda of the scenario: each prints "Locations on the same row are connected to one another." */
const agenda = (options: Parameters<typeof build.agenda>[0]): CardStats => ({
  ...build.agenda(options),
  connections: rowsConnect,
});

/** Agendas 1 and 2: "Forced – When this agenda advances: Move all doom on it to the next agenda." */
const handsItsDoomOn = { keepsDoomOn: ['agenda'], passesOn: ['doom'] } as const;

/**
 * Holding Cells, put into play the first time anyone is captured: "Flip this story card over to
 * its 'Holding Cells' side and put it into play" (Captured!). Nothing once it is in play.
 */
const holdingCellsIntoPlay: AbilityEffect = forEachCard(
  eachInZone(setAside, { code: codes.holdingCells }),
  ...putLocationIntoPlay(thatCard(), FALCON_POINT, { at: HOLDING_CELLS_CELL, withClues: true }),
);

const holdingCells = onlyCopy(codes.holdingCells);

/**
 * "You are captured; place each of your keys on Holding Cells" (Taken Captive): Holding Cells
 * comes into play first if nobody was captured yet, then the keys go, then the investigator.
 */
const capturedWithKeysOn = (keysTo: RelativeCard): AbilityEffect[] => [
  holdingCellsIntoPlay,
  placeYourKeysOn(keysTo),
  capture(holdingCells),
];

/**
 * "Put Sunken Grotto (Lower Depths) into play directly below Sunken Grotto (Upper Depths) and
 * Sunken Grotto (Final Depths) into play directly below Sunken Grotto (Lower Depths). Then, put
 * random set-aside Tidal Tunnel locations into play until there are exactly 4 locations on each
 * row, except for the row with the Lantern Room", shared by act 2b and agenda 2b: one random
 * set-aside Tidal Tunnel for each place, in turn, so each draw is among those left.
 */
const theDepthsOpen: readonly AbilityEffect[] = [
  ...putLocationIntoPlay(codes.lowerDepths, FALCON_POINT, { at: LIGHTHOUSE_CELLS.lowerDepths }),
  ...putLocationIntoPlay(codes.finalDepths, FALCON_POINT, { at: LIGHTHOUSE_CELLS.finalDepths }),
  ...TIDAL_TUNNEL_CELLS.map((at) =>
    onChosen(
      randomCard(eachInZone(setAside, { typeCode: 'location', name: TIDAL_TUNNEL_NAMES })),
      ...putLocationIntoPlay(thatCard(), FALCON_POINT, { at }),
    ),
  ),
];

/** "Shuffle each set-aside copy of [card] into the encounter deck." */
const shuffleSetAsideIntoEncounterDeck = (code: (typeof codes)[keyof typeof codes]) =>
  move(eachInZone(setAside, { code }), encounterDeck, 'shuffled');

/** The Sunken Grotto (Upper Depths), which is the Lighthouse Basement until it is revealed. */
const upperDepths = onlyCopy(codes.upperDepths);

/**
 * "Put the set-aside Lighthouse Basement location into play directly below Lighthouse
 * Stairwell", on act 1b and agenda 1b alike.
 */
const basementIntoPlay = putLocationIntoPlay(codes.upperDepths, FALCON_POINT, {
  at: LIGHTHOUSE_CELLS.upperDepths,
});

/**
 * Agenda 1b, Ambushed!: "Spawn the set-aside Oceiros Marsh enemy engaged with the lead
 * investigator. Place the set-aside blue key on Oceiros Marsh. Shuffle each set-aside copy of
 * Worth His Salt into the encounter deck. Each investigator loses each of their clues. Put the
 * set-aside Lighthouse Basement location into play directly below Lighthouse Stairwell. Advance
 * the act directly to act 2a (do not resolve act 1b)."
 */
const ambushed: Ability = whenAdvanced(
  spawnEnemyEngagedWith(setAsideCopy(codes.oceirosMarsh), lead()),
  { type: 'MoveKey', key: 'blue', to: { kind: 'card', cardId: onlyCopy(codes.oceirosMarsh) } },
  shuffleSetAsideIntoEncounterDeck(codes.worthHisSalt),
  loseClues('all', eachInvestigator()),
  ...basementIntoPlay,
  skipToStage('act', 2),
);

/**
 * Agenda 2b, Seized by Deep Ones: "Each investigator is captured. Place each of their keys on
 * Holding Cells. If Oceiros Marsh is in play, set him aside, out of play. Shuffle each set-aside
 * copy of Taken Captive into the encounter deck. Reveal the Lighthouse Basement." Then the depths
 * open as on act 2b, and the act advances directly to act 3a.
 */
const seizedByDeepOnes: Ability = whenAdvanced(
  holdingCellsIntoPlay,
  placeYourKeysOn(holdingCells, { who: eachInvestigator() }),
  capture(holdingCells, eachInvestigator()),
  move(eachInPlay({ code: codes.oceirosMarsh }), setAside),
  shuffleSetAsideIntoEncounterDeck(codes.takenCaptive),
  revealLocation(upperDepths),
  ...theDepthsOpen,
  skipToStage('act', 3),
);

/**
 * Agenda 3b, Locked In: "Search all out-of-play areas for Oceiros Marsh and spawn him in the
 * Sunken Grotto (Upper Depths). Remove each [[Falcon Point]] location from the game (or add them
 * to the victory display if they have Victory X and no clues on them). Move each enemy and
 * investigator at those locations to Sunken Grotto (Upper Depths). Each other card at those
 * locations is discarded. Find the 4 bottommost locations that can have their flood levels
 * increased. Increase each of their flood levels." He is set aside, or in the victory display
 * after act 2b: both are out of play.
 */
const lockedIn: Ability = whenAdvanced(
  spawnEnemyAt(eachInZone(setAside, { code: codes.oceirosMarsh }), upperDepths),
  spawnEnemyAt(eachInZone(victoryDisplay, { code: codes.oceirosMarsh }), upperDepths),
  forEachCard(eachInPlay({ typeCode: 'location', trait: trait('Falcon Point') }), {
    type: 'RemoveLocation',
    locationId: thatCard(),
    moveTo: upperDepths,
    victory: true,
  }),
  raiseBottommostFloods(4),
);

/** Whether any location in play can still have its flood level increased. */
const aLocationCanFlood: AbilityCondition = {
  kind: 'countOf',
  of: eachInPlay({ typeCode: 'location', floodable: true }),
  min: 1,
};

/**
 * Agenda 4b, Full Tide: "Find the 4 bottommost locations that can have their flood levels
 * increased. Increase each of their flood levels. If you cannot, proceed to (→R3). Otherwise, flip
 * this agenda back over and continue playing." Our reading (no ruling found): "if you cannot"
 * means no location can rise at all, as an effect does as much as it can (Rules Reference,
 * "Effects").
 */
const fullTide: readonly Ability[] = [
  ifCondition(aLocationCanFlood, whenAdvanced(raiseBottommostFloods(4), flipBackOver())),
  ifCondition(
    { kind: 'not', condition: aLocationCanFlood },
    whenAdvanced(endScenario(LIGHT_IN_THE_FOG_RESOLUTIONS.drowned)),
  ),
];

/**
 * Act 1b, Eavesdropping on the Enemy: "Spawn the set-aside Oceiros Marsh enemy in Lighthouse
 * Keeper's Cottage, exhausted. Place the set-aside blue key on him. Shuffle each set-aside copy of
 * Worth His Salt into the encounter deck. Put the set-aside Lighthouse Basement location into play
 * directly below Lighthouse Stairwell. Advance the agenda directly to agenda 2a (do not resolve
 * agenda 1b)."
 */
const eavesdropping: Ability = whenAdvanced(
  spawnEnemyExhaustedAt(setAsideCopy(codes.oceirosMarsh), onlyCopy(codes.lighthouseKeepersCottage)),
  { type: 'MoveKey', key: 'blue', to: { kind: 'card', cardId: onlyCopy(codes.oceirosMarsh) } },
  shuffleSetAsideIntoEncounterDeck(codes.worthHisSalt),
  ...basementIntoPlay,
  skipToStage('agenda', 2),
);

/**
 * Act 2b, Exploring the Depths: "If Oceiros Marsh is in play, add him to the victory display." The
 * depths open, "Shuffle each set-aside copy of Taken Captive into the encounter deck. Advance the
 * agenda directly to agenda 3a (do not resolve agenda 2b)."
 */
const exploringTheDepths: Ability = whenAdvanced(
  move(eachInPlay({ code: codes.oceirosMarsh }), victoryDisplay),
  ...theDepthsOpen,
  shuffleSetAsideIntoEncounterDeck(codes.takenCaptive),
  skipToStage('agenda', 3),
);

/**
 * Act 3b, Bound for Y'ha-nthlei: R1 "if at least 1 investigator resigned from the Moon Room", R2
 * "if each investigator who resigned did so from the Falcon Point Gatehouse".
 */
const movedOnThroughTheMoonRoom: AbilityCondition = {
  kind: 'valueOf',
  value: rememberedOf(RESIGNED_FROM_THE_MOON_ROOM),
  min: 1,
};

const boundForYhanthlei: readonly Ability[] = [
  ifCondition(
    movedOnThroughTheMoonRoom,
    whenAdvanced(endScenario(LIGHT_IN_THE_FOG_RESOLUTIONS.throughTheMoonRoom)),
  ),
  ifCondition(
    { kind: 'not', condition: movedOnThroughTheMoonRoom },
    whenAdvanced(endScenario(LIGHT_IN_THE_FOG_RESOLUTIONS.intoTheWoods)),
  ),
];

/** "If you control the black or red keys, place each one you control on the current act." */
const theKeysGoOnTheAct: AbilityEffect = forEachCard(
  eachInPlay({ typeCode: 'act' }),
  placeYourKeysOn(thatCard(), { only: ['black', 'red'] satisfies readonly Key[] }),
);

/** The Gatehouse's "[action] Resign. … If you control the black or red keys, place each one you control on the current act." */
const backIntoTheWoods: CardAction = {
  ...resignAction(),
  effects: [theKeysGoOnTheAct, ...resignAction().effects],
};

/**
 * The Moon Room's "[action] If The Moon Room is unflooded: Resign. … If you control the black or
 * red keys, place each one you control on the current act." The game remembers it, as act 3b's
 * resolution asks whether anyone left this way.
 */
const intoTheReflectingPool: CardAction = {
  ...resignAction(),
  condition: {
    kind: 'countOf',
    of: eachInPlay({ itself: true, flooded: 'unflooded' }),
    min: 1,
  },
  effects: [
    rememberThat(RESIGNED_FROM_THE_MOON_ROOM),
    theKeysGoOnTheAct,
    ...resignAction().effects,
  ],
};

/**
 * Holding Cells' "[action] Test [combat] (3) to break the bars or [agility] (3) to pick the locks.
 * If you control the yellow key, this test automatically succeeds. If you succeed, free an
 * investigator who is captured here": with the yellow key the investigator frees one at once,
 * without the test, which still takes place (FAQ, "Automatic Failure/Success"): cards committed to
 * it and "if you succeed" effects are the players' (#3521).
 */
const capturedHere = {
  ref: 'pick',
  among: eachInvestigator({ captured: true, at: self() }),
  chooser: 'you',
} as const;

/** The choice of skill behind Holding Cells' test. */
const BREAK_THE_BARS_DECISION = decisionId('aLightInTheFog.breakTheBars');

const breakTheBars: readonly CardAction[] = [
  {
    condition: { kind: 'not', condition: youControl('yellow') },
    effects: [
      skillTestOfEither(BREAK_THE_BARS_DECISION, ['combat', 'agility'], 3, {
        onPass: [freeInvestigator(capturedHere)],
      }),
    ],
  },
  {
    condition: youControl('yellow'),
    effects: [freeInvestigator(capturedHere)],
  },
];

/** The chaos tokens a flashback of this scenario offers to remove for the rest of the campaign. */
const FLASHBACK_TOKENS = ['cultist', 'tablet', 'elderThing'] as const;

/** The choice of chaos token a flashback removes. */
const FLASHBACK_TOKEN_DECISION = decisionId('aLightInTheFog.flashbackToken');

/**
 * "The lead investigator gains 1 [per_investigator] clues from the token pool" (Flashback XII
 * only), counted by the investigators who started the scenario (Rules Reference, "Per
 * Investigator"), so one who has resigned still counts.
 */
const leadGainsOneCluePerInvestigator: AbilityEffect = {
  type: 'MoveTokens',
  token: 'clue',
  amount: perInvestigator(1),
  from: 'pool',
  to: { investigator: lead() },
};

/**
 * A location's "[fast] If you control the [key] key: … Read Flashback [n] in the Campaign Guide",
 * with what the flashback does: its memory under "Memories Recovered", then "Choose and remove one
 * of the following chaos tokens from the chaos bag for the remainder of the campaign ([cultist],
 * [tablet], or [elder_thing])", offering only those still in the bag, then what else it gives
 * (`after`). A flashback is read once, so the action is limited to once per game.
 */
const flashbackAction = (
  key: Key,
  flashback: number,
  memory: InnsmouthMemory,
  after: readonly AbilityEffect[] = [],
): CardAction => ({
  free: true,
  limit: { per: 'game', group: true },
  condition: youControl(key),
  effects: [
    readFlashback(flashback),
    addToStoryList(INNSMOUTH_STORY.memoriesRecovered, [memory]),
    youMustEither(FLASHBACK_TOKEN_DECISION, `${texts}.flashbackToken.prompt`, [
      ...FLASHBACK_TOKENS.map((token) => ({
        id: token,
        label: `${texts}.flashbackToken.${token}`,
        when: { kind: 'valueOf', value: chaosTokensInBagOrSealed(token), min: 1 } as const,
        effects: [removeChaosToken(token, 'campaign')],
      })),
    ]),
    ...after,
  ],
});

/** "Forced – After [this location] is revealed: Place the set-aside [key] key on it." */
const keyOnReveal = (key: Key): AbilityEffect => ({
  type: 'MoveKey',
  key,
  to: { kind: 'card', cardId: self() },
});

/** A Falcon Point location: "[It] cannot be fully flooded", one row of the lighthouse grounds. */
const falconPoint = (options: Omit<Parameters<typeof build.location>[0], 'traits'>): CardStats => ({
  ...build.location({ ...options, traits: ['Falcon Point'] }),
  floodsAtMost: 'partial',
});

/** A Tidal Tunnel of the scenario, whose unrevealed side has that name and no symbols. */
const tidalTunnel = (options: Omit<Parameters<typeof build.location>[0], 'traits'>): CardStats =>
  build.location({ ...options, unrevealedName: TIDAL_TUNNEL, traits: ['Cave'] });

/**
 * A Light in the Fog's own cards as printed, entered by hand from ArkhamDB, the connection symbols
 * read from the card pictures. Rules are printed values, keywords and:
 * - the agendas connecting every two locations of a row (`wholeRow`), agendas 1 and 2 handing
 *   their doom on to the next agenda, agenda 2 advancing once anyone is captured; agenda 1b
 *   (`ambushed`), 2b (`seizedByDeepOnes`), 3b (`lockedIn`) and 4b (`fullTide`, R3 once no location
 *   can rise) as printed, agenda 4's +2 [per_investigator] health for Oceiros Marsh;
 * - act 1's clues, act 1b (`eavesdropping`) and 2b (`exploringTheDepths`) as printed, act 2
 *   advancing as someone enters the Lighthouse Basement, act 3 once each undefeated investigator
 *   resigned, to R1 after a resign from the Moon Room and R2 otherwise;
 * - the keys the Lantern Room (white), the Cottage (yellow), Shrine to Hydra (red) and the Sunken
 *   Archives (black) take as they are revealed, the Gatehouse's and the Moon Room's resigns with
 *   the black and red keys going on the current act, the Lighthouse Basement closed without the
 *   blue key, Shrine to Hydra's -3 shroud with the green key and its clues only by investigating,
 *   the Sunken Archives' clues while unflooded, the Falcon Point locations never fully flooded,
 *   the Lantern Room and Holding Cells never flooded, the Nursery, the Moon Room and the Archives
 *   flooding as they are revealed, Flashbacks XII and XIII (`flashbackAction`);
 * - capture: Oceiros Marsh's attack in the enemy phase and Taken Captive put Holding Cells into
 *   play the first time (off every row, `HOLDING_CELLS_CELL`) and the investigator's keys on
 *   Oceiros or Holding Cells; while agenda 2 is current, whose reverse side puts everyone's keys on
 *   Holding Cells and sets him aside, his capture puts them there too, as the agenda's "when"
 *   comes first; Holding Cells' test frees one investigator captured there, at once with the
 *   yellow key, and no enemy enters or spawns there.
 * By hand: the Stairwell's Relic story assets, the Grottos' look at a Tidal Tunnel, the Pump Room,
 * Oceiros Marsh's evade while flooded and his keys for an evasion, a spawn redirected from Holding
 * Cells to a Sunken Grotto, act 3's end-of-investigation damage or move down, the Deep One
 * Nursemaid, the Deep One Hatchling and the treacheries but Taken Captive.
 */
export const lightInTheFogOwnCardDefs: readonly CardStats[] = [
  agenda({
    code: codes.fogOnTheBay,
    name: 'Fog on the Bay',
    stage: 1,
    doom: 4,
    onAdvance: handsItsDoomOn,
    abilities: [ambushed],
  }),
  agenda({
    code: codes.unchangingAsTheSea,
    name: 'Unchanging as the Sea',
    stage: 2,
    doom: 7,
    onAdvance: handsItsDoomOn,
    abilities: [whenAnInvestigatorIsCaptured(advanceAgenda()), seizedByDeepOnes],
  }),
  agenda({
    code: codes.theTideRises,
    name: 'The Tide Rises',
    stage: 3,
    doom: 10,
    abilities: [lockedIn],
  }),
  agenda({
    code: codes.terrorAtFalconPoint,
    name: 'Terror at Falcon Point',
    stage: 4,
    doom: 3,
    modifiers: [
      {
        value: 'health',
        of: 'eachEnemy',
        by: perInvestigator(2),
        matching: { code: codes.oceirosMarsh },
      },
    ],
    abilities: [...fullTide],
  }),
  build.act({
    code: codes.theLighthouse,
    name: 'The Lighthouse',
    stage: 1,
    cluesPerInvestigator: 3,
    abilities: [eavesdropping],
  }),
  build.act({
    code: codes.findingThePath,
    name: 'Finding the Path',
    stage: 2,
    abilities: [whenAnInvestigatorEnters(codes.upperDepths, advanceAct()), exploringTheDepths],
  }),
  build.act({
    code: codes.worshippersOfTheDeep,
    name: 'Worshippers of the Deep',
    stage: 3,
    abilities: [whenEachUndefeatedInvestigatorResigned(advanceAct()), ...boundForYhanthlei],
  }),
  falconPoint({
    code: codes.falconPointGatehouse,
    name: 'Falcon Point Gatehouse',
    shroud: 1,
    cluesPerInvestigator: 0,
    actions: [backIntoTheWoods],
  }),
  falconPoint({
    code: codes.lighthouseStairwell,
    name: 'Lighthouse Stairwell',
    shroud: 3,
    cluesPerInvestigator: 1,
    symbol: 'double_slash',
    connectsTo: ['triangle', 'tilde'],
  }),
  {
    ...build.location({
      code: codes.lanternRoom,
      name: 'Lantern Room',
      traits: ['Falcon Point'],
      shroud: 2,
      cluesPerInvestigator: 2,
      victory: 1,
      symbol: 'triangle',
      connectsTo: ['double_slash'],
      abilities: [whenRevealed(keyOnReveal('white'))],
    }),
    floodsAtMost: 'unflooded',
  },
  falconPoint({
    code: codes.falconPointCliffside,
    name: 'Falcon Point Cliffside',
    shroud: 1,
    cluesPerInvestigator: 1,
    actions: [
      flashbackAction('white', 12, INNSMOUTH_MEMORIES.aConversationWithMrMoore, [
        leadGainsOneCluePerInvestigator,
      ]),
    ],
  }),
  falconPoint({
    code: codes.lighthouseKeepersCottage,
    name: "Lighthouse Keeper's Cottage",
    shroud: 4,
    cluesPerInvestigator: 2,
    victory: 1,
    abilities: [whenRevealed(keyOnReveal('yellow'))],
  }),
  build.location({
    code: codes.upperDepths,
    name: 'Sunken Grotto',
    unrevealedName: 'Lighthouse Basement',
    traits: ['Cave'],
    shroud: 2,
    cluesPerInvestigator: 0,
    symbol: 'tilde',
    connectsTo: ['double_slash', 'square', 't'],
    restrictions: [
      {
        cannot: 'moveInto',
        of: 'self',
        unrevealed: true,
        while: { kind: 'not', condition: youControl('blue') },
      },
    ],
  }),
  build.location({
    code: codes.lowerDepths,
    name: 'Sunken Grotto',
    traits: ['Cave'],
    shroud: 3,
    cluesPerInvestigator: 0,
    symbol: 'square',
    connectsTo: ['tilde', 'diamond', 't'],
  }),
  build.location({
    code: codes.finalDepths,
    name: 'Sunken Grotto',
    traits: ['Cave'],
    shroud: 4,
    cluesPerInvestigator: 0,
    symbol: 'diamond',
    connectsTo: ['square', 't'],
  }),
  tidalTunnel({
    code: codes.shrineToHydra,
    name: 'Shrine to Hydra',
    shroud: 5,
    cluesPerInvestigator: 2,
    victory: 1,
    restrictions: [{ cannot: 'discoverClues', of: 'self', exceptByInvestigating: true }],
    modifiers: [
      {
        value: 'shroud',
        of: 'self',
        by: -3,
        while: {
          kind: 'valueOf',
          value: keysControlled(investigatorsHere, { key: 'green', together: true }),
          min: 1,
        },
      },
    ],
    abilities: [whenRevealed(keyOnReveal('red'))],
  }),
  tidalTunnel({
    code: codes.deepOneNursery,
    name: 'Deep One Nursery',
    shroud: 2,
    cluesPerInvestigator: 0,
    abilities: [whenRevealed(changeFloodLevel('increase'))],
    actions: [flashbackAction('purple', 13, INNSMOUTH_MEMORIES.theLifecycleOfADeepOne)],
  }),
  tidalTunnel({
    code: codes.theMoonRoom,
    name: 'The Moon Room',
    shroud: 3,
    cluesPerInvestigator: 0,
    abilities: [whenRevealed(changeFloodLevel('increase'))],
    actions: [intoTheReflectingPool],
  }),
  tidalTunnel({
    code: codes.sunkenArchives,
    name: 'Sunken Archives',
    shroud: 2,
    cluesPerInvestigator: 1,
    victory: 1,
    restrictions: [
      {
        cannot: 'discoverClues',
        of: 'self',
        while: thereAre(eachInPlay({ itself: true, flooded: 'any' }), { min: 1 }),
      },
    ],
    abilities: [whenRevealed(changeFloodLevel('full'), keyOnReveal('black'))],
  }),
  tidalTunnel({
    code: codes.pumpRoom,
    name: 'Pump Room',
    shroud: 3,
    cluesPerInvestigator: 0,
  }),
  {
    ...build.location({
      code: codes.holdingCells,
      name: 'Holding Cells',
      singleSided: true,
      traits: ['Cave'],
      shroud: 3,
      cluesPerInvestigator: 1,
      victory: 1,
      symbol: 't',
      connectsTo: ['tilde', 'square', 'diamond'],
      restrictions: [
        { cannot: 'enemiesMoveInto', of: 'self' },
        { cannot: 'enemiesSpawn', of: 'self' },
      ],
      actions: breakTheBars,
    }),
    floodsAtMost: 'unflooded',
  },
  build.enemy({
    code: codes.oceirosMarsh,
    name: 'Oceiros Marsh',
    unique: true,
    traits: ['Humanoid', 'Deep One', 'Hybrid', 'Elite'],
    fight: 4,
    evade: 2,
    health: fixed(6),
    damage: 1,
    horror: 1,
    victory: 2,
    keywords: [{ name: 'hunter' }, { name: 'retaliate' }],
    abilities: [
      // Agenda 2's "When an investigator is captured" comes before the capture resolves, and its
      // reverse side puts the keys on Holding Cells and sets Oceiros aside: the keys end there.
      duringPhase(
        'enemy',
        ifCondition(atStage('agenda', [2]), afterAttacking(...capturedWithKeysOn(holdingCells))),
      ),
      duringPhase(
        'enemy',
        ifCondition(
          { kind: 'not', condition: atStage('agenda', [2]) },
          afterAttacking(...capturedWithKeysOn(self())),
        ),
      ),
    ],
  }),
  {
    ...build.enemy({
      code: codes.deepOneNursemaid,
      name: 'Deep One Nursemaid',
      traits: ['Humanoid', 'Monster', 'Deep One'],
      quantity: 2,
      fight: 3,
      evade: 2,
      health: fixed(2),
      damage: 1,
      horror: 1,
      keywords: [{ name: 'aloof' }, { name: 'retaliate' }],
    }),
    byHand: true,
  },
  {
    ...build.enemy({
      code: codes.deepOneHatchling,
      name: 'Deep One Hatchling',
      traits: ['Monster', 'Deep One'],
      quantity: 4,
      fight: 1,
      evade: 1,
      health: fixed(1),
      damage: 0,
      horror: 1,
      keywords: [{ name: 'surge' }],
    }),
    byHand: true,
  },
  build.treachery({
    code: codes.hideousLullaby,
    name: 'Hideous Lullaby',
    traits: ['Terror'],
    quantity: 3,
    byHand: true,
    usualPlaces: { threatArea: false, location: false },
    revelationTests: [{ skill: 'willpower' }],
    revelationWounds: [{ damage: 0, horror: 2 }],
    revelationDoom: [],
  }),
  build.treachery({
    code: codes.kissOfBrine,
    name: 'Kiss of Brine',
    traits: ['Curse', 'Hazard'],
    quantity: 2,
    byHand: true,
    usualPlaces: { threatArea: true, location: false },
    revelationTests: [{ skill: 'combat', difficulty: 2 }],
    revelationWounds: [{ damage: 1, horror: 0 }],
    revelationDoom: [],
  }),
  build.treachery({
    code: codes.totality,
    name: 'Totality',
    traits: ['Omen', 'Terror'],
    quantity: 2,
    byHand: true,
    usualPlaces: { threatArea: true, location: false },
    revelationTests: [{ skill: 'willpower', difficulty: 3 }],
    revelationWounds: [],
    revelationDoom: [],
  }),
  build.treachery({
    code: codes.worthHisSalt,
    name: 'Worth His Salt',
    traits: ['Scheme'],
    quantity: 2,
    byHand: true,
    usualPlaces: { threatArea: false, location: false },
    revelationTests: [],
    revelationWounds: [],
    revelationDoom: [],
  }),
  build.treachery({
    code: codes.takenCaptive,
    name: 'Taken Captive',
    traits: ['Scheme'],
    quantity: 2,
    abilities: [
      whenRevealed(skillTest('agility', 4, { onFail: capturedWithKeysOn(holdingCells) })),
    ],
  }),
];

/**
 * Every card the scenario plays with: its own, the shared Innsmouth sets (Creatures of the Deep,
 * Rising Tide, Syzygy and the Flooded Caverns' Tidal Tunnels) and Striking Fear (The Gathering).
 */
export const lightInTheFogCardDefs: readonly CardStats[] = [
  ...lightInTheFogOwnCardDefs,
  ...innsmouthEncounterCardDefs,
  ...theGatheringCardDefs.filter((card) => card.encounterCode === GATHERING_SETS.strikingFear),
];

/** Card data for A Light in the Fog; put it in the `EngineContext` to play it. */
export const lightInTheFogCards: CardDb = cardDbFrom(lightInTheFogCardDefs);

/** The encounter sets the setup gathers for the encounter deck. */
export const LIGHT_IN_THE_FOG_ENCOUNTER_SETS = [
  LIGHT_IN_THE_FOG_SET,
  INNSMOUTH_SETS.creaturesOfTheDeep,
  INNSMOUTH_SETS.risingTide,
  INNSMOUTH_SETS.syzygy,
  GATHERING_SETS.strikingFear,
] as const;
