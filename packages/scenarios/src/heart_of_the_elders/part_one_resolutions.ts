import {
  eachInPlay,
  eachInZone,
  outOfGame,
  victoryDisplay,
  type ResolutionStep,
  type ScenarioResolutions,
  type StoryValue,
} from '@arkham/engine';
import { FORGOTTEN_AGE_STORY } from '../the_forgotten_age/story';
import {
  HEART_OF_THE_ELDERS_CODES,
  HEART_OF_THE_ELDERS_RESOLUTIONS,
  heartOfTheEldersCardDefs,
} from './cards';

const story = FORGOTTEN_AGE_STORY;
const codes = HEART_OF_THE_ELDERS_CODES;
const yes: StoryValue = { kind: 'flag', value: true };

/** Translation key prefix for the steps the players do by hand. */
const byHandKeyPrefix = 'scenario.heartOfTheEldersPartOne.resolution';

/** "Did any investigator gain the Poisoned weakness?": by hand, as the app keeps no decks. */
const poisoned: ResolutionStep = { kind: 'byHand', textKey: `${byHandKeyPrefix}.poisoned` };

/**
 * "Record that X paths are known to you. X is the number of pillar tokens on the Mouth of
 * K'n-yan", one rung per count, as a resolution reads a count only by comparing. The guide records
 * only when there are more tokens than the game began with; the tokens never go, so recording
 * them anyway writes the same count. Six tokens advance act 2, so a game without a resolution has
 * five at most.
 */
const recordPathsKnown: readonly ResolutionStep[] = [0, 1, 2, 3, 4, 5].map((count) => ({
  kind: 'when',
  condition: {
    kind: 'countOf',
    of: eachInPlay({
      code: codes.mouthOfKnYan,
      holding: { token: 'resource', min: count, max: count },
    }),
    min: 1,
  },
  then: [{ kind: 'record', key: story.pathsKnown, value: { kind: 'count', value: count } }],
}));

/**
 * One entry for each copy of a card worth vengeance that is in the victory display, so a second
 * Basilisk is named twice.
 */
const vengeanceInVictoryDisplay = heartOfTheEldersCardDefs
  .filter((card) => card.vengeance !== undefined)
  .flatMap((card) =>
    Array.from({ length: card.quantity ?? 1 }, (_, copy) => ({
      code: card.code,
      when: {
        kind: 'countOf',
        of: eachInZone(victoryDisplay, { code: card.code }),
        min: copy + 1,
      } as const,
    })),
  );

/**
 * Resolution 1, into K'n-yan: "the jungle watches" with the names of the cards worth vengeance in
 * the victory display (instead of tally marks under Yig's Fury), the victory points as
 * experience, Poisoned weaknesses, and no deck changes before Part 2 (by hand). A game skipped with
 * 6 paths known never reads these steps: its victory display is empty, so the jungle watches would
 * name no card (`SIX_PATHS_KNOWN`).
 */
const enteredKnYan: readonly ResolutionStep[] = [
  { kind: 'recordNames', key: story.theJungleWatches, names: vengeanceInVictoryDisplay },
  { kind: 'awardXp', to: 'each', amount: 0, victoryDisplay: true },
  poisoned,
  { kind: 'byHand', textKey: `${byHandKeyPrefix}.noDeckChanges` },
];

/**
 * No resolution: the paths known, whether act 2 was reached (for the replay's setup), Poisoned
 * weaknesses, then a replay that keeps only the defeats' trauma.
 */
const replay: readonly ResolutionStep[] = [
  ...recordPathsKnown,
  {
    kind: 'when',
    condition: {
      kind: 'countOf',
      of: eachInZone(outOfGame, { code: codes.searchForThePattern }),
      min: 1,
    },
    then: [{ kind: 'record', key: story.reachedOpeningTheMaw, value: yes }],
  },
  poisoned,
  { kind: 'replay', keep: 'trauma' },
];

/** Heart of the Elders, Part 1's resolutions: R1 from act 2, and with no resolution a replay. */
export const heartOfTheEldersPartOneResolutions: ScenarioResolutions = {
  none: replay,
  byId: { [HEART_OF_THE_ELDERS_RESOLUTIONS.enteredKnYan]: enteredKnYan },
};
