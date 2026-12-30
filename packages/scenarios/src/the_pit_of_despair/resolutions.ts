import { byHand, victoryXp, type ResolutionStep, type ScenarioResolutions } from '@arkham/engine';
import { PIT_OF_DESPAIR_RESOLUTIONS } from './cards';

/**
 * What both endings do: "Each investigator earns experience equal to the Victory X value of each
 * card in the victory display. Record this experience under 'Unspent Experience' in your Campaign
 * Log, but do not spend any of it yet. You will be instructed to spend this experience at a later
 * time." The log keeps it as earned experience; that it waits for The Vanishing of Elina Harper's
 * setup is the players' note (by hand), as the app keeps no decks to upgrade.
 */
const earnButDoNotSpend: readonly ResolutionStep[] = [
  victoryXp(),
  byHand('scenario.thePitOfDespair.resolution.doNotSpend'),
];

/**
 * The Pit of Despair's endings: R1 once each investigator still in the game resigned (act 2, the
 * Sealed Exit), and no resolution when each was defeated (agenda 3 among others). Both earn the
 * victory display's experience, to spend later.
 */
export const pitOfDespairResolutions: ScenarioResolutions = {
  none: earnButDoNotSpend,
  byId: { [PIT_OF_DESPAIR_RESOLUTIONS.escaped]: earnButDoNotSpend },
};
