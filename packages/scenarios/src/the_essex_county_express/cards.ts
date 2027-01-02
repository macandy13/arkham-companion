import {
  discoverClues,
  whenRevealed,
  discardTopOfDeck,
  skillTest,
  takeDamage,
  youCannotThisRound,
  forEachInvestigator,
  loseActions,
  yourLocation,
  discardAsset,
  advanceAct,
  afterDiscoveringClues,
  atStage,
  cardCode,
  cardDbFrom,
  defeatEachInvestigator,
  eachInPlay,
  eachInvestigator,
  encounterSetCode,
  endScenario,
  fixed,
  GRID_CELLS_PER_CARD,
  ifCondition,
  leftmostLocation,
  mapId,
  removeLocationOutright,
  resolutionId,
  scenarioId,
  self,
  thereAre,
  trait,
  whenAdvanced,
  whenAnInvestigatorEnters,
  type Ability,
  type AbilityEffect,
  type CardCode,
  type CardDb,
  type CardRestriction,
  type CardStats,
  type GridCell,
} from '@arkham/engine';
import { picturesOf, setBuilders, spawn, type LocationOptions } from '../card_builders';
import { GATHERING_SETS, theGatheringCardDefs } from '../the_gathering/cards';
import { MIDNIGHT_MASKS_SETS, theMidnightMasksCardDefs } from '../the_midnight_masks/cards';
import { DUNWICH_SETS, dunwichEncounterCardDefs } from '../the_dunwich_legacy/encounter_sets';

/**
 * ArkhamDB encounter set codes of The Essex County Express, The Dunwich Legacy's Scenario III: its
 * own set and the sets its setup gathers (The Beyond from The Dunwich Legacy, Striking Fear and
 * Ancient Evils from the Core Set, Dark Cult as The Midnight Masks plays it).
 */
export const ESSEX_COUNTY_EXPRESS_SETS = {
  theEssexCountyExpress: encounterSetCode('essex_county_express'),
  theBeyond: DUNWICH_SETS.theBeyond,
  strikingFear: GATHERING_SETS.strikingFear,
  ancientEvils: GATHERING_SETS.ancientEvils,
  darkCult: MIDNIGHT_MASKS_SETS.darkCult,
} as const;

/** ArkhamDB card codes of the scenario's own cards that its definition refers to by name. */
export const ESSEX_COUNTY_EXPRESS_CODES = {
  reference: cardCode('02159'),
  aTearInReality: cardCode('02160'),
  theMawWidens: cardCode('02161'),
  rollingBackwards: cardCode('02162'),
  drawnIn: cardCode('02163'),
  outOfTime: cardCode('02164'),
  run: cardCode('02165'),
  getTheEngineRunning: cardCode('02166'),
  /** The Passenger Car that asks for [agility] icons or 2 damage. */
  passengerCarAgility: cardCode('02167'),
  /** The Passenger Car that asks for [combat] icons or 2 damage. */
  passengerCarCombat: cardCode('02168'),
  /** The Passenger Car that asks for [willpower] icons or 2 horror. */
  passengerCarWillpower: cardCode('02169'),
  /** The Passenger Car that asks for [intellect] icons or 2 horror. */
  passengerCarIntellect: cardCode('02170'),
  /** The Passenger Car that asks for a [wild] icon or 1 damage and 1 horror. */
  passengerCarWild: cardCode('02171'),
  sleepingCar: cardCode('02172'),
  diningCar: cardCode('02173'),
  parlorCar: cardCode('02174'),
  /** The Engine Car with nothing on its reveal. */
  engineCar: cardCode('02175'),
  /** The Engine Car that brings a Grappling Horror as it is revealed. */
  engineCarGrapplingHorror: cardCode('02176'),
  /** The Engine Car that draws 3 encounter cards as it is revealed. */
  engineCarThreeDraws: cardCode('02177'),
  acrossSpaceAndTime: cardCode('02178'),
  helplessPassenger: cardCode('02179'),
  clawsOfSteam: cardCode('02180'),
  brokenRails: cardCode('02181'),
  grapplingHorror: cardCode('02182'),
  emergentMonstrosity: cardCode('02183'),
} as const;

/**
 * The Essex County Express's resolutions as the campaign guide numbers them: R1 the investigators
 * got the engine running, R2 the gate swallowed the train (agenda 5, and the guide's "no
 * resolution").
 */
export const ESSEX_COUNTY_EXPRESS_RESOLUTIONS = {
  forwardMotion: resolutionId('R1'),
  suckedIn: resolutionId('R2'),
} as const;

