import { campaignDefinitionId, type CampaignDefinition } from '@arkham/engine';
import { bloodMoney } from '../blood_money/scenario';
import { newHorizons } from '../new_horizons/scenario';
import { riverOfBlood } from '../river_of_blood/scenario';
import { friendsInLowPlaces } from './friends_in_low_places';
import { BLOOD_STORY } from './story';

/**
 * Children of Blood: River of Blood, New Horizons, the interlude Friends in Low Places and Blood
 * Money, whose resolutions end the campaign and name its epilogue. The campaign starts with the
 * bag River of Blood assembles. The prologue's 5 bonus experience on Hard or Expert is a by-hand
 * note in River of Blood's setup until a campaign can open with an interlude (#2061).
 */
export const childrenOfBlood: CampaignDefinition = {
  id: campaignDefinitionId('children-of-blood'),
  scenarios: [riverOfBlood.id, newHorizons.id, bloodMoney.id],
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
      BLOOD_STORY.stoppedTheChildrenOfBlood,
      BLOOD_STORY.failedToStopTheChildrenOfBlood,
    ],
    sheets: [],
  },
};
