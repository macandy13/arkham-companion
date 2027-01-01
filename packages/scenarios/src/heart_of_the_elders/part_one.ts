import {
  eachInPlay,
  explorationDeck,
  GRID_CELLS_PER_CARD,
  mapId,
  placeDoomOn,
  scenarioDeck,
  scenarioId,
  takeHorror,
  trait,
  yourLocation,
  type AddMapStep,
  type CardCode,
  type CountedToken,
  type ScenarioDefinition,
  type SetupStep,
  byHand,
  logSays,
} from '@arkham/engine';
import { ifYouFail, referenceCard } from '../reference_card';
import {
  becomePoisoned,
  FORGOTTEN_AGE_CODES,
  youArePoisoned,
} from '../the_forgotten_age/encounter_sets';
import { FORGOTTEN_AGE_STORY } from '../the_forgotten_age/story';
import { FORGOTTEN_AGE_SUPPLIES } from '../the_forgotten_age/supplies';
import { STANDALONE_BAGS } from '../the_forgotten_age/standalone_bags';
import { HEART_OF_THE_ELDERS_CODES, HEART_OF_THE_ELDERS_SETS } from './cards';
import { heartOfTheEldersPartOneResolutions } from './part_one_resolutions';

const codes = { ...HEART_OF_THE_ELDERS_CODES, ...FORGOTTEN_AGE_CODES };
const sets = HEART_OF_THE_ELDERS_SETS;
const story = FORGOTTEN_AGE_STORY;
const setupKey = 'scenario.heartOfTheEldersPartOne.setup';

/** The jungle around the pillars at the Mouth of K'n-yan, which the investigators explore. */
export const PILLARS_OF_JUDGMENT = mapId('pillars-of-judgment');

const mouthCell = { column: 2 * GRID_CELLS_PER_CARD, row: 0 };

/**
 * The Mouth of K'n-yan alone in the top row's middle, with `ruins` below it when the investigators
 * mapped out the way forward: the explored paths spread beside and below, where the players put
 * each one. The three [[Ruins]] are the locations the Mouth connects to.
 */
function pillarsOfJudgment(ruins?: CardCode): AddMapStep {
  return {
    kind: 'addMap',
    mapId: PILLARS_OF_JUDGMENT,
    name: 'Pillars of Judgment',
    locations: [
      { code: codes.mouthOfKnYan, at: mouthCell },
      ...(ruins === undefined
        ? []
        : [{ code: ruins, at: { column: mouthCell.column, row: GRID_CELLS_PER_CARD } }]),
    ],
  };
}

const ruins = [codes.overgrownRuins, codes.templeOfTheFang, codes.stoneAltar];
const exploration = scenarioDeck(explorationDeck);

/** Steps `then` when the log holds the flag `key`. */
function whenLogged(
  key: (typeof story)[keyof typeof story],
  then: readonly SetupStep[],
  otherwise?: readonly SetupStep[],
): SetupStep {
  return {
    kind: 'when',
    condition: logSays(key),
    then,
    ...(otherwise && { otherwise }),
  };
}

const byHandStep = (name: string): SetupStep => byHand(`${setupKey}.${name}`);

/**
 * "For each path that is known to you, place 1 resource on the Mouth of K'n-yan, as a pillar
 * token": one rung per path, as setup reads a count only by comparing. Six paths skip the
 * scenario, so five is the most a game starts with.
 */
const pillarTokens: readonly SetupStep[] = [1, 2, 3, 4, 5].map((count) => ({
  kind: 'when',
  condition: { kind: 'story', story: { kind: 'atLeastCount', key: story.pathsKnown, count } },
  then: [{ kind: 'placeTokens', target: codes.mouthOfKnYan, token: 'resource', amount: 1 }],
}));

/**
 * Standalone, "The investigators may choose how many paths are known to you (choose a number
 * between 0 and 5)": remembered for `pillarTokens` to read (a campaign reads its log instead).
 */
const standalonePathsKnown: SetupStep = {
  kind: 'when',
  condition: { kind: 'standalone' },
  then: [
    {
      kind: 'choose',
      key: `${setupKey}.pathsKnown`,
      options: [0, 1, 2, 3, 4, 5].map((count) => ({
        key: `${setupKey}.pathsKnown${count}`,
        steps: [
          {
            kind: 'record',
            key: story.pathsKnown,
            value: { kind: 'count', value: count },
            lasts: 'scenario',
          },
        ],
      })),
    },
  ],
};

/** "-1 (-3 instead if you are in a [[Cave]] location)", or -2 and -4 on Hard and Expert. */
function caveHere(otherwise: number, inCave: number): CountedToken {
  return {
    kind: 'when',
    condition: {
      kind: 'countOf',
      of: eachInPlay({ at: yourLocation(), typeCode: 'location', trait: trait('Cave') }),
      min: 1,
    },
    then: inCave,
    otherwise,
  };
}

