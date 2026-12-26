import { scenarioId, type ScenarioDefinition, type SetupStep } from '@arkham/engine';
import { BLACK_THRONE_CODES } from '../before_the_black_throne/cards';
import { beforeTheBlackThrone } from '../before_the_black_throne/scenario';
import { returnToSetup } from '../return_to';
import { returnToSets } from '../return_to_the_circle_undone/encounter_sets';
import { RETURN_TO_BEFORE_THE_BLACK_THRONE_CODES } from './cards';
import { returnToBeforeTheBlackThroneResolutions } from './resolutions';

const codes = RETURN_TO_BEFORE_THE_BLACK_THRONE_CODES;

/** Translation key prefix of the setup step the players do by hand. */
const setupKeyPrefix = 'scenario.returnToBeforeTheBlackThrone.setup';

/** One of Before the Black Throne's setup steps as the Return to scenario card changes it. */
function returnToStep(step: SetupStep): SetupStep[] {
  switch (step.kind) {
    case 'scenarioDeck':
      // "When building the Cosmos, include the 3 new Cosmos locations."
      return [
        {
          ...step,
          codes: [...step.codes, codes.nightmareBreach, codes.interstellarAbyss, codes.windingGulf],
        },
      ];
    case 'buildEncounterDeck':
      return [{ ...step, sets: returnToSets(step.sets) }];
    case 'moveInvestigators':
      // "When the game begins, the investigators may remove 2 resources from the scenario
      // reference card to have each investigator begin the game with a Nightgaunt Steed"; the
      // reference card's resources are laid by hand too, so the offer is.
      return [step, { kind: 'byHand', textKey: `${setupKeyPrefix}.nightgauntSteeds` }];
    default:
      return [step];
  }
}

/**
 * Return to Before the Black Throne (Return to The Circle Undone, 2021): Before the Black Throne
 * with the Return to box's exceptions, as its scenario card lists them. Act 3 (v. II) replaces the
 * original and adds R6; three new locations join the Cosmos; the Unspeakable Fate and Impending
 * Evils replace Inexorable Fate and Ancient Evils; the players may trade 2 of the reference card's
 * resources for a Nightgaunt Steed each. Chaos bag, agendas, the other acts and the Cosmos's layout
 * are Before the Black Throne's.
 */
export const returnToBeforeTheBlackThrone: ScenarioDefinition = {
  ...beforeTheBlackThrone,
  id: scenarioId('return-to-before-the-black-throne'),
  actDeck: beforeTheBlackThrone.actDeck.map((code) =>
    code === BLACK_THRONE_CODES.whatMustBeDone ? codes.whatMustBeDoneTwo : code,
  ),
  setup: returnToSetup(beforeTheBlackThrone.setup, returnToStep),
  resolutions: returnToBeforeTheBlackThroneResolutions,
};
