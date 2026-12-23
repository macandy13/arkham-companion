import type { ResolutionStep, ScenarioResolutions, StoryValue } from '@arkham/engine';
import { CHILDREN_OF_BLOOD_CODES } from '../children_of_blood/cards';
import { BLOOD_STORY } from '../children_of_blood/story';
import { NEW_HORIZONS_RESOLUTIONS } from './cards';

const yes: StoryValue = { kind: 'flag', value: true };

/** Translation key prefix for the steps the players do by hand. */
const byHandKeyPrefix = 'scenario.newHorizons.resolution';

/** A flag the campaign guide records with "In your Campaign Log, record that …". */
function record(key: string): ResolutionStep {
  return { kind: 'record', key, value: yes };
}

/**
 * "Add 1 [cultist] token to the chaos bag for the remainder of the campaign" (setup): the setup
 * adds it to this game's bag, every ending keeps it in the campaign's.
 */
const keepCultistToken: ResolutionStep = { kind: 'addChaosToken', token: 'cultist' };

const victoryDisplayXp: ResolutionStep = {
  kind: 'awardXp',
  to: 'each',
  amount: 0,
  victoryDisplay: true,
};

/**
 * "The investigators may decide to spend 2 [per_investigator] experience, as a group, to remove 1
 * [blood] token": a choice of the group the proposal can't ask yet.
 */
const spendToRemoveBlood: ResolutionStep = {
  kind: 'byHand',
  textKey: `${byHandKeyPrefix}.spendToRemoveBlood`,
};

/**
 * Resolution 5, which every other one ends with. The story assets go to the investigators only if
 * they found them during play (Loading Dock's forged permits, Manager's Office's sheet of arcane
 * symbols), and The Blood Blight to each investigator who ended with 2 sealed blood tokens, which
 * the log doesn't keep: all by hand. Releasing the sealed tokens changes nothing in the campaign's
 * bag, which still holds them.
 */
const regroupWithReynolds: readonly ResolutionStep[] = [
  { kind: 'byHand', textKey: `${byHandKeyPrefix}.sanguineSong` },
  { kind: 'byHand', textKey: `${byHandKeyPrefix}.forgedPermit` },
  { kind: 'byHand', textKey: `${byHandKeyPrefix}.sealedBlood` },
];

/** New Horizons' resolutions, in the campaign guide's order of steps (pp. 16–17). */
export const newHorizonsResolutions: ScenarioResolutions = {
  none: [
    keepCultistToken,
    { kind: 'addChaosToken', token: 'blood' },
    victoryDisplayXp,
    ...regroupWithReynolds,
  ],
  byId: {
    [NEW_HORIZONS_RESOLUTIONS.searchUnfinished]: [
      keepCultistToken,
      record(BLOOD_STORY.didNotCompleteTheirSearch),
      record(BLOOD_STORY.leftZburamoarteAlive),
      victoryDisplayXp,
      spendToRemoveBlood,
      ...regroupWithReynolds,
    ],
    [NEW_HORIZONS_RESOLUTIONS.leftZburamoarteAlive]: [
      keepCultistToken,
      record(BLOOD_STORY.completedTheirSearch),
      record(BLOOD_STORY.leftZburamoarteAlive),
      victoryDisplayXp,
      spendToRemoveBlood,
      ...regroupWithReynolds,
    ],
    [NEW_HORIZONS_RESOLUTIONS.defeatedZburamoarte]: [
      keepCultistToken,
      record(BLOOD_STORY.completedTheirSearch),
      record(BLOOD_STORY.defeatedZburamoarte),
      { kind: 'removeChaosToken', token: 'blood' },
      victoryDisplayXp,
      ...regroupWithReynolds,
    ],
    [NEW_HORIZONS_RESOLUTIONS.leftToTheCultsMercy]: [
      keepCultistToken,
      record(BLOOD_STORY.leftToTheCultsMercy),
      { kind: 'addChaosToken', token: 'blood' },
      { kind: 'addChaosToken', token: 'blood' },
      // "Each investigator who does not have The Blood Blight weakness becomes its bearer": the
      // proposal gives it to everyone, as the log lacks the copies sealed tokens gave by hand; an
      // investigator who has one already doesn't add a second to their deck.
      { kind: 'earnCard', to: 'each', card: CHILDREN_OF_BLOOD_CODES.theBloodBlight },
      victoryDisplayXp,
      ...regroupWithReynolds,
    ],
  },
};
