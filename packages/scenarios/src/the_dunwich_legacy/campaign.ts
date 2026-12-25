import { campaignDefinitionId, type CampaignDefinition } from '@arkham/engine';
import { extracurricularActivity } from '../extracurricular_activity/scenario';
import { theHouseAlwaysWins } from '../the_house_always_wins/scenario';
import { DUNWICH_STORY } from './story';

const story = DUNWICH_STORY;

/**
 * The Dunwich Legacy, as far as it is imported: Extracurricular Activity and The House Always
 * Wins. The campaign's first two scenarios come in either order, which the campaign start will ask
 * in MC4.7; until then it begins with Extracurricular Activity, so The House Always Wins plays as
 * the second (its act 3 is Fold). Its bag is the campaign guide's, the same in every scenario.
 */
export const theDunwichLegacy: CampaignDefinition = {
  id: campaignDefinitionId('the-dunwich-legacy'),
  scenarios: [extracurricularActivity.id, theHouseAlwaysWins.id],
  chaosBag: extracurricularActivity.chaosBag,
  log: {
    notes: [
      story.warrenRiceKidnapped,
      story.rescuedWarrenRice,
      story.studentsWereRescued,
      story.experimentWasDefeated,
      story.failedToSaveTheStudents,
      story.unconsciousForSeveralHours,
      story.oBannionGangHasABoneToPick,
      story.francisMorganKidnapped,
      story.rescuedFrancisMorgan,
      story.naomiHasTheInvestigatorsBack,
    ],
    // "Sacrificed to Yog-Sothoth" joins as a name list with the scenario that first writes it.
    sheets: [],
  },
};
