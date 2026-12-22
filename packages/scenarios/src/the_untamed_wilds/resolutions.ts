import type { ResolutionStep, ScenarioResolutions, StoryValue } from '@arkham/engine';
import { FORGOTTEN_AGE_STORY } from '../the_forgotten_age/story';
import { UNTAMED_WILDS_CODES, UNTAMED_WILDS_RESOLUTIONS } from './cards';

const story = FORGOTTEN_AGE_STORY;
const codes = UNTAMED_WILDS_CODES;
const yes: StoryValue = { kind: 'flag', value: true };
const no: StoryValue = { kind: 'flag', value: false };

/** Translation key prefix for the steps the players do by hand. */
const byHandKeyPrefix = 'scenario.theUntamedWilds.resolution';

/** "Ichtaca is leading the way" (act 2's reverse side added its cultist token in play). */
const ichtacaLeadsTheWay: readonly ResolutionStep[] = [
  { kind: 'record', key: story.earnedIchtacasTrust, value: yes },
  { kind: 'record', key: story.alejandroFollowedIntoTheRuins, value: no },
];

/**
 * "Alejandro followed the investigators into the ruins. Any one investigator may choose to add
 * Alejandro Vela to their deck."
 */
const alejandroFollows: readonly ResolutionStep[] = [
  { kind: 'record', key: story.alejandroFollowedIntoTheRuins, value: yes },
  { kind: 'earnCard', to: 'each', card: codes.alejandroVela, choose: true },
];

/** "You fought with Ichtaca" (act 2's reverse side added its tablet token in play). */
const ichtacaWasFought: readonly ResolutionStep[] = [
  { kind: 'record', key: story.ichtacaIsWary, value: yes },
  ...alejandroFollows,
];

/**
 * What every resolution ends with: the vengeance in the victory display raises Yig's Fury,
 * everyone earns its victory points, and each investigator with a Poisoned weakness in play adds
 * it to their deck (by hand: the app keeps no decks).
 */
const endOfScenario: readonly ResolutionStep[] = [
  { kind: 'addVengeance', key: story.yigsFury },
  { kind: 'awardXp', to: 'each', amount: 0, victoryDisplay: true },
  { kind: 'byHand', textKey: `${byHandKeyPrefix}.poisoned` },
];

/**
 * The Untamed Wilds' resolutions, in the campaign guide's order of steps. Without a resolution
 * the act that was current tells what happened with Ichtaca: act 1 or 2 (she only watched), The
 * Guarded Ruins (the investigators fought her) or Search for the Ruins (she leads the way). No
 * resolution adds act 2's chaos token: its reverse side adds it "for the remainder of the
 * campaign" while the game is played, a change the resolution then writes to the log with the
 * others made in play (`GameState.chaosBagChanges`), so adding it here would put it in twice.
 */
export const untamedWildsResolutions: ScenarioResolutions = {
  none: [
    { kind: 'record', key: story.waitedForAdditionalSupplies, value: yes },
    {
      kind: 'when',
      condition: { kind: 'currentStage', deck: 'act', stages: [1, 2] },
      then: [
        { kind: 'record', key: story.ichtacaObservedYourProgress, value: yes },
        ...alejandroFollows,
      ],
    },
    {
      kind: 'when',
      condition: { kind: 'currentCard', deck: 'act', codes: [codes.theGuardedRuins] },
      then: ichtacaWasFought,
    },
    {
      kind: 'when',
      condition: { kind: 'currentCard', deck: 'act', codes: [codes.searchForTheRuins] },
      then: ichtacaLeadsTheWay,
    },
    ...endOfScenario,
  ],
  byId: {
    [UNTAMED_WILDS_RESOLUTIONS.ledByIchtaca]: [
      { kind: 'record', key: story.clearedAPathToTheRuins, value: yes },
      ...ichtacaLeadsTheWay,
      ...endOfScenario,
    ],
    [UNTAMED_WILDS_RESOLUTIONS.foughtIchtaca]: [
      { kind: 'record', key: story.clearedAPathToTheRuins, value: yes },
      ...ichtacaWasFought,
      ...endOfScenario,
    ],
  },
};
