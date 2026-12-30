import {
  byHand,
  logSays,
  record,
  victoryXp,
  type ResolutionStep,
  type ScenarioResolutions,
} from '@arkham/engine';
import { DUNWICH_STORY } from '../the_dunwich_legacy/story';
import { LOST_IN_TIME_AND_SPACE_RESOLUTIONS } from './cards';

const story = DUNWICH_STORY;
const resolutions = LOST_IN_TIME_AND_SPACE_RESOLUTIONS;

/**
 * The campaign's epilogue, read after a won campaign only (losing it skips the epilogue): Epilogue
 * 1 when the investigators calmed the townsfolk in Undimensioned and Unseen, else Epilogue 2. Its
 * story is the campaign guide's, so the players read it there.
 */
const epilogue: ResolutionStep = {
  kind: 'when',
  condition: logSays(story.calmedTheTownsfolk),
  then: [byHand('story.theDunwichLegacy.epilogueOne')],
  otherwise: [byHand('story.theDunwichLegacy.epilogueTwo')],
};

/** "The investigators win the campaign", then the epilogue. */
const won: readonly ResolutionStep[] = [epilogue, { kind: 'endCampaign', result: 'won' }];

/** Resolution 2: "The investigators win the campaign… and are never seen or heard from again." */
const lostForever: readonly ResolutionStep[] = won;

/**
 * Resolution 4: "Yog-Sothoth tore apart the barriers between worlds, and became one with all
 * reality"; each surviving investigator is driven insane and the investigators lose the campaign.
 */
const becameOneWithReality: readonly ResolutionStep[] = [
  record(story.yogSothothBecameOneWithAllReality),
  { kind: 'markInsane', to: 'each' },
  { kind: 'endCampaign', result: 'lost' },
];

/**
 * Lost in Time and Space's resolutions, in the campaign guide's order of steps. As the campaign's
 * last scenario, each one ends the campaign. Without a resolution the act that was current tells:
 * on act 4 the investigators are lost forever (R2), on any earlier act Yog-Sothoth breaks through
 * (R4). Each investigator defeated in the scenario is killed, whatever the resolution.
 */
export const lostInTimeAndSpaceResolutions: ScenarioResolutions = {
  none: [
    { kind: 'markKilled', to: 'defeated' },
    {
      kind: 'when',
      condition: { kind: 'currentStage', deck: 'act', stages: [4] },
      then: lostForever,
      otherwise: becameOneWithReality,
    },
  ],
  byId: {
    [resolutions.closedTheTear]: [
      { kind: 'markKilled', to: 'defeated' },
      record(story.investigatorsClosedTheTear),
      { kind: 'addTrauma', to: 'each', trauma: 'physical', amount: 2 },
      { kind: 'addTrauma', to: 'each', trauma: 'mental', amount: 2 },
      victoryXp(5),
      ...won,
    ],
    [resolutions.lostForever]: [{ kind: 'markKilled', to: 'defeated' }, ...lostForever],
    [resolutions.yogSothothFled]: [
      { kind: 'markKilled', to: 'defeated' },
      record(story.yogSothothFled),
      { kind: 'markKilled', to: 'each' },
      ...won,
    ],
    [resolutions.yogSothothBecameOneWithReality]: [
      { kind: 'markKilled', to: 'defeated' },
      ...becameOneWithReality,
    ],
  },
};
