import type { ResolutionStep, ScenarioResolutions, StoryValue } from '@arkham/engine';
import { CIRCLE_STORY } from '../the_circle_undone/story';
import { CLUTCHES_OF_CHAOS_RESOLUTIONS } from './cards';

/** Translation key prefix of the resolutions' questions and of the steps done by hand. */
const keyPrefix = 'scenario.inTheClutchesOfChaos.resolution';
const yes: StoryValue = { kind: 'flag', value: true };

const record = (key: string): ResolutionStep => ({ kind: 'record', key, value: yes });
const earnXp: ResolutionStep = { kind: 'awardXp', to: 'each', amount: 0, victoryDisplay: true };
const upgradeDecks: ResolutionStep = { kind: 'byHand', textKey: `${keyPrefix}.upgradeDecks` };

/** One answer to the defeated leader: its words (`label`, a text key under the question's) and its record. */
interface Answer {
  readonly label: string;
  readonly record: string;
}

/**
 * "The investigators must decide (choose one)" what to tell the defeated Anette Mason or Carl
 * Sanford: each answer records its line. The guide allows the last two only for a team with an
 * investigator of the traits it names; the labels say so and the players keep to it.
 */
function decideFate(question: string, answers: readonly Answer[]): readonly ResolutionStep[] {
  return [
    {
      kind: 'decide',
      questionKey: `${keyPrefix}.${question}.question`,
      options: answers.map((answer) => ({
        labelKey: `${keyPrefix}.${question}.${answer.label}`,
        steps: [record(answer.record)],
      })),
    },
    earnXp,
    upgradeDecks,
  ];
}

/** R1: Anette Mason is free of the spirit, and the investigators decide her fate. */
const anetteDefeated = decideFate('anettesFate', [
  { label: 'alone', record: CIRCLE_STORY.continuedAlone },
  { label: 'askForHelp', record: CIRCLE_STORY.askedAnetteForAssistance },
  { label: 'underArrest', record: CIRCLE_STORY.arrestedAnette },
  { label: 'learnSpells', record: CIRCLE_STORY.anetteTaughtYouTheSpellsOfOld },
]);

/** R2: Carl Sanford is beaten, and the investigators decide his fate. */
const sanfordDefeated = decideFate('sanfordsFate', [
  { label: 'alone', record: CIRCLE_STORY.continuedAlone },
  { label: 'askForHelp', record: CIRCLE_STORY.askedSanfordForAssistance },
  { label: 'underArrest', record: CIRCLE_STORY.arrestedSanford },
  { label: 'seizeControl', record: CIRCLE_STORY.assumedControlOfTheSilverTwilightLodge },
]);

/** R3 and R4: the agenda ran out, and the void above Arkham grows. */
const doomDrawsCloser: readonly ResolutionStep[] = [
  record(CIRCLE_STORY.doomDrawsEverCloser),
  earnXp,
  upgradeDecks,
];

/**
 * In the Clutches of Chaos's resolutions: R1 and R2 from acts 2 (the boss defeated), R3 and R4
 * from the agenda's back by the log. With no resolution the guide goes to R3 or R4 by the same
 * log entry; both write the same, so the game takes their steps directly.
 */
export const clutchesOfChaosResolutions: ScenarioResolutions = {
  byId: {
    [CLUTCHES_OF_CHAOS_RESOLUTIONS.anetteDefeated]: anetteDefeated,
    [CLUTCHES_OF_CHAOS_RESOLUTIONS.sanfordDefeated]: sanfordDefeated,
    [CLUTCHES_OF_CHAOS_RESOLUTIONS.anetteDoomDrawsCloser]: doomDrawsCloser,
    [CLUTCHES_OF_CHAOS_RESOLUTIONS.sanfordDoomDrawsCloser]: doomDrawsCloser,
  },
  none: doomDrawsCloser,
};
