import {
  mapId,
  scenarioId,
  type AddMapStep,
  type CardCode,
  type ChaosToken,
  type CountedToken,
  type ScenarioDefinition,
  type SetupStep,
} from '@arkham/engine';
import { copiesInSet } from '../card_builders';
import { referenceCard } from '../reference_card';
import {
  NEW_HORIZONS_CODES,
  NEW_HORIZONS_SETS,
  newHorizonsCardDefs,
  WAREHOUSE_CELLS,
} from './cards';
import { newHorizonsResolutions } from './resolutions';

const codes = NEW_HORIZONS_CODES;
const sets = NEW_HORIZONS_SETS;

/** The New Horizons meat packing facility in the Waterfront District, and the caves below it. */
export const WAREHOUSE = mapId('warehouse');

/** Translation key prefix of the setup's question and its steps done by hand. */
const setupKey = 'scenario.newHorizons.setup';

/** The setup question: when the investigators search the facility (`ChooseStep.key`). */
export const SEARCH_TIME_QUESTION = `${setupKey}.searchTime`;

/** The answers to `SEARCH_TIME_QUESTION`, Setup v. I and Setup v. II. */
export const SEARCH_TIMES = {
  duringTheDay: `${setupKey}.duringTheDay`,
  afterDark: `${setupKey}.afterDark`,
} as const;

/** The warehouse location cards of one setup version, Day or Night. */
interface Warehouse {
  factoryFloorWest: CardCode;
  factoryFloorEast: CardCode;
  managersOffice: CardCode;
  loadingDock: CardCode;
  storage: CardCode;
}

const day: Warehouse = {
  factoryFloorWest: codes.factoryFloorWestDay,
  factoryFloorEast: codes.factoryFloorEastDay,
  managersOffice: codes.managersOfficeDay,
  loadingDock: codes.loadingDockDay,
  storage: codes.storageDay,
};

const night: Warehouse = {
  factoryFloorWest: codes.factoryFloorWestNight,
  factoryFloorEast: codes.factoryFloorEastNight,
  managersOffice: codes.managersOfficeNight,
  loadingDock: codes.loadingDockNight,
  storage: codes.storageNight,
};

/**
 * The five locations of `warehouse` where the guide's placement page puts them, with the
 * investigators at Factory Floor (West): "Each investigator begins play at a Factory Floor
 * location of their choice", so one who picks the East moves there by hand.
 */
function placeWarehouse(warehouse: Warehouse): readonly SetupStep[] {
  const map: AddMapStep = {
    kind: 'addMap',
    mapId: WAREHOUSE,
    name: 'New Horizons',
    locations: (Object.keys(WAREHOUSE_CELLS) as (keyof Warehouse)[]).map((name) => ({
      code: warehouse[name],
      at: WAREHOUSE_CELLS[name],
    })),
  };
  return [
    map,
    { kind: 'moveInvestigators', to: warehouse.factoryFloorWest },
    { kind: 'byHand', textKey: `${setupKey}.startingFactoryFloor` },
  ];
}

/** The standalone bag the guide prints once for Hard and Expert (p. 15). */
// prettier-ignore
const hardOrExpertBag: readonly ChaosToken[] = [
  '0', '-1', '-1', '-2', '-2', '-3', '-4', '-5', '-6',
  'skull', 'skull', 'tablet', 'elderThing', 'autoFail', 'elderSign',
  'blood', 'blood', 'blood', 'blood', 'blood',
];

const hardOrExpert = { kind: 'difficulty', in: ['hard', 'expert'] } as const;

/** The caves of one depth, set aside for the acts to put into play. */
function caves(cards: readonly CardCode[]): SetupStep {
  return { kind: 'setAside', codes: [...cards, codes.zburamoartesLair] };
}

const allZburamoartes = [
  codes.zburamoarteLethargicBeast,
  codes.zburamoarteSourceOfTheBlight,
  codes.zburamoarteProgenitorOfMonsters,
];

/**
 * The Zburamoarte of the difficulty, set aside for Zburamoarte's Lair to spawn; the cave locations
 * of the difficulty, Shallow Tunnels or Darkest Depths, set aside for the acts.
 */
const byDifficulty: SetupStep = {
  kind: 'when',
  condition: hardOrExpert,
  then: [
    caves([
      codes.cavernEntranceDeepest,
      codes.hiddenLaboratoryDeepest,
      codes.lockedChamberDeepest,
      codes.secretChamberDeepest,
    ]),
    { kind: 'setAside', codes: [codes.zburamoarteProgenitorOfMonsters] },
  ],
  otherwise: [
    caves([
      codes.cavernEntranceShallow,
      codes.hiddenLaboratoryShallow,
      codes.lockedChamberShallow,
      codes.secretChamberShallow,
    ]),
    {
      kind: 'when',
      condition: { kind: 'difficulty', in: ['easy'] },
      then: [{ kind: 'setAside', codes: [codes.zburamoarteLethargicBeast] }],
      otherwise: [{ kind: 'setAside', codes: [codes.zburamoarteSourceOfTheBlight] }],
    },
  ],
};

/**
 * What both versions set aside: each Blighted Worker and Echoing in Darkness, the Infected set (The
 * Blood Blight, handed out by resolutions and Afflicted cards), the Flying Terrors set the first
 * act shuffles in, and the two story assets.
 */
