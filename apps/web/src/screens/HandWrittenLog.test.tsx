// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { blankLocation, campaign, instanceId, newGame, PlayTable } from '@arkham/engine';
import { initI18n } from '../i18n';
import { PlayingOn } from '../state/gameActions.test_support';
import { HandWrittenLog } from './HandWrittenLog';
import { ScenarioActions } from './ScenarioActions';

const study = instanceId('study');
const doubt = campaign.handWrittenRecord('Doubt');

describe('HandWrittenLog, written in from the Log group of ScenarioActions', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(cleanup);

  const standalone = newGame().withLocation(study, blankLocation('study'));
  /** The study in a campaign whose log holds Doubt 2 from an earlier scenario. */
  const inCampaign = () =>
    PlayTable.start(
      standalone.withCampaign({
        ...campaign.createEmptyLog(),
        story: { [doubt]: { kind: 'count', value: 2 } },
      }),
    );
  const page = (table: PlayTable) => (
    <PlayingOn table={table}>
      <HandWrittenLog board={table.board} />
      <ScenarioActions board={table.board} />
    </PlayingOn>
  );
  /** Names a new line (Record) or tally (Tally) in the action row's dialog. */
  const nameInDialog = (action: string, field: string, text: string) => {
    fireEvent.click(screen.getByRole('button', { name: action }));
    fireEvent.change(screen.getByRole('textbox', { name: field }), { target: { value: text } });
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
  };
  const recordLine = (text: string) =>
    nameInDialog('Write a line in the campaign log', 'Line', text);

  it('records a typed line in the campaign log', async () => {
    const table = inCampaign();
    const { rerender } = render(page(table));

    recordLine('The investigators found the key');
    await act(async () => {});
    rerender(page(table));

    const log = within(screen.getByRole('region', { name: 'Campaign log' }));
    expect(log.getByText('The investigators found the key')).toBeTruthy();
  });

  it('starts a Supplies tally at 0', async () => {
    const table = inCampaign();
    const { rerender } = render(page(table));

    nameInDialog('Add a tally', 'Name of the tally', 'Supplies');
    await act(async () => {});
    rerender(page(table));

    expect(screen.getByRole('button', { name: 'Supplies: 0, change' })).toBeTruthy();
  });

  it('raises Doubt from 2 to 3 in its bubble', async () => {
    const table = inCampaign();
    const { rerender } = render(page(table));

    fireEvent.click(screen.getByRole('button', { name: 'Doubt: 2, change' }));
    fireEvent.click(screen.getByRole('button', { name: 'Raise Doubt by 1' }));
    await act(async () => {});
    rerender(page(table));

    expect(table.state.campaign?.story[doubt]).toEqual({ kind: 'count', value: 3 });
  });

  it('strikes out a recorded line, which then leaves the list', async () => {
    const table = inCampaign();
    table.play({
      type: 'RecordCampaignStory',
      key: campaign.handWrittenRecord('Lita joined us'),
      value: { kind: 'flag', value: true },
    });
    const { rerender } = render(page(table));

    fireEvent.click(screen.getByRole('button', { name: 'Strike out “Lita joined us”' }));
    await act(async () => {});
    rerender(page(table));

    expect(screen.queryByText('Lita joined us')).toBeNull();
  });

  it('records a struck-out line again when it is typed again', async () => {
    const table = inCampaign();
    const lita = campaign.handWrittenRecord('Lita joined us');
    table.play({ type: 'RecordCampaignStory', key: lita, value: { kind: 'flag', value: true } });
    table.play({ type: 'RecordCampaignStory', key: lita, value: { kind: 'flag', value: false } });
    const { rerender } = render(page(table));

    recordLine('Lita joined us');
    await act(async () => {});
    rerender(page(table));

    expect(screen.getByText('Lita joined us')).toBeTruthy();
  });

  it('leaves the Doubt tally at 2 when Doubt is recorded as a line', async () => {
    const table = inCampaign();
    render(page(table));

    recordLine('Doubt');
    await act(async () => {});

    expect(table.state.campaign?.story[doubt]).toEqual({ kind: 'count', value: 2 });
  });

  it('shows no campaign log heading while the game has no entries', () => {
    render(page(PlayTable.start(standalone.withCampaign(campaign.createEmptyLog()))));

    expect(screen.queryByRole('region', { name: 'Campaign log' })).toBeNull();
  });

  it('shows nothing in a standalone game', () => {
    render(page(PlayTable.start(standalone)));

    expect(screen.queryByRole('region', { name: 'Campaign log' })).toBeNull();
  });
});
