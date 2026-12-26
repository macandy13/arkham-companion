import { describe, expect, it } from 'vitest';
import { blankLocation, campaign, instanceId, newGame, PlayTable } from '@arkham/engine';
import { logEntry } from './writeInLog';

const hall = instanceId('hall');
const relicFound = campaign.handWrittenRecord('Leo found the relic');

describe('logEntry', () => {
  const standalone = newGame().withLocation(hall, blankLocation('hall'));
  /** The hall in a campaign whose log holds "Leo found the relic" as `relic`, if given. */
  const inCampaign = (relic?: boolean) =>
    standalone.withCampaign({
      ...campaign.createEmptyLog(),
      story: relic === undefined ? {} : { [relicFound]: { kind: 'flag', value: relic } },
    });

  it.each([
    {
      game: 'a standalone game',
      start: standalone,
      entry: { type: 'WriteNote', text: 'Leo found the relic' },
    },
    {
      game: 'a campaign game',
      start: inCampaign(),
      entry: { type: 'RecordCampaignStory', key: relicFound, value: { kind: 'flag', value: true } },
    },
    {
      game: 'a campaign game that struck the line out',
      start: inCampaign(false),
      entry: { type: 'RecordCampaignStory', key: relicFound, value: { kind: 'flag', value: true } },
    },
    {
      game: 'a campaign game that holds the line already',
      start: inCampaign(true),
      entry: undefined,
    },
  ])('writes "Leo found the relic" in $game as $entry.type', ({ start, entry }) => {
    const board = PlayTable.start(start).board;

    expect(logEntry(board, 'Leo found the relic')).toEqual(entry);
  });

  it('writes nothing for blank words', () => {
    expect(logEntry(PlayTable.start(standalone).board, '  ')).toBeUndefined();
  });
});
