import { storyRecordProblem } from './campaign/campaign_invariants';
import { handWrittenText, sameStoryValue } from './campaign/campaign_log';
import type { RecordCampaignStory } from './commands';
import type { CampaignStoryRecorded } from './events';
import { CommandRejected } from './rejection';
import type { GameState } from './state';

/**
 * `RecordCampaignStory`: checked as the campaign log checks a `RecordStory`
 * (`storyRecordProblem`), so the resolution that writes it later is not refused; a hand-written
 * record needs words (`handWrittenRecord`).
 */
export function handleRecordCampaignStory(
  state: GameState,
  cmd: RecordCampaignStory,
): CampaignStoryRecorded[] {
  const { key, value } = cmd;
  if (state.campaign === undefined) throw new CommandRejected({ code: 'noCampaign' });
  const text = handWrittenText(key);
  // A line or tally with no words, or with spaces around them, could never be typed again to match.
  const blank = text !== undefined && (text === '' || text !== text.trim());
  if (blank || storyRecordProblem(state.campaign, key, value) !== undefined) {
    throw new CommandRejected({ code: 'invalidStoryRecord', key });
  }
  if (sameStoryValue(state.campaign.story[key], value)) {
    throw new CommandRejected({ code: 'changesNothing', command: cmd.type });
  }
  return [{ type: 'CampaignStoryRecorded', key, value }];
}