/** The scenario's id. */
export const ESSEX_COUNTY_EXPRESS_ID = scenarioId('the-essex-county-express');

/** The train, the scenario's map: one row of cars, the Engine Car rightmost. */
export const TRAIN = mapId('train');

const codes = ESSEX_COUNTY_EXPRESS_CODES;
const sets = ESSEX_COUNTY_EXPRESS_SETS;
const resolutions = ESSEX_COUNTY_EXPRESS_RESOLUTIONS;
const build = setBuilders(sets.theEssexCountyExpress);

/** The eight Train Cars, six of which setup puts into play at random. */
export const TRAIN_CARS = [
  codes.passengerCarAgility,
  codes.passengerCarCombat,
  codes.passengerCarWillpower,
  codes.passengerCarIntellect,
  codes.passengerCarWild,
  codes.sleepingCar,
  codes.diningCar,
  codes.parlorCar,
] as const;

/** The three Engine Cars, one of which setup puts into play at random. */
export const ENGINE_CARS = [
  codes.engineCar,
  codes.engineCarGrapplingHorror,
  codes.engineCarThreeDraws,
] as const;

/**
 * The cells of the row, as the guide lays it out: six Train Cars from the left, then the Engine
 * Car on the right, one card apart, so each car is adjacent to the next.
 */
export const TRAIN_CELLS: {
  readonly cars: readonly GridCell[];
  readonly leftmost: GridCell;
  readonly engine: GridCell;
} = {
  cars: [0, 1, 2, 3, 4, 5].map((i) => ({ column: i * GRID_CELLS_PER_CARD, row: 0 })),
  leftmost: { column: 0, row: 0 },
  engine: { column: 6 * GRID_CELLS_PER_CARD, row: 0 },
};

/**
 * A car of the train. It prints no connection symbol: "is connected to the locations to the left
 * and right of it" (the Engine Car: "to the left of it", which on the rightmost car is the same) is
 * `connections: { link: 'adjacent' }`, so the connections follow the row, also once a car has left it.
 */
function trainCar(options: Omit<LocationOptions, 'set' | 'traits'>): CardStats {
  return asTrainCar(build.location({ ...options, traits: ['Train'] }));
}

/**
 * `location` as a car of the train: connected along the row and locked until the car to its left
 * is clear (`trainCar`), for the Return to box's cars, which belong to another encounter set.
 */
export function asTrainCar(location: CardStats): CardStats {
  return {
    ...location,
    restrictions: [...(location.restrictions ?? []), lockedUntilTheCarToTheLeftIsClear],
    connections: { link: 'adjacent' },
  };
}

/**
 * Every car's unrevealed side: "You cannot enter Train Car unless all of the clues on the location
 * to its left have been discovered." The leftmost car has no location to its left, so nothing
 * holds it shut. It holds while a clue is left on the car to the left.
 */
const lockedUntilTheCarToTheLeftIsClear: CardRestriction = {
  cannot: 'moveInto',
  of: 'self',
  unrevealed: true,
  while: thereAre(
    eachInPlay({ beside: { of: self(), side: 'left' }, holding: { token: 'clue', min: 1 } }),
    { min: 1 },
  ),
};

/** A Train Car: its unrevealed side, the same on all eight, is named Train Car. */
function trainCarFrom(options: Omit<LocationOptions, 'set' | 'traits' | 'unrevealedName'>) {
  return trainCar({ ...options, unrevealedName: 'Train Car' });
}

/** "Discard all clues controlled by the investigators", the last sentence of agendas 1 to 4. */
const discardTheInvestigatorsClues: AbilityEffect = {
  type: 'MoveTokens',
  token: 'clue',
  amount: 'all',
  from: { investigator: eachInvestigator() },
  to: 'pool',
};

/**
 * "Remove the leftmost location from the game (or place it in the victory display if it has
 * Victory X and no clues on it). Each investigator at that location is defeated. Each enemy and
 * asset at that location is discarded."
 */
const removeTheLeftmostCar = removeLocationOutright(leftmostLocation(), { victory: true });

/**
 * Act 2's objective, "If there are no clues in the Engine Car, immediately advance", as an
 * investigator discovers the Engine Car's last clue.
 */
export function lastClueStartsTheEngine(engineCar: CardCode): Ability {
  return ifCondition(
    {
      kind: 'allOf',
      conditions: [
        atStage('act', [2]),
        thereAre(eachInPlay({ code: engineCar, holding: { token: 'clue', max: 0 } }), { min: 1 }),
      ],
    },
    afterDiscoveringClues(advanceAct()),
  );
}

