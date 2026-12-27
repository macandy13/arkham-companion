import {
  cardCode,
  advanceAct,
  cardDbFrom,
  decisionId,
  encounterSetCode,
  endScenario,
  fixed,
  GRID_CELLS_PER_CARD,
  perInvestigator,
  resignAction,
  resolutionId,
  trait,
  whenAdvanced,
  whenEnemyDefeated,
  type CardAction,
  type CardStats,
  type GridCell,
  type LocationSymbol,
} from '@arkham/engine';
import { setBuilders, spawn } from '../card_builders';
import { CHILDREN_OF_BLOOD_SETS, childrenOfBloodCardDefs } from '../children_of_blood/cards';
import { QUEEN_OF_ASH_SETS, queenOfAshCardDefs } from '../queen_of_ash/cards';
import { SMOKE_AND_MIRRORS_SETS, smokeAndMirrorsCardDefs } from '../smoke_and_mirrors/cards';

/** ArkhamDB encounter set codes of New Horizons: its own set and the sets either setup gathers. */
export const NEW_HORIZONS_SETS = {
  newHorizons: encounterSetCode('new_horizons'),
  ...CHILDREN_OF_BLOOD_SETS,
  bloodthirst: encounterSetCode('bloodthirst'),
  sanguineSecrets: encounterSetCode('sanguine_secrets'),
  stalked: encounterSetCode('stalked'),
  flyingTerrors: SMOKE_AND_MIRRORS_SETS.flyingTerrors,
  reekingDecay: QUEEN_OF_ASH_SETS.reekingDecay,
} as const;

/**
 * ArkhamDB card codes of the cards New Horizons' definition refers to by name. Each warehouse
 * location has a Day card, played in Setup v. I (searching during the day), and a Night card,
 * played in Setup v. II (after dark); the caves have a Shallow Tunnels card, played on Easy or
 * Standard, and a Darkest Depths card, played on Hard or Expert.
 */
export const NEW_HORIZONS_CODES = {
  reference: cardCode('13031'),
  busyDay: cardCode('13032'),
  quietNight: cardCode('13033'),
  diggingDeeperByDay: cardCode('13034'),
  diggingDeeperAfterDark: cardCode('13035'),
  toNewHorizons: cardCode('13036'),
  theSearchForAnswers: cardCode('13037'),
  bringDownTheBeast: cardCode('13038'),
  factoryFloorWestDay: cardCode('13039'),
  factoryFloorEastDay: cardCode('13040'),
  managersOfficeDay: cardCode('13041'),
  loadingDockDay: cardCode('13042'),
  storageDay: cardCode('13043'),
  factoryFloorWestNight: cardCode('13044'),
  factoryFloorEastNight: cardCode('13045'),
  managersOfficeNight: cardCode('13046'),
  loadingDockNight: cardCode('13047'),
  storageNight: cardCode('13048'),
  cavernEntranceShallow: cardCode('13049'),
  cavernEntranceDeepest: cardCode('13050'),
  zburamoartesLair: cardCode('13051'),
  hiddenLaboratoryShallow: cardCode('13052'),
  lockedChamberShallow: cardCode('13053'),
  secretChamberShallow: cardCode('13054'),
  hiddenLaboratoryDeepest: cardCode('13055'),
  lockedChamberDeepest: cardCode('13056'),
  secretChamberDeepest: cardCode('13057'),
  /** Zburamoarte (Lethargic Beast), set aside on Easy. */
  zburamoarteLethargicBeast: cardCode('13058'),
  /** Zburamoarte (The Source of the Blight), set aside on Standard. */
  zburamoarteSourceOfTheBlight: cardCode('13059'),
  /** Zburamoarte (Progenitor of Monsters), set aside on Hard or Expert. */
  zburamoarteProgenitorOfMonsters: cardCode('13060'),
  javierRivera: cardCode('13061'),
  nightWatchman: cardCode('13062'),
  factoryWorker: cardCode('13063'),
  blightedWorker: cardCode('13064'),
  echoingInDarkness: cardCode('13065'),
  sanguineSong: cardCode('13066'),
  forgedPermit: cardCode('13067'),
} as const;

