import type { ResolutionStep, ScenarioResolutions, StoryValue } from '@arkham/engine';
import { DUNWICH_STORY } from '../the_dunwich_legacy/story';
import { MISKATONIC_MUSEUM_CODES, MISKATONIC_MUSEUM_RESOLUTIONS } from './cards';

const story = DUNWICH_STORY;
const yes: StoryValue = { kind: 'flag', value: true };

/** Translation key prefix for the questions the resolutions ask. */
const keyPrefix = 'scenario.theMiskatonicMuseum.resolution';

/**
 * Harold Walsted's and Adam Lynch's "When … leaves play: Remove him from the game and add 1
 * [tablet] token to the chaos bag for the remainder of the campaign." The app doesn't follow the
 * ally's control, so the players answer as the scenario ends. In play they add the token by hand for
 * this scenario only: a campaign-long token added in play is already written to the log as the
 * scenario ends, and this answer would add a second one.
 */
const allyLeftPlay: ResolutionStep = {
  kind: 'decide',
  questionKey: `${keyPrefix}.allyLeftPlay.question`,
  options: [
    {
      labelKey: `${keyPrefix}.allyLeftPlay.yes`,
      steps: [{ kind: 'addChaosToken', token: 'tablet' }],
    },
    { labelKey: `${keyPrefix}.allyLeftPlay.no`, steps: [] },
  ],
};

/** "Each investigator earns experience equal to the Victory X value of each card in the victory display." */
const victoryXp: ResolutionStep = { kind: 'awardXp', to: 'each', amount: 0, victoryDisplay: true };

/** No resolution: everyone resigned or was defeated, without the Necronomicon. */
const failedToRecover: readonly ResolutionStep[] = [
  allyLeftPlay,
  { kind: 'record', key: story.failedToRecoverTheNecronomicon, value: yes },
  victoryXp,
];

/** Resolution 1: the investigators burned the Necronomicon. */
const destroyed: readonly ResolutionStep[] = [
  allyLeftPlay,
  { kind: 'record', key: story.destroyedTheNecronomicon, value: yes },
  victoryXp,
];

/**
 * Resolution 2: they kept the Necronomicon, which any one of them may add to their deck, and gave
 * in to the temptation of power (an elder thing token for the rest of the campaign).
 */
const tookCustody: readonly ResolutionStep[] = [
  allyLeftPlay,
  { kind: 'record', key: story.tookCustodyOfTheNecronomicon, value: yes },
  { kind: 'earnCard', to: 'each', card: MISKATONIC_MUSEUM_CODES.theNecronomicon, choose: true },
  { kind: 'addChaosToken', token: 'elderThing' },
  victoryXp,
];

/**
 * The Miskatonic Museum's resolutions. Act 3's reverse side ends the game with R1 or R2 by the
 * investigators' choice; every other end (agenda 3, everyone resigned) is "no resolution".
 */
export const theMiskatonicMuseumResolutions: ScenarioResolutions = {
  none: failedToRecover,
  byId: {
    [MISKATONIC_MUSEUM_RESOLUTIONS.destroyedTheNecronomicon]: destroyed,
    [MISKATONIC_MUSEUM_RESOLUTIONS.tookTheNecronomicon]: tookCustody,
  },
};
