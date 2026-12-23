import { atStage, type ResolutionStep, type ScenarioResolutions } from '@arkham/engine';
import { CIRCLE_STORY } from '../the_circle_undone/story';
import { DEATHS_DOORSTEP_RESOLUTIONS } from './cards';

/** Translation key prefix for the steps the players do by hand. */
const byHandKeyPrefix = 'scenario.atDeathsDoorstep.resolution';

const note = (key: string): ResolutionStep => ({
  kind: 'record',
  key,
  value: { kind: 'flag', value: true },
});
const victoryXp: ResolutionStep = { kind: 'awardXp', to: 'each', amount: 0, victoryDisplay: true };
const upgradeDecks: ResolutionStep = { kind: 'byHand', textKey: `${byHandKeyPrefix}.upgradeDecks` };

/** R1: out of the manor, into Carl Sanford's arms; the decks are upgraded after the interlude. */
const escaped: readonly ResolutionStep[] = [note(CIRCLE_STORY.escapedTheSpectralRealm), victoryXp];

/** R2: the investigators left before the spectral realm took the manor. */
const learnedNothing: readonly ResolutionStep[] = [
  note(CIRCLE_STORY.learnedNothingOfTheLodgesSchemes),
  victoryXp,
  upgradeDecks,
];

/** R3: trapped in the spectral realm; whoever did not resign is killed. */
const trapped: readonly ResolutionStep[] = [
  note(CIRCLE_STORY.neverSeenOrHeardFromAgain),
  victoryXp,
  { kind: 'markKilled', to: 'notResigned' },
  upgradeDecks,
];

/**
 * At Death's Doorstep's resolutions in the campaign guide's order of steps. The guide reaches R1
 * through act 3 (everyone resigned or defeated while escaping the cage) and asks for the others by
 * the act in play without a resolution: R2 on act 1, R3 on act 2, R1 on act 3. The players skip
 * Interlude II after R2 and R3, which the interlude reads from the log. Over the Threshold's
 * physical trauma, when it advances on act 3, is written by hand.
 */
export const deathsDoorstepResolutions: ScenarioResolutions = {
  byId: {
    [DEATHS_DOORSTEP_RESOLUTIONS.escaped]: escaped,
    [DEATHS_DOORSTEP_RESOLUTIONS.learnedNothing]: learnedNothing,
    [DEATHS_DOORSTEP_RESOLUTIONS.trapped]: trapped,
  },
  none: [
    { kind: 'when', condition: atStage('act', [1]), then: learnedNothing },
    { kind: 'when', condition: atStage('act', [2]), then: trapped },
    {
      kind: 'when',
      condition: atStage('act', [3]),
      then: [{ kind: 'byHand', textKey: `${byHandKeyPrefix}.overTheThreshold` }, ...escaped],
    },
  ],
};
