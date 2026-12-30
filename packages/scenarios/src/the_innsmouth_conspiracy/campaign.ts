import { campaignDefinitionId, type CampaignDefinition } from '@arkham/engine';
import { thePitOfDespair } from '../the_pit_of_despair/scenario';
import { INNSMOUTH_STORY } from './story';

/**
 * The Innsmouth Conspiracy, as far as it is imported: The Pit of Despair. Its bag is the campaign
 * guide's, the same in every scenario. The log lists the memories the flashbacks recovered
 * ("Memories Recovered"), which later scenarios count and read by name.
 */
export const theInnsmouthConspiracy: CampaignDefinition = {
  id: campaignDefinitionId('the-innsmouth-conspiracy'),
  scenarios: [thePitOfDespair.id],
  chaosBag: thePitOfDespair.chaosBag,
  interludes: [],
  log: {
    notes: [],
    sheets: [{ kind: 'nameList', record: INNSMOUTH_STORY.memoriesRecovered }],
  },
};
