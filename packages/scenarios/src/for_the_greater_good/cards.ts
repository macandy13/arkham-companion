import {
  anyLocation,
  attachedTo,
  atLocation,
  becomeActAndAgenda,
  cardCode,
  cardDbFrom,
  eachInPlay,
  eachInZone,
  encounterDeck,
  encounterDiscard,
  encounterSetCode,
  endScenario,
  fixed,
  forEachCard,
  GRID_CELLS_PER_CARD,
  ifCondition,
  locationOf,
  mapId,
  move,
  not,
  onChosen,
  outOfGame,
  onlyCopy,
  perInvestigator,
  placeDoomOnSelf,
  placeRandomKey,
  resignAction,
  resolutionId,
  self,
  setAside,
  setAsideCopy,
  shuffleEncounterDeck,
  thereAre,
  spawnEnemyAt,
  thatCard,
  trait,
  turnOver,
  whenAdvanced,
  whenDefeated,
  whenEntersPlay,
  whenRevealed,
  type AbilityEffect,
  type CardCode,
  type CardDb,
  type CardStats,
  type GridCell,
  type LogCondition,
} from '@arkham/engine';
import { picturesOf, setBuilders, spawn } from '../card_builders';
import { DEATHS_DOORSTEP_SETS, deathsDoorstepOwnCardDefs } from '../at_deaths_doorstep/cards';
import { GATHERING_SETS, theGatheringCardDefs } from '../the_gathering/cards';
import { MIDNIGHT_MASKS_SETS, theMidnightMasksCardDefs } from '../the_midnight_masks/cards';
import { WITCHING_HOUR_SETS, witchingHourCardDefs } from '../the_witching_hour/cards';
import { CIRCLE_STORY } from '../the_circle_undone/story';

/**
 * ArkhamDB encounter set codes of For the Greater Good, The Circle Undone's fifth scenario: its
 * own set, The Witching Hour's City of Sins, At Death's Doorstep's Silver Twilight Lodge, and the
 * Core Set's Ancient Evils, Dark Cult and Locked Doors.
 */
export const GREATER_GOOD_SETS = {
  forTheGreaterGood: encounterSetCode('for_the_greater_good'),
  cityOfSins: WITCHING_HOUR_SETS.cityOfSins,
  silverTwilightLodge: DEATHS_DOORSTEP_SETS.silverTwilightLodge,
  ancientEvils: GATHERING_SETS.ancientEvils,
  darkCult: MIDNIGHT_MASKS_SETS.darkCult,
  lockedDoors: MIDNIGHT_MASKS_SETS.lockedDoors,
} as const;

/** ArkhamDB card codes of the cards For the Greater Good's definition refers to by name. */
export const GREATER_GOOD_CODES = {
  reference: cardCode('05197'),
  theHierophant: cardCode('05198'),
  endsAndMeans: cardCode('05199'),
  warmWelcome: cardCode('05200'),
  infiltratingTheLodge: cardCode('05201'),
  obtainingTheDevice: cardCode('05202'),
  theFourKeys: cardCode('05203'),
  lodgeGatesExpected: cardCode('05204'),
  lodgeGatesMembersOnly: cardCode('05205'),
  lobbyExpected: cardCode('05206'),
  lobbyMembersOnly: cardCode('05207'),
  lodgeCellarExpected: cardCode('05208'),
  lodgeCellarMembersOnly: cardCode('05209'),
  lounge: cardCode('05210'),
  vault: cardCode('05211'),
  library: cardCode('05212'),
  lodgeCatacombs: cardCode('05213'),
  ceremonyRoom: cardCode('05214'),
  holdingCells: cardCode('05215'),
  innerSanctum: cardCode('05216'),
  nathanWick: cardCode('05217'),
  nathanWickIndoctrination: cardCode('05217b'),
  lodgeJailor: cardCode('05218'),
  cellKeeper: cardCode('05219'),
  summonedBeast: cardCode('05220'),
  knightOfTheInnerCircle: cardCode('05221'),
  knightOfTheOuterVoid: cardCode('05222'),
  augustLindquist: cardCode('05227'),
  puzzleBox: cardCode('05228'),
  acolyte: cardCode('01169'),
  wizardOfTheOrder: cardCode('01170'),
  lodgeNeophyte: cardCode('05095'),
  keeperOfSecrets: cardCode('05096'),
} as const;

