import {
  byHand,
  eachInZone,
  record,
  victoryDisplay,
  victoryXp,
  type ResolutionStep,
  type ScenarioResolutions,
} from '@arkham/engine';
import { INNSMOUTH_STORY } from '../the_innsmouth_conspiracy/story';
import { DEVIL_REEF_CODES, DEVIL_REEF_RESOLUTIONS } from './cards';

const story = INNSMOUTH_STORY;

/** Translation key prefix of the steps the players do by hand. */
const keyPrefix = 'scenario.devilReef.resolution';

/**
 * "Find the Terror of Devil Reef": dead once it is in the victory display, which only v. I can
 * reach; still alive while it is agenda 1a or in play.
 */
const terrorsFate: ResolutionStep = {
  kind: 'when',
  condition: {
    kind: 'countOf',
    of: eachInZone(victoryDisplay, { code: DEVIL_REEF_CODES.theTerrorOne }),
    min: 1,
  },
  then: [record(story.theTerrorOfDevilReefIsDead)],
  otherwise: [record(story.theTerrorOfDevilReefIsStillAlive)],
};

/**
 * Resolution 1: "Each investigator earns experience equal to the Victory X value of each card in
 * the victory display … but do not spend any of it yet", the Terror's fate, and "Do not move the
 * purple, black, or white keys from their current position just yet": Beneath the Waves asks
 * where each of them is. Agenda 2b has recorded "the tide has grown stronger" in play.
 */
const backToTheHarbour: readonly ResolutionStep[] = [
  victoryXp(),
  byHand(`${keyPrefix}.doNotSpend`),
  terrorsFate,
  byHand(`${keyPrefix}.keepTheKeys`),
];

/** Devil Reef's endings: R1, and no resolution, which goes on to R1. */
export const devilReefResolutions: ScenarioResolutions = {
  none: backToTheHarbour,
  byId: { [DEVIL_REEF_RESOLUTIONS.backToTheHarbour]: backToTheHarbour },
};
