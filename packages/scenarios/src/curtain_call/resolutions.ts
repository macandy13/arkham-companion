import { record, victoryXp, type ResolutionStep, type ScenarioResolutions } from '@arkham/engine';
import { CARCOSA_STORY } from '../the_path_to_carcosa/story';
import { CURTAIN_CALL_CODES, CURTAIN_CALL_RESOLUTIONS } from './cards';

const story = CARCOSA_STORY;
/** The translation keys of the resolutions' questions. */
const texts = 'scenario.curtainCall.resolution';

/**
 * Every ending's "In your Campaign Log, record the Stranger is on to you. Add The Man in the
 * Pallid Mask weakness to the lead investigator's deck". Handing it to a new bearer when its bearer
 * leaves the campaign is the players', as the app keeps no decks.
 */
const theStrangerIsOnToYou: readonly ResolutionStep[] = [
  record(story.theStrangerIsOnToYou),
  { kind: 'earnCard', to: 'lead', card: CURTAIN_CALL_CODES.theManInThePallidMask },
];

/** R1's and R2's "Under 'Chasing the Stranger,' place two tally marks." */
const twoTallyMarks: ResolutionStep = {
  kind: 'addToCount',
  key: story.chasingTheStranger,
  amount: 2,
};

/**
 * No resolution's "Under 'Chasing the Stranger,' place one tally mark for each time The Man in the
 * Pallid Mask was defeated during this scenario": the players say how often, at most twice (act 2
 * brings him back once).
 */
const tallyTheDefeats: ResolutionStep = {
  kind: 'decide',
  questionKey: `${texts}.timesDefeated.question`,
  options: [0, 1, 2].map((times) => ({
    labelKey: `${texts}.timesDefeated.${times}`,
    steps:
      times === 0 ? [] : [{ kind: 'addToCount', key: story.chasingTheStranger, amount: times }],
  })),
};

/** R1's "Did anyone 'steal from the box office'? Record that the police are suspicious of you." */
const stoleFromTheBoxOffice: ResolutionStep = {
  kind: 'decide',
  questionKey: `${texts}.stoleFromTheBoxOffice.question`,
  options: [
    {
      labelKey: `${texts}.stoleFromTheBoxOffice.yes`,
      steps: [record(story.thePoliceAreSuspiciousOfYou)],
    },
    { labelKey: `${texts}.stoleFromTheBoxOffice.no`, steps: [] },
  ],
};

/**
 * Curtain Call's endings, in the campaign guide's order of steps: R1 (warn the police) marks one
 * Conviction, R2 (not to the police) one Doubt; both tally two for the Stranger, no resolution
 * tallies his defeats. The chaos tokens act 2b added stay in the bag for the campaign as it adds
 * them (`addChaosToken` lasting the campaign), so no resolution asks for them again.
 */
export const curtainCallResolutions: ScenarioResolutions = {
  none: [...theStrangerIsOnToYou, tallyTheDefeats, victoryXp()],
  byId: {
    [CURTAIN_CALL_RESOLUTIONS.warnedThePolice]: [
      record(story.youTriedToWarnThePolice),
      { kind: 'addToCount', key: story.conviction, amount: 1 },
      stoleFromTheBoxOffice,
      ...theStrangerIsOnToYou,
      twoTallyMarks,
      victoryXp(),
    ],
    [CURTAIN_CALL_RESOLUTIONS.notToThePolice]: [
      record(story.youChoseNotToGoToThePolice),
      { kind: 'addToCount', key: story.doubt, amount: 1 },
      ...theStrangerIsOnToYou,
      twoTallyMarks,
      victoryXp(),
    ],
  },
};