/** New Horizons' resolutions. Resolution 5 is the end each of them goes on to. */
export const NEW_HORIZONS_RESOLUTIONS = {
  searchUnfinished: resolutionId('R1'),
  leftZburamoarteAlive: resolutionId('R2'),
  defeatedZburamoarte: resolutionId('R3'),
  leftToTheCultsMercy: resolutionId('R4'),
} as const;

function cardStep(columns: number, rows: number): GridCell {
  return {
    column: Math.round(columns * GRID_CELLS_PER_CARD),
    row: Math.round(rows * GRID_CELLS_PER_CARD),
  };
}

/**
 * Where each warehouse location goes, as the campaign guide's placement page draws it (p. 15):
 * the two Factory Floors on top, the Manager's Office, Loading Dock and Storage half a card lower
 * between and beside them. The caves the acts put into play have no place in the guide; the
 * players put them below Storage (`PutLocationIntoPlay`).
 */
export const WAREHOUSE_CELLS = {
  factoryFloorWest: cardStep(1, 0),
  factoryFloorEast: cardStep(3, 0),
  managersOffice: cardStep(0, 1),
  loadingDock: cardStep(2, 1),
  storage: cardStep(4, 1),
} as const;

/** The lead's question at the end of a round whether the group at Storage spends for act 1. */
export const TO_NEW_HORIZONS_DECISION = decisionId('newHorizons.toNewHorizons');

const sets = NEW_HORIZONS_SETS;
const codes = NEW_HORIZONS_CODES;
const build = setBuilders(sets.newHorizons);

/**
 * What a warehouse location prints the same on its Day and its Night card. The symbols and
 * connections are read from the campaign guide (`docs/location-symbols.md`, "Children of Blood"),
 * which shows the Day cards; the Night cards take the same ones.
 */
interface WarehouseOptions {
  name: string;
  unrevealedName?: string;
  victory?: number;
  symbol: LocationSymbol;
  connectsTo: readonly LocationSymbol[];
}

/** What one side of a warehouse location prints for itself: its code, shroud and actions. */
interface WarehouseSide {
  code: string;
  shroud: number;
  actions?: readonly CardAction[];
}

/** The Day and the Night card of one warehouse location, with their own codes and shroud values. */
function dayAndNight(
  options: WarehouseOptions,
  day: WarehouseSide,
  night: WarehouseSide,
): readonly CardStats[] {
  return [
    build.location({
      ...options,
      ...day,
      cluesPerInvestigator: 1,
      traits: ['Warehouse', 'Day'],
    }),
    build.location({
      ...options,
      ...night,
      cluesPerInvestigator: 1,
      traits: ['Warehouse', 'Night'],
    }),
  ];
}

/**
 * The caves' symbols, which no picture shows yet (they start set aside, `docs/location-symbols.md`):
 * Storage connects to an hourglass and the first act puts Cavern Entrance into play next to it, so
 * Cavern Entrance is the hourglass; the Side Chambers (diamonds) and the Descending Tunnel (circle)
 * are entered from it. Our reading until a picture shows the cards; the players fix a wrong guess
 * with the board edits (`AddConnection`, `RemoveConnection`).
 */
const CAVES = {
  cavernEntrance: { symbol: 'hourglass', connectsTo: ['moon', 'diamond', 'circle'] },
  sideChamber: { symbol: 'diamond', connectsTo: ['hourglass'] },
  descendingTunnel: { symbol: 'circle', connectsTo: ['hourglass'] },
} as const satisfies Record<string, { symbol: LocationSymbol; connectsTo: LocationSymbol[] }>;