/**
 * Heart of the Elders, Part 1, The Forgotten Age's fifth scenario, set up as the campaign guide
 * describes: the Mouth of K'n-yan, where everyone begins, with a pillar token for each path known;
 * the exploration deck of the six single-sided [[Jungle]] locations (the Rainforest's five and
 * Time-Wracked Woods) and one copy each of Pitfall, Ants!, Lost in the Wilds and Low on Supplies,
 * with one of the three [[Ruins]] at random, which is in play beside the Mouth instead when the
 * investigators mapped out the way forward; The Winged Serpent (act 1's other side) and the four
 * Poisoned weaknesses set aside. A replay after a game that reached act 2 asks the players to
 * advance act 1 at once, which turns it over into The Winged Serpent. With 6 paths known the
 * campaign is to skip the scenario (an interlude with `skipsTo`, wired up with the campaign's
 * scenario list), so the setup never reads it. By hand: the story asset the players consult, which
 * only they hold; moving a set-aside Poisoned into the threat area of whoever has one in their
 * deck and The Jungle Beckons' Low on Rations (3 fewer resources); a canteen's starting clue; and no mulligan when
 * out of gas. Standalone, the bag is the guide's (`STANDALONE_BAGS`) and the players choose how
 * many paths are known (`standalonePathsKnown`).
 */
export const heartOfTheEldersPartOne: ScenarioDefinition = {
  id: scenarioId('heart-of-the-elders-part-1'),
  chaosBag: STANDALONE_BAGS.fromThreadsOfFate,
  standaloneWithoutSupplies: true,
  referenceCode: codes.reference,
  reference: referenceCard('heartOfTheEldersPartOne', {
    easyStandard: {
      skull: caveHere(-1, -3),
      cultist: { value: -2, effects: [ifYouFail(placeDoomOn(yourLocation(), 1))] },
      tablet: { value: -2, failsWhile: youArePoisoned },
      elderThing: { value: -3, effects: [ifYouFail(takeHorror(1))] },
    },
    hardExpert: {
      skull: caveHere(-2, -4),
      cultist: { value: -3, effects: [ifYouFail(placeDoomOn(yourLocation(), 1))] },
      tablet: {
        value: -3,
        failsWhile: youArePoisoned,
        effects: [ifYouFail(...becomePoisoned())],
      },
      elderThing: { value: -4, effects: [ifYouFail(takeHorror(1))] },
    },
  }),
  agendaDeck: [codes.theJunglesHeart, codes.settingSun],
  actDeck: [codes.searchForThePattern, codes.openingTheMaw],
  scenarioDecks: [explorationDeck],
  setup: [
    byHandStep('consult'),
    byHandStep('fromTheLog'),
    whenLogged(story.outOfGasInTheJungle, [byHandStep('noMulligan')]),
    {
      kind: 'when',
      condition: { kind: 'supply', supply: FORGOTTEN_AGE_SUPPLIES.canteen },
      then: [byHandStep('canteenClue')],
    },
    whenLogged(
      story.mappedOutTheWayForward,
      [{ kind: 'oneAtRandom', options: ruins.map((ruin) => [pillarsOfJudgment(ruin)]) }],
      [pillarsOfJudgment()],
    ),
    { kind: 'moveInvestigators', to: codes.mouthOfKnYan },
    standalonePathsKnown,
    ...pillarTokens,
    whenLogged(story.reachedOpeningTheMaw, [byHandStep('reachedActTwo')]),
    {
      kind: 'scenarioDeck',
      deck: explorationDeck,
      codes: [
        codes.pathOfThorns,
        codes.riverCanyon,
        codes.ropeBridge,
        codes.serpentsHaven,
        codes.circuitousTrail,
        codes.timeWrackedWoods,
        codes.pitfall,
        codes.ants,
        codes.lostInTheWilds,
        codes.lowOnSupplies,
      ],
    },
    whenLogged(
      story.mappedOutTheWayForward,
      [],
      [
        {
          kind: 'oneAtRandom',
          options: ruins.map((ruin) => [
            { kind: 'scenarioDeck', deck: explorationDeck, codes: [ruin] },
          ]),
        },
      ],
    ),
    { kind: 'shuffle', zone: exploration },
    {
      kind: 'setAside',
      codes: [
        codes.theWingedSerpent,
        codes.poisoned,
        codes.poisoned,
        codes.poisoned,
        codes.poisoned,
      ],
    },
    {
      kind: 'buildEncounterDeck',
      sets: [
        sets.pillarsOfJudgment,
        sets.heartOfTheElders,
        sets.rainforest,
        sets.serpents,
        sets.expedition,
        sets.poison,
      ],
    },
  ],
  resolutions: heartOfTheEldersPartOneResolutions,
};
