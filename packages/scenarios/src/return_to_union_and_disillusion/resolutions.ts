import type { AbilityCondition, ResolutionStep, ScenarioResolutions } from '@arkham/engine';
import { SECRET_NAME_CODES } from '../the_secret_name/cards';
import { CIRCLE_STORY, recorded } from '../the_circle_undone/story';
import { UNION_AND_DISILLUSION_RESOLUTIONS } from '../union_and_disillusion/cards';
import {
  anettePossessed,
  unionAndDisillusionResolutions,
} from '../union_and_disillusion/resolutions';
import { RETURN_TO_UNION_AND_DISILLUSION_RESOLUTIONS } from './cards';

const keyPrefix = 'scenario.returnToUnionAndDisillusion.resolution';

/** R9: the investigators accept Keziah's offer, and the coven wins the campaign. */
const covenWins: readonly ResolutionStep[] = [
  {
    kind: 'record',
    key: CIRCLE_STORY.covenOfKeziahHoldsTheWorldInItsGrasp,
    value: { kind: 'flag', value: true },
  },
  { kind: 'endCampaign', result: 'won' },
];

/**
 * "You may choose this option only if an investigator has the Black Book and Erynn joined the
 * investigators": The Black Book as a card a living investigator earned (The Secret Name's R2).
 */
const mayAcceptKeziahsOffer: AbilityCondition = {
  kind: 'allOf',
  conditions: [
    { kind: 'earnedCard', card: SECRET_NAME_CODES.theBlackBook },
    recorded(CIRCLE_STORY.erynnJoinedTheInvestigators),
  ],
};

/**
 * R4: Keziah offers the investigators power. Those who may accept are asked: accepting leads to
 * R9, escaping with Sanford and the Lodge to R10. For anyone else only R10 is open, so R4 goes on
 * to its steps without asking. R10 is the original R4: Anette Mason is possessed by evil.
 */
const keziahsOffer: readonly ResolutionStep[] = [
  {
    kind: 'when',
    condition: mayAcceptKeziahsOffer,
    then: [
      {
        kind: 'decide',
        questionKey: `${keyPrefix}.keziahsOffer.question`,
        options: [
          { labelKey: `${keyPrefix}.keziahsOffer.accept`, steps: covenWins },
          { labelKey: `${keyPrefix}.keziahsOffer.escape`, steps: anettePossessed },
        ],
      },
    ],
    otherwise: anettePossessed,
  },
];

/**
 * Return to Union and Disillusion's resolutions: Union and Disillusion's, with R4 asking about
 * Keziah's offer, and the two answers as R9 and R10.
 */
export const returnToUnionAndDisillusionResolutions: ScenarioResolutions = {
  ...unionAndDisillusionResolutions,
  byId: {
    ...unionAndDisillusionResolutions.byId,
    [UNION_AND_DISILLUSION_RESOLUTIONS.brokenRite]: keziahsOffer,
    [RETURN_TO_UNION_AND_DISILLUSION_RESOLUTIONS.keziahsOffer]: covenWins,
    [RETURN_TO_UNION_AND_DISILLUSION_RESOLUTIONS.escapeWithSanford]: anettePossessed,
  },
};