/** Agenda 1's reverse side (A Tear in Reality, both versions): the leftmost car goes, and the clues. */
export const aTearInRealityBack: readonly Ability[] = [
  whenAdvanced(removeTheLeftmostCar, discardTheInvestigatorsClues),
];

/**
 * Act 1, Run!, which advances as an investigator enters the Engine Car in play, one of
 * `engineCars` (the Return to box adds a fourth).
 */
export function runAct(engineCars: readonly CardCode[]): CardStats {
  return build.act({
    code: codes.run,
    name: 'Run!',
    stage: 1,
    abilities: engineCars.map((engineCar) => whenAnInvestigatorEnters(engineCar, advanceAct())),
  });
}

/**
 * The scenario's own cards as printed, entered by hand from ArkhamDB; the cars print no connection
 * symbols. Rules are printed values, keywords, the cars' connections along the row, agendas 1 to 4
 * removing the leftmost one or two cars (defeating whoever is there) and discarding the
 * investigators' clues, agenda 5 defeating each investigator with 1 mental trauma, act 1 advancing
 * as an investigator enters the Engine Car, act 2 as its last clue is discovered, the cars' locks
 * on their unrevealed sides ("You cannot enter … unless all of the clues on the location to its
 * left have been discovered") and Grappling Horror keeping the investigator engaged with it from
 * moving. By hand, from the cards' details:
 * - act 1's reverse side: the investigator who entered the Engine Car tests [agility] (3),
 *   suffering 1 mental trauma on a fail, or [combat] (3), suffering 1 physical trauma;
 * - act 2's objective when the Engine Car's clues leave it another way than by an investigator
 *   discovering them;
 * - the cars' forced abilities and actions (the Passenger Cars' discards, the Sleeping Car's
 *   luggage, the Dining Car's and an Engine Car's Grappling Horror, a leftmost Dining Car's at
 *   setup included), Helpless Passenger, Claws of Steam's
 *   damage going to the drawer's assets first (the players assign it when asked), Emergent
 *   Monstrosity's spawn to the right (the players name the car right of the drawer) and its
 *   entering play exhausted.
 */
