import {
  campaign,
  type BoardView,
  type CampaignLog,
  type LogSection,
  type RecordCampaignStory,
  type StoryValue,
  type WriteNote,
  recordStory,
  writeNote,
} from '@arkham/engine';

/**
 * The step that writes the players' line or tally `typed` into the game's campaign log
 * (`RecordCampaignStory`, MH.7e), or undefined when it would change nothing: blank words, or a
 * record already written. A line struck out comes back when typed again; a tally keeps its count.
 * `records` is the game's `BoardView.handWrittenRecords`.
 */
export function storyEntry(
  records: BoardView['handWrittenRecords'],
  typed: string,
  value: StoryValue,
): RecordCampaignStory | undefined {
  if (typed.trim() === '') return undefined;
  const key = campaign.handWrittenRecord(typed);
  const written = records?.find((entry) => entry.key === key)?.value;
  const struck = written?.kind === 'flag' && !written.value;
  return written === undefined || (struck && value.kind === 'flag')
    ? recordStory(key, value)
    : undefined;
}

/**
 * The step that writes the players' entry `typed` from the game log into `section`. A campaign game
 * (`log`, the game's copy of the campaign log) writes it where the campaign log page would
 * (`campaign.sectionEntry`: a line of the notes, a name on a list, a mark on a tally), and the
 * resolution writes it in; a standalone game, which has no campaign log, keeps it as a note in the
 * game log (`WriteNote`). Undefined when it would change nothing.
 */
export function logEntry(
  log: CampaignLog | undefined,
  typed: string,
  section: LogSection,
): RecordCampaignStory | WriteNote | undefined {
  if (log === undefined) return typed.trim() === '' ? undefined : writeNote(typed);
  const entry = campaign.sectionEntry(log, section, typed);
  return entry && recordStory(entry.key, entry.value);
}