/** The three Side Chambers of one depth, Shallow Tunnels or Darkest Depths. */
function sideChambers(
  hiddenLaboratory: { code: string; shroud: number },
  lockedChamber: { code: string; shroud: number },
  secretChamber: { code: string; shroud: number },
): readonly CardStats[] {
  const chamber = { ...CAVES.sideChamber, unrevealedName: 'Side Chamber', cluesPerInvestigator: 2 };
  return [
    build.location({
      ...chamber,
      ...hiddenLaboratory,
      name: 'Hidden Laboratory',
      traits: ['Cave', 'Lab'],
      victory: 2,
    }),
    build.location({
      ...chamber,
      ...lockedChamber,
      name: 'Locked Chamber',
      traits: ['Cave'],
      victory: 2,
    }),
    build.location({ ...chamber, ...secretChamber, name: 'Secret Chamber', traits: ['Cave'] }),
  ];
}

/**
 * New Horizons' cards as printed, entered by hand from ArkhamDB (whose shared sets come from
 * `childrenOfBloodCardDefs`, the Core Set (2026)'s Flying Terrors and Queen of Ash's Reeking
 * Decay). Only what a round needs is rules: printed values, keywords and the ends the last agendas
 * and act lead to. The treacheries are marked `byHand`; the agendas' and acts' reverse sides, the
 * locations' abilities, the bosses' forced abilities and Predator are played from the cards'
 * details: the recipe's first pass (`docs/tasks/README.md`), automated later.
 */
