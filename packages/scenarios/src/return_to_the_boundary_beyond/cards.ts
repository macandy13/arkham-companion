import {
  cardCode,
  cardDbWith,
  encounterSetCode,
  explorationDeck,
  exploreAction,
  explores,
  gainResources,
  reaction,
  afterSucceedingHere,
  afterYouFail,
  takeDamage,
  skillTest,
  statOf,
  takeHorror,
  you,
  type AbilityCondition,
  type CardAction,
  type CardDb,
  type CardStats,
  payWith,
} from '@arkham/engine';
import { setBuilders } from '../card_builders';
import { returnToTheForgottenAgeEncounterCardDefs } from '../return_to_the_forgotten_age/encounter_sets';
import {
  returnToTheDoomOfEztliCardDefs,
  RETURN_TO_THE_DOOM_OF_EZTLI_CODES,
} from '../return_to_the_doom_of_eztli/cards';
import { boundaryBeyondCards } from '../the_boundary_beyond/cards';

/** ArkhamDB encounter set code of Return to The Boundary Beyond's own set. */
const RETURN_TO_THE_BOUNDARY_BEYOND_SET = encounterSetCode('return_to_the_boundary_beyond');

/** ArkhamDB card codes of Return to The Boundary Beyond's own cards that its setup names. */
export const RETURN_TO_THE_BOUNDARY_BEYOND_CODES = {
  templeRuins: cardCode('53039'),
  metropolitanCathedral: cardCode('53040'),
  chapultepecPark: cardCode('53041'),
  zocalo: cardCode('53042'),
  xochimilco: cardCode('53043'),
  coyoacan: cardCode('53044'),
} as const;

const codes = RETURN_TO_THE_BOUNDARY_BEYOND_CODES;
const build = setBuilders(RETURN_TO_THE_BOUNDARY_BEYOND_SET);
const presentDay = ['Mexico City', 'Present-Day'];

/** "Explore. Draw the top card … If it is a location with a matching location symbol …, place it on top of this location." */
const exploresOnTop = explores(explorationDeck, 'matchingSymbol');

/** "If you have 10 or more resources" (the Cathedral's Explore). */
const tenOrMoreResources: AbilityCondition = {
  kind: 'valueOf',
  value: statOf(you(), 'resource'),
  min: 10,
};

/**
 * "If you have 5 or more total damage and/or horror on your investigator" (Coyoacán's Explore):
 * no quantity sums two stats, so it is each split of the 5 between damage and horror.
 */
const fiveOrMoreDamageAndHorror: AbilityCondition = {
  kind: 'anyOf',
  conditions: [0, 1, 2, 3, 4, 5].map((damage): AbilityCondition => ({
    kind: 'allOf',
    conditions: [
      { kind: 'valueOf', value: statOf(you(), 'damage'), min: damage },
      { kind: 'valueOf', value: statOf(you(), 'horror'), min: 5 - damage },
    ],
  })),
};

/** The same Explore as an action of the location. */
const exploreOnTop = (): CardAction => exploreAction(explorationDeck, 'matchingSymbol');

/**
 * The set's new Present-Day locations as printed, entered by hand from ArkhamDB, the connection
 * symbols read from the card pictures: each prints the symbol and connections of the original
 * location of its name. Rules are printed values, the Explores (Temple Ruins' after a successful
 * investigation, Xochimilco's after a successful fight or evade there, the others' actions,
 * Chapultepec Park's after a passed [agility] (3) test, the Cathedral's with 10 or more resources,
 * Coyoacán's with 5 or more damage and horror), Chapultepec Park's damage after a failed
 * [agility] test there and the Cathedral's "take 1 horror: gain 2 resources". By hand: the
 * Zócalo's discard of 4 skill icons and Coyoacán's ban on healing from your
 * cards. The scenario card only changes the setup and stays out of play.
 */
const returnToTheBoundaryBeyondOwnCardDefs: readonly CardStats[] = [
  build.location({
    code: codes.templeRuins,
    name: 'Temple Ruins',
    traits: presentDay,
    shroud: 5,
    cluesPerInvestigator: 0,
    symbol: 'circle',
    connectsTo: ['diamond', 'star'],
    abilities: [reaction(afterSucceedingHere({ action: 'investigate' }, exploresOnTop))],
  }),
  build.location({
    code: codes.metropolitanCathedral,
    name: 'Metropolitan Cathedral',
    traits: presentDay,
    shroud: 4,
    cluesPerInvestigator: 0,
    symbol: 'square',
    connectsTo: ['diamond'],
    actions: [
      { cost: payWith(takeHorror(1)), effects: [gainResources(2)] },
      { ...exploreOnTop(), condition: tenOrMoreResources },
    ],
  }),
  build.location({
    code: codes.chapultepecPark,
    name: 'Chapultepec Park',
    traits: presentDay,
    shroud: 2,
    cluesPerInvestigator: 0,
    symbol: 'triangle',
    connectsTo: ['star'],
    abilities: [afterYouFail('agility', takeDamage(1))],
    actions: [{ effects: [skillTest('agility', 3, { onPass: [exploresOnTop] })] }],
  }),
  build.location({
    code: codes.zocalo,
    name: 'Zócalo',
    traits: presentDay,
    shroud: 2,
    cluesPerInvestigator: 0,
    symbol: 'diamond',
    connectsTo: ['heart', 'square', 'star', 'circle'],
    // "Discard cards with a combined total of at least 4 skill icons from your hand": by the players.
    actions: [exploreOnTop()],
  }),
  build.location({
    code: codes.xochimilco,
    name: 'Xochimilco',
    traits: presentDay,
    shroud: 3,
    cluesPerInvestigator: 0,
    symbol: 'heart',
    connectsTo: ['diamond', 'star'],
    abilities: [
      reaction(afterSucceedingHere({ action: 'fight' }, exploresOnTop)),
      reaction(afterSucceedingHere({ action: 'evade' }, exploresOnTop)),
    ],
  }),
  build.location({
    code: codes.coyoacan,
    name: 'Coyoacán',
    traits: presentDay,
    shroud: 1,
    cluesPerInvestigator: 0,
    symbol: 'star',
    connectsTo: ['diamond', 'triangle', 'circle', 'heart'],
    actions: [{ ...exploreOnTop(), condition: fiveOrMoreDamageAndHorror }],
  }),
];

/** Every card the set adds: its own locations and the new Harbinger of Valusia, which it sets aside. */
export const returnToTheBoundaryBeyondCardDefs: readonly CardStats[] = [
  ...returnToTheBoundaryBeyondOwnCardDefs,
  ...returnToTheDoomOfEztliCardDefs.filter(
    (card) => card.code === RETURN_TO_THE_DOOM_OF_EZTLI_CODES.harbingerOfValusia,
  ),
];

/**
 * Card data for Return to The Boundary Beyond: The Boundary Beyond's cards, the shared Return to
 * sets and the set's own cards. Put it in the `EngineContext` to play it.
 */
export const returnToTheBoundaryBeyondCards: CardDb = cardDbWith(boundaryBeyondCards, [
  ...returnToTheForgottenAgeEncounterCardDefs,
  ...returnToTheBoundaryBeyondCardDefs,
]);
