import { describe, expect, it } from 'vitest';
import { campaign, type LogSection } from '@arkham/engine';
import { logEntry } from './writeInLog';

const relicFound = campaign.handWrittenRecord('Leo found the relic');
const notes: LogSection = { kind: 'notes' };
const cultistsWhoGotAway: LogSection = { kind: 'nameList', record: 'cultistsWhoGotAway' };
const heretics: LogSection = { kind: 'tally', record: 'hereticsUnleashed' };

describe('logEntry', () => {
  /** A campaign log holding "Leo found the relic", Ruth Turner as got away and 1 heretic. */
  const log = {
    ...campaign.createEmptyLog(),
    story: {
      [relicFound]: { kind: 'flag', value: true },
      cultistsWhoGotAway: { kind: 'list', entries: ['Ruth Turner'] },
      hereticsUnleashed: { kind: 'count', value: 1 },
    },
  } satisfies ReturnType<typeof campaign.createEmptyLog>;

  it.each([
    {
      what: 'a line of the notes',
      section: notes,
      words: 'The investigators found the map',
      entry: {
        type: 'RecordCampaignStory',
        key: campaign.handWrittenRecord('The investigators found the map'),
        value: { kind: 'flag', value: true },
      },
    },
    {
      what: 'a name on Cultists Who Got Away',
      section: cultistsWhoGotAway,
      words: 'Herman Collins',
      entry: {
        type: 'RecordCampaignStory',
        key: 'cultistsWhoGotAway',
        value: { kind: 'list', entries: ['Ruth Turner', 'Herman Collins'] },
      },
    },
    {
      what: 'a mark on Heretics Unleashed',
      section: heretics,
      words: '',
      entry: {
        type: 'RecordCampaignStory',
        key: 'hereticsUnleashed',
        value: { kind: 'count', value: 2 },
      },
    },
    {
      what: 'nothing for a line held already',
      section: notes,
      words: 'Leo found the relic',
      entry: undefined,
    },
    { what: 'nothing for blank words', section: notes, words: '  ', entry: undefined },
  ])('writes $what in a campaign game', ({ section, words, entry }) => {
    expect(logEntry(log, words, section)).toEqual(entry);
  });

  it.each([
    { words: 'Leo found the relic', entry: { type: 'WriteNote', text: 'Leo found the relic' } },
    { words: '  ', entry: undefined },
  ])('writes "$words" in a standalone game as a note', ({ words, entry }) => {
    expect(logEntry(undefined, words, notes)).toEqual(entry);
  });
});
