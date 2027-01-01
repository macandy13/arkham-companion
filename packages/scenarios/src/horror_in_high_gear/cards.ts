import {
  advanceAct,
  aLocationOfTheDriversChoice,
  atEndOfPhase,
  atEndOfRound,
  atLocation,
  cardCode,
  cardDbFrom,
  drawDiscardingUntil,
  drawTopEncounterCards,
  eachInPlay,
  encounterSetCode,
  endScenario,
  forEachCard,
  lead,
  leftmostLocation,
  move,
  not,
  onlyCopy,
  putColumnAhead,
  resolutionId,
  scenarioDeckName,
  self,
  setAsideCopy,
  setAsideRoadBehind,
  shuffleEncounterDiscard,
  spawnEnemyAt,
  thereAre,
  eachInvestigator,
  defeatEachInvestigator,
  locationOf,
  thatCard,
  thisLocation,
  trait,
  turnOver,
  whenAdvanced,
  whenEachInvestigatorIsAt,
  whenRevealed,
  youDriveIt,
  you,
  type Ability,
  type AbilityCondition,
  type AbilityEffect,
  type CardAction,
  type CardDb,
  type CardStats,
  type Modifier,
} from '@arkham/engine';
import { setBuilders, picturesOf } from '../card_builders';
import { GATHERING_SETS, theGatheringCardDefs } from '../the_gathering/cards';
import {
  INNSMOUTH_SETS,
  innsmouthEncounterCardDefs,
} from '../the_innsmouth_conspiracy/encounter_sets';

/** ArkhamDB encounter set code of Horror in High Gear, The Innsmouth Conspiracy's fifth scenario. */
export const HORROR_IN_HIGH_GEAR_SET = encounterSetCode('horror_in_high_gear');

/** ArkhamDB card codes of the scenario's cards that its definition refers to by name. */
export const HORROR_IN_HIGH_GEAR_CODES = {
  reference: cardCode('07198'),
  theChaseIsOnOne: cardCode('07199'),
  theChaseIsOnTwo: cardCode('07200'),
  hotPursuit: cardCode('07201'),
  pedalToTheMetal: cardCode('07202'),
  falconPointApproach: cardCode('07203'),
  dimlyLitRoadA: cardCode('07204a'),
  dimlyLitRoadB: cardCode('07204b'),
  dimlyLitRoadC: cardCode('07204c'),
  cliffsideRoadA: cardCode('07205a'),
  cliffsideRoadB: cardCode('07205b'),
  forkInTheRoadA: cardCode('07206a'),
  forkInTheRoadB: cardCode('07206b'),
  intersectionA: cardCode('07207a'),
  intersectionB: cardCode('07207b'),
  tightTurnA: cardCode('07208a'),
  tightTurnB: cardCode('07208b'),
  tightTurnC: cardCode('07208c'),
  desolateRoadA: cardCode('07209a'),
  desolateRoadB: cardCode('07209b'),
  longWayAround: cardCode('07210'),
  thomasDawsonsCarRunning: cardCode('07211a'),
  thomasDawsonsCarStopped: cardCode('07211b'),
  elinaHarpersCarRunning: cardCode('07212a'),
  elinaHarpersCarStopped: cardCode('07212b'),
  pursuingMotorcar: cardCode('07213'),
  hitVan: cardCode('07214'),
  hybridAssassin: cardCode('07215'),
  bumpyRide: cardCode('07216'),
  iCantSee: cardCode('07217'),
  eyesInTheTrees: cardCode('07218'),
  theyreCatchingUp: cardCode('07219'),
  /** The Terror of Devil Reef, agenda 1b of The Chase is On! (v. I). */
  theTerror: cardCode('07199b'),
} as const;

/** Horror in High Gear's one resolution, R1: the investigators reach Falcon Point. */
export const HORROR_IN_HIGH_GEAR_RESOLUTIONS = {
  safeAtLast: resolutionId('R1'),
} as const;

/** The Road deck: every Old Innsmouth Road location but the Long Way Arounds, shuffled. */
export const roadDeck = scenarioDeckName('road');

