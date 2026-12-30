import { optionId } from './ids';
import { describe, expect, it } from 'vitest';
import {
  blankLocation,
  campaign,
  decisionId,
  execute,
  instanceId,
  newGame,
  PlayTable,
} from './index';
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

describe('WriteNote', () => {
  const inHall = newGame().withLocation(hall, blankLocation('hall'));

  it('writes the players’ words, trimmed, and changes nothing on the board', () => {
    const table = PlayTable.start(inHall);
    const before = table.state;

    table.play({ type: 'WriteNote', text: '  Leo found the relic ' });

    expect(table.events.at(-1)).toEqual({ type: 'NoteWritten', text: 'Leo found the relic' });
    expect(table.state).toEqual(before);
  });

  it('writes a note while the players are asked to pick a reward', () => {
    const table = PlayTable.start(inHall);
    table.play({
      type: 'RequestDecision',
      decision: {
        id: decisionId('pick_reward'),
        kind: 'chooseOption',
        prompt: 'decision.pickReward',
        decider: { kind: 'group' },
        options: [{ id: optionId('nothing'), label: 'Nothing', commands: [] }],
      },
    });

    table.play({ type: 'WriteNote', text: 'The reward question came twice' });

    expect(table.events.at(-1)).toEqual({
      type: 'NoteWritten',
      text: 'The reward question came twice',
    });
    expect(table.state.pending.map((decision) => decision.id)).toEqual(['pick_reward']);
  });

  it('writes a note after the scenario ended', () => {
    const { context, state } = inHall.start();
    const ended = { ...state, meta: { ...state.meta, ended: true as const } };

    expect(
      execute(context, ended, { type: 'WriteNote', text: 'It ended too early' }).events,
    ).toEqual([{ type: 'NoteWritten', text: 'It ended too early' }]);
  });

  it('refuses a note with no words', () => {
    const { context, state } = inHall.start();

    expect(rejectionFrom(context, state, { type: 'WriteNote', text: '   ' })).toEqual({
      code: 'blankNote',
    });
  });
});
