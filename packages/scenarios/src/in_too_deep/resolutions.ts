import {
  byHand,
  victoryXp,
  yes,
  type ResolutionStep,
  type ScenarioResolutions,
} from '@arkham/engine';
import { INNSMOUTH_STORY } from '../the_innsmouth_conspiracy/story';
import { IN_TOO_DEEP_RESOLUTIONS } from './cards';

/**
 * "Each investigator earns experience equal to the Victory X value of each card in the victory
 * display. Record this experience under 'Unspent Experience' …, but do not spend any of it yet."
 * The log keeps it as earned experience; that it waits is the players' note, as in the scenarios
 * before.
 */
const doNotSpend = byHand('scenario.inTooDeep.resolution.doNotSpend');

/**
 * Act 1b's "the investigators made it safely to their vehicles", recorded with R1, and the 2
 * additional experience each investigator records for it.
 */
const escaped: readonly ResolutionStep[] = [
  { kind: 'record', key: INNSMOUTH_STORY.madeItSafelyToTheirVehicles, value: yes },
  victoryXp(2),
  doNotSpend,
];

/**
 * In Too Deep's endings: R1 once each investigator still in the game resigned (act 1, the
 * Railroad Station), and no resolution, which goes on to R1 without the vehicles: agenda 4b has
 * recorded "Innsmouth was consumed by the rising tide" in play.
 */
export const inTooDeepResolutions: ScenarioResolutions = {
  none: [victoryXp(), doNotSpend],
  byId: { [IN_TOO_DEEP_RESOLUTIONS.escaped]: escaped },
};
