import type { ResolutionStep, ScenarioResolutions, StoryValue } from '@arkham/engine';
import { CIRCLE_STORY } from '../the_circle_undone/story';
import { BLACK_THRONE_RESOLUTIONS } from './cards';

/** Translation key prefix of the steps the players do by hand and of R4's question. */
const keyPrefix = 'scenario.beforeTheBlackThrone.resolution';
const yes: StoryValue = { kind: 'flag', value: true };

/** Records `key` as true in the campaign log. */
export const record = (key: string): ResolutionStep => ({ kind: 'record', key, value: yes });
/** "Each investigator may upgrade their deck", done by hand. */
export const upgradeDecks: ResolutionStep = {
  kind: 'byHand',
  textKey: `${keyPrefix}.upgradeDecks`,
};
/** "Each investigator earns experience equal to the Victory X value …" and `bonus` more. */
export const earnXp = (bonus: number): ResolutionStep => ({
  kind: 'awardXp',
  to: 'each',
  amount: bonus,
  victoryDisplay: true,
});
/** Each investigator suffers `amount` trauma of `kind`. */
export const trauma = (kind: 'physical' | 'mental', amount: number): ResolutionStep => ({
  kind: 'addTrauma',
  to: 'each',
  trauma: kind,
  amount,
});

/**
 * Investigator Defeat: "Each investigator who was defeated is driven insane." Every resolution
 * begins with it, as the guide reads that section first for whoever was defeated.
 */
export const defeatedGoInsane: ResolutionStep = { kind: 'markInsane', to: 'defeated' };

/** R1: Azathoth wakes and devours the universe; everyone is killed and the campaign is lost. */
const azathothWakes: readonly ResolutionStep[] = [
  defeatedGoInsane,
  record(CIRCLE_STORY.azathothDevouredTheUniverse),
  { kind: 'markKilled', to: 'each' },
  { kind: 'endCampaign', result: 'lost' },
];

/** R2: the lead investigator plays the pipers' lullaby forever, and the campaign is won. */
const joinThePipers: readonly ResolutionStep[] = [
  defeatedGoInsane,
  record(CIRCLE_STORY.leadInvestigatorJoinedThePipers),
  record(CIRCLE_STORY.azathothSlumbers),
  { kind: 'markInsane', to: 'lead' },
  earnXp(5),
  trauma('mental', 2),
  upgradeDecks,
  { kind: 'endCampaign', result: 'won' },
];

/** R3: the investigators weave a barrier around Azathoth and go home; the campaign is won. */
const weaveTheBarrier: readonly ResolutionStep[] = [
  defeatedGoInsane,
  record(CIRCLE_STORY.azathothSlumbers),
  earnXp(5),
  trauma('physical', 2),
  upgradeDecks,
  { kind: 'endCampaign', result: 'won' },
];

/** R5: the investigators sign the Black Book; the campaign is won at the price of their trauma. */
const signTheBlackBook: readonly ResolutionStep[] = [
  defeatedGoInsane,
  record(CIRCLE_STORY.azathothSlumbers),
  record(CIRCLE_STORY.signedTheBlackBook),
  earnXp(10),
  trauma('physical', 2),
  trauma('mental', 2),
  upgradeDecks,
  { kind: 'endCampaign', result: 'won' },
];

/** R4: the Black Book offers a way out; signing leads to R5, refusing to R1. */
const theBlackBook: readonly ResolutionStep[] = [
  {
    kind: 'decide',
    questionKey: `${keyPrefix}.finalChoice.question`,
    options: [
      { labelKey: `${keyPrefix}.finalChoice.sign`, steps: signTheBlackBook },
      { labelKey: `${keyPrefix}.finalChoice.refuse`, steps: azathothWakes },
    ],
  },
];

/**
 * Before the Black Throne's resolutions: R1 from Azathoth's 10th doom and when no resolution was
 * reached, R2, R3 and R4 from act 3's back (the lead picks among those the log opens), R5 from
 * R4's answer. The investigators win the campaign with R2, R3 and R5 and lose it with R1. The
 * epilogue is read from the book.
 */
export const blackThroneResolutions: ScenarioResolutions = {
  byId: {
    [BLACK_THRONE_RESOLUTIONS.azathothWakes]: azathothWakes,
    [BLACK_THRONE_RESOLUTIONS.joinThePipers]: joinThePipers,
    [BLACK_THRONE_RESOLUTIONS.weaveTheBarrier]: weaveTheBarrier,
    [BLACK_THRONE_RESOLUTIONS.theBlackBook]: theBlackBook,
    [BLACK_THRONE_RESOLUTIONS.signedTheBlackBook]: signTheBlackBook,
  },
  none: azathothWakes,
};
