import {
  campaign,
  type BoardView,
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
 * The step that writes the players' entry `typed` from the game log: a campaign game keeps it as a
 * line of the campaign log (`storyEntry`), which the resolution writes in, while a standalone game,
 * which has no campaign log, keeps it as a note in the game log (`WriteNote`). Undefined when it
 * would change nothing.
 */
export function logEntry(
  board: BoardView,
  typed: string,
): RecordCampaignStory | WriteNote | undefined {
  if (typed.trim() === '') return undefined;
  const records = board.handWrittenRecords;
  return records === undefined
    ? writeNote(typed)
    : storyEntry(records, typed, { kind: 'flag', value: true });
}
