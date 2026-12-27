import {
  cardCode,
  cardDbFrom,
  encounterSetCode,
  endScenario,
  fixed,
  GRID_CELLS_PER_CARD,
  resolutionId,
  trait,
  whenAdvanced,
  type CardStats,
  type GridCell,
  type LocationSymbol,
} from '@arkham/engine';
import { setBuilders, spawn } from '../card_builders';
import { CHILDREN_OF_BLOOD_SETS, childrenOfBloodCardDefs } from '../children_of_blood/cards';
import { SMOKE_AND_MIRRORS_SETS, smokeAndMirrorsCardDefs } from '../smoke_and_mirrors/cards';

/** ArkhamDB encounter set codes of River of Blood: its own set and the sets of its encounter deck. */
export const RIVER_OF_BLOOD_SETS = {
  riverOfBlood: encounterSetCode('river_of_blood'),
  ...CHILDREN_OF_BLOOD_SETS,
  deadEnds: SMOKE_AND_MIRRORS_SETS.deadEnds,
  flyingTerrors: SMOKE_AND_MIRRORS_SETS.flyingTerrors,
} as const;

/**
 * ArkhamDB card codes of the cards River of Blood's definition refers to by name. Each location
 * has a Dawn card, played on Easy or Standard, and a Dusk card, played on Hard or Expert.
 */
export const RIVER_OF_BLOOD_CODES = {
  reference: cardCode('13001'),
  theFirstDay: cardCode('13002'),
  theFirstNight: cardCode('13003'),
  theSecondDay: cardCode('13004'),
  theFinalNight: cardCode('13005'),
  locateTheLair: cardCode('13006'),
  cornerTheSuspect: cardCode('13007'),
  waterStreetDawn: cardCode('13008'),
  waterStreetDusk: cardCode('13009'),
  garrisonStreetDawn: cardCode('13010'),
  garrisonStreetDusk: cardCode('13011'),
  riverDocksDawn: cardCode('13012'),
  riverDocksDusk: cardCode('13013'),
  mainStreetDawn: cardCode('13014'),
  mainStreetDusk: cardCode('13015'),
  erwinBridgeDawn: cardCode('13016'),
  erwinBridgeDusk: cardCode('13017'),
  unvisitedIsleDawn: cardCode('13018'),
  unvisitedIsleDusk: cardCode('13019'),
  waterfrontWarehouseDawn: cardCode('13020'),
  waterfrontWarehouseDusk: cardCode('13021'),
  backAlleyDawn: cardCode('13022'),
  backAlleyDusk: cardCode('13023'),
  /** Julia Stern (On the Run), set aside on Easy. */
  juliaSternOnTheRun: cardCode('13024'),
  /** Julia Stern (Stalking the Streets), set aside on Standard. */
  juliaSternStalkingTheStreets: cardCode('13025'),
  /** Julia Stern (Preying Upon Arkham), set aside on Hard or Expert. */
  juliaSternPreyingUponArkham: cardCode('13026'),
  waterfrontCivilian: cardCode('13027'),
  detectiveReynolds: cardCode('13029'),
  fangOfZburamoarte: cardCode('13030'),
} as const;

/** River of Blood's resolutions; Resolution 4 is the end each of them goes on to. */
export const RIVER_OF_BLOOD_RESOLUTIONS = {
  sparedJulia: resolutionId('R1'),
  killedJulia: resolutionId('R2'),
  juliaGotAway: resolutionId('R3'),
} as const;

function cardStep(columns: number, rows: number): GridCell {
  return {
    column: Math.round(columns * GRID_CELLS_PER_CARD),
    row: Math.round(rows * GRID_CELLS_PER_CARD),
  };
}

/**
 * Where each location goes, as the campaign guide's placement page draws it (p. 9): Waterfront
 * Warehouse on top, Garrison Street and Water Street half a card lower on either side, Unvisited
 * Isle and Erwin Bridge in the middle row, River Docks and Main Street below them and Back Alley
 * at the bottom, half a card lower again. Half a card rounds to the nearest grid cell.
 */
export const WATERFRONT_CELLS = {
  waterfrontWarehouse: cardStep(1, 0),
  garrisonStreet: cardStep(0, 0.5),
  waterStreet: cardStep(2, 0.5),
  unvisitedIsle: cardStep(0, 1.5),
  erwinBridge: cardStep(1, 1.5),
  riverDocks: cardStep(0, 2.5),
  mainStreet: cardStep(2, 2.5),
  backAlley: cardStep(1, 3),
} as const;