const codes = HORROR_IN_HIGH_GEAR_CODES;
const build = setBuilders(HORROR_IN_HIGH_GEAR_SET);
const road = trait('Road');

/** The name every road location prints on its unrevealed side. */
const OLD_INNSMOUTH_ROAD = 'Old Innsmouth Road';

/**
 * "Road X": as the location is revealed, with no location ahead of it, X new locations in a new
 * column in front of it, the top of the Road deck and set-aside Long Way Arounds (`putColumnAhead`).
 */
const roadX = (x: number): Ability =>
  whenRevealed(putColumnAhead(self(), x, roadDeck, codes.longWayAround));

/** What a road location prints besides its name: shroud, clues per investigator, Road X and Victory. */
type RoadPrint = { shroud: number; clues: number; road?: number; victory?: number };

/** A location of the Old Innsmouth Road as printed: its unrevealed side and its Road X, if any. */
function roadLocation(
  code: (typeof codes)[keyof typeof codes],
  name: string,
  { shroud, clues: cluesPerInvestigator, road: roadNumber, victory }: RoadPrint,
): CardStats {
  return build.location({
    code,
    name,
    unrevealedName: OLD_INNSMOUTH_ROAD,
    traits: ['Road'],
    shroud,
    cluesPerInvestigator,
    ...(victory === undefined ? {} : { victory }),
    ...(roadNumber === undefined ? {} : { abilities: [roadX(roadNumber)] }),
  });
}

/** "As an additional cost for you to move while not in a vehicle, you must spend 2 actions." */
const moveCost: Modifier = {
  value: 'actionCost',
  of: 'eachInvestigator',
  actions: ['move'],
  by: 2,
};

/**
 * "Forced – At the end of the round: Starting with the rearmost location, set each location with
 * no vehicles, enemies, or investigators aside …" (`setAsideRoadBehind`).
 */
const theRoadFallsBehind: Ability = atEndOfRound(setAsideRoadBehind());

/** Both cars' running sides. */
const RUNNING_CARS = [codes.thomasDawsonsCarRunning, codes.elinaHarpersCarRunning] as const;

/** Whether the running car `running` is at a Long Way Around. */
const onALongWayAround = (running: (typeof RUNNING_CARS)[number]): AbilityCondition =>
  thereAre(eachInPlay({ code: codes.longWayAround, at: locationOf(onlyCopy(running)) }), {
    min: 1,
  });

/**
 * Pedal to the Metal: "Forced – At the end of each investigation phase: Each vehicle that is
 * running must move to a connecting [[Road]] location of the driver's choice." A car at a Long Way
 * Around may have to stay ("That vehicle cannot leave Long Way Around until the end of the next
 * round"), a hold the players keep by hand: there its driver may also pick the car's own location.
 */
const runningCarsDriveOn: readonly Ability[] = RUNNING_CARS.flatMap((running) =>
  [false, true].map((held): Ability => ({
    ...atEndOfPhase(
      'investigation',
      forEachCard(
        eachInPlay({ code: running }),
        move(
          thatCard(),
          atLocation(
            aLocationOfTheDriversChoice({
              connectedTo: locationOf(thatCard()),
              trait: road,
              ...(held ? { orThere: true } : {}),
            }),
          ),
        ),
      ),
    ),
    condition: held ? onALongWayAround(running) : not(onALongWayAround(running)),
  })),
);

/** "Flip over each vehicle that is running, so that it is stopped." */
const stopEachRunningCar: readonly AbilityEffect[] = RUNNING_CARS.map((running) =>
  forEachCard(eachInPlay({ code: running }), turnOver(thatCard())),
);

/** The scenario's [[Vehicle]] enemies and the Malfunction treachery, by name. */
const VEHICLE_ENEMIES_OR_MALFUNCTION = [
  'Pursuing Motorcar',
  'Hit Van',
  'Hybrid Assassin',
  'Malfunction',
] as const;

/**
 * A car's running side: "This vehicle is running. Investigators cannot enter or leave it. [action]
 * If you are this vehicle's driver: Draw the top card of the encounter deck. Then, move this vehicle
 * to a connecting [[Road]] location. (Max once per round.) [action] If you are this vehicle's
 * driver: You stop the car. Flip this vehicle over."
 */