/**
 * For the Greater Good's resolutions as the campaign guide numbers them: R1 the box opened for a
 * member of the Lodge, R2 for the investigators alone (act 3's back picks by the log), R3 the
 * guardian of the trap defeated (Summoned Beast's objective).
 */
export const GREATER_GOOD_RESOLUTIONS = {
  sanfordTakesNotice: resolutionId('R1'),
  hiddenFromTheLodge: resolutionId('R2'),
  guardianDefeated: resolutionId('R3'),
} as const;

/** The Silver Twilight Lodge's manor in French Hill, the scenario's map. */
export const SILVER_TWILIGHT_LODGE = mapId('silver_twilight_lodge');

const oneCard = GRID_CELLS_PER_CARD;

/**
 * Where the locations the game puts into play later go: the Library and the Vault below the
 * Lounge that brings them, the three Sanctum locations in a column right of the Lodge Catacombs
 * whose reveal brings them. The guide's layout shows only the five locations setup places.
 */
export const LATER_CELLS = {
  library: { column: 0, row: 3 * oneCard },
  vault: { column: oneCard, row: 3 * oneCard },
  ceremonyRoom: { column: 3 * oneCard, row: oneCard },
  innerSanctum: { column: 3 * oneCard, row: 2 * oneCard },
  holdingCells: { column: 3 * oneCard, row: 3 * oneCard },
} as const satisfies Record<string, GridCell>;

const sets = GREATER_GOOD_SETS;
const codes = GREATER_GOOD_CODES;
const build = setBuilders(sets.forTheGreaterGood);
const schemes = {
  set: sets.forTheGreaterGood,
  traits: ['Scheme'],
  quantity: 2,
  byHand: true,
  // No Scheme's text attaches it or puts it into a threat area.
  usualPlaces: { threatArea: false, location: false },
  // Only Beneath the Lodge's revelation tests a skill.
  revelationTests: [],
  // Only Beneath the Lodge's revelation deals the drawer damage or horror; Mark of the Order's
  // hits whoever holds each key.
  revelationWounds: [],
  revelationDoom: [],
} as const;
const silverTwilight = ['Humanoid', 'Cultist', 'Silver Twilight'];

/**
 * "Check Campaign Log. If the investigators are members of the Lodge, …": asked by the setup
 * (`WhenStep`) and by act 3's back (`AbilityCondition`), so a log condition both can read.
 */
export const MEMBERS_OF_THE_LODGE: Extract<LogCondition, { kind: 'story' }> = {
  kind: 'story',
  story: { kind: 'flag', key: CIRCLE_STORY.membersOfTheLodge, value: true },
};

/**
 * "If [location] is not in play, put it into play": the set-aside copy, if there is one, comes
 * into play at `at`; a location already in play is left where it is.
 */
export function unlessInPlay(code: CardCode, at: GridCell): AbilityEffect {
  return forEachCard(eachInZone(setAside, { code }), {
    type: 'PutLocationIntoPlay',
    locationId: thatCard(),
    mapId: SILVER_TWILIGHT_LODGE,
    at,
  });
}

/**
 * Act 1's back (either version): Nathan Wick spawns at `at` with the Puzzle Box attached, `at`
 * brought into play first if it is still set aside. Warm Welcome spawns him as the Master of
 * Initiation, Infiltrating the Lodge turns him to the Master of Indoctrination (`indoctrination`).
 */