const sets = RIVER_OF_BLOOD_SETS;
const codes = RIVER_OF_BLOOD_CODES;
const build = setBuilders(sets.riverOfBlood);

/**
 * What a River of Blood location prints the same on its Dawn and its Dusk card. The symbols and
 * connections are read from the campaign guide (`docs/location-symbols.md`, "Children of Blood"),
 * which shows the Dawn cards; the Dusk cards take the same ones.
 */
interface StreetOptions {
  name: string;
  traits: readonly string[];
  cluesPerInvestigator: number;
  victory?: number;
  symbol?: LocationSymbol;
  connectsTo?: readonly LocationSymbol[];
}

/** The Dawn and the Dusk card of one location, with their own codes and shroud values. */
function dawnAndDusk(
  options: StreetOptions,
  dawn: { code: string; shroud: number },
  dusk: { code: string; shroud: number },
): readonly CardStats[] {
  return [
    build.location({ ...options, ...dawn, traits: [...options.traits, 'Dawn'] }),
    build.location({ ...options, ...dusk, traits: [...options.traits, 'Dusk'] }),
  ];
}

/**
 * River of Blood's cards as printed, entered by hand from ArkhamDB (whose shared sets come from
 * `childrenOfBloodCardDefs` and the Core Set (2026)'s Dead Ends and Flying Terrors). Only what a
 * round needs is rules: printed values, keywords and the last agenda's Resolution 3. Burning
 * Daylight is marked `byHand`; the agendas' and acts' forced abilities and reverse sides, Julia
 * Stern's snares, the locations' abilities and Predator are played from the cards' details: the
 * recipe's first pass (`docs/tasks/README.md`), automated later.
 */
