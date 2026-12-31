import { scenarioId, type ScenarioDefinition, type SetupStep } from '@arkham/engine';
import { returnToSetup } from '../return_to';
import { RETURN_TO_THE_DUNWICH_LEGACY_SET_SWAPS } from '../return_to_the_dunwich_legacy/encounter_sets';
import { UNDIMENSIONED_AND_UNSEEN_CODES } from '../undimensioned_and_unseen/cards';
import {
  BROOD_BY_SACRIFICED,
  broodBySacrificed,
  undimensionedAndUnseen,
} from '../undimensioned_and_unseen/scenario';
import {
  RETURN_TO_UNDIMENSIONED_AND_UNSEEN_CODES,
  RETURN_TO_UNDIMENSIONED_AND_UNSEEN_SET,
} from './cards';

const codes = RETURN_TO_UNDIMENSIONED_AND_UNSEEN_CODES;

/** The four new versions of Brood of Yog-Sothoth, in printed order. */
const NEW_VERSIONS = [
  codes.chargingBeast,
  codes.swellingDevourer,
  codes.thrashingSpawn,
  codes.amorphousTerror,
];

/**
 * The five versions of Brood of Yog-Sothoth: "Remove 4 copies of Brood of Yog-Sothoth from the
 * original scenario and replace them with the 4 new versions".
 */
const FIVE_VERSIONS = [UNDIMENSIONED_AND_UNSEEN_CODES.broodOfYogSothoth, ...NEW_VERSIONS];

/** One of Undimensioned and Unseen's setup steps as the Return to scenario card changes it. */
function returnToStep(step: SetupStep): SetupStep[] {
  if (step.kind !== 'buildEncounterDeck') return [step];
  // Setup deals every Brood; none goes into the encounter deck.
  return [{ ...step, exclude: [...(step.exclude ?? []), ...NEW_VERSIONS] }];
}

/**
 * Return to Undimensioned and Unseen (Return to The Dunwich Legacy, 2018): Undimensioned and
 * Unseen with the Return to box's exceptions, as its scenario card lists them. Setup deals the
 * Brood from the original and the four new versions, each placed or set-aside copy picked at
 * random, and the scenario's rule that "If a Brood of Yog-Sothoth would be put into play, it is
 * chosen at random from among the set-aside versions" is the original's spawn, which already picks
 * a set-aside Brood at random. Erratic Fear replaces Striking Fear, and the scenario's own set,
 * Imperceptible Creature with it, joins the encounter deck. Chaos bag, reference card, agendas,
 * acts and resolutions are Undimensioned and Unseen's.
 */
export const returnToUndimensionedAndUnseen: ScenarioDefinition = {
  ...undimensionedAndUnseen,
  id: scenarioId('return-to-undimensioned-and-unseen'),
  setup: returnToSetup(
    undimensionedAndUnseen.setup.map((step) =>
      step === BROOD_BY_SACRIFICED ? broodBySacrificed(FIVE_VERSIONS) : step,
    ),
    {
      setSwaps: RETURN_TO_THE_DUNWICH_LEGACY_SET_SWAPS,
      addedSets: [RETURN_TO_UNDIMENSIONED_AND_UNSEEN_SET],
      change: returnToStep,
    },
  ),
};
