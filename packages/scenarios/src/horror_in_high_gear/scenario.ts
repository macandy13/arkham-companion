import {
  cardSteps,
  eachInZone,
  logSays,
  mapId,
  scenarioDeck,
  scenarioId,
  thereAre,
  type CountedToken,
  type MapCell,
  type ScenarioDefinition,
  type SetupStep,
} from '@arkham/engine';
import { referenceCard } from '../reference_card';
import { INNSMOUTH_STORY } from '../the_innsmouth_conspiracy/story';
import { thePitOfDespair } from '../the_pit_of_despair/scenario';
import { HORROR_IN_HIGH_GEAR_CODES, HORROR_IN_HIGH_GEAR_ENCOUNTER_SETS, roadDeck } from './cards';
import { horrorInHighGearResolutions } from './resolutions';

const codes = HORROR_IN_HIGH_GEAR_CODES;

/** The Old Innsmouth Road, from the rear on the left to the front on the right. */
export const THE_ROAD = mapId('oldInnsmouthRoad');

/**
 * The three places the top of the Road deck takes "in a straight line from left to right, where
 * left is 'rear' and right is 'front'"; the road grows ahead of the front one as it is revealed.
 */
export const ROAD_CELLS = [0, 1, 2].map((column) => cardSteps(column, 0));

/** The rearmost road location, where the Vehicle enemies spawn. */
export const REARMOST: MapCell = { mapId: THE_ROAD, at: cardSteps(0, 0) };

/** The front road location, where the cars begin and the investigators in them. */
export const FRONT: MapCell = { mapId: THE_ROAD, at: cardSteps(2, 0) };

/** The Old Innsmouth Road locations that go into the Road deck, all but the Long Way Arounds. */
export const ROAD_DECK_LOCATIONS = [
  codes.dimlyLitRoadA,
  codes.dimlyLitRoadB,
  codes.dimlyLitRoadC,
  codes.cliffsideRoadA,
  codes.cliffsideRoadB,
  codes.forkInTheRoadA,
  codes.forkInTheRoadB,
  codes.intersectionA,
  codes.intersectionB,
  codes.tightTurnA,
  codes.tightTurnB,
  codes.tightTurnC,
  codes.desolateRoadA,
  codes.desolateRoadB,
] as const;

/**
 * "Shuffle the set-aside Falcon Point Approach and two Old Innsmouth Road locations together to
 * form the bottom three cards of the Road deck. Place all of the remaining Old Innsmouth Road
 * locations on top in a random order": the fourteen shuffled, Falcon Point Approach below them,
 * and the bottom three shuffled, which hides it among two random ones.
 */
const theRoadDeck: readonly SetupStep[] = [
  { kind: 'scenarioDeck', deck: roadDeck, codes: [...ROAD_DECK_LOCATIONS] },
  { kind: 'shuffle', zone: scenarioDeck(roadDeck) },
  { kind: 'scenarioDeck', deck: roadDeck, codes: [codes.falconPointApproach] },
  { kind: 'shuffle', zone: scenarioDeck(roadDeck), bottom: 3 },
];

/** The translation keys of the scenario's setup questions and by-hand steps. */
const setupTexts = 'scenario.horrorInHighGear.setup';

const thomas = codes.thomasDawsonsCarRunning;
const elina = codes.elinaHarpersCarRunning;
type Car = typeof thomas | typeof elina;

/**
 * "Each vehicle that is boarded … begins play at the front Old Innsmouth Road location", running,
 * with each investigator in the car their seat names (in player order). "One investigator in each
 * vehicle must be designated as the driver": the first to board drives; where two share a car, the
 * players hand the wheel over by hand.
 */
const boarding = (bySeat: readonly Car[]): SetupStep[] => {
  const cars = [thomas, elina].filter((car) => bySeat.includes(car));
  const sharing = cars.length < bySeat.length;
  return [
    ...cars.map((car): SetupStep => ({ kind: 'spawn', code: car, at: FRONT })),
    // "Each investigator begins play in the vehicle they chose to board. Trigger that location's
    // Road X keyword when it is revealed."
    { kind: 'moveInvestigators', to: FRONT, inVehicle: { bySeat }, revealsInPlay: true },
    ...(sharing ? [{ kind: 'byHand', textKey: `${setupTexts}.drivers` } as const] : []),
  ];
};

/** One setup question on how the team boards, each option a seating in player order. */
const seating = (
  question: string,
  options: Readonly<Record<string, readonly Car[]>>,
): SetupStep => ({
  kind: 'choose',
  key: `${setupTexts}.${question}.question`,
  options: Object.entries(options).map(([option, bySeat]) => ({
    key: `${setupTexts}.${question}.${option}`,
    steps: boarding(bySeat),
  })),
});

/**
 * "Each investigator must choose a vehicle to board. No more than two investigators can board the
 * same vehicle." The two cars are alike but for their names, so the players choose who shares a
 * car: alone, which car; two, one car together or one each; three, who rides alone (in Elina
 * Harper's Car); four, who rides with the lead investigator (in Thomas Dawson's Car).
 */
