import {
  eachInZone,
  thereAre,
  type AbilityCondition,
  type CardCode,
  type ResolutionStep,
  type ScenarioResolutions,
  type StoryValue,
} from '@arkham/engine';
import { FORGOTTEN_AGE_STORY } from '../the_forgotten_age/story';
import { THREADS_OF_FATE_CODES, THREADS_OF_FATE_RESOLUTIONS } from './cards';

const story = FORGOTTEN_AGE_STORY;
const codes = THREADS_OF_FATE_CODES;
const yes: StoryValue = { kind: 'flag', value: true };

/** Translation key prefix for the steps the players do by hand. */
const byHandKeyPrefix = 'scenario.threadsOfFate.resolution';

/**
 * Whether an act deck's last act was completed: whichever act 3 setup put in the deck (the other
 * version stays out of the game unplayed) left the game as it advanced.
 */
function actDeckCompleted(...lastActs: readonly CardCode[]): AbilityCondition {
  return {
    kind: 'anyOf',
    conditions: lastActs.map((code) =>
      thereAre(eachInZone({ kind: 'outOfGame' }, { code }), { min: 1 }),
    ),
  };
}

const forgingOwnPath: AbilityCondition = {
  kind: 'story',
  story: { kind: 'flag', key: story.forgingOwnPath, value: true },
};

/**
 * A story asset any one investigator may include, "unless you are forging your own path: each
 * investigator earns 2 experience instead" (Intro 6's "We should be wary of them").
 */
function earnUnlessForgingOwnPath(card: CardCode): ResolutionStep {
  return {
    kind: 'when',
    condition: forgingOwnPath,
    then: [{ kind: 'awardXp', to: 'each', amount: 2 }],
    otherwise: [{ kind: 'earnCard', to: 'each', card, choose: true }],
  };
}

/**
 * The "a/b" deck: act 3b completed records that the relic was found, and the Relic of Ages joins
 * a deck unless an investigator already has it ("any one investigator must choose"); still in
 * play, the relic is missing and leaves the deck it is in (by hand until removing an earned card
 * is a step, #2169).
 */
const relicThread: ResolutionStep = {
  kind: 'when',
  condition: actDeckCompleted(codes.findTheRelic, codes.recoverTheRelic),
  then: [
    { kind: 'record', key: story.foundTheMissingRelic, value: yes },
    {
      kind: 'when',
      condition: { kind: 'earnedCard', card: codes.relicOfAges },
      then: [],
      otherwise: [{ kind: 'earnCard', to: 'each', card: codes.relicOfAges, choose: true }],
    },
  ],
  otherwise: [
    { kind: 'record', key: story.relicIsMissing, value: yes },
    {
      kind: 'when',
      condition: { kind: 'earnedCard', card: codes.relicOfAges },
      then: [{ kind: 'byHand', textKey: `${byHandKeyPrefix}.removeRelic` }],
    },
  ],
};

/** The "c/d" deck: Alejandro rescued (and earned, unless someone has him) or missing. */
const alejandroThread: ResolutionStep = {
  kind: 'when',
  condition: actDeckCompleted(codes.alejandrosPrison, codes.alejandrosPlight),
  then: [
    { kind: 'record', key: story.rescuedAlejandro, value: yes },
    {
      kind: 'when',
      condition: { kind: 'earnedCard', card: codes.alejandroVela },
      then: [],
      otherwise: [earnUnlessForgingOwnPath(codes.alejandroVela)],
    },
  ],
  otherwise: [
    { kind: 'record', key: story.alejandroIsMissing, value: yes },
    {
      kind: 'when',
      condition: { kind: 'earnedCard', card: codes.alejandroVela },
      then: [{ kind: 'byHand', textKey: `${byHandKeyPrefix}.removeAlejandro` }],
    },
  ],
};

/** The "e/f" deck: a bond forged with Ichtaca, who may join a deck, or Ichtaca in the dark. */
const ichtacaThread: ResolutionStep = {
  kind: 'when',
  condition: actDeckCompleted(codes.strangeOccurrences, codes.theBrotherhoodIsRevealed),
  then: [
    { kind: 'record', key: story.forgedABondWithIchtaca, value: yes },
    earnUnlessForgingOwnPath(codes.ichtaca),
  ],
  otherwise: [{ kind: 'record', key: story.ichtacaIsInTheDark, value: yes }],
};

/**
 * The act 1 cards of the three decks by name, one of each pair played: an act filter names cards
 * by name or a single code, and these names are each one card's.
 */
const firstActs = eachInZone(
  { kind: 'outOfGame' },
  {
    typeCode: 'act',
    name: [
      'The Relic Is Missing!',
      'Harlan Is in Danger!',
      'Search for Alejandro',
      'Missing Persons',
      'Trial of the Huntress',
      "The Guardian's Inquiry",
    ],
  },
);

/**
 * Resolution 1, also read when no resolution was reached: each thread's outcome, the lead
 * investigator's Expedition Journal, and experience for the victory display plus 1 for each act 1
 * completed (each left the game as it advanced). Agenda 3's "each surviving investigator suffers
 * 1 mental trauma" is done by hand once it advanced, since the app can't tell who survived until
 * it. The Resupply Point and St. Mary's Hospital follow as the next interlude.
 */
const backAtYourHouse: readonly ResolutionStep[] = [
  relicThread,
  alejandroThread,
  ichtacaThread,
  { kind: 'earnCard', to: 'lead', card: codes.expeditionJournal },
  {
    kind: 'awardXp',
    to: 'each',
    amount: 0,
    victoryDisplay: true,
    perCardIn: firstActs,
  },
  {
    kind: 'when',
    condition: thereAre(eachInZone({ kind: 'outOfGame' }, { code: codes.hiddenEntanglements }), {
      min: 1,
    }),
    then: [{ kind: 'byHand', textKey: `${byHandKeyPrefix}.nightPasses` }],
  },
];

/** Threads of Fate's resolutions: Resolution 1, whether or not one was reached. */
export const threadsOfFateResolutions: ScenarioResolutions = {
  none: backAtYourHouse,
  byId: { [THREADS_OF_FATE_RESOLUTIONS.backAtYourHouse]: backAtYourHouse },
};
