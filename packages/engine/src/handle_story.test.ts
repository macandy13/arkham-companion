import { describe, expect, it } from 'vitest';
import { blankLocation, campaign, instanceId, newGame, PlayTable } from './index';
import { makeCampaignLog, rejectionFrom } from '../test/utils';

const hall = instanceId('hall');
const doubt = campaign.handWrittenRecord('Doubt');
const keyFound = campaign.handWrittenRecord('The investigators found the key');

describe('RecordCampaignStory', () => {
  const standalone = newGame().withLocation(hall, blankLocation('hall'));
  /** The hall in a campaign whose log holds Doubt 1, written in an earlier scenario. */
  const inCampaign = standalone.withCampaign(
    makeCampaignLog({ story: { [doubt]: { kind: 'count', value: 1 } } }),
  );

  it('writes a line into the game’s copy of the log and notes it for the resolution', () => {
    const table = PlayTable.start(inCampaign);

    table.play({
      type: 'RecordCampaignStory',
      key: keyFound,
      value: { kind: 'flag', value: true },
    });

    expect(table.board.handWrittenRecords).toEqual([
      { key: doubt, text: 'Doubt', value: { kind: 'count', value: 1 } },
      {
        key: keyFound,
        text: 'The investigators found the key',
        value: { kind: 'flag', value: true },
      },
    ]);
    expect(table.state.storyRecordedInGame).toEqual([keyFound]);
  });

  it('notes Doubt once, raised twice from 1 to 3', () => {
    const table = PlayTable.start(inCampaign);

    table.play({ type: 'RecordCampaignStory', key: doubt, value: { kind: 'count', value: 2 } });
    table.play({ type: 'RecordCampaignStory', key: doubt, value: { kind: 'count', value: 3 } });

    expect(table.state.campaign?.story[doubt]).toEqual({ kind: 'count', value: 3 });
    expect(table.state.storyRecordedInGame).toEqual([doubt]);
  });

  it('shows no log in a standalone game and refuses to write one', () => {
    const { context, state } = standalone.start();

    expect(PlayTable.start(standalone).board.handWrittenRecords).toBeUndefined();
    expect(
      rejectionFrom(context, state, {
        type: 'RecordCampaignStory',
        key: doubt,
        value: { kind: 'count', value: 1 },
      }),
    ).toEqual({ code: 'noCampaign' });
  });

  it.each([
    { what: 'Doubt below 0', value: { kind: 'count' as const, value: -1 } },
    { what: 'Doubt as a line, as it is a tally', value: { kind: 'flag' as const, value: true } },
  ])('refuses $what', ({ value }) => {
    const { context, state } = inCampaign.start();

    expect(
      rejectionFrom(context, state, { type: 'RecordCampaignStory', key: doubt, value }),
    ).toEqual({
      code: 'invalidStoryRecord',
      key: doubt,
    });
  });

  it.each([
    { what: 'a line with no words', key: 'byHand:' },
    { what: 'a line with spaces around its words', key: 'byHand: Lita joined us ' },
  ])('refuses $what', ({ key }) => {
    const { context, state } = inCampaign.start();

    expect(
      rejectionFrom(context, state, {
        type: 'RecordCampaignStory',
        key,
        value: { kind: 'flag', value: true },
      }),
    ).toEqual({ code: 'invalidStoryRecord', key });
  });

  it('refuses writing Doubt 1 again', () => {
    const { context, state } = inCampaign.start();

    expect(
      rejectionFrom(context, state, {
        type: 'RecordCampaignStory',
        key: doubt,
        value: { kind: 'count', value: 1 },
      }),
    ).toEqual({ code: 'changesNothing', command: 'RecordCampaignStory' });
  });
});