export const riverOfBloodCardDefs: readonly CardStats[] = [
  build.agenda({ code: codes.theFirstDay, name: 'The First Day', stage: 1, doom: 4 }),
  build.agenda({ code: codes.theFirstNight, name: 'The First Night', stage: 2, doom: 5 }),
  build.agenda({ code: codes.theSecondDay, name: 'The Second Day', stage: 3, doom: 4 }),
  build.agenda({
    code: codes.theFinalNight,
    name: 'The Final Night',
    stage: 4,
    doom: 5,
    abilities: [whenAdvanced(endScenario(RIVER_OF_BLOOD_RESOLUTIONS.juliaGotAway))],
  }),
  build.act({ code: codes.locateTheLair, name: 'Locate the Lair', stage: 1 }),
  build.act({ code: codes.cornerTheSuspect, name: 'Corner the Suspect', stage: 2 }),
  ...dawnAndDusk(
    {
      name: 'Water Street',
      traits: ['Arkham'],
      cluesPerInvestigator: 1,
      symbol: 'triangle',
      connectsTo: ['circle', 'square', 'heart'],
    },
    { code: codes.waterStreetDawn, shroud: 2 },
    { code: codes.waterStreetDusk, shroud: 3 },
  ),
  ...dawnAndDusk(
    {
      name: 'Garrison Street',
      traits: ['Arkham'],
      cluesPerInvestigator: 1,
      symbol: 'square',
      connectsTo: ['circle', 'triangle', 'heart'],
    },
    { code: codes.garrisonStreetDawn, shroud: 3 },
    { code: codes.garrisonStreetDusk, shroud: 3 },
  ),
  ...dawnAndDusk(
    {
      name: 'River Docks',
      traits: ['Arkham'],
      cluesPerInvestigator: 1,
      symbol: 't',
      connectsTo: ['circle', 'moon', 'hourglass'],
    },
    { code: codes.riverDocksDawn, shroud: 2 },
    { code: codes.riverDocksDusk, shroud: 3 },
  ),
  ...dawnAndDusk(
    {
      name: 'Main Street',
      traits: ['Arkham'],
      cluesPerInvestigator: 2,
      symbol: 'moon',
      connectsTo: ['circle', 't', 'hourglass'],
    },
    { code: codes.mainStreetDawn, shroud: 3 },
    { code: codes.mainStreetDusk, shroud: 3 },
  ),
  ...dawnAndDusk(
    {
      name: 'Erwin Bridge',
      traits: ['Arkham', 'Central'],
      cluesPerInvestigator: 0,
      symbol: 'circle',
      connectsTo: ['triangle', 'square', 't', 'moon'],
    },
    { code: codes.erwinBridgeDawn, shroud: 1 },
    { code: codes.erwinBridgeDusk, shroud: 1 },
  ),
  // No symbol and no connections: River Docks' hired captain and Erwin Bridge's fall take the
  // investigators there, and enemies treat it as connected to River Docks (both by hand).
  ...dawnAndDusk(
    { name: 'Unvisited Isle', traits: ['Lair'], cluesPerInvestigator: 3, victory: 2 },
    { code: codes.unvisitedIsleDawn, shroud: 3 },
    { code: codes.unvisitedIsleDusk, shroud: 3 },
  ),
  ...dawnAndDusk(
    {
      name: 'Waterfront Warehouse',
      traits: ['Arkham', 'Lair'],
      cluesPerInvestigator: 1,
      victory: 2,
      symbol: 'heart',
      connectsTo: ['triangle', 'square'],
    },
    { code: codes.waterfrontWarehouseDawn, shroud: 5 },
    { code: codes.waterfrontWarehouseDusk, shroud: 5 },
  ),
  ...dawnAndDusk(
    {
      name: 'Back Alley',
      traits: ['Arkham', 'Lair'],
      cluesPerInvestigator: 2,
      victory: 2,
      symbol: 'hourglass',
      connectsTo: ['t', 'moon'],
    },
    { code: codes.backAlleyDawn, shroud: 3 },
    { code: codes.backAlleyDusk, shroud: 3 },
  ),
  ...(
    [
      [codes.juliaSternOnTheRun, 6, 1, 1, []],
      [codes.juliaSternStalkingTheStreets, 8, 1, 1, [{ name: 'retaliate' }]],
      [codes.juliaSternPreyingUponArkham, 8, 2, 2, [{ name: 'retaliate' }]],
    ] as const
  ).map(([code, health, perInvestigator, damage, more]) =>
    build.enemy({
      code,
      name: 'Julia Stern',
      traits: ['Humanoid', 'Monster', 'Elite'],
      unique: true,
      fight: 4,
      evade: 4,
      // "Julia Stern gets +1 [per_investigator] health." (+2 on Preying Upon Arkham)
      health: { fixed: health, perInvestigator },
      damage,
      horror: 1,
      victory: 2,
      keywords: [
        { name: 'elusive' },
        { name: 'patrol', detail: 'nearest Civilian enemy' },
        { name: 'predator' },
        ...more,
      ],
    }),
  ),
  build.enemy({
    code: codes.waterfrontCivilian,
    name: 'Waterfront Civilian',
    traits: ['Humanoid', 'Civilian'],
    fight: 1,
    evade: 1,
    health: fixed(1),
    damage: 1,
    horror: 0,
    // Victory 0: a defeated civilian goes to the victory display, worth no experience.
    victory: 0,
    quantity: 4,
    keywords: [{ name: 'aloof' }, { name: 'doomed' }, spawn('Any empty Arkham location')],
  }),
  // The story assets Resolution 4 hands out, so the proposal and the log name them; nothing
  // puts them into play yet. Detective Reynolds' printed sanity isn't entered: no rule reads it.
  {
    code: codes.detectiveReynolds,
    name: 'Detective Reynolds',
    typeCode: 'asset',
    unique: true,
    traits: [trait('Ally'), trait('Police')],
    health: fixed(3),
    encounterCode: sets.riverOfBlood,
    quantity: 1,
  },
  {
    code: codes.fangOfZburamoarte,
    name: 'Fang of Zburamoarte',
    typeCode: 'asset',
    unique: true,
    traits: [trait('Item'), trait('Weapon'), trait('Relic')],
    encounterCode: sets.riverOfBlood,
    quantity: 1,
  },
  build.treachery({
    code: '13028',
    name: 'Burning Daylight',
    traits: ['Scheme'],
    quantity: 3,
    byHand: true,
    usualPlaces: { threatArea: false, location: false },
    revelationTests: [{ skill: 'willpower', difficulty: 3 }],
    revelationWounds: [],
    revelationDoom: [],
  }),
  ...childrenOfBloodCardDefs,
  ...smokeAndMirrorsCardDefs.filter(
    (card) => card.encounterCode === sets.deadEnds || card.encounterCode === sets.flyingTerrors,
  ),
];

/** Card data for River of Blood; put it in the `EngineContext` to play it. */
export const riverOfBloodCards = cardDbFrom(riverOfBloodCardDefs);