function runningCar(
  code: (typeof codes)[keyof typeof codes],
  stopped: (typeof codes)[keyof typeof codes],
  name: string,
): CardStats {
  const drive: CardAction = {
    condition: youDriveIt(),
    limit: { per: 'round' },
    effects: [
      drawTopEncounterCards(1, {
        who: you(),
        then: [
          move(
            self(),
            atLocation(aLocationOfTheDriversChoice({ connectedTo: thisLocation(), trait: road })),
          ),
        ],
      }),
    ],
  };
  return {
    ...car(code, name),
    vehicle: { limit: 2, driven: true, running: true },
    back: stopped,
    actions: [drive, { condition: youDriveIt(), effects: [turnOver(self())] }],
  };
}

/** A car's stopped side: "[action] If you are this vehicle's driver: You start the car. Flip this vehicle over." */
function stoppedCar(
  code: (typeof codes)[keyof typeof codes],
  running: (typeof codes)[keyof typeof codes],
  name: string,
): CardStats {
  return {
    ...car(code, name),
    vehicle: { limit: 2, driven: true },
    back: running,
    actions: [{ condition: youDriveIt(), effects: [turnOver(self())] }],
  };
}

/** What both sides of a car print: a story asset with the Vehicle trait. */
const car = (code: (typeof codes)[keyof typeof codes], name: string): CardStats => ({
  code,
  name,
  typeCode: 'asset',
  traits: [trait('Vehicle')],
  encounterCode: HORROR_IN_HIGH_GEAR_SET,
  quantity: 1,
  ...picturesOf(code, 'front'),
});

/** A Hazard or Scheme treachery the players resolve by hand. */
const byHandTreachery = (
  code: (typeof codes)[keyof typeof codes],
  name: string,
  traits: readonly string[],
  revelationTests: CardStats['revelationTests'] = [],
  revelationWounds: CardStats['revelationWounds'] = [],
): CardStats =>
  build.treachery({
    code,
    name,
    traits,
    quantity: 2,
    byHand: true,
    usualPlaces: { threatArea: false, location: false },
    revelationTests,
    revelationWounds,
    revelationDoom: [],
  });

/**
 * Horror in High Gear's own cards as printed, entered by hand from ArkhamDB. The road's locations
 * print no connection symbols: each connects to the locations in the columns behind and ahead
 * (`ScenarioDefinition.connectsNextColumns`). Rules are printed values, keywords and:
 * - each agenda's 2 extra actions to move (an investigator in a car cannot move on their own) and
 *   its end-of-round forced setting the road behind aside (`setAsideRoadBehind`);
 * - agenda 1b (v. I) spawning The Terror of Devil Reef at the rearmost location; agenda 1b (v. II)
 *   stopping each running car, shuffling the encounter discard pile back and, with 3 or 4
 *   investigators, the lead drawing the first Vehicle enemy or Malfunction discarded; agenda 2b
 *   defeating everyone with 1 physical trauma;
 * - act 1 giving each enemy hunter, moving each running car to a connecting Road location of its
 *   driver's choice at the end of each investigation phase (where a car at a Long Way Around may
 *   also stay), and going to R1; it also carries Falcon Point Approach's objective, advancing once
 *   each undefeated investigator is at Falcon Point Approach, since the act is what advances;
 * - each road location's Road X (`putColumnAhead`);
 * - the cars' running and stopped sides, their drive and the flip between them;
 * - the Vehicle enemies' "Spawn – Rearmost location", The Terror's averted defeat.
 * By hand: the road locations' forced effects as a vehicle leaves or enters them (Long Way
 * Around's doom and its hold on the car), Fork in the
 * Road's and Intersection's look ahead, the reference card's cultist, tablet and elder thing
 * effects, Pursuing Motorcar's attacks, Hit Van's and Hybrid Assassin's hunter rules, and the four
 * treacheries.
 */
