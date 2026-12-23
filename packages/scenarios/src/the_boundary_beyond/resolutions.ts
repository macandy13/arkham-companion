import {
  eachInPlay,
  eachInZone,
  trait,
  victoryDisplay,
  type ResolutionStep,
  type ScenarioResolutions,
  type StoryValue,
} from '@arkham/engine';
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

/** Six [[Tenochtitlán]] locations at most can be found. */
const mostPaths = [0, 1, 2, 3, 4, 5, 6];

/**
 * "X paths are known to you", X the [[Tenochtitlán]] locations in the victory display: one
 * record of the count, read off a ladder of conditions (a resolution has no count quantity).
 */
const recordPaths: ResolutionStep[] = mostPaths.map((count) => ({
  kind: 'when',
  condition: { kind: 'countOf', of: pathsInVictoryDisplay, min: count, max: count },
  then: [{ kind: 'record', key: story.pathsKnown, value: { kind: 'count', value: count } }],
}));

/**
 * "If it was act 2 when the game ended, add each [[Tenochtitlán]] location in play that has no
 * clues on it to the victory display" (no resolution and R2): a resolution can't move cards, so
 * one more path is known, and each investigator earns 1 more experience, for each of them where
 * it is.
 */
const actTwoPaths: ResolutionStep = {
  kind: 'when',
  condition: actTwoCurrent,
  then: [
    ...mostPaths.slice(1).map((count): ResolutionStep => ({
      kind: 'when',
      condition: { kind: 'countOf', of: exploredPathsInPlay, min: count },
      then: [{ kind: 'addToCount', key: story.pathsKnown, amount: 1 }],
    })),
    { kind: 'awardXp', to: 'each', amount: 0, perCardIn: exploredPathsInPlay },
  ],
};

/** The paths known, and 1 experience for each [[Tenochtitlán]] location on top of its victory points. */
function pathsKnown(checkActTwo: boolean): ResolutionStep[] {
  return [
    ...recordPaths,
    { kind: 'awardXp', to: 'each', amount: 0, perCardIn: pathsInVictoryDisplay },
    ...(checkActTwo ? [actTwoPaths] : []),
  ];
}

/**
 * What every ending closes with: whether the Harbinger of Valusia is still alive and its damage
 * (by hand: the app records no number beside a sentence), the vengeance in the victory display
 * raising Yig's Fury, the victory points as experience, and each Poisoned weakness in play added
 * to its investigator's deck (by hand: the app keeps no decks).
 */
const endOfScenario: readonly ResolutionStep[] = [
  { kind: 'byHand', textKey: `${byHandKeyPrefix}.harbinger` },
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
