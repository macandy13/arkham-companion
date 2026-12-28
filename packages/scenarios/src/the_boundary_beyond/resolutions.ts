import {
  eachInPlay,
  eachInZone,
  trait,
  victoryDisplay,
  type ResolutionStep,
  type ScenarioResolutions,
  type StoryValue,
} from '@arkham/engine';
import { harbingersFate } from '../the_forgotten_age/harbinger';
import { FORGOTTEN_AGE_STORY } from '../the_forgotten_age/story';
import { BOUNDARY_BEYOND_CODES, BOUNDARY_BEYOND_RESOLUTIONS } from './cards';

const story = FORGOTTEN_AGE_STORY;
const yes: StoryValue = { kind: 'flag', value: true };

/** Translation key prefix for the steps the players do by hand. */
const byHandKeyPrefix = 'scenario.theBoundaryBeyond.resolution';
const tenochtitlan = trait('Tenochtitlán');
const pathsInVictoryDisplay = eachInZone(victoryDisplay, { trait: tenochtitlan });
/** The [[Tenochtitlán]] locations "check act 2" adds to the victory display: those with no clues. */
const exploredPathsInPlay = eachInPlay({
  typeCode: 'location',
  trait: tenochtitlan,
  holding: { token: 'clue', max: 0 },
});
const actTwoCurrent = {
  kind: 'currentCard',
  deck: 'act',
  codes: [BOUNDARY_BEYOND_CODES.pastAndPresent],
} as const;

/** The counts of paths there can be: six [[Tenochtitlán]] locations at most can be found. */
const possiblePathCounts = [0, 1, 2, 3, 4, 5, 6];

/** Steps `then` when exactly `count` of `cards` are there: a ladder rung. */
function exactly(
  cards: ReturnType<typeof eachInZone> | ReturnType<typeof eachInPlay>,
  count: number,
  then: ResolutionStep[],
): ResolutionStep {
  return { kind: 'when', condition: { kind: 'countOf', of: cards, min: count, max: count }, then };
}

const recordPathsKnown = (count: number): ResolutionStep => ({
  kind: 'record',
  key: story.pathsKnown,
  value: { kind: 'count', value: count },
});

/**
 * "X paths are known to you", X the [[Tenochtitlán]] locations in the victory display, recorded
 * once, read off a ladder of conditions (a resolution has no count quantity). With `actTwo`, "If
 * it was act 2 when the game ended, add each [[Tenochtitlán]] location in play that has no clues
 * on it to the victory display" (no resolution and R2): a resolution can't move cards, so those
 * count where they are, a second ladder inside each rung.
 */
function recordPaths(actTwo: boolean): ResolutionStep[] {
  return possiblePathCounts.map((scored) => {
    const inPlay: ResolutionStep = {
      kind: 'when',
      condition: actTwoCurrent,
      then: possiblePathCounts
        .filter((explored) => scored + explored <= 6)
        .map((explored) =>
          exactly(exploredPathsInPlay, explored, [recordPathsKnown(scored + explored)]),
        ),
      otherwise: [recordPathsKnown(scored)],
    };
    return exactly(pathsInVictoryDisplay, scored, [actTwo ? inPlay : recordPathsKnown(scored)]);
  });
}

/**
 * The paths known, and 1 experience for each [[Tenochtitlán]] location on top of its victory
 * points, those in play at act 2 included when `actTwo` says the guide checks them.
 */
function pathsKnown(actTwo: boolean): ResolutionStep[] {
  return [
    ...recordPaths(actTwo),
    { kind: 'awardXp', to: 'each', amount: 0, perCardIn: pathsInVictoryDisplay },
    ...(actTwo
      ? [
          {
            kind: 'when',
            condition: actTwoCurrent,
            then: [{ kind: 'awardXp', to: 'each', amount: 0, perCardIn: exploredPathsInPlay }],
          } satisfies ResolutionStep,
        ]
      : []),
  ];
}

/**
 * What every ending closes with: whether the Harbinger of Valusia is still alive and its damage
 * (`harbingersFate`), the vengeance in the victory display
 * raising Yig's Fury, the victory points as experience, and each Poisoned weakness in play added
 * to its investigator's deck (by hand: the app keeps no decks).
 */
const endOfScenario: readonly ResolutionStep[] = [
  harbingersFate(`${byHandKeyPrefix}.harbinger`),
  { kind: 'addVengeance', key: story.yigsFury },
  { kind: 'awardXp', to: 'each', amount: 0, victoryDisplay: true },
  { kind: 'byHand', textKey: `${byHandKeyPrefix}.poisoned` },
];

/**
 * Resolution 1, back through the rift (act 3): at least 3 paths known means Ichtaca has
 * confidence in the investigators. Act 3 comes after act 2's last check, so only the victory
 * display counts.
 */
const backThroughTheRift: readonly ResolutionStep[] = [
  ...pathsKnown(false),
  {
    kind: 'when',
    condition: { kind: 'countOf', of: pathsInVictoryDisplay, min: 3 },
    then: [{ kind: 'record', key: story.ichtacaHasConfidence, value: yes }],
  },
  ...endOfScenario,
];

/** Resolution 2 (agenda 3) and no resolution (each investigator defeated) read the same steps. */
const leftBehind: readonly ResolutionStep[] = [...pathsKnown(true), ...endOfScenario];

/**
 * The Boundary Beyond's resolutions: R1 from act 3, R2 from agenda 3, and with no resolution the
 * same steps as R2.
 */
export const boundaryBeyondResolutions: ScenarioResolutions = {
  none: leftBehind,
  byId: {
    [BOUNDARY_BEYOND_RESOLUTIONS.backThroughTheRift]: backThroughTheRift,
    [BOUNDARY_BEYOND_RESOLUTIONS.leftBehind]: leftBehind,
  },
};
