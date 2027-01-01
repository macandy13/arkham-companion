import { storyRecordProblem } from './campaign/campaign_invariants';
import { unique } from '@arkham/util';
import {
  handWrittenText,
  sameStoryValue,
  type CampaignInvestigator,
  type StoryValue,
} from './campaign/campaign_log';
import type {
  AskedByCard,
  CrossOffSupply,
  RecordCampaignStory,
  RecordSupply,
  SufferTrauma,
  WriteNote,
} from './commands';
import type {
  CampaignStoryRecorded,
  NoteWritten,
  SupplyCrossedOff,
  SupplyRecorded,
  TraumaSuffered,
} from './events';
import { CommandRejected } from './rejection';
import type { InvestigatorId } from './ids';
import type { GameState } from './state';

/**
 * `RecordCampaignStory`: checked as the campaign log checks a `RecordStory`
 * (`storyRecordProblem`), so the resolution that writes it later is not refused; a hand-written
 * record needs words (`handWrittenRecord`). With `adds`, a list's names join those it holds. Asked by a card, it records nothing in a standalone
 * game or when the log holds the value already, instead of refusing the card's other effects.
 */
export function handleRecordCampaignStory(
  state: GameState,
  cmd: RecordCampaignStory & AskedByCard,
): CampaignStoryRecorded[] {
  const { key } = cmd;
  // A card's record (a flashback) has no log to go into in a standalone game, and one read again
  // changes nothing: either way the card's other effects still resolve.
  const byCard = cmd.source !== undefined;
  if (state.campaign === undefined) {
    if (byCard) return [];
    throw new CommandRejected({ code: 'noCampaign' });
  }
  const value = cmd.adds ? withListEntriesAdded(state.campaign.story[key], cmd.value) : cmd.value;
  const text = handWrittenText(key);
  // A line or tally with no words, or with spaces around them, could never be typed again to match.
  const blank = text !== undefined && (text === '' || text !== text.trim());
  if (blank || storyRecordProblem(state.campaign, key, value) !== undefined) {
    throw new CommandRejected({ code: 'invalidStoryRecord', key });
  }
  if (sameStoryValue(state.campaign.story[key], value)) {
    if (byCard) return [];
    throw new CommandRejected({ code: 'changesNothing', command: cmd.type });
  }
  return [{ type: 'CampaignStoryRecorded', key, value }];
}

/**
 * The list `held` with the names of `added` joined, each once, in the order written; `added` as it
 * is when either is no list (the record's own check then refuses a list over another kind).
 */
function withListEntriesAdded(held: StoryValue | undefined, added: StoryValue): StoryValue {
  if (added.kind !== 'list') return added;
  const entries = held?.kind === 'list' ? held.entries : [];
  return { kind: 'list', entries: unique([...entries, ...added.entries]) };
}

/** `RecordSupply`: one more of the supply for an investigator the game's campaign log lists. */
export function handleRecordSupply(
  state: GameState,
  { investigatorId, supply }: RecordSupply,
): SupplyRecorded[] {
  return teamMemberOf(state, investigatorId) === undefined
    ? []
    : [{ type: 'SupplyRecorded', investigatorId, supply }];
}

/** `CrossOffSupply`: one fewer of the supply for an investigator who carries it by the game's log. */
export function handleCrossOffSupply(
  state: GameState,
  { investigatorId, supply }: CrossOffSupply,
): SupplyCrossedOff[] {
  const carried = teamMemberOf(state, investigatorId)?.supplies?.[supply] ?? 0;
  return carried > 0 ? [{ type: 'SupplyCrossedOff', investigatorId, supply }] : [];
}

/** `SufferTrauma`: 1 trauma for an investigator the game's campaign log lists. */
export function handleSufferTrauma(
  state: GameState,
  { investigatorId, trauma }: SufferTrauma,
): TraumaSuffered[] {
  return teamMemberOf(state, investigatorId) === undefined
    ? []
    : [{ type: 'TraumaSuffered', investigatorId, trauma }];
}

/** The team member the game's campaign log lists for the investigator, none in a standalone game. */
function teamMemberOf(
  { campaign, investigators }: GameState,
  investigatorId: InvestigatorId,
): CampaignInvestigator | undefined {
  const code = investigators.find(({ id }) => id === investigatorId)?.code;
  return campaign?.investigators.find((member) => member.code === code);
}

/** `WriteNote`: the players' words, trimmed; a blank note is refused, as it would show nothing. */
export function handleWriteNote(cmd: WriteNote): NoteWritten[] {
  const text = cmd.text.trim();
  if (text === '') throw new CommandRejected({ code: 'blankNote' });
  return [{ type: 'NoteWritten', text }];
}
