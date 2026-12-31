import {
  aLocation,
  barriersAround,
  cardSteps,
  eachInPlay,
  logSays,
  moveIgnoringBarriers,
  placeBarrier,
  scenarioId,
  yourLocation,
  type CountedToken,
  type MapLocation,
  type ScenarioDefinition,
  type SetupStep,
} from '@arkham/engine';
import { ifYouFail, referenceCard } from '../reference_card';
import { outForBlood, underlinedHideout } from '../the_innsmouth_conspiracy/story';
import { thePitOfDespair } from '../the_pit_of_despair/scenario';
import {
  HIDEOUTS,
  SUSPECTS,
  type HideoutName,
  type SuspectName,
} from '../the_vanishing_of_elina_harper/cards';
import { IN_TOO_DEEP_CODES, IN_TOO_DEEP_ENCOUNTER_SETS, INNSMOUTH_TOWN } from './cards';
import { inTooDeepResolutions } from './resolutions';
import { VANISHING_OF_ELINA_HARPER_CODES } from '../the_vanishing_of_elina_harper/cards';

const codes = IN_TOO_DEEP_CODES;

/** The guide's layout: three rows of five streets, a card step apart. */
export const IN_TOO_DEEP_STREETS: readonly MapLocation[] = [
  [
    codes.railroadStation,
    codes.esotericOrderOfDagon,
    codes.newChurchGreen,
    codes.marshRefinery,
    codes.theHouseOnWaterStreet,
  ],
  [
    codes.theLittleBookshop,
    codes.firstNationalGrocery,
    codes.innsmouthSquare,
    codes.fishStreetBridge,
    codes.innsmouthHarbour,
  ],
  [
    codes.sawboneAlley,
    codes.gilmanHouse,
    codes.innsmouthJail,
    codes.shorewardSlums,
    codes.desolateCoastline,
  ],
].flatMap((row, rowIndex) =>
  row.map((code, column) => ({ code, at: cardSteps(column, rowIndex) })),
);

/** "Place 24 barriers (using resource tokens) between these locations, as shown." */
export const STARTING_BARRIERS = [
  { between: [codes.railroadStation, codes.esotericOrderOfDagon], count: 4 },
  { between: [codes.railroadStation, codes.theLittleBookshop], count: 1 },
  { between: [codes.esotericOrderOfDagon, codes.newChurchGreen], count: 1 },
  { between: [codes.newChurchGreen, codes.marshRefinery], count: 3 },
  { between: [codes.marshRefinery, codes.theHouseOnWaterStreet], count: 1 },
  { between: [codes.theLittleBookshop, codes.firstNationalGrocery], count: 2 },
  { between: [codes.firstNationalGrocery, codes.innsmouthSquare], count: 2 },
  { between: [codes.innsmouthSquare, codes.fishStreetBridge], count: 2 },
  { between: [codes.fishStreetBridge, codes.innsmouthHarbour], count: 1 },
  { between: [codes.sawboneAlley, codes.gilmanHouse], count: 1 },
  { between: [codes.gilmanHouse, codes.innsmouthJail], count: 3 },
  { between: [codes.innsmouthJail, codes.shorewardSlums], count: 1 },
  { between: [codes.shorewardSlums, codes.desolateCoastline], count: 2 },
] as const;

/** Each Hideout of The Vanishing of Elina Harper as In Too Deep's street of the same name. */
const HIDEOUT_STREETS: Readonly<Record<HideoutName, (typeof codes)[keyof typeof codes]>> = {
  esotericOrderOfDagon: codes.esotericOrderOfDagon,
  sawboneAlley: codes.sawboneAlley,
  shorewardSlums: codes.shorewardSlums,
  theHouseOnWaterStreet: codes.theHouseOnWaterStreet,
  innsmouthJail: codes.innsmouthJail,
  newChurchGreen: codes.newChurchGreen,
};

/** The street each Suspect's revelation puts it at ("Put [it] into play at [that location]"). */
const SUSPECT_STREETS: Readonly<Record<SuspectName, (typeof codes)[keyof typeof codes]>> = {
  brianBurnham: codes.firstNationalGrocery,
  otheraGilman: codes.gilmanHouse,
  joyceLittle: codes.theLittleBookshop,
  barnabasMarsh: codes.marshRefinery,
  zadokAllen: codes.fishStreetBridge,
  robertFriendly: codes.innsmouthHarbour,
};

/**
 * "Place each key as follows: … Place the black key on [the underlined] location. (If no location
 * is underlined, skip this step.) Set each other key aside, facedown."
 */
const keySetup: readonly SetupStep[] = [
  ...HIDEOUTS.map(({ name }): SetupStep => ({
    kind: 'when',
    condition: logSays(underlinedHideout(name)),
    then: [{ kind: 'setAsideKeys', keys: ['black'], on: HIDEOUT_STREETS[name] }],
  })),
  {
    kind: 'setAsideKeys',
    keys: ['red', 'blue', 'green', 'yellow', 'purple', 'white'],
    faceDown: true,
  },
];