const vehicles: SetupStep = {
  kind: 'when',
  condition: { kind: 'players', atLeast: 4 },
  then: [
    seating('whoRidesWithTheLead', {
      second: [thomas, thomas, elina, elina],
      third: [thomas, elina, thomas, elina],
      fourth: [thomas, elina, elina, thomas],
    }),
  ],
  otherwise: [
    {
      kind: 'when',
      condition: { kind: 'players', atLeast: 3 },
      then: [
        seating('whoRidesAlone', {
          lead: [elina, thomas, thomas],
          second: [thomas, elina, thomas],
          third: [thomas, thomas, elina],
        }),
      ],
      otherwise: [
        {
          kind: 'when',
          condition: { kind: 'players', atLeast: 2 },
          then: [
            seating('vehicles', {
              thomas: [thomas, thomas],
              elina: [elina, elina],
              oneEach: [thomas, elina],
            }),
          ],
          otherwise: [seating('vehicles', { thomas: [thomas], elina: [elina] })],
        },
      ],
    },
  ],
};

/** The scenario's [[Vehicle]] enemies, one entry per copy, for the setup's random spawns. */
const VEHICLE_ENEMIES = [
  codes.pursuingMotorcar,
  codes.pursuingMotorcar,
  codes.hitVan,
  codes.hitVan,
  codes.hybridAssassin,
  codes.hybridAssassin,
];

/**
 * "Because there are 2-3 players in the game, search the gathered encounter sets for 1 random
 * [[Vehicle]] enemy. Spawn that enemy at the rearmost location" (2 with exactly 4 players).
 */
const vehicleEnemies: SetupStep = {
  kind: 'when',
  condition: { kind: 'players', atLeast: 4 },
  then: [{ kind: 'spawnAtRandom', codes: VEHICLE_ENEMIES, count: 2, at: [REARMOST, REARMOST] }],
  otherwise: [
    {
      kind: 'when',
      condition: { kind: 'players', atLeast: 2 },
      then: [{ kind: 'spawnAtRandom', codes: VEHICLE_ENEMIES, count: 1, at: [REARMOST] }],
    },
  ],
};

/**
 * "If the terror of Devil Reef is dead: Use Agenda 1a—The Chase is On! (v.II). Otherwise, use
 * Agenda 1a—The Chase is On! (v.I)": its reverse side, The Terror of Devil Reef, is set aside with
 * it.
 */
const agendaVersion: SetupStep = {
  kind: 'when',
  condition: logSays(INNSMOUTH_STORY.theTerrorOfDevilReefIsDead),
  then: [{ kind: 'replaceDeckCard', code: codes.theChaseIsOnOne, with: codes.theChaseIsOnTwo }],
  otherwise: [{ kind: 'setAside', codes: [codes.theTerror] }],
};

/** "-1 (-3 instead if there are 6 or fewer locations remaining in the Road deck)", and on Hard. */
const skull = (many: number, few: number): CountedToken => ({
  kind: 'when',
  condition: thereAre(eachInZone(scenarioDeck(roadDeck)), { max: 6 }),
  then: few,
  otherwise: many,
});

/**
 * Horror in High Gear, The Innsmouth Conspiracy's fifth scenario, set up as the campaign guide
 * describes: the Road deck with Falcon Point Approach among its bottom three, the six Long Way
 * Arounds set aside, the top three of the Road deck unrevealed in a line from the rear to the
 * front, the cars the investigators board running at the front location, which is revealed in play
 * so its Road X puts the road ahead, the Vehicle enemies for the team's size at the rearmost
 * location, agenda 1's version by the Terror of Devil Reef's fate, and the encounter deck. Each
 * location connects to the columns behind and ahead of it (`connectsNextColumns`). The campaign's
 * chaos bag is the Pit of Despair's.
 */
export const horrorInHighGear: ScenarioDefinition = {
  id: scenarioId('horror-in-high-gear'),
  chaosBag: thePitOfDespair.chaosBag,
  referenceCode: codes.reference,
  reference: referenceCard('horrorInHighGear', {
    easyStandard: { skull: skull(-1, -3), cultist: -1, tablet: -2, elderThing: -4 },
    hardExpert: { skull: skull(-2, -4), cultist: -2, tablet: -3, elderThing: -4 },
  }),
  agendaDeck: [codes.theChaseIsOnOne, codes.hotPursuit],
  actDeck: [codes.pedalToTheMetal],
  scenarioDecks: [roadDeck],
  connectsNextColumns: true,
  setup: [
    ...theRoadDeck,
    { kind: 'setAside', codes: Array.from({ length: 6 }, () => codes.longWayAround) },
    {
      kind: 'addMap',
      mapId: THE_ROAD,
      name: 'Old Innsmouth Road',
      locations: [],
      fromDeck: { deck: roadDeck, cells: ROAD_CELLS },
    },
    vehicles,
    vehicleEnemies,
    agendaVersion,
    {
      kind: 'buildEncounterDeck',
      sets: [...HORROR_IN_HIGH_GEAR_ENCOUNTER_SETS],
      exclude: [codes.theTerror],
    },
  ],
  resolutions: horrorInHighGearResolutions,
};
