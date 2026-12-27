// @vitest-environment jsdom
import { act, cleanup, within, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  addReminder,
  blankLocation,
  blankTreachery,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
  threatAreaOf,
} from '@arkham/engine';
import { initI18n } from '../i18n';
import { PlayingOn } from '../state/gameActions.test_support';
import { DecisionDialog } from './DecisionDialog';

const alice = investigatorId('alice');
const study = instanceId('study');
const dread = instanceId('dread');

/**
 * Alice in the study with Gnawing Dread in her threat area, its reminder "Test willpower (3)"
 * coming back as her turn ends, which it just did.
 */
const dreadCameBack = () => {
  const table = PlayTable.start(
    newGame()
      .withLocation(study, blankLocation('Study'), { revealed: true })
      .withInvestigator(alice, { name: 'Alice', locationId: study })
      .withCard(dread, blankTreachery('Gnawing Dread'), threatAreaOf(alice))
      .withTurnOf(alice),
  );
  table.play(
    addReminder({
      on: { card: dread },
      text: 'Test willpower (3)',
      ends: 'scenario',
      trigger: { on: 'turnEnds' },
    }),
  );
  table.endTurn(alice);
  return table;
};

/** The first open decision of `table` as its dialog. */
const renderFirstDecision = (table: PlayTable) => {
  const [decision] = table.board.decisions;
  if (!decision) throw new Error('a decision is open');
  render(
    <PlayingOn table={table}>
      <DecisionDialog board={table.board} decision={decision} />
    </PlayingOn>,
  );
};

describe('ReminderDuePage', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(cleanup);

  it('shows Gnawing Dread’s reminder as a job at the table, under the moment it came back at', () => {
    renderFirstDecision(dreadCameBack());

    expect(screen.getByRole('heading', { name: 'At the table' })).toBeDefined();
    expect(screen.getByText('Turn end')).toBeDefined();
    expect(
      screen.getByRole('checkbox', { name: 'Test willpower (3) Gnawing Dread' }),
    ).toBeDefined();
  });

  it('asks again next time with the brass answer, keeping the reminder', async () => {
    const table = dreadCameBack();
    renderFirstDecision(table);

    const again = screen.getByRole('button', { name: 'Ask again next time' });
    await act(async () => {
      fireEvent.click(again);
    });

    expect(again.hasAttribute('data-suggested')).toBe(true);
    expect(table.board.decisions).toEqual([]);
    expect(table.board.remindersOn({ card: dread })).toMatchObject([
      { text: 'Test willpower (3)' },
    ]);
  });

  it('discards Gnawing Dread when the players answer Discard the card', async () => {
    const table = dreadCameBack();
    renderFirstDecision(table);

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Discard the card' }));
    });

    expect(table.board.decisions).toEqual([]);
    expect(table.board.placeOf(dread)).not.toMatchObject({ kind: 'threatArea' });
  });

  it('draws the single Done answer brass on the reminder’s last time', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('Study'), { revealed: true })
        .withInvestigator(alice, { name: 'Alice', locationId: study })
        .withCard(dread, blankTreachery('Gnawing Dread'), threatAreaOf(alice))
        .withTurnOf(alice),
    );
    table.play(
      addReminder({
        on: { card: dread },
        text: 'Test willpower (3)',
        ends: 'turn',
        trigger: { on: 'turnEnds' },
      }),
    );
    table.endTurn(alice);
    renderFirstDecision(table);

    const answers = within(screen.getByRole('list', { name: 'Answers' })).getAllByRole('button');
    expect(answers).toEqual([screen.getByRole('button', { name: 'Done' })]);
    expect(answers[0]?.dataset.suggested).toBe('true');
  });
});
