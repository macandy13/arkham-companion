import { atStage, type ResolutionStep, type ScenarioResolutions } from '@arkham/engine';
import { CIRCLE_STORY } from '../the_circle_undone/story';
import { WITCHING_HOUR_RESOLUTIONS } from './cards';

/** Translation key prefix for the steps the players do by hand. */
const byHandKeyPrefix = 'scenario.theWitchingHour.resolution';

/** The mementos' names as the campaign log lists them under "Mementos Discovered". */
export const MEMENTOS = {
  mesmerizingFlute: 'Mesmerizing Flute',
  ritualComponents: 'Ritual Components',
  scrapOfTornShadow: 'Scrap of Torn Shadow',
  /** Found in Return to The Witching Hour's R5 only. */
  strangeIncantation: 'Strange Incantation',
} as const;

/**
 * Adds the mementos found under "Mementos Discovered", each investigator earning 1 bonus
 * experience for them.
 */
const mementos = (...names: readonly string[]): readonly ResolutionStep[] => [
  { kind: 'addToList', key: CIRCLE_STORY.mementosDiscovered, names },
  { kind: 'awardXp', to: 'each', amount: 1 },
];

const spellBroken: ResolutionStep = {
  kind: 'record',
  key: CIRCLE_STORY.witchesSpellWasBroken,
  value: { kind: 'flag', value: true },
};
/** "The witches' spell was cast." (R3, R4, and Return to The Witching Hour's R5). */
export const spellCast: ResolutionStep = {
  kind: 'record',
  key: CIRCLE_STORY.witchesSpellWasBroken,
  value: { kind: 'flag', value: false },
};
/** Each investigator earns the experience of the victory display. */
export const victoryXp: ResolutionStep = {
  kind: 'awardXp',
  to: 'each',
  amount: 0,
  victoryDisplay: true,
};
/** The deck upgrades every resolution ends with, done at the table. */
export const upgradeDecks: ResolutionStep = {
  kind: 'byHand',
  textKey: `${byHandKeyPrefix}.upgradeDecks`,
};

/**
 * The Witching Hour's resolutions in the campaign guide's order of steps. R1 (Anette Mason
 * defeated) and R2 (the Witches' Circle cleared) break the witches' spell; without a resolution
 * the guide asks which act was in play: R4 on act 4, R3 before it. Both find the flute when the
 * game ended on act 3 or 4, so the two read as one `none` with a single act check.
 */
export const witchingHourResolutions: ScenarioResolutions = {
  byId: {
    [WITCHING_HOUR_RESOLUTIONS.anetteDefeated]: [
      spellBroken,
      ...mementos(MEMENTOS.mesmerizingFlute, MEMENTOS.ritualComponents),
      victoryXp,
      upgradeDecks,
    ],
    [WITCHING_HOUR_RESOLUTIONS.circleBroken]: [
      spellBroken,
      ...mementos(MEMENTOS.mesmerizingFlute, MEMENTOS.scrapOfTornShadow),
      victoryXp,
      upgradeDecks,
    ],
  },
  none: [
    spellCast,
    { kind: 'byHand', textKey: `${byHandKeyPrefix}.nightHowls` },
    {
      kind: 'when',
      condition: atStage('act', [3, 4]),
      then: mementos(MEMENTOS.mesmerizingFlute),
    },
    victoryXp,
    upgradeDecks,
  ],
};
