import {
  scenarioId,
  type ScenarioDefinition,
  type SetupStep,
  type WhenStep,
  logSays,
} from '@arkham/engine';
import { returnToSetup } from '../return_to';
import { RETURN_TO_THE_CIRCLE_UNDONE_SET_SWAPS } from '../return_to_the_circle_undone/encounter_sets';
import { CIRCLE_STORY } from '../the_circle_undone/story';
import { UNION_AND_DISILLUSION_CODES } from '../union_and_disillusion/cards';
import { chooseActs, unionAndDisillusion, useActs } from '../union_and_disillusion/scenario';
import {
  RETURN_TO_UNION_AND_DISILLUSION_CODES,
  RETURN_TO_UNION_AND_DISILLUSION_SET,
} from './cards';
import { returnToUnionAndDisillusionResolutions } from './resolutions';

const codes = RETURN_TO_UNION_AND_DISILLUSION_CODES;

/**
 * The guide's choice of acts 3 and 4 with the scenario card's bullet "above all the others": if
 * the investigators sided with the Lodge and Erynn joined the investigators, the new act 3 (v. V)
 * and The Binding Rite. Otherwise the original choice, read as before. Setup has no "and"
 * (`SetupCondition`), so the bullet nests a `when` inside the original's first one, the Lodge.
 */
const chooseActsWithErynn: WhenStep = {
  ...chooseActs,
  then: [
    {
      kind: 'when',
      condition: logSays(CIRCLE_STORY.erynnJoinedTheInvestigators),
      then: useActs(codes.beyondTheMistFive, UNION_AND_DISILLUSION_CODES.theBindingRite),
      otherwise: chooseActs.then,
    },
  ],
};

/** One of Union and Disillusion's setup steps as the Return to scenario card changes it. */
function returnToStep(step: SetupStep): SetupStep[] {
  switch (step.kind) {
    case 'buildEncounterDeck':
      return [step, { kind: 'nextToDeck', code: codes.scenarioCard, deck: 'agenda' }];
    default:
      return [step];
  }
}

/**
 * Return to Union and Disillusion (Return to The Circle Undone, 2021): Union and Disillusion with
 * the Return to box's exceptions, as its scenario card lists them. Investigators who sided with
 * the Lodge and whom Erynn joined play the new act 3 (v. V) and The Binding Rite; the new sets
 * replace Inexorable Fate, the Realm of Death, Ancient Evils and Chilling Cold; R4 lets the
 * investigators accept Keziah's offer (R9) or escape with Sanford (R10). The scenario card waits
 * next to the agenda deck as the reminder of its rule for The Watcher's Grasp. Chaos bag,
 * reference card, agendas and the other acts are Union and Disillusion's.
 */
export const returnToUnionAndDisillusion: ScenarioDefinition = {
  ...unionAndDisillusion,
  id: scenarioId('return-to-union-and-disillusion'),
  setup: returnToSetup(
    unionAndDisillusion.setup.map((step) => (step === chooseActs ? chooseActsWithErynn : step)),
    {
      setSwaps: RETURN_TO_THE_CIRCLE_UNDONE_SET_SWAPS,
      // The return set adds its two Brazier Enchantments; its other cards are no deck cards.
      addedSets: [RETURN_TO_UNION_AND_DISILLUSION_SET],
      change: returnToStep,
    },
  ),
  resolutions: returnToUnionAndDisillusionResolutions,
};
