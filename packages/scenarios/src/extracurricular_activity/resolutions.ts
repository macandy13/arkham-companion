import type { ResolutionStep, ScenarioResolutions, StoryValue } from '@arkham/engine';
import { DUNWICH_STORY } from '../the_dunwich_legacy/story';
import { EXTRACURRICULAR_ACTIVITY_CODES, EXTRACURRICULAR_ACTIVITY_RESOLUTIONS } from './cards';

const story = DUNWICH_STORY;
const yes: StoryValue = { kind: 'flag', value: true };

const warrenRiceKidnapped: ResolutionStep = {
  kind: 'record',
  key: story.warrenRiceKidnapped,
  value: yes,
};

/**
 * "Record that the investigators failed to save the students. You are haunted by guilt. Add 1
 * [tablet] token to the chaos bag for the remainder of the campaign."
 */
const failedToSaveTheStudents: readonly ResolutionStep[] = [
  { kind: 'record', key: story.failedToSaveTheStudents, value: yes },
  { kind: 'addChaosToken', token: 'tablet' },
];

/** "Each investigator earns experience equal to the Victory X value of each card in the victory display", plus `bonus`. */
function victoryXp(bonus = 0): ResolutionStep {
  return { kind: 'awardXp', to: 'each', amount: bonus, victoryDisplay: true };
}

/**
 * Extracurricular Activity's resolutions, in the campaign guide's order of steps. Which scenario
 * comes next (The House Always Wins, or Interlude I once both are played) is the campaign's.
 */
export const extracurricularActivityResolutions: ScenarioResolutions = {
  none: [warrenRiceKidnapped, ...failedToSaveTheStudents, victoryXp(1)],
  byId: {
    [EXTRACURRICULAR_ACTIVITY_RESOLUTIONS.foundRice]: [
      { kind: 'record', key: story.rescuedWarrenRice, value: yes },
      {
        kind: 'earnCard',
        to: 'each',
        card: EXTRACURRICULAR_ACTIVITY_CODES.professorWarrenRice,
        choose: true,
      },
      ...failedToSaveTheStudents,
      victoryXp(),
    ],
    [EXTRACURRICULAR_ACTIVITY_RESOLUTIONS.rescuedStudents]: [
      warrenRiceKidnapped,
      { kind: 'record', key: story.studentsWereRescued, value: yes },
      victoryXp(),
    ],
    [EXTRACURRICULAR_ACTIVITY_RESOLUTIONS.defeatedExperiment]: [
      warrenRiceKidnapped,
      { kind: 'record', key: story.experimentWasDefeated, value: yes },
      victoryXp(),
    ],
    [EXTRACURRICULAR_ACTIVITY_RESOLUTIONS.knockedOut]: [
      { kind: 'record', key: story.unconsciousForSeveralHours, value: yes },
      warrenRiceKidnapped,
      victoryXp(1),
      ...failedToSaveTheStudents,
    ],
  },
};
