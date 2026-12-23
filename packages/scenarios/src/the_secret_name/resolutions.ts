import { atStage, type ResolutionStep, type ScenarioResolutions } from '@arkham/engine';
import { CIRCLE_STORY } from '../the_circle_undone/story';
import { SECRET_NAME_CODES, SECRET_NAME_RESOLUTIONS } from './cards';

/** Translation key prefix for the steps the players do by hand. */
const byHandKeyPrefix = 'scenario.theSecretName.resolution';

/** The mementos' names as the campaign log lists them under "Mementos Discovered". */
const MEMENTOS = {
  gilmansJournal: "Gilman's Journal",
  keziahsFormulae: "Keziah's Formulae",
  wornCrucifix: 'Worn Crucifix',
} as const;

const mementos = (...names: readonly string[]): ResolutionStep => ({
  kind: 'addToList',
  key: CIRCLE_STORY.mementosDiscovered,
  names,
});
const upgradeDecks: ResolutionStep = { kind: 'byHand', textKey: `${byHandKeyPrefix}.upgradeDecks` };

/**
 * "Any one investigator may choose to add The Black Book to their deck … add 1 skull token":
 * offered as the pick of who earns it and the token, which the players take out of the list if
 * nobody wants the book; the by-hand line says so.
 */
const theBlackBook: readonly ResolutionStep[] = [
  { kind: 'byHand', textKey: `${byHandKeyPrefix}.theBlackBook` },
  { kind: 'earnCard', to: 'each', choose: true, card: SECRET_NAME_CODES.theBlackBook },
  { kind: 'addChaosToken', token: 'skull' },
];

/**
 * R1: the investigators woke on the lawn outside the Witch House. The mementos depend on how far
 * they got (act 2: Gilman's Journal, act 3: Keziah's Formulae too), and only then may they keep
 * The Black Book. Whether Brown Jenkin or Nahab was defeated at least once the game doesn't
 * keep, so their bonus experience is a by-hand line.
 */
const wokeOutside: readonly ResolutionStep[] = [
  { kind: 'awardXp', to: 'each', amount: 0, victoryDisplay: true },
  { kind: 'byHand', textKey: `${byHandKeyPrefix}.familiarAndWitch` },
  {
    kind: 'when',
    condition: atStage('act', [2]),
    then: [mementos(MEMENTOS.gilmansJournal), ...theBlackBook],
  },
  {
    kind: 'when',
    condition: atStage('act', [3]),
    then: [mementos(MEMENTOS.gilmansJournal, MEMENTOS.keziahsFormulae), ...theBlackBook],
  },
  upgradeDecks,
];

/** R2: the ritual stopped, 2 bonus experience, all three mementos and The Black Book offered. */
const stoppedTheRitual: readonly ResolutionStep[] = [
  { kind: 'awardXp', to: 'each', amount: 2, victoryDisplay: true },
  mementos(MEMENTOS.gilmansJournal, MEMENTOS.keziahsFormulae, MEMENTOS.wornCrucifix),
  ...theBlackBook,
  upgradeDecks,
];

/**
 * The Secret Name's resolutions in the campaign guide's order of steps. Agenda 4 advancing and
 * the game ending without a resolution (each investigator resigned or was defeated) both read R1.
 */
export const secretNameResolutions: ScenarioResolutions = {
  byId: {
    [SECRET_NAME_RESOLUTIONS.wokeOutside]: wokeOutside,
    [SECRET_NAME_RESOLUTIONS.stoppedTheRitual]: stoppedTheRitual,
  },
  none: wokeOutside,
};
