import {
  byHand,
  record,
  victoryXp,
  type ResolutionStep,
  type ScenarioResolutions,
} from '@arkham/engine';
import { DUNWICH_STORY } from '../the_dunwich_legacy/story';
import { UNDIMENSIONED_AND_UNSEEN_CODES, UNDIMENSIONED_AND_UNSEEN_RESOLUTIONS } from './cards';

const codes = UNDIMENSIONED_AND_UNSEEN_CODES;
const story = DUNWICH_STORY;

/** Translation key prefix for the resolutions' by-hand steps. */
const keyPrefix = 'scenario.undimensionedAndUnseen.resolution';

/**
 * "If an investigator's deck contains the Powder of Ibn-Ghazi card, remove it from that
 * investigator's deck": asked only once an investigator earned it (The Survivors), as the game
 * keeps no decks.
 */
const removeThePowder: ResolutionStep = {
  kind: 'when',
  condition: { kind: 'earnedCard', card: codes.powderOfIbnGhazi },
  then: [byHand(`${keyPrefix}.removePowder`)],
};

/** Resolution 1: "record that X brood escaped into the wild", X the Brood in play or set aside. */
const broodEscaped: readonly ResolutionStep[] = [
  {
    kind: 'recordCopies',
    key: story.broodEscapedIntoTheWild,
    card: { code: codes.broodOfYogSothoth },
  },
  removeThePowder,
  victoryXp(),
];

/** Resolution 2: "record that no brood escaped into the wild". */
const broodEnded: readonly ResolutionStep[] = [
  record(story.noBroodEscapedIntoTheWild),
  removeThePowder,
  victoryXp(),
];

/**
 * Undimensioned and Unseen's resolutions. Agenda 3 ends the game with R1, act 2 with R2 once no
 * Brood is in play or set aside; no resolution (everyone resigned or defeated) reads R1.
 */
export const undimensionedAndUnseenResolutions: ScenarioResolutions = {
  none: broodEscaped,
  byId: {
    [UNDIMENSIONED_AND_UNSEEN_RESOLUTIONS.broodEscaped]: broodEscaped,
    [UNDIMENSIONED_AND_UNSEEN_RESOLUTIONS.broodEnded]: broodEnded,
  },
};