const setAsideInBoth: SetupStep = {
  kind: 'setAside',
  codes: [
    ...Array<CardCode>(4).fill(codes.blightedWorker),
    ...Array<CardCode>(4).fill(codes.echoingInDarkness),
    ...copiesInSet(newHorizonsCardDefs, sets.infected),
    ...copiesInSet(newHorizonsCardDefs, sets.flyingTerrors),
    codes.sanguineSong,
    codes.forgedPermit,
  ],
};

/**
 * Setup (v. I), searching during the day: the Day locations, Busy Day, a Factory Worker at each
 * Factory Floor (the other two stay in the encounter deck) and Javier Rivera set aside for Busy
 * Day to spawn; the Night Watchman stays out.
 */
const duringTheDay: readonly SetupStep[] = [
  ...placeWarehouse(day),
  { kind: 'spawn', code: codes.factoryWorker, at: day.factoryFloorWest },
  { kind: 'spawn', code: codes.factoryWorker, at: day.factoryFloorEast },
  { kind: 'setAside', codes: [codes.javierRivera] },
  {
    kind: 'buildEncounterDeck',
    sets: [
      sets.newHorizons,
      sets.afflicted,
      sets.bloodBlight,
      sets.bloodthirst,
      sets.hunted,
      sets.sanguineSecrets,
      sets.vermin,
    ],
    exclude: [codes.nightWatchman, ...allZburamoartes],
  },
];

/**
 * Setup (v. II), searching after dark: the Night locations, Quiet Night and Digging Deeper (v. II),
 * the Night Watchman set aside for Quiet Night to spawn; Javier Rivera and the Factory Workers stay
 * out.
 */
const afterDark: readonly SetupStep[] = [
  ...placeWarehouse(night),
  { kind: 'replaceDeckCard', code: codes.busyDay, with: codes.quietNight },
  { kind: 'replaceDeckCard', code: codes.diggingDeeperByDay, with: codes.diggingDeeperAfterDark },
  { kind: 'setAside', codes: [codes.nightWatchman] },
  {
    kind: 'buildEncounterDeck',
    sets: [
      sets.newHorizons,
      sets.afflicted,
      sets.childrenOfBlood,
      sets.preyedUpon,
      sets.sanguineSecrets,
      sets.stalked,
      sets.reekingDecay,
    ],
    exclude: [codes.javierRivera, codes.factoryWorker, ...allZburamoartes],
  },
];

/** The skull token's "-X": X is the current act's number, `plus` more. */
function actNumber(plus: number): CountedToken {
  return { kind: 'minusX', x: { kind: 'actNumber' }, plus };
}

/**
 * New Horizons (Children of Blood, scenario II), set up as the campaign guide describes (pp. 12–14):
 * the investigators choose to search during the day (Setup v. I) or after dark (Setup v. II), a
 * `choose` step the start screen asks; each version places its own warehouse locations, agenda
 * deck, set-aside boss of the agenda's back and encounter sets. Both set the caves and the
 * Zburamoarte of the difficulty aside, and add a cultist token to the bag for the rest of the
 * campaign (kept in the campaign's bag by every resolution).
 *
 * The chaos bag is the guide's for a standalone game (p. 15); the setup's cultist token comes on
 * top of it, as in a campaign. The reference card (13031) is entered by hand from ArkhamDB; its tokens' effects
 * on sealed blood tokens are done by hand. Done by hand: an investigator starting at Factory
 * Floor (East) instead, engaged with the Factory Worker there (#2097);
 * advancing The Search for Answers (exactly 2 clues on it at round end); and the acts' "if each
 * surviving investigator has resigned" endings, which the players pick as R1 (acts 1–2) or R2
 * (act 3) in the resolution dialog instead of no resolution (#2096).
 */
export const newHorizons: ScenarioDefinition = {
  id: scenarioId('new-horizons'),
  // prettier-ignore
  chaosBag: {
    easy: [
      '+1', '0', '0', '0', '-1', '-1', '-1', '-2', '-2', '-3',
      'skull', 'skull', 'tablet', 'elderThing', 'autoFail', 'elderSign', 'blood', 'blood',
    ],
    standard: [
      '+1', '0', '0', '-1', '-1', '-1', '-2', '-2', '-3', '-4',
      'skull', 'skull', 'tablet', 'elderThing', 'autoFail', 'elderSign', 'blood', 'blood', 'blood',
    ],
    hard: hardOrExpertBag,
    expert: hardOrExpertBag,
  },
  referenceCode: codes.reference,
  reference: referenceCard('newHorizons', {
    easyStandard: { skull: actNumber(0), cultist: -1, tablet: -3, elderThing: -4 },
    hardExpert: { skull: actNumber(1), cultist: -2, tablet: -3, elderThing: -4 },
  }),
  agendaDeck: [codes.busyDay, codes.diggingDeeperByDay],
  actDeck: [codes.toNewHorizons, codes.theSearchForAnswers, codes.bringDownTheBeast],
  setup: [
    {
      kind: 'choose',
      key: SEARCH_TIME_QUESTION,
      options: [
        { key: SEARCH_TIMES.duringTheDay, steps: duringTheDay },
        { key: SEARCH_TIMES.afterDark, steps: afterDark },
      ],
    },
    byDifficulty,
    setAsideInBoth,
    { kind: 'addChaosTokens', tokens: ['cultist'] },
  ],
  resolutions: newHorizonsResolutions,
};
