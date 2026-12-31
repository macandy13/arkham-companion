import {
  byHand,
  no,
  record,
  victoryXp,
  type ResolutionStep,
  type ScenarioResolutions,
} from '@arkham/engine';
import { FORGOTTEN_AGE_STORY } from '../the_forgotten_age/story';
import { UNTAMED_WILDS_CODES, UNTAMED_WILDS_RESOLUTIONS } from './cards';

const story = FORGOTTEN_AGE_STORY;
const codes = UNTAMED_WILDS_CODES;

/** Translation key prefix for the steps the players do by hand. */
const byHandKeyPrefix = 'scenario.theUntamedWilds.resolution';

/** "Ichtaca is leading the way" (act 2's reverse side added its cultist token in play). */
const ichtacaLeadsTheWay: readonly ResolutionStep[] = [
  record(story.earnedIchtacasTrust),
  record(story.alejandroFollowedIntoTheRuins, no),
];

/**
 * "Alejandro followed the investigators into the ruins. Any one investigator may choose to add
 * Alejandro Vela to their deck."
 */
const alejandroFollows: readonly ResolutionStep[] = [
  record(story.alejandroFollowedIntoTheRuins),
  { kind: 'earnCard', to: 'each', card: codes.alejandroVela, choose: true },
];

/** "You fought with Ichtaca" (act 2's reverse side added its tablet token in play). */
const ichtacaWasFought: readonly ResolutionStep[] = [
  record(story.ichtacaIsWary),
  ...alejandroFollows,
];

/**
 * What every resolution ends with: the vengeance in the victory display raises Yig's Fury,
 * everyone earns its victory points, and each investigator who had a Poisoned weakness in their
 * threat area at the end, or as they left the game, adds it to their deck (by hand: the app keeps
 * no decks).
 */
const endOfScenario: readonly ResolutionStep[] = [
  { kind: 'addVengeance', key: story.yigsFury },
  victoryXp(),
  byHand(`${byHandKeyPrefix}.poisoned`),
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
    record(story.waitedForAdditionalSupplies),
    {
      kind: 'when',
      condition: { kind: 'currentStage', deck: 'act', stages: [1, 2] },
      then: [record(story.ichtacaObservedYourProgress), ...alejandroFollows],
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
      record(story.clearedAPathToTheRuins),
      ...ichtacaLeadsTheWay,
      ...endOfScenario,
    ],
    [UNTAMED_WILDS_RESOLUTIONS.foughtIchtaca]: [
      record(story.clearedAPathToTheRuins),
      ...ichtacaWasFought,
      ...endOfScenario,
    ],
  },
};
