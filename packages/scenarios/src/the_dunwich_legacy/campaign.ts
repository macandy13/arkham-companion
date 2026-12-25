import { campaignDefinitionId, type CampaignDefinition } from '@arkham/engine';
import { extracurricularActivity } from '../extracurricular_activity/scenario';
import { DUNWICH_STORY } from './story';

const story = DUNWICH_STORY;

/**
 * The Dunwich Legacy, as far as it is imported: Extracurricular Activity so far. The campaign's
 * first two scenarios come in either order, which the campaign start will ask once The House
 * Always Wins is in (MC4.7); until then the campaign begins with Extracurricular Activity, which
 * plays as the first scenario. Its bag is the campaign guide's, the same in every scenario.
 */
export const theDunwichLegacy: CampaignDefinition = {
  id: campaignDefinitionId('the-dunwich-legacy'),
  scenarios: [extracurricularActivity.id],
  chaosBag: extracurricularActivity.chaosBag,
  log: {
    notes: [
      story.warrenRiceKidnapped,
      story.rescuedWarrenRice,
      story.studentsWereRescued,
      story.experimentWasDefeated,
      story.failedToSaveTheStudents,
      story.unconsciousForSeveralHours,
    ],
    // "Sacrificed to Yog-Sothoth" joins as a name list with the scenario that first writes it.
    sheets: [],
  },
};
