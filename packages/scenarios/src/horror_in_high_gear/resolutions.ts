import { record, victoryXp, type ResolutionStep, type ScenarioResolutions } from '@arkham/engine';
import { INNSMOUTH_STORY } from '../the_innsmouth_conspiracy/story';
import { HORROR_IN_HIGH_GEAR_RESOLUTIONS } from './cards';

/**
 * No resolution, "Each investigator was defeated" (agenda 2b defeats them with 1 physical
 * trauma): "the investigators reached Falcon Point after sunrise", and experience from the victory
 * display.
 */
const afterSunrise: readonly ResolutionStep[] = [
  record(INNSMOUTH_STORY.reachedFalconPointAfterSunrise),
  victoryXp(),
];

/** Resolution 1: "the investigators reached Falcon Point before sunrise", and the experience. */
const beforeSunrise: readonly ResolutionStep[] = [
  record(INNSMOUTH_STORY.reachedFalconPointBeforeSunrise),
  victoryXp(),
];

/** Horror in High Gear's endings: R1, or no resolution once everyone is defeated. */
export const horrorInHighGearResolutions: ScenarioResolutions = {
  none: afterSunrise,
  byId: { [HORROR_IN_HIGH_GEAR_RESOLUTIONS.safeAtLast]: beforeSunrise },
};