export const newHorizonsCardDefs: readonly CardStats[] = [
  build.agenda({ code: codes.busyDay, name: 'Busy Day', stage: 1, doom: 5 }),
  build.agenda({ code: codes.quietNight, name: 'Quiet Night', stage: 1, doom: 6 }),
  ...(
    [
      [codes.diggingDeeperByDay, 'Digging Deeper (v. I)', 12],
      [codes.diggingDeeperAfterDark, 'Digging Deeper (v. II)', 14],
    ] as const
  ).map(([code, name, doom]) =>
    build.agenda({
      code,
      name,
      stage: 2,
      doom,
      abilities: [whenAdvanced(endScenario(NEW_HORIZONS_RESOLUTIONS.leftToTheCultsMercy))],
    }),
  ),
  build.act({
    code: codes.toNewHorizons,
    name: 'To New Horizons',
    stage: 1,
    advance: {
      kind: 'spendCluesAtRoundEnd',
      decision: TO_NEW_HORIZONS_DECISION,
      clues: perInvestigator(3),
      // "Investigators at Storage": the Day or the Night card, whichever the setup put in play.
      location: [codes.storageDay, codes.storageNight],
    },
  }),
  build.act({ code: codes.theSearchForAnswers, name: 'The Search for Answers', stage: 2 }),
  build.act({
    code: codes.bringDownTheBeast,
    name: 'Bring Down the Beast',
    stage: 3,
    abilities: [
      // Objective: only one Zburamoarte is in the game, the one the difficulty picked.
      ...[
        codes.zburamoarteLethargicBeast,
        codes.zburamoarteSourceOfTheBlight,
        codes.zburamoarteProgenitorOfMonsters,
      ].map((zburamoarte) => whenEnemyDefeated(zburamoarte, advanceAct())),
      whenAdvanced(endScenario(NEW_HORIZONS_RESOLUTIONS.defeatedZburamoarte)),
    ],
  }),
  ...dayAndNight(
    { name: 'Factory Floor', symbol: 'star', connectsTo: ['triangle', 't', 'square'] },
    { code: codes.factoryFloorWestDay, shroud: 2 },
    { code: codes.factoryFloorWestNight, shroud: 1 },
  ),
  ...dayAndNight(
    { name: 'Factory Floor', symbol: 'triangle', connectsTo: ['star', 't', 'moon'] },
    { code: codes.factoryFloorEastDay, shroud: 2 },
    { code: codes.factoryFloorEastNight, shroud: 2 },
  ),
  ...dayAndNight(
    { name: "Manager's Office", victory: 1, symbol: 'square', connectsTo: ['t', 'star'] },
    { code: codes.managersOfficeDay, shroud: 4 },
    { code: codes.managersOfficeNight, shroud: 4 },
  ),
  ...dayAndNight(
    { name: 'Loading Dock', symbol: 't', connectsTo: ['square', 'star', 'triangle', 'moon'] },
    { code: codes.loadingDockDay, shroud: 3, actions: [resignAction()] },
    { code: codes.loadingDockNight, shroud: 3 },
  ),
  ...dayAndNight(
    { name: 'Storage', victory: 1, symbol: 'moon', connectsTo: ['t', 'triangle', 'hourglass'] },
    { code: codes.storageDay, shroud: 4 },
    { code: codes.storageNight, shroud: 4 },
  ),
  ...[codes.cavernEntranceShallow, codes.cavernEntranceDeepest].map((code) =>
    build.location({
      ...CAVES.cavernEntrance,
      code,
      name: 'Cavern Entrance',
      traits: ['Cave', 'Central'],
      shroud: 2,
      cluesPerInvestigator: 1,
    }),
  ),
  build.location({
    ...CAVES.descendingTunnel,
    code: codes.zburamoartesLair,
    name: "Zburamoarte's Lair",
    unrevealedName: 'Descending Tunnel',
    traits: ['Cave', 'Lair'],
    shroud: 3,
    cluesPerInvestigator: 1,
  }),
  ...sideChambers(
    { code: codes.hiddenLaboratoryShallow, shroud: 4 },
    { code: codes.lockedChamberShallow, shroud: 3 },
    { code: codes.secretChamberShallow, shroud: 2 },
  ),
  ...sideChambers(
    { code: codes.hiddenLaboratoryDeepest, shroud: 4 },
    { code: codes.lockedChamberDeepest, shroud: 4 },
    { code: codes.secretChamberDeepest, shroud: 2 },
  ),
  ...(
    [
      [codes.zburamoarteLethargicBeast, 4, []],
      [codes.zburamoarteSourceOfTheBlight, 4, [{ name: 'alert' }]],
      [codes.zburamoarteProgenitorOfMonsters, 5, [{ name: 'alert' }]],
    ] as const
  ).map(([code, fight, alert]) =>
    build.enemy({
      code,
      name: 'Zburamoarte',
      traits: ['Monster', 'Abomination', 'Elite'],
      unique: true,
      fight,
      evade: 4,
      // "Zburamoarte gets +3 [per_investigator] health."
      health: { fixed: 8, perInvestigator: 3 },
      damage: 2,
      horror: 2,
      victory: 2,
      keywords: [...alert, { name: 'massive' }, { name: 'predator' }, { name: 'retaliate' }],
    }),
  ),
  build.enemy({
    code: codes.javierRivera,
    name: 'Javier Rivera',
    traits: ['Humanoid', 'Civilian', 'Elite'],
    unique: true,
    fight: 4,
    evade: 4,
    health: fixed(3),
    damage: 2,
    horror: 0,
    victory: 2,
    keywords: [{ name: 'doomed' }, { name: 'hunter' }],
  }),
  build.enemy({
    code: codes.nightWatchman,
    name: 'Night Watchman',
    traits: ['Humanoid', 'Monster', 'Elite'],
    unique: true,
    fight: 4,
    evade: 3,
    health: fixed(6),
    damage: 2,
    horror: 1,
    victory: 2,
    keywords: [
      { name: 'hunter' },
      { name: 'predator' },
      { name: 'prey', detail: 'most clues' },
      { name: 'retaliate' },
    ],
  }),
  build.enemy({
    code: codes.factoryWorker,
    name: 'Factory Worker',
    traits: ['Humanoid', 'Civilian'],
    fight: 1,
    evade: 1,
    health: fixed(1),
    damage: 1,
    horror: 0,
    quantity: 4,
    keywords: [
      { name: 'doomed' },
      { name: 'patrol', detail: 'nearest location with no Elite enemies' },
    ],
  }),
  build.enemy({
    code: codes.blightedWorker,
    name: 'Blighted Worker',
    traits: ['Humanoid', 'Monster'],
    fight: 3,
    evade: 2,
    health: fixed(1),
    damage: 1,
    horror: 0,
    quantity: 4,
    keywords: [{ name: 'hunter' }],
  }),
  build.treachery({
    code: codes.echoingInDarkness,
    name: 'Echoing in Darkness',
    traits: ['Terror'],
    quantity: 4,
    byHand: true,
    usualPlaces: { threatArea: true, location: false },
    revelationTests: [],
    revelationWounds: [],
    revelationDoom: [],
  }),
  // The story assets Resolution 5 hands out, so the proposal and the log name them; nothing puts
  // them into play yet.
  {
    code: codes.sanguineSong,
    name: 'Sanguine Song',
    typeCode: 'asset',
    traits: [trait('Spell')],
    encounterCode: sets.newHorizons,
    quantity: 1,
  },
  {
    code: codes.forgedPermit,
    name: 'Forged Permit',
    typeCode: 'asset',
    traits: [trait('Item'), trait('Evidence'), trait('Illicit')],
    encounterCode: sets.newHorizons,
    quantity: 1,
  },
  setBuilders(sets.bloodthirst).treachery({
    code: '13102',
    name: 'Bloodthirst',
    traits: ['Madness'],
    quantity: 3,
    byHand: true,
    usualPlaces: { threatArea: false, location: false },
    revelationTests: [{ skill: 'intellect', difficulty: 3 }],
    revelationWounds: [],
    revelationDoom: [],
  }),
  setBuilders(sets.sanguineSecrets).enemy({
    code: '13112',
    name: 'Sanguine Cultist',
    traits: ['Humanoid', 'Cultist'],
    fight: 3,
    evade: 3,
    health: fixed(1),
    damage: 1,
    horror: 0,
    quantity: 3,
    keywords: [spawn('Any empty location')],
  }),
  setBuilders(sets.sanguineSecrets).enemy({
    code: '13113',
    name: 'Blood-Crazed Zealot',
    traits: ['Humanoid', 'Cultist'],
    fight: 4,
    evade: 3,
    health: fixed(2),
    damage: 1,
    horror: 0,
    keywords: [spawn('Any empty location')],
  }),
  setBuilders(sets.sanguineSecrets).treachery({
    code: '13114',
    name: 'Morbid Rituals',
    traits: ['Hex'],
    quantity: 2,
    byHand: true,
    usualPlaces: { threatArea: false, location: false },
    revelationTests: [],
    revelationWounds: [],
    revelationDoom: [],
  }),
  setBuilders(sets.stalked).treachery({
    code: '13115',
    name: 'In the Shadows',
    traits: ['Scheme'],
    quantity: 2,
    byHand: true,
    usualPlaces: { threatArea: false, location: false },
    revelationTests: [{ skill: 'agility', difficulty: 3 }],
    revelationWounds: [],
    revelationDoom: [],
  }),
  setBuilders(sets.stalked).treachery({
    code: '13116',
    name: 'Voices in the Night',
    traits: ['Terror'],
    quantity: 3,
    byHand: true,
    usualPlaces: { threatArea: true, location: false },
    revelationTests: [],
    revelationWounds: [],
    revelationDoom: [],
  }),
  ...childrenOfBloodCardDefs,
  ...smokeAndMirrorsCardDefs.filter((card) => card.encounterCode === sets.flyingTerrors),
  ...queenOfAshCardDefs.filter((card) => card.encounterCode === sets.reekingDecay),
];

/** Card data for New Horizons; put it in the `EngineContext` to play it. */
export const newHorizonsCards = cardDbFrom(newHorizonsCardDefs);
