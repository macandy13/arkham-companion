import {
  eachInZone,
  type ResolutionStep,
  type ScenarioResolutions,
  type StoryValue,
} from '@arkham/engine';
import { harbingersFate } from '../the_forgotten_age/harbinger';
import { FORGOTTEN_AGE_STORY } from '../the_forgotten_age/story';
import { THREADS_OF_FATE_CODES, THREADS_OF_FATE_RESOLUTIONS } from '../threads_of_fate/cards';
import {
  actDeckCompleted,
  alejandroThread,
  ichtacaThread,
  relicThread,
} from '../threads_of_fate/resolutions';
import { RETURN_TO_THREADS_OF_FATE_CODES } from './cards';

const story = FORGOTTEN_AGE_STORY;
const codes = RETURN_TO_THREADS_OF_FATE_CODES;
const yes: StoryValue = { kind: 'flag', value: true };

/** Translation key prefix for the steps the players do by hand. */
const byHandKeyPrefix = 'scenario.returnToThreadsOfFate.resolution';

/**
 * The "g/h" deck: act 3h completed records that the investigators recruited the help of another
 * expedition, and any one investigator may include Veda Whitsley; still in play, nothing.
 */
const anotherExpeditionThread: ResolutionStep = {
  kind: 'when',
  condition: actDeckCompleted(codes.discoverTheTruth, codes.impossiblePursuit),
  then: [
    { kind: 'record', key: story.recruitedHelpOfAnotherExpedition, value: yes },
    { kind: 'earnCard', to: 'each', card: codes.vedaWhitsley, choose: true },
  ],
};

/** Every act card completed during the game, of any stage: each left the game as it advanced. */
const completedActs = eachInZone({ kind: 'outOfGame' }, { typeCode: 'act' });

/**
 * Resolution 1, also read when no resolution was reached: each of the four threads' outcomes, the
 * lead investigator's Expedition Journal, the Harbinger of Valusia's damage, the victory display's vengeance as tally marks under Yig's Fury, and
 * experience for the victory display plus 1 for each act completed, of any stage. That act
 * experience may only remove poison, cure trauma or turn into supply points at the Resupply Point,
 * which the players keep apart by hand.
 */
const backAtYourHouse: readonly ResolutionStep[] = [
  relicThread,
  alejandroThread,
  ichtacaThread,
  anotherExpeditionThread,
  { kind: 'earnCard', to: 'lead', card: THREADS_OF_FATE_CODES.expeditionJournal },
  harbingersFate(`${byHandKeyPrefix}.harbinger`),
  { kind: 'addVengeance', key: story.yigsFury },
  { kind: 'awardXp', to: 'each', amount: 0, victoryDisplay: true, perCardIn: completedActs },
  { kind: 'byHand', textKey: `${byHandKeyPrefix}.actExperience` },
];

/** Return to Threads of Fate's resolutions: Resolution 1, whether or not one was reached. */
export const returnToThreadsOfFateResolutions: ScenarioResolutions = {
  none: backAtYourHouse,
  byId: { [THREADS_OF_FATE_RESOLUTIONS.backAtYourHouse]: backAtYourHouse },
};
