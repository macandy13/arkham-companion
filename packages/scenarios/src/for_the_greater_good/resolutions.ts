import type { ResolutionStep, ScenarioResolutions, StoryValue } from '@arkham/engine';
import { CIRCLE_STORY } from '../the_circle_undone/story';
import { GREATER_GOOD_CODES, GREATER_GOOD_RESOLUTIONS } from './cards';

/** Translation key prefix for the steps the players do by hand. */
const byHandKeyPrefix = 'scenario.forTheGreaterGood.resolution';
const yes: StoryValue = { kind: 'flag', value: true };

const record = (key: string): ResolutionStep => ({ kind: 'record', key, value: yes });
const earnXp: ResolutionStep = { kind: 'awardXp', to: 'each', amount: 0, victoryDisplay: true };
const upgradeDecks: ResolutionStep = { kind: 'byHand', textKey: `${byHandKeyPrefix}.upgradeDecks` };

/**
 * "Record the investigators discovered how to open the puzzle box. Any one investigator may choose
 * to add the Puzzle Box story asset to their deck": offered as the pick of who earns it, which the
 * players skip if nobody wants it; the by-hand line says so.
 */
const thePuzzleBox: readonly ResolutionStep[] = [
  record(CIRCLE_STORY.discoveredHowToOpenThePuzzleBox),
  { kind: 'byHand', textKey: `${byHandKeyPrefix}.thePuzzleBox` },
  { kind: 'earnCard', to: 'each', choose: true, card: GREATER_GOOD_CODES.puzzleBox },
];

/**
 * R1: Carl Sanford closed the box and invites the investigators into the Inner Circle. The
 * guide goes on to Interlude III, The Inner Circle, with the decks upgraded after it.
 */
const sanfordTakesNotice: readonly ResolutionStep[] = [...thePuzzleBox, earnXp];

/** R2: the investigators closed the box themselves and hid from the Lodge. */
const hiddenFromTheLodge: readonly ResolutionStep[] = [...thePuzzleBox, earnXp, upgradeDecks];

/** R3: the guardian of the trap was slain, and the box with it. */
const guardianDefeated: readonly ResolutionStep[] = [
  record(CIRCLE_STORY.guardianOfTheTrapEmergedAndWasDefeated),
  earnXp,
  upgradeDecks,
];

/** No resolution: the investigators fled the manor as the guardian emerged. */
const guardianEmerged: readonly ResolutionStep[] = [
  record(CIRCLE_STORY.guardianOfTheTrapEmerged),
  earnXp,
  upgradeDecks,
];

/**
 * For the Greater Good's resolutions: R1 and R2 from act 3's back (by the log), R3 from the
 * Summoned Beast's defeat, and the guardian emerging when the game ends without one. Only R1
 * leads to Interlude III; the others skip it, which the interlude reads from the log
 * (`InterludeDefinition.when`).
 */
export const greaterGoodResolutions: ScenarioResolutions = {
  byId: {
    [GREATER_GOOD_RESOLUTIONS.sanfordTakesNotice]: sanfordTakesNotice,
    [GREATER_GOOD_RESOLUTIONS.hiddenFromTheLodge]: hiddenFromTheLodge,
    [GREATER_GOOD_RESOLUTIONS.guardianDefeated]: guardianDefeated,
  },
  none: guardianEmerged,
};