export const horrorInHighGearOwnCardDefs: readonly CardStats[] = [
  build.agenda({
    code: codes.theChaseIsOnOne,
    reverseCard: codes.theTerror,
    name: 'The Chase is On! (v. I)',
    stage: 1,
    doom: 8,
    modifiers: [moveCost],
    abilities: [
      theRoadFallsBehind,
      // Its reverse side is The Terror of Devil Reef: "Spawn – Rearmost location."
      whenAdvanced(spawnEnemyAt(setAsideCopy(codes.theTerror), leftmostLocation())),
    ],
  }),
  build.agenda({
    code: codes.theChaseIsOnTwo,
    name: 'The Chase is On! (v. II)',
    stage: 1,
    doom: 8,
    modifiers: [moveCost],
    abilities: [
      theRoadFallsBehind,
      whenAdvanced(...stopEachRunningCar, shuffleEncounterDiscard()),
      {
        ...whenAdvanced(drawDiscardingUntil({ name: [...VEHICLE_ENEMIES_OR_MALFUNCTION] }, lead())),
        condition: thereAre(eachInvestigator(), { min: 3 }),
      },
    ],
  }),
  build.agenda({
    code: codes.hotPursuit,
    name: 'Hot Pursuit',
    stage: 2,
    doom: 9,
    modifiers: [moveCost],
    abilities: [theRoadFallsBehind, whenAdvanced(defeatEachInvestigator({ trauma: 'physical' }))],
  }),
  {
    ...build.act({
      code: codes.pedalToTheMetal,
      name: 'Pedal to the Metal',
      stage: 1,
      abilities: [
        ...runningCarsDriveOn,
        ...whenEachInvestigatorIsAt(codes.falconPointApproach, advanceAct()),
        whenAdvanced(endScenario(HORROR_IN_HIGH_GEAR_RESOLUTIONS.safeAtLast)),
      ],
    }),
    keywordGrants: [{ gains: 'hunter', of: 'eachEnemy' }],
  },
  roadLocation(codes.falconPointApproach, 'Falcon Point Approach', { shroud: 1, clues: 0 }),
  roadLocation(codes.dimlyLitRoadA, 'Dimly Lit Road', { shroud: 4, clues: 1, road: 1 }),
  roadLocation(codes.dimlyLitRoadB, 'Dimly Lit Road', { shroud: 3, clues: 2, road: 1 }),
  roadLocation(codes.dimlyLitRoadC, 'Dimly Lit Road', { shroud: 2, clues: 2, road: 1 }),
  roadLocation(codes.cliffsideRoadA, 'Cliffside Road', {
    shroud: 2,
    clues: 2,
    road: 1,
    victory: 1,
  }),
  roadLocation(codes.cliffsideRoadB, 'Cliffside Road', {
    shroud: 1,
    clues: 3,
    road: 1,
    victory: 1,
  }),
  roadLocation(codes.forkInTheRoadA, 'Fork in the Road', {
    shroud: 4,
    clues: 1,
    road: 2,
    victory: 1,
  }),
  roadLocation(codes.forkInTheRoadB, 'Fork in the Road', {
    shroud: 5,
    clues: 1,
    road: 2,
    victory: 1,
  }),
  roadLocation(codes.intersectionA, 'Intersection', { shroud: 3, clues: 2, road: 3, victory: 1 }),
  roadLocation(codes.intersectionB, 'Intersection', { shroud: 4, clues: 2, road: 3, victory: 1 }),
  roadLocation(codes.tightTurnA, 'Tight Turn', { shroud: 4, clues: 1, road: 1 }),
  roadLocation(codes.tightTurnB, 'Tight Turn', { shroud: 3, clues: 2, road: 1 }),
  roadLocation(codes.tightTurnC, 'Tight Turn', { shroud: 2, clues: 2, road: 1 }),
  roadLocation(codes.desolateRoadA, 'Desolate Road', { shroud: 2, clues: 2, road: 1, victory: 1 }),
  roadLocation(codes.desolateRoadB, 'Desolate Road', { shroud: 4, clues: 1, road: 1, victory: 1 }),
  {
    ...roadLocation(codes.longWayAround, 'Long Way Around', { shroud: 6, clues: 0, road: 1 }),
    quantity: 6,
  },
  runningCar(codes.thomasDawsonsCarRunning, codes.thomasDawsonsCarStopped, "Thomas Dawson's Car"),
  stoppedCar(codes.thomasDawsonsCarStopped, codes.thomasDawsonsCarRunning, "Thomas Dawson's Car"),
  runningCar(codes.elinaHarpersCarRunning, codes.elinaHarpersCarStopped, "Elina Harper's Car"),
  stoppedCar(codes.elinaHarpersCarStopped, codes.elinaHarpersCarRunning, "Elina Harper's Car"),
  {
    ...build.enemy({
      code: codes.theTerror,
      name: 'The Terror of Devil Reef',
      unique: true,
      traits: ['Monster', 'Elite'],
      fight: 3,
      evade: 3,
      health: { fixed: 6, perInvestigator: 0 },
      damage: 2,
      horror: 2,
      keywords: [
        { name: 'spawn', detail: 'Rearmost location' },
        { name: 'hunter' },
        { name: 'massive' },
        { name: 'retaliate' },
      ],
    }),
    defeatAverted: 'exhaustForTheRound',
  },
  build.enemy({
    code: codes.pursuingMotorcar,
    name: 'Pursuing Motorcar',
    traits: ['Vehicle', 'Humanoid', 'Cultist'],
    quantity: 2,
    fight: 4,
    evade: 2,
    health: { fixed: 4, perInvestigator: 0 },
    damage: 2,
    horror: 0,
    keywords: [{ name: 'spawn', detail: 'Rearmost location' }, { name: 'hunter' }],
  }),
  build.enemy({
    code: codes.hitVan,
    name: 'Hit Van',
    traits: ['Vehicle', 'Humanoid', 'Cultist'],
    quantity: 2,
    fight: 3,
    evade: 3,
    health: { fixed: 5, perInvestigator: 0 },
    damage: 1,
    horror: 1,
    keywords: [
      { name: 'spawn', detail: 'Rearmost location' },
      { name: 'hunter' },
      { name: 'retaliate' },
    ],
  }),
  build.enemy({
    code: codes.hybridAssassin,
    name: 'Hybrid Assassin',
    traits: ['Vehicle', 'Humanoid', 'Hybrid'],
    quantity: 2,
    fight: 3,
    evade: 1,
    health: { fixed: 3, perInvestigator: 0 },
    damage: 0,
    horror: 1,
    keywords: [{ name: 'hunter' }],
  }),
  byHandTreachery(
    codes.bumpyRide,
    'Bumpy Ride',
    ['Hazard'],
    [
      { skill: 'agility', difficulty: 5 },
      { skill: 'agility', difficulty: 3 },
    ],
    [{ damage: 3, horror: 0 }],
  ),
  byHandTreachery(
    codes.iCantSee,
    '"I can\'t see!"',
    ['Hazard'],
    [
      { skill: 'willpower', difficulty: 5 },
      { skill: 'willpower', difficulty: 3 },
    ],
    [{ damage: 0, horror: 3 }],
  ),
  byHandTreachery(
    codes.eyesInTheTrees,
    'Eyes in the Trees',
    ['Hazard'],
    [{ skill: 'willpower', difficulty: 4 }],
  ),
  byHandTreachery(codes.theyreCatchingUp, '"They\'re catching up!"', ['Scheme']),
];

/** Every card the scenario plays with: its own, the shared Innsmouth sets and Ancient Evils. */
export const horrorInHighGearCardDefs: readonly CardStats[] = [
  ...horrorInHighGearOwnCardDefs,
  ...innsmouthEncounterCardDefs,
  ...theGatheringCardDefs.filter((card) => card.encounterCode === GATHERING_SETS.ancientEvils),
];

/** Card data for Horror in High Gear; put it in the `EngineContext` to play it. */
export const horrorInHighGearCards: CardDb = cardDbFrom(horrorInHighGearCardDefs);

/** The encounter sets the guide gathers for Horror in High Gear. */
export const HORROR_IN_HIGH_GEAR_ENCOUNTER_SETS = [
  HORROR_IN_HIGH_GEAR_SET,
  INNSMOUTH_SETS.fogOverInnsmouth,
  INNSMOUTH_SETS.malfunction,
  INNSMOUTH_SETS.shatteredMemories,
  GATHERING_SETS.ancientEvils,
] as const;