/**
 * "Check the Campaign Log for each [[Suspect]] enemy that is out for blood and trigger each of
 * their revelation abilities without placing clues on them": each comes into play at its street.
 */
const suspectsOutForBlood: readonly SetupStep[] = SUSPECTS.map(({ name, code }): SetupStep => ({
  kind: 'when',
  condition: logSays(outForBlood(name)),
  then: [{ kind: 'spawn', code, at: SUSPECT_STREETS[name] }],
}));

/** "-1 for each location to the east of your location (on the same row)", `times` as much on Hard and Expert. */
const locationsToTheEast = (times: number): CountedToken => ({
  kind: 'minusX',
  x: {
    kind: 'count',
    of: eachInPlay({ typeCode: 'location', beyond: { of: yourLocation(), side: 'right' } }),
  },
  times,
});

/** "-X. X is the number of barriers between your location and all connecting locations", `times` as much on Hard and Expert. */
const barriersAroundYou = (times: number): CountedToken => ({
  kind: 'minusX',
  x: { kind: 'sum', of: barriersAround(yourLocation()) },
  times,
});

/** The cultist's "If you fail, move to the connecting location to the east, ignoring all barriers." */
const pushedEast = moveIgnoringBarriers(
  aLocation({ connectedTo: yourLocation(), beside: { of: yourLocation(), side: 'right' } }),
);

/** The tablet's "If you fail, choose a connecting location with no barriers between it and your location. Place 1 barrier between the two locations." */
const barrierBehindYou = placeBarrier(
  aLocation({
    connectedTo: yourLocation(),
    barriersToward: { location: yourLocation(), max: 0 },
    takesBarriers: true,
  }),
);

/**
 * In Too Deep, The Innsmouth Conspiracy's third scenario, set up as the campaign guide describes:
 * all 15 streets in play in three rows, connected side by side, with the 24 barriers between them;
 * each investigator at Desolate Coastline; the black key on the hideout underlined in the campaign
 * log and the other keys set aside face down; the Suspects out for blood at their streets without
 * clues; the Ravagers, Young Deep Ones, Joe Sargent, Teachings of the Order, the Innsmouth
 * Shoggoth and the Angry Mob set aside; The House on Water Street, Innsmouth Harbour and Desolate
 * Coastline partially flooded. The campaign's chaos bag is the Pit of Despair's.
 */
export const inTooDeep: ScenarioDefinition = {
  id: scenarioId('in-too-deep'),
  chaosBag: thePitOfDespair.chaosBag,
  referenceCode: codes.reference,
  reference: referenceCard('inTooDeep', {
    easyStandard: {
      skull: locationsToTheEast(1),
      cultist: { value: -2, effects: [ifYouFail(pushedEast)] },
      tablet: { value: -3, effects: [ifYouFail(barrierBehindYou)] },
      elderThing: barriersAroundYou(1),
    },
    hardExpert: {
      skull: locationsToTheEast(2),
      cultist: { value: -4, effects: [ifYouFail(pushedEast)] },
      tablet: { value: -5, effects: [ifYouFail(barrierBehindYou)] },
      elderThing: barriersAroundYou(2),
    },
  }),
  agendaDeck: [
    codes.barricadedStreets,
    codes.relentlessTide,
    codes.floodedStreets,
    codes.rageOfTheDeep,
  ],
  actDeck: [codes.throughTheLabyrinth],
  floods: true,
  hasBarriers: true,
  connectsAdjacent: true,
  setup: [
    { kind: 'addMap', mapId: INNSMOUTH_TOWN, name: 'Innsmouth', locations: IN_TOO_DEEP_STREETS },
    { kind: 'placeBarriers', barriers: STARTING_BARRIERS },
    { kind: 'moveInvestigators', to: codes.desolateCoastline },
    ...keySetup,
    ...suspectsOutForBlood,
    {
      kind: 'setAside',
      codes: [
        codes.ravagerFromTheDeep,
        codes.ravagerFromTheDeep,
        codes.youngDeepOne,
        codes.youngDeepOne,
        codes.joeSargent,
        codes.teachingsOfTheOrder,
        codes.innsmouthShoggoth,
        VANISHING_OF_ELINA_HARPER_CODES.angryMob,
      ],
    },
    {
      kind: 'flood',
      codes: [codes.theHouseOnWaterStreet, codes.innsmouthHarbour, codes.desolateCoastline],
      level: 'partial',
    },
    { kind: 'buildEncounterDeck', sets: [...IN_TOO_DEEP_ENCOUNTER_SETS] },
  ],
  resolutions: inTooDeepResolutions,
};
