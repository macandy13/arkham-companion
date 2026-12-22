import { campaignDefinitionId, type CampaignDefinition } from '@arkham/engine';
import { riverOfBlood } from '../river_of_blood/scenario';
import { BLOOD_STORY } from './story';

/**
 * Children of Blood, so far its first scenario, River of Blood; New Horizons and Blood Money join
 * as they are entered (MC3). The campaign starts with the bag River of Blood assembles. The
 * prologue's 5 bonus experience on Hard or Expert is a by-hand note in River of Blood's setup until
 * a campaign can open with an interlude (#2061).
 */
export const childrenOfBlood: CampaignDefinition = {
  id: campaignDefinitionId('children-of-blood'),
  scenarios: [riverOfBlood.id],
  chaosBag: riverOfBlood.chaosBag,
  log: {
    notes: [
      BLOOD_STORY.sparedJuliaStern,
      BLOOD_STORY.killedJuliaStern,
      BLOOD_STORY.failedToStopJuliaStern,
    ],
    sheets: [],
  },
};
