import {
  mapId,
  scenarioId,
  type AddMapStep,
  type CardCode,
  type ScenarioDefinition,
  type CountedToken,
  type SetupStep,
} from '@arkham/engine';
import { referenceCard } from '../reference_card';
import { AFFLICTED_COPIES, CHILDREN_OF_BLOOD_CODES } from '../children_of_blood/cards';
import { RIVER_OF_BLOOD_CODES, RIVER_OF_BLOOD_SETS, WATERFRONT_CELLS } from './cards';
import { riverOfBloodResolutions } from './resolutions';

const codes = RIVER_OF_BLOOD_CODES;
const sets = RIVER_OF_BLOOD_SETS;

/** Arkham's Waterfront District along the Miskatonic, River of Blood's only map. */
export const WATERFRONT = mapId('waterfront');

/** The location cards of one time of day, Dawn or Dusk. */
interface Streets {
  waterfrontWarehouse: CardCode;
  garrisonStreet: CardCode;
  waterStreet: CardCode;
  unvisitedIsle: CardCode;
  erwinBridge: CardCode;
  riverDocks: CardCode;
  mainStreet: CardCode;
  backAlley: CardCode;
}

const dawn: Streets = {
  waterfrontWarehouse: codes.waterfrontWarehouseDawn,
  garrisonStreet: codes.garrisonStreetDawn,
  waterStreet: codes.waterStreetDawn,
  unvisitedIsle: codes.unvisitedIsleDawn,
  erwinBridge: codes.erwinBridgeDawn,
  riverDocks: codes.riverDocksDawn,
  mainStreet: codes.mainStreetDawn,
  backAlley: codes.backAlleyDawn,
};

const dusk: Streets = {
  waterfrontWarehouse: codes.waterfrontWarehouseDusk,
  garrisonStreet: codes.garrisonStreetDusk,
  waterStreet: codes.waterStreetDusk,
  unvisitedIsle: codes.unvisitedIsleDusk,
  erwinBridge: codes.erwinBridgeDusk,
  riverDocks: codes.riverDocksDusk,
  mainStreet: codes.mainStreetDusk,
  backAlley: codes.backAlleyDusk,
};

/** The eight locations of `streets` where the guide's placement page puts them. */
function waterfront(streets: Streets): AddMapStep {
  return {
    kind: 'addMap',
    mapId: WATERFRONT,
    name: 'Waterfront District',
    locations: (Object.keys(WATERFRONT_CELLS) as (keyof Streets)[]).map((name) => ({
      code: streets[name],
      at: WATERFRONT_CELLS[name],
    })),
  };
}

/**
 * The locations of one time of day, the investigators at Water Street and a Waterfront Civilian
 * at Main Street, a second one at Garrison Street with 3 or 4 investigators; the other civilians
 * are set aside.
 */
function placeStreets(streets: Streets): readonly SetupStep[] {
  return [
    waterfront(streets),
    { kind: 'moveInvestigators', to: streets.waterStreet },
    { kind: 'spawn', code: codes.waterfrontCivilian, at: streets.mainStreet },
    {
      kind: 'when',
      condition: { kind: 'players', atLeast: 3 },
      then: [
        { kind: 'spawn', code: codes.waterfrontCivilian, at: streets.garrisonStreet },
        { kind: 'setAside', codes: [codes.waterfrontCivilian, codes.waterfrontCivilian] },
      ],
      otherwise: [
        {
          kind: 'setAside',
          codes: [codes.waterfrontCivilian, codes.waterfrontCivilian, codes.waterfrontCivilian],
        },
      ],
    },
  ];
}

const hardOrExpert = { kind: 'difficulty', in: ['hard', 'expert'] } as const;

/** The skull token's "-X": X is the current agenda's number, `plus` more. */
function agendaNumber(plus: number): CountedToken {
  return { kind: 'minusX', x: { kind: 'agendaNumber' }, plus };
}

/** Each Julia Stern that the players don't play stays out of the encounter deck. */
const allJulias = [
  codes.juliaSternOnTheRun,
  codes.juliaSternStalkingTheStreets,
  codes.juliaSternPreyingUponArkham,
];

/**
 * River of Blood (Children of Blood, scenario I), set up as the campaign guide describes (pp. 7–8):
 * the Dawn locations on Easy or Standard, the Dusk ones on Hard or Expert, investigators at Water
 * Street and the Waterfront Civilians spawned and set aside by the team's size; the Julia Stern of
 * the difficulty set aside with Night Feeders (Spawn of Zburamoarte on Hard or Expert), and an
 * encounter deck of the nine sets, Preyed Upon and Vermin swapped for Agents of Zburamoarte and
 * Mongrels on Hard or Expert, plus Afflicted with 3 or 4 investigators.
 *
 * Done by hand: dealing Julia Stern and the top 2 encounter cards facedown beneath the three Lair
 * locations (setup deals only named cards, `dealBeneath`), and the campaign prologue's 5 bonus
 * experience on Hard or Expert, as campaigns have no prologue step yet (#2061). The story assets
 * Detective Reynolds and Fang of Zburamoarte are earned in Resolution 4. The chaos bags are the
 * ArkhamCards guide's (`pnpm carddata:campaign cob`); the reference card (13001) is entered by hand
 * from ArkhamDB, its tokens' effects beyond their values are done by hand.
 */