function nathanWickSpawns(
  at: CardCode,
  cell: GridCell,
  indoctrination: boolean,
): readonly AbilityEffect[] {
  return [
    unlessInPlay(at, cell),
    spawnEnemyAt(setAsideCopy(codes.nathanWick), onlyCopy(at)),
    // The box goes on before the flip, while he is still found by the code he was set aside as.
    move(setAsideCopy(codes.puzzleBox), attachedTo(onlyCopy(codes.nathanWick))),
    ...(indoctrination ? [turnOver(onlyCopy(codes.nathanWick))] : []),
  ];
}

/** A Lodge location: every location of the manor has the Lodge trait, the Sanctum ones Sanctum too. */
function lodgeLocation(
  options: Omit<Parameters<typeof build.location>[0], 'traits'> & { sanctum?: true },
): CardStats {
  const { sanctum, ...printed } = options;
  return build.location({ ...printed, traits: sanctum ? ['Lodge', 'Sanctum'] : ['Lodge'] });
}

/**
 * For the Greater Good's own cards as printed, entered by hand from ArkhamDB, with the connection
 * symbols read from the card pictures. Rules are the printed values and keywords, the agendas'
 * doom and act 1's clue threshold, the Lodge Gates' resign action and "Enemies cannot spawn at the
 * Lodge Gates", each "place 1 random set-aside key" (the Lobby and Lodge Cellar that print it,
 * the Vault, the Inner Sanctum, August Lindquist, Lodge Jailor and Cell Keeper, with their 2
 * doom), the locations the Lounge and the Lodge Catacombs bring into play, act 1's back (Nathan
 * Wick and the Puzzle Box), act 3's back (R1 for members of the Lodge, else R2), agenda 2's back
 * replacing both decks, spawning the Summoned Beast and removing the Puzzle Box, its "loses aloof"
 * for Silver Twilight enemies in a Sanctum location, the Summoned Beast's objective (R3) and the
 * Holding Cells' search for a Cultist enemy as it is revealed, which the lead picks. By hand,
 * from the cards' texts: the locked and hidden doors (Lobby, Lodge Cellar, Vault, Lodge
 * Catacombs, Inner Sanctum) and the Lodge Gates' actions that open them, the Library's shroud with
 * the tablet key, the Ceremony Room's horror, the agendas' forced abilities, agenda 1's back,
 * Infiltrating the Lodge's reaction, act 2's and act 3's objectives, the Summoned Beast's boosts,
 * the enemies' other abilities and Parleys, August Lindquist's Parley, the Puzzle Box and every
 * treachery.
 */
