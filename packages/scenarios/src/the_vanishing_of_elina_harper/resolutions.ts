import {
  byHand,
  victoryXp,
  yes,
  type ResolutionStep,
  type ScenarioResolutions,
} from '@arkham/engine';
import { INNSMOUTH_STORY } from '../the_innsmouth_conspiracy/story';
import { VANISHING_OF_ELINA_HARPER_RESOLUTIONS } from './cards';

/**
 * Every ending's experience: "Each investigator earns experience equal to the Victory X value of
 * each card in the victory display. Record this experience under 'Unspent Experience' …, but do
 * not spend any of it yet." The log keeps it as earned experience; that it waits for The Syzygy is
 * the players' note.
 */
const earnButDoNotSpend: readonly ResolutionStep[] = [
  victoryXp(),
  byHand('scenario.theVanishingOfElinaHarper.resolution.doNotSpend'),
];

const failed: readonly ResolutionStep[] = [
  ...earnButDoNotSpend,
  { kind: 'record', key: INNSMOUTH_STORY.theMissionFailed, value: yes },
];

const succeeded: readonly ResolutionStep[] = [
  ...earnButDoNotSpend,
  { kind: 'record', key: INNSMOUTH_STORY.theMissionWasSuccessful, value: yes },
];

const r = VANISHING_OF_ELINA_HARPER_RESOLUTIONS;

/**
 * The Vanishing of Elina Harper's endings: R1 (also no resolution) the mission failed; R2–R7, one
 * for each kidnapper, the mission was successful.
 */
export const vanishingOfElinaHarperResolutions: ScenarioResolutions = {
  none: failed,
  byId: {
    [r.missionFailed]: failed,
    [r.brianBurnham]: succeeded,
    [r.otheraGilman]: succeeded,
    [r.joyceLittle]: succeeded,
    [r.barnabasMarsh]: succeeded,
    [r.zadokAllen]: succeeded,
    [r.robertFriendly]: succeeded,
  },
};