export const riverOfBlood: ScenarioDefinition = {
  id: scenarioId('river-of-blood'),
  // prettier-ignore
  chaosBag: {
    easy: [
      '+1', '+1', '0', '0', '0', '-1', '-1', '-1', '-2', '-2',
      'skull', 'skull', 'tablet', 'elderThing', 'autoFail', 'elderSign',
    ],
    standard: [
      '+1', '0', '0', '-1', '-1', '-1', '-2', '-2', '-3', '-4',
      'skull', 'skull', 'tablet', 'elderThing', 'autoFail', 'elderSign',
    ],
    hard: [
      '0', '0', '0', '-1', '-1', '-2', '-2', '-3', '-3', '-4', '-5',
      'skull', 'skull', 'tablet', 'elderThing', 'autoFail', 'elderSign', 'blood',
    ],
    expert: [
      '0', '-1', '-1', '-2', '-2', '-3', '-3', '-4', '-4', '-5', '-6', '-8',
      'skull', 'skull', 'tablet', 'elderThing', 'autoFail', 'elderSign', 'blood', 'blood',
    ],
  },
  referenceCode: codes.reference,
  reference: referenceCard('riverOfBlood', {
    easyStandard: { skull: agendaNumber(0), tablet: -2, elderThing: -3 },
    hardExpert: { skull: agendaNumber(1), tablet: -3, elderThing: -4 },
  }),
  agendaDeck: [codes.theFirstDay, codes.theFirstNight, codes.theSecondDay, codes.theFinalNight],
  actDeck: [codes.locateTheLair, codes.cornerTheSuspect],
  setup: [
    {
      kind: 'when',
      condition: hardOrExpert,
      then: [
        ...placeStreets(dusk),
        {
          kind: 'setAside',
          codes: [
            codes.juliaSternPreyingUponArkham,
            ...Array<CardCode>(3).fill(CHILDREN_OF_BLOOD_CODES.spawnOfZburamoarte),
          ],
        },
        {
          kind: 'buildEncounterDeck',
          sets: [
            sets.riverOfBlood,
            sets.bloodBlight,
            sets.bloodMoon,
            sets.childrenOfBlood,
            sets.hunted,
            sets.misinformation,
            sets.agentsOfZburamoarte,
            sets.mongrels,
            sets.deadEnds,
            sets.flyingTerrors,
          ],
          exclude: allJulias,
        },
      ],
      otherwise: [
        ...placeStreets(dawn),
        {
          kind: 'when',
          condition: { kind: 'difficulty', in: ['easy'] },
          then: [{ kind: 'setAside', codes: [codes.juliaSternOnTheRun] }],
          otherwise: [{ kind: 'setAside', codes: [codes.juliaSternStalkingTheStreets] }],
        },
        {
          kind: 'setAside',
          codes: Array<CardCode>(3).fill(CHILDREN_OF_BLOOD_CODES.nightFeeder),
        },
        {
          kind: 'buildEncounterDeck',
          sets: [
            sets.riverOfBlood,
            sets.bloodBlight,
            sets.bloodMoon,
            sets.childrenOfBlood,
            sets.hunted,
            sets.misinformation,
            sets.preyedUpon,
            sets.vermin,
            sets.deadEnds,
            sets.flyingTerrors,
          ],
          exclude: allJulias,
        },
      ],
    },
    // The Infected set is gathered but set aside: resolutions and Afflicted cards hand out its
    // The Blood Blight weaknesses.
    {
      kind: 'setAside',
      codes: Array<CardCode>(4).fill(CHILDREN_OF_BLOOD_CODES.theBloodBlight),
    },
    {
      kind: 'when',
      condition: { kind: 'players', atLeast: 3 },
      then: [{ kind: 'shuffleIntoEncounterDeck', codes: AFFLICTED_COPIES }],
    },
    { kind: 'byHand', textKey: 'scenario.riverOfBlood.setup.beneathTheLairs' },
    {
      kind: 'when',
      condition: hardOrExpert,
      then: [{ kind: 'byHand', textKey: 'scenario.riverOfBlood.setup.prologueExperience' }],
    },
  ],
  resolutions: riverOfBloodResolutions,
};
