import { campaignDefinitionId, type CampaignDefinition } from '@arkham/engine';
import { disappearanceAtTheTwilightEstate } from '../disappearance_at_the_twilight_estate/scenario';

/**
 * The Circle Undone, so far only its prologue, Disappearance at the Twilight Estate; the next
 * scenarios join as they are entered (MC8). The campaign bag is the one its guide lists, which the
 * prologue plays with too. The log keeps no records of its own yet: the prologue's evidence and the
 * missing persons' fates are written by hand (`twilightEstateResolutions`).
 */
export const theCircleUndone: CampaignDefinition = {
  id: campaignDefinitionId('the-circle-undone'),
  scenarios: [disappearanceAtTheTwilightEstate.id],
  chaosBag: disappearanceAtTheTwilightEstate.chaosBag,
  log: { notes: [], sheets: [] },
};
