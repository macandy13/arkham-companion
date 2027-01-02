import {
  atLocation,
  cardCode,
  cardDbWith,
  discoverClues,
  encounterSetCode,
  fixed,
  leftmostLocation,
  move,
  onlyCopy,
  self,
  setAsideCopy,
  spawnEnemyAt,
  trait,
  whenAdvanced,
  whenRevealed,
  type CardDb,
  type CardStats,
} from '@arkham/engine';
import { picturesOf, setBuilders } from '../card_builders';
import {
  aTearInRealityBack,
  asTrainCar,
  ENGINE_CARS,
  lastClueStartsTheEngine,
  runAct,
  theEssexCountyExpressCards,
} from '../the_essex_county_express/cards';
import { returnToTheDunwichLegacyEncounterCardDefs } from '../return_to_the_dunwich_legacy/encounter_sets';

/** ArkhamDB encounter set code of Return to The Essex County Express' own set. */
export const RETURN_TO_THE_ESSEX_COUNTY_EXPRESS_SET = encounterSetCode(
  'return_to_the_essex_county_express',
);

/** ArkhamDB card codes of Return to The Essex County Express' own cards. */
export const RETURN_TO_THE_ESSEX_COUNTY_EXPRESS_CODES = {
  whereTheresSmoke: cardCode('51026'),
  /** Agenda 0's reverse side, an enemy of its own: our code for it, as ArkhamDB lists it. */
  theConductor: cardCode('51026b'),
  aTearInRealityV2: cardCode('51027'),
  engineCar: cardCode('51028'),
  freightCar: cardCode('51029'),
  baggageCar: cardCode('51030'),
  engineer: cardCode('51031'),
} as const;

/** The four Engine Cars of the Return to game, one of which setup puts into play at random. */
export const RETURN_TO_ENGINE_CARS = [
  ...ENGINE_CARS,
  RETURN_TO_THE_ESSEX_COUNTY_EXPRESS_CODES.engineCar,
] as const;

const codes = RETURN_TO_THE_ESSEX_COUNTY_EXPRESS_CODES;
const set = RETURN_TO_THE_ESSEX_COUNTY_EXPRESS_SET;
const build = setBuilders(set);

/**
 * Return to The Essex County Express' own cards as printed, entered by hand from ArkhamDB. Agenda
 * 0 (Where There's Smoke) advances into The Conductor, which spawns at the leftmost car; agenda 1
 * (v. II) removes the leftmost car like the original. The new cars join the row like the others,
 * locked until the car to their left is clear; the Engine Car and the Baggage Car cannot be
 * investigated, and revealing the new Engine Car puts the set-aside Engineer into play there. Act
 * 1 advances as an investigator enters any of the four Engine Cars. By hand: The Conductor's
 * forced abilities (attached to the agenda when defeated and drawn again after it advances; moved
 * one car to the right when its car leaves play: the agendas discard it with its car, so the
 * players put it back one car to the right), the Freight Car's
 * end-of-round agility tests and the Engineer's Parley and control. The Baggage Car's action
 * discards a card from the hand to discover 1 clue there.
 */
export const returnToTheEssexCountyExpressCardDefs: readonly CardStats[] = [
  build.agenda({
    code: codes.whereTheresSmoke,
    name: "Where There's Smoke",
    stage: 0,
    doom: 2,
    abilities: [whenAdvanced(spawnEnemyAt(setAsideCopy(codes.theConductor), leftmostLocation()))],
  }),
  build.enemy({
    code: codes.theConductor,
    name: 'The Conductor',
    traits: ['Monster', 'Elite'],
    unique: true,
    fight: 3,
    evade: 3,
    health: fixed(4),
    damage: 2,
    horror: 1,
    keywords: [{ name: 'hunter' }, { name: 'massive' }],
  }),
  build.agenda({
    code: codes.aTearInRealityV2,
    name: 'A Tear in Reality (v. II)',
    stage: 1,
    doom: 2,
    abilities: aTearInRealityBack,
  }),
  asTrainCar(
    build.location({
      code: codes.engineCar,
      name: 'Engine Car',
      traits: ['Train'],
      shroud: 3,
      cluesPerInvestigator: 2,
      victory: 1,
      restrictions: [{ cannot: 'investigate', of: 'self' }],
      abilities: [
        lastClueStartsTheEngine(codes.engineCar),
        whenRevealed(move(setAsideCopy(codes.engineer), atLocation(onlyCopy(codes.engineCar)))),
      ],
    }),
  ),
  asTrainCar(
    build.location({
      code: codes.freightCar,
      name: 'Freight Car',
      traits: ['Train'],
      unrevealedName: 'Train Car',
      shroud: 1,
      cluesPerInvestigator: 2,
    }),
  ),
  {
    ...asTrainCar(
      build.location({
        code: codes.baggageCar,
        name: 'Baggage Car',
        traits: ['Train'],
        unrevealedName: 'Train Car',
        shroud: 3,
        cluesPerInvestigator: 0,
        restrictions: [{ cannot: 'investigate', of: 'self' }],
        // "[action] Choose and discard a card from your hand: Discover 1 clue in the Baggage Car."
        actions: [{ cost: { spend: 'handCards', amount: 1 }, effects: [discoverClues(1, self())] }],
      }),
    ),
    clues: fixed(3),
  },
  {
    code: codes.engineer,
    name: 'Engineer',
    typeCode: 'asset',
    traits: [trait('Ally'), trait('Bystander')],
    // Its printed sanity (2) isn't entered: no rule reads an ally's sanity yet.
    health: fixed(2),
    encounterCode: set,
    quantity: 1,
    ...picturesOf(codes.engineer, 'front'),
  },
];

/**
 * Card data for Return to The Essex County Express: The Essex County Express' cards, the shared
 * Return to sets and the scenario's own cards, act 1 advancing at any of the four Engine Cars. Put
 * it in the `EngineContext` to play it.
 */
export const returnToTheEssexCountyExpressCards: CardDb = cardDbWith(theEssexCountyExpressCards, [
  ...returnToTheDunwichLegacyEncounterCardDefs,
  ...returnToTheEssexCountyExpressCardDefs,
  runAct(RETURN_TO_ENGINE_CARS),
]);
