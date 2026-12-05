// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  addReminder,
  blankLocation,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
} from '@arkham/engine';
import { initI18n } from '../i18n';
import { PlayingOn } from '../state/gameActions.test_support';
import { RemindersButton } from './RemindersDialog';

const alice = investigatorId('alice');
const cellar = instanceId('cellar');

/** The status row's Reminders button on `table`. */
const renderRemindersOn = (table: PlayTable) =>
  render(
    <PlayingOn table={table}>
      <RemindersButton board={table.board} />
    </PlayingOn>,
  );

describe('RemindersButton', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(cleanup);

  /** Alice in the revealed cellar on her turn. */
  const aliceInCellar = () =>
    PlayTable.start(
      newGame()
        .withLocation(cellar, blankLocation('Cellar'), { revealed: true })
        .withInvestigator(alice, { locationId: cellar })
        .withTurnOf(alice),
    );

  it('counts the reminders anywhere and lists them by the table, alice and the cellar', () => {
    const table = aliceInCellar();
    table.play(addReminder({ on: { card: cellar }, text: 'Smoke-filled', ends: 'scenario' }));
    table.play(addReminder({ on: 'table', text: 'Time 3', ends: 'scenario' }));
    table.play(addReminder({ on: { investigator: alice }, text: 'No resources', ends: 'round' }));
    renderRemindersOn(table);

    fireEvent.click(screen.getByRole('button', { name: 'Reminders, 3 reminders' }));

    const dialog = screen.getByRole('dialog', { name: 'Reminders' });
    expect(
      within(dialog)
        .getAllByRole('region')
        .map((group) => [
          within(group).getByRole('heading').textContent,
          within(group).getAllByRole('listitem').length,
        ]),
    ).toEqual([
      ['Table', 1],
      ['alice', 1],
      ['Cellar', 1],
    ]);
  });

  it('says there is none while no reminder lies anywhere', () => {
    renderRemindersOn(aliceInCellar());

    fireEvent.click(screen.getByRole('button', { name: 'Reminders' }));

    expect(screen.getByText(/^No reminders\./)).toBeTruthy();
  });

  it('reminds alice of "No resources" until the end of the round', async () => {
    const table = aliceInCellar();
    renderRemindersOn(table);
    fireEvent.click(screen.getByRole('button', { name: 'Reminders' }));

    fireEvent.click(screen.getByRole('button', { name: 'Remind…' }));
    const remind = screen.getByRole('alertdialog', { name: 'New reminder' });
    fireEvent.click(within(remind).getByRole('radio', { name: 'alice' }));
    fireEvent.change(within(remind).getByRole('textbox', { name: 'Your words' }), {
      target: { value: 'No resources' },
    });
    await act(async () => {
      fireEvent.click(within(remind).getByRole('button', { name: 'Remind' }));
    });

    expect(table.board.remindersOn({ investigator: alice })).toMatchObject([
      { text: 'No resources', ends: 'round' },
    ]);
  });

  it('puts a new reminder on the table unless another place is picked', async () => {
    const table = aliceInCellar();
    renderRemindersOn(table);
    fireEvent.click(screen.getByRole('button', { name: 'Reminders' }));

    fireEvent.click(screen.getByRole('button', { name: 'Remind…' }));
    const remind = screen.getByRole('alertdialog', { name: 'New reminder' });
    fireEvent.change(within(remind).getByRole('textbox', { name: 'Your words' }), {
      target: { value: 'Time 3' },
    });
    await act(async () => {
      fireEvent.click(within(remind).getByRole('button', { name: 'Remind' }));
    });

    expect(table.board.remindersOn('table')).toMatchObject([{ text: 'Time 3' }]);
  });
});