export const greaterGoodOwnCardDefs: readonly CardStats[] = [
  build.agenda({ code: codes.theHierophant, name: 'THE HIEROPHANT · V', stage: 1, doom: 8 }),
  {
    ...build.agenda({
      code: codes.endsAndMeans,
      name: 'Ends and Means',
      stage: 2,
      doom: 10,
      // The Greater Good, its back, replaces the act and agenda decks. The box's removal comes last,
      // so the Sanctum spawn still sees whether the box was in play.
      abilities: [
        whenAdvanced(
          becomeActAndAgenda(),
          spawnEnemyAt(setAsideCopy(codes.summonedBeast), locationOf(onlyCopy(codes.puzzleBox))),
        ),
        ifCondition(
          not(thereAre(eachInPlay({ code: codes.puzzleBox }), { min: 1 })),
          whenAdvanced(
            spawnEnemyAt(
              setAsideCopy(codes.summonedBeast),
              anyLocation({ trait: trait('Sanctum') }),
            ),
          ),
        ),
        whenAdvanced(move(onlyCopy(codes.puzzleBox), outOfGame)),
      ],
    }),
    keywordGrants: [
      {
        loses: 'aloof',
        of: 'eachEnemy',
        traits: [trait('Silver Twilight')],
        whileAt: { trait: trait('Sanctum') },
      },
    ],
  },
  {
    ...build.act({
      code: codes.warmWelcome,
      name: 'Warm Welcome',
      stage: 1,
      cluesPerInvestigator: 3,
    }),
    abilities: [whenAdvanced(...nathanWickSpawns(codes.library, LATER_CELLS.library, false))],
  },
  {
    ...build.act({
      code: codes.infiltratingTheLodge,
      name: 'Infiltrating the Lodge',
      stage: 1,
      cluesPerInvestigator: 2,
    }),
    abilities: [
      whenAdvanced(...nathanWickSpawns(codes.innerSanctum, LATER_CELLS.innerSanctum, true)),
    ],
  },
  build.act({ code: codes.obtainingTheDevice, name: 'Obtaining the Device', stage: 2 }),
  {
    ...build.act({ code: codes.theFourKeys, name: 'The Four Keys', stage: 3 }),
    abilities: [
      ifCondition(
        MEMBERS_OF_THE_LODGE,
        whenAdvanced(endScenario(GREATER_GOOD_RESOLUTIONS.sanfordTakesNotice)),
      ),
      ifCondition(
        not(MEMBERS_OF_THE_LODGE),
        whenAdvanced(endScenario(GREATER_GOOD_RESOLUTIONS.hiddenFromTheLodge)),
      ),
    ],
  },
  {
    ...lodgeLocation({
      code: codes.lodgeGatesExpected,
      name: 'Lodge Gates',
      shroud: 2,
      cluesPerInvestigator: 0,
      symbol: 'diamond',
      connectsTo: ['circle'],
    }),
    restrictions: [{ cannot: 'enemiesSpawn', of: 'self' }],
    actions: [resignAction()],
  },
  {
    ...lodgeLocation({
      code: codes.lodgeGatesMembersOnly,
      name: 'Lodge Gates',
      shroud: 2,
      cluesPerInvestigator: 1,
      symbol: 'diamond',
      connectsTo: ['t'],
    }),
    restrictions: [{ cannot: 'enemiesSpawn', of: 'self' }],
    actions: [resignAction()],
  },
  lodgeLocation({
    code: codes.lobbyExpected,
    name: 'Lobby',
    shroud: 3,
    cluesPerInvestigator: 0,
    symbol: 'circle',
    connectsTo: ['diamond', 't', 'moon'],
  }),
  lodgeLocation({
    code: codes.lobbyMembersOnly,
    name: 'Lobby',
    shroud: 3,
    cluesPerInvestigator: 1,
    symbol: 'circle',
    connectsTo: ['t', 'moon'],
    abilities: [whenRevealed(placeRandomKey())],
  }),
  lodgeLocation({
    code: codes.lodgeCellarExpected,
    name: 'Lodge Cellar',
    shroud: 3,
    cluesPerInvestigator: 1,
    symbol: 't',
    connectsTo: ['circle', 'tilde'],
    abilities: [whenRevealed(placeRandomKey())],
  }),
  lodgeLocation({
    code: codes.lodgeCellarMembersOnly,
    name: 'Lodge Cellar',
    shroud: 3,
    cluesPerInvestigator: 0,
    symbol: 't',
    connectsTo: ['diamond', 'circle', 'tilde'],
  }),
  lodgeLocation({
    code: codes.lounge,
    name: 'Lounge',
    shroud: 2,
    cluesPerInvestigator: 2,
    symbol: 'moon',
    connectsTo: ['circle', 'heart', 'plus'],
    abilities: [
      whenRevealed(
        unlessInPlay(codes.vault, LATER_CELLS.vault),
        unlessInPlay(codes.library, LATER_CELLS.library),
        move(setAsideCopy(codes.augustLindquist), atLocation(self())),
        placeRandomKey(onlyCopy(codes.augustLindquist)),
      ),
    ],
  }),
  lodgeLocation({
    code: codes.vault,
    name: 'Vault',
    shroud: 4,
    cluesPerInvestigator: 1,
    victory: 1,
    symbol: 'plus',
    connectsTo: ['moon'],
    abilities: [whenRevealed(placeRandomKey())],
  }),
  lodgeLocation({
    code: codes.library,
    name: 'Library',
    shroud: 6,
    cluesPerInvestigator: 1,
    victory: 1,
    symbol: 'heart',
    connectsTo: ['moon'],
  }),
  lodgeLocation({
    code: codes.lodgeCatacombs,
    name: 'Lodge Catacombs',
    sanctum: true,
    shroud: 4,
    cluesPerInvestigator: 0,
    symbol: 'tilde',
    connectsTo: ['t', 'star', 'triangle', 'square', 'hourglass'],
    abilities: [
      whenRevealed(
        unlessInPlay(codes.innerSanctum, LATER_CELLS.innerSanctum),
        unlessInPlay(codes.ceremonyRoom, LATER_CELLS.ceremonyRoom),
        unlessInPlay(codes.holdingCells, LATER_CELLS.holdingCells),
      ),
    ],
  }),
  lodgeLocation({
    code: codes.ceremonyRoom,
    name: 'Ceremony Room',
    unrevealedName: 'Sanctum Doorway',
    sanctum: true,
    shroud: 3,
    cluesPerInvestigator: 2,
    victory: 2,
    symbol: 'triangle',
    unrevealedSymbol: 'star',
    connectsTo: ['tilde'],
  }),
  lodgeLocation({
    code: codes.holdingCells,
    name: 'Holding Cells',
    unrevealedName: 'Sanctum Doorway',
    sanctum: true,
    shroud: 1,
    cluesPerInvestigator: 1,
    symbol: 'square',
    unrevealedSymbol: 'star',
    connectsTo: ['tilde'],
    abilities: [
      whenRevealed(
        onChosen(
          {
            ref: 'pick',
            among: eachInZone([encounterDeck, encounterDiscard], {
              typeCode: 'enemy',
              trait: trait('Cultist'),
            }),
            // The forced ability names no investigator, so the lead picks (RR "Choices, and the
            // Grim Rule"); a card effect may reveal it with nobody there.
            chooser: 'lead',
          },
          spawnEnemyAt(thatCard(), self()),
        ),
        shuffleEncounterDeck(),
      ),
    ],
  }),
  lodgeLocation({
    code: codes.innerSanctum,
    name: 'Inner Sanctum',
    sanctum: true,
    shroud: 4,
    cluesPerInvestigator: 1,
    symbol: 'hourglass',
    unrevealedSymbol: 'star',
    connectsTo: ['tilde'],
    abilities: [whenRevealed(placeRandomKey())],
  }),
  {
    ...build.enemy({
      code: codes.nathanWick,
      name: 'Nathan Wick',
      traits: [...silverTwilight, 'Elite'],
      unique: true,
      fight: 3,
      evade: 4,
      health: fixed(5),
      damage: 1,
      horror: 1,
      victory: 1,
      keywords: [{ name: 'retaliate' }],
    }),
    back: codes.nathanWickIndoctrination,
  },
  build.enemy({
    code: codes.nathanWickIndoctrination,
    name: 'Nathan Wick',
    traits: [...silverTwilight, 'Elite'],
    unique: true,
    fight: 4,
    evade: 3,
    health: fixed(5),
    damage: 1,
    horror: 1,
    victory: 1,
    keywords: [{ name: 'alert' }],
  }),
  build.enemy({
    code: codes.lodgeJailor,
    name: 'Lodge Jailor',
    traits: silverTwilight,
    fight: 2,
    evade: 3,
    health: fixed(3),
    damage: 0,
    horror: 2,
    keywords: [spawn('Any Sanctum location'), { name: 'aloof' }],
    abilities: [whenEntersPlay(placeDoomOnSelf(2), placeRandomKey())],
  }),
  build.enemy({
    code: codes.cellKeeper,
    name: 'Cell Keeper',
    traits: silverTwilight,
    fight: 3,
    evade: 2,
    health: fixed(3),
    damage: 0,
    horror: 2,
    keywords: [spawn('Any Sanctum location'), { name: 'alert' }],
    abilities: [whenEntersPlay(placeDoomOnSelf(2), placeRandomKey())],
  }),
  build.enemy({
    code: codes.summonedBeast,
    name: 'Summoned Beast',
    traits: ['Monster', 'Silver Twilight', 'Elite'],
    fight: 5,
    evade: 2,
    health: perInvestigator(6),
    damage: 2,
    horror: 2,
    victory: 2,
    keywords: [{ name: 'retaliate' }, { name: 'hunter' }],
    abilities: [whenDefeated(endScenario(GREATER_GOOD_RESOLUTIONS.guardianDefeated))],
  }),
  build.enemy({
    code: codes.knightOfTheInnerCircle,
    name: 'Knight of the Inner Circle',
    traits: silverTwilight,
    quantity: 2,
    fight: 4,
    evade: 2,
    health: fixed(4),
    damage: 2,
    horror: 0,
    keywords: [
      spawn('Any location connected to yours'),
      { name: 'prey', detail: 'Most ([skull]/[cultist]/[tablet]/[elder_thing]) keys controlled' },
      { name: 'alert' },
      { name: 'aloof' },
      { name: 'hunter' },
    ],
  }),
  build.enemy({
    code: codes.knightOfTheOuterVoid,
    name: 'Knight of the Outer Void',
    traits: silverTwilight,
    quantity: 2,
    fight: 3,
    evade: 4,
    health: fixed(3),
    damage: 1,
    horror: 1,
    keywords: [
      spawn('Any location connected to yours'),
      { name: 'aloof' },
      { name: 'peril' },
      { name: 'retaliate' },
    ],
  }),
  build.treachery({ ...schemes, code: '05223', name: 'Call to Order' }),
  build.treachery({ ...schemes, code: '05224', name: 'Expulsion' }),
  build.treachery({
    ...schemes,
    code: '05225',
    name: 'Beneath the Lodge',
    revelationTests: [{ skill: 'intellect', difficulty: 3 }],
    revelationWounds: [{ damage: 0, horror: 1 }],
    revelationDoom: [],
  }),
  build.treachery({
    ...schemes,
    code: '05226',
    name: 'Mark of the Order',
    keywords: [{ name: 'surge' }],
    revelationWounds: [],
    revelationDoom: [],
  }),
  {
    code: codes.augustLindquist,
    name: 'August Lindquist',
    typeCode: 'asset',
    traits: [trait('Cultist'), trait('Silver Twilight')],
    encounterCode: sets.forTheGreaterGood,
    quantity: 1,
    unique: true,
    ...picturesOf(codes.augustLindquist, 'front'),
  },
  {
    code: codes.puzzleBox,
    name: 'Puzzle Box',
    typeCode: 'asset',
    traits: [trait('Item'), trait('Relic')],
    encounterCode: sets.forTheGreaterGood,
    quantity: 1,
    unique: true,
    ...picturesOf(codes.puzzleBox, 'front'),
  },
];

/**
 * Every card For the Greater Good plays: its own, The Witching Hour's City of Sins, At Death's
 * Doorstep's Silver Twilight Lodge, The Gathering's Ancient Evils and The Midnight Masks' Dark Cult
 * and Locked Doors.
 */
export const greaterGoodCardDefs: readonly CardStats[] = [
  ...greaterGoodOwnCardDefs,
  ...witchingHourCardDefs.filter((card) => card.encounterCode === sets.cityOfSins),
  ...deathsDoorstepOwnCardDefs.filter((card) => card.encounterCode === sets.silverTwilightLodge),
  ...theGatheringCardDefs.filter((card) => card.encounterCode === sets.ancientEvils),
  ...theMidnightMasksCardDefs.filter(
    (card) => card.encounterCode === sets.darkCult || card.encounterCode === sets.lockedDoors,
  ),
];

/** Card data for For the Greater Good; put it in the `EngineContext` to play it. */
export const greaterGoodCards: CardDb = cardDbFrom(greaterGoodCardDefs);