const theEssexCountyExpressOwnCardDefs: readonly CardStats[] = [
  build.agenda({
    code: codes.aTearInReality,
    name: 'A Tear in Reality',
    stage: 1,
    doom: 4,
    abilities: aTearInRealityBack,
  }),
  build.agenda({
    code: codes.theMawWidens,
    name: 'The Maw Widens',
    stage: 2,
    doom: 3,
    abilities: [whenAdvanced(removeTheLeftmostCar, discardTheInvestigatorsClues)],
  }),
  build.agenda({
    code: codes.rollingBackwards,
    name: 'Rolling Backwards',
    stage: 3,
    doom: 4,
    // "Remove each of the two leftmost locations": one after the other comes to the same.
    abilities: [
      whenAdvanced(removeTheLeftmostCar, removeTheLeftmostCar, discardTheInvestigatorsClues),
    ],
  }),
  build.agenda({
    code: codes.drawnIn,
    name: 'Drawn In',
    stage: 4,
    doom: 3,
    abilities: [
      whenAdvanced(removeTheLeftmostCar, removeTheLeftmostCar, discardTheInvestigatorsClues),
    ],
  }),
  build.agenda({
    code: codes.outOfTime,
    name: 'Out of Time',
    stage: 5,
    doom: 3,
    abilities: [
      whenAdvanced(defeatEachInvestigator({ trauma: 'mental' }), endScenario(resolutions.suckedIn)),
    ],
  }),
  runAct(ENGINE_CARS),
  build.act({
    code: codes.getTheEngineRunning,
    name: 'Get the Engine Running!',
    stage: 2,
    abilities: [whenAdvanced(endScenario(resolutions.forwardMotion))],
  }),
  trainCarFrom({
    code: codes.passengerCarAgility,
    name: 'Passenger Car',
    shroud: 1,
    cluesPerInvestigator: 3,
  }),
  trainCarFrom({
    code: codes.passengerCarCombat,
    name: 'Passenger Car',
    shroud: 4,
    cluesPerInvestigator: 1,
  }),
  trainCarFrom({
    code: codes.passengerCarWillpower,
    name: 'Passenger Car',
    shroud: 2,
    cluesPerInvestigator: 2,
  }),
  trainCarFrom({
    code: codes.passengerCarIntellect,
    name: 'Passenger Car',
    shroud: 3,
    cluesPerInvestigator: 2,
  }),
  trainCarFrom({
    code: codes.passengerCarWild,
    name: 'Passenger Car',
    shroud: 1,
    cluesPerInvestigator: 1,
  }),
  {
    ...trainCarFrom({
      code: codes.sleepingCar,
      name: 'Sleeping Car',
      shroud: 4,
      cluesPerInvestigator: 0,
    }),
    clues: fixed(1),
  },
  trainCarFrom({ code: codes.diningCar, name: 'Dining Car', shroud: 2, cluesPerInvestigator: 0 }),
  trainCarFrom({
    code: codes.parlorCar,
    name: 'Parlor Car',
    shroud: 3,
    cluesPerInvestigator: 1,
    victory: 1,
    restrictions: [{ cannot: 'investigate', of: 'self' }],
    // "[action] Spend 3 resources: Discover 1 clue in the Parlor Car."
    actions: [{ cost: { spend: 'resources', amount: 3 }, effects: [discoverClues(1, self())] }],
  }),
  ...[
    { code: codes.engineCar, shroud: 4 },
    { code: codes.engineCarGrapplingHorror, shroud: 2 },
    { code: codes.engineCarThreeDraws, shroud: 1 },
  ].map(({ code, shroud }) =>
    trainCar({
      code,
      name: 'Engine Car',
      shroud,
      cluesPerInvestigator: 2,
      victory: 1,
      abilities: [lastClueStartsTheEngine(code)],
    }),
  ),
  build.treachery({
    code: codes.acrossSpaceAndTime,
    name: 'Across Space and Time',
    traits: ['Madness'],
    quantity: 4,
    abilities: [whenRevealed(discardTopOfDeck(3))],
  }),
  {
    code: codes.helplessPassenger,
    name: 'Helpless Passenger',
    typeCode: 'asset',
    traits: [trait('Ally'), trait('Bystander')],
    // Its printed sanity (1) isn't entered: no rule reads an ally's sanity yet.
    health: fixed(1),
    keywords: [{ name: 'surge' }],
    encounterCode: sets.theEssexCountyExpress,
    quantity: 3,
    byHand: true,
    ...picturesOf(codes.helplessPassenger, 'front'),
  },
  build.treachery({
    code: codes.clawsOfSteam,
    name: 'Claws of Steam',
    traits: ['Power'],
    quantity: 3,
    // "Damage from this effect must be assigned to your assets first, if able": the players
    // assign the damage when asked, as for every wound an asset can take.
    abilities: [
      whenRevealed(
        skillTest('willpower', 3, {
          onFail: [takeDamage(2), youCannotThisRound({ cannot: ['move'], what: 'self' })],
        }),
      ),
    ],
  }),
  build.treachery({
    code: codes.brokenRails,
    name: 'Broken Rails',
    traits: ['Hazard'],
    quantity: 3,
    abilities: [
      forEachInvestigator(whenRevealed(loseActions(1)), { at: yourLocation() }),
      forEachInvestigator(whenRevealed(discardAsset()), {
        at: yourLocation(),
        measuring: { stat: 'damage', min: 4 },
      }),
    ],
  }),
  build.enemy({
    code: codes.grapplingHorror,
    name: 'Grappling Horror',
    traits: ['Monster', 'Abomination'],
    quantity: 2,
    fight: 3,
    evade: 2,
    health: fixed(3),
    damage: 1,
    horror: 1,
    keywords: [{ name: 'hunter' }],
    restrictions: [{ cannot: ['move'], what: 'self', of: 'threatArea' }],
  }),
  build.enemy({
    code: codes.emergentMonstrosity,
    name: 'Emergent Monstrosity',
    traits: ['Monster', 'Abomination'],
    quantity: 2,
    fight: 4,
    evade: 3,
    health: fixed(5),
    damage: 2,
    horror: 2,
    victory: 1,
    // No location has this name, so the players pick where it spawns.
    keywords: [
      spawn('The location to your right (or your location if there is no location to your right)'),
    ],
  }),
];

/**
 * Every card the scenario plays with: its own, the shared Dunwich sets, Striking Fear and Ancient
 * Evils as the Core Set's scenarios play them and Dark Cult as The Midnight Masks does.
 */
export const theEssexCountyExpressCardDefs: readonly CardStats[] = [
  ...theEssexCountyExpressOwnCardDefs,
  ...dunwichEncounterCardDefs,
  ...theGatheringCardDefs.filter(
    (card) => card.encounterCode === sets.strikingFear || card.encounterCode === sets.ancientEvils,
  ),
  ...theMidnightMasksCardDefs.filter((card) => card.encounterCode === sets.darkCult),
];

/** Card data for The Essex County Express; put it in the `EngineContext` to play it. */
export const theEssexCountyExpressCards: CardDb = cardDbFrom(theEssexCountyExpressCardDefs);
