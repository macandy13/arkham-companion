import {
  eachInPlay,
  type ResolutionStep,
  type ScenarioResolutions,
  type StoryValue,
} from '@arkham/engine';
import { CIRCLE_STORY } from '../the_circle_undone/story';
import { WAGES_OF_SIN_CODES, WAGES_OF_SIN_RESOLUTIONS } from './cards';

/** Translation key prefix for the steps the players do by hand. */
const byHandKeyPrefix = 'scenario.theWagesOfSin.resolution';
const yes: StoryValue = { kind: 'flag', value: true };

/** The mementos' names as the campaign log lists them under "Mementos Discovered". */
const MEMENTOS = {
  cornHuskDoll: 'Corn Husk Doll',
  wispOfSpectralMist: 'Wisp of Spectral Mist',
} as const;

const memento = (name: string): ResolutionStep => ({
  kind: 'addToList',
  key: CIRCLE_STORY.mementosDiscovered,
  names: [name],
});

/** The Heretics still on their enemy side: those who turned to Unfinished Business are not. */
const hereticsInPlay = eachInPlay({ typeCode: 'enemy', name: 'Heretic' });

/** The setup keeps four Heretics, so at most four can be unleashed. */
const possibleHereticCounts = [0, 1, 2, 3, 4];

/**
 * "X heretics were unleashed unto Arkham", X the Heretic enemies in play, and with 3 or fewer the
 * Wisp of Spectral Mist: one ladder rung per count (a resolution has no count quantity).
 */
const unleashed = (count: number): ResolutionStep[] => [
  { kind: 'record', key: CIRCLE_STORY.hereticsUnleashed, value: { kind: 'count', value: count } },
  ...(count <= 3 ? [memento(MEMENTOS.wispOfSpectralMist)] : []),
];

/** "If it is act 1, instead record 4": the Heretics haven't spawned yet. */
const hereticsUnleashed: ResolutionStep = {
  kind: 'when',
  condition: { kind: 'currentCard', deck: 'act', codes: [WAGES_OF_SIN_CODES.inPursuitOfTheDead] },
  then: unleashed(4),
  otherwise: possibleHereticCounts.map((count) => ({
    kind: 'when',
    condition: { kind: 'countOf', of: hereticsInPlay, min: count, max: count },
    then: unleashed(count),
  })),
};

/** The steps every ending shares after its own first line. */
const afterTheHill: readonly ResolutionStep[] = [
  hereticsUnleashed,
  { kind: 'awardXp', to: 'each', amount: 0, victoryDisplay: true },
  { kind: 'byHand', textKey: `${byHandKeyPrefix}.upgradeDecks` },
];

/**
 * R1: the mist receded. Act 2's back records the Corn Husk Doll before it, so only the act's
 * advance finds it, not R1 read for a game without a resolution.
 */
const laidToRest: readonly ResolutionStep[] = [memento(MEMENTOS.cornHuskDoll), ...afterTheHill];

/** R2: the watcher came and left the investigators alive. */
const watchersEmbrace: readonly ResolutionStep[] = [
  { kind: 'record', key: CIRCLE_STORY.survivedTheWatchersEmbrace, value: yes },
  ...afterTheHill,
];

/**
 * The Wages of Sin's resolutions: R1 from act 2, R2 from agenda 2. Without a resolution, R1 if
 * at least one investigator resigned (without the doll, which only act 2 gives), else R2.
 */
export const wagesOfSinResolutions: ScenarioResolutions = {
  byId: {
    [WAGES_OF_SIN_RESOLUTIONS.laidToRest]: laidToRest,
    [WAGES_OF_SIN_RESOLUTIONS.watchersEmbrace]: watchersEmbrace,
  },
  none: [
    {
      kind: 'when',
      condition: { kind: 'left', status: 'resigned' },
      then: afterTheHill,
      otherwise: watchersEmbrace,
    },
  ],
};
