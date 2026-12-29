import { record, victoryXp, type ResolutionStep, type ScenarioResolutions } from '@arkham/engine';
import { DUNWICH_STORY } from '../the_dunwich_legacy/story';
import { EXTRACURRICULAR_ACTIVITY_CODES, EXTRACURRICULAR_ACTIVITY_RESOLUTIONS } from './cards';

const story = DUNWICH_STORY;

const warrenRiceKidnapped: ResolutionStep = record(story.warrenRiceKidnapped);

/**
 * "Record that the investigators failed to save the students. You are haunted by guilt. Add 1
 * [tablet] token to the chaos bag for the remainder of the campaign."
 */
const failedToSaveTheStudents: readonly ResolutionStep[] = [
  record(story.failedToSaveTheStudents),
  { kind: 'addChaosToken', token: 'tablet' },
];

/**
 * Extracurricular Activity's resolutions, in the campaign guide's order of steps. Which scenario
 * comes next (The House Always Wins, or Interlude I once both are played) is the campaign's.
 */
export const extracurricularActivityResolutions: ScenarioResolutions = {
  none: [warrenRiceKidnapped, ...failedToSaveTheStudents, victoryXp(1)],
  byId: {
    [EXTRACURRICULAR_ACTIVITY_RESOLUTIONS.foundRice]: [
      record(story.rescuedWarrenRice),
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
      record(story.studentsWereRescued),
      victoryXp(),
    ],
    [EXTRACURRICULAR_ACTIVITY_RESOLUTIONS.defeatedExperiment]: [
      warrenRiceKidnapped,
      record(story.experimentWasDefeated),
      victoryXp(),
    ],
    [EXTRACURRICULAR_ACTIVITY_RESOLUTIONS.knockedOut]: [
      record(story.unconsciousForSeveralHours),
      warrenRiceKidnapped,
      victoryXp(1),
      ...failedToSaveTheStudents,
    ],
  },
};
