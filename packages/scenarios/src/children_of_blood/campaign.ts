import { campaignDefinitionId, type CampaignDefinition } from '@arkham/engine';
import { newHorizons } from '../new_horizons/scenario';
import { riverOfBlood } from '../river_of_blood/scenario';
import { friendsInLowPlaces } from './friends_in_low_places';
import { BLOOD_STORY } from './story';

/**
 * Children of Blood, so far its first two scenarios, River of Blood and New Horizons, and the
 * interlude Friends in Low Places after them; Blood Money joins once it is entered (MC3). The campaign starts with the bag River of Blood assembles. The
 * prologue's 5 bonus experience on Hard or Expert is a by-hand note in River of Blood's setup until
 * a campaign can open with an interlude (#2061).
 */
export const childrenOfBlood: CampaignDefinition = {
  id: campaignDefinitionId('children-of-blood'),
  scenarios: [riverOfBlood.id, newHorizons.id],
  chaosBag: riverOfBlood.chaosBag,
  interludes: [friendsInLowPlaces],
  log: {
    notes: [
      BLOOD_STORY.sparedJuliaStern,
      BLOOD_STORY.killedJuliaStern,
      BLOOD_STORY.failedToStopJuliaStern,
      BLOOD_STORY.didNotCompleteTheirSearch,
      BLOOD_STORY.completedTheirSearch,
      BLOOD_STORY.leftZburamoarteAlive,
      BLOOD_STORY.defeatedZburamoarte,
      BLOOD_STORY.leftToTheCultsMercy,
    ],
    sheets: [],
  },
};
