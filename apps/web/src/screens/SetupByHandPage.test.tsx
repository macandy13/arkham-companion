// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { blankLocation, instanceId, investigatorId, newGame, PlayTable } from '@arkham/engine';
import { initI18n } from '../i18n';
import { PlayingOn } from '../state/gameActions.test_support';
import { DecisionDialog } from './DecisionDialog';

const pastMidnight = 'scenario.theDevourerBelow.setup.pastMidnight';

/** A game of Alder in the study that starts asking the players to discard past midnight. */
const startedPastMidnight = () =>
  PlayTable.start(
    newGame()
      .withLocation(instanceId('study'), blankLocation('Study'), { revealed: true })
      .withInvestigator(investigatorId('alder'), { locationId: instanceId('study') })
      .withSetupByHand([pastMidnight]),
  );

/** The first open decision of `table` in its dialog. */
const renderFirstDecision = (table: PlayTable) => {
  const [decision] = table.board.decisions;
  if (!decision) throw new Error('a decision is open');
  render(
    <PlayingOn table={table}>
      <DecisionDialog board={table.board} decision={decision} />
    </PlayingOn>,
  );
};

describe('SetupByHandPage', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(cleanup);

  it('lists the past-midnight discard as a job at the table under the Setup kicker', () => {
    renderFirstDecision(startedPastMidnight());

    const dialog = screen.getByRole('dialog', { name: 'At the table' });
    expect(within(dialog).getByText('Setup', { exact: true })).toBeDefined();
    expect(
      within(dialog).getByRole('checkbox', {
        name: 'Each player discards 2 random cards from their opening hand.',
      }),
    ).toBeDefined();
  });

  it('answers the step on Done, its row left unticked', async () => {
    const table = startedPastMidnight();
    renderFirstDecision(table);

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    });

    expect(table.board.decisions).toEqual([]);
  });
});
