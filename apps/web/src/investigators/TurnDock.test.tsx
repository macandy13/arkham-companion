// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { blankLocation, instanceId, investigatorId, newGame, PlayTable } from '@arkham/engine';
import { initI18n } from '../i18n';
import { InvestigatorBar } from './InvestigatorBar';
import { TurnDock } from './TurnDock';
import { PlayingOn } from '../state/gameActions.test_support';

const study = instanceId('study');
const alder = investigatorId('alder');
const brook = investigatorId('brook');

describe('TurnDock', () => {
  // Alder and Brook in the study; the investigator names are their ids.
  const twoAtStudy = newGame()
    .withLocation(study, blankLocation('study'))
    .withInvestigator(alder, { locationId: study })
    .withInvestigator(brook, { locationId: study });

  /** The table in round 1's investigation phase, before anyone's turn. */
  const beforeTurns = () => {
    const table = PlayTable.start(twoAtStudy);
    table.nextPhase();
    return table;
  };

  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(cleanup);

  it("shows alder's name and turn controls on alder's turn", () => {
    const table = PlayTable.start(twoAtStudy.withTurnOf(alder));

    render(
      <PlayingOn table={table}>
        <TurnDock board={table.board} />
      </PlayingOn>,
    );

    const dock = screen.getByRole('region', { name: 'Turn · alder' });
    expect(within(dock).getByRole('heading').textContent).toBe('alder');
    expect(within(dock).getByRole('list', { name: '3 actions left' })).toBeTruthy();
    expect(within(dock).getByRole('button', { name: 'End turn' })).toBeTruthy();
  });

  it('"End turn" ends the turn of alder, whose turn it is', async () => {
    const table = PlayTable.start(twoAtStudy.withTurnOf(alder));
    render(
      <PlayingOn table={table}>
        <TurnDock board={table.board} />
      </PlayingOn>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'End turn' }));

    await expect.poll(() => table.board.investigator(alder)).toMatchObject({ turnTaken: true });
  });

  it.each([
    { taken: [], offered: ['Start turn · alder', 'Start turn · brook'] },
    { taken: [brook], offered: ['Start turn · alder'] },
  ])('between turns, once $taken took theirs, offers $offered', ({ taken, offered }) => {
    const table = beforeTurns();
    for (const investigator of taken) {
      table.startTurn(investigator);
      table.endTurn(investigator);
    }

    render(
      <PlayingOn table={table}>
        <TurnDock board={table.board} />
      </PlayingOn>,
    );

    const dock = screen.getByRole('region', { name: 'Next turn' });
    const starts = within(dock)
      .getAllByRole('button')
      .map((button) => button.getAttribute('aria-label'));
    expect(starts).toEqual(offered);
  });

  it('starts the turn of brook, whom the players pick', async () => {
    const table = beforeTurns();
    render(
      <PlayingOn table={table}>
        <TurnDock board={table.board} />
      </PlayingOn>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Start turn · brook' }));

    await expect.poll(() => table.board.turn).toBe(brook);
  });

  it('shows nothing outside the investigation phase', () => {
    const table = PlayTable.start(twoAtStudy);

    render(
      <PlayingOn table={table}>
        <TurnDock board={table.board} />
      </PlayingOn>,
    );

    expect(screen.queryByRole('region')).toBeNull();
  });

  it.each([
    { situation: 'before anyone’s turn', table: beforeTurns },
    { situation: 'on alder’s turn', table: () => PlayTable.start(twoAtStudy.withTurnOf(alder)) },
  ])("leaves the turn controls out of alder's docked panel $situation", ({ table }) => {
    const played = table();

    render(
      <PlayingOn table={played}>
        <InvestigatorBar board={played.board} docked />
      </PlayingOn>,
    );

    const panel = screen.getByRole('region', { name: 'alder' });
    expect(within(panel).queryByRole('group', { name: 'Turn' })).toBeNull();
    expect(within(panel).queryByRole('button', { name: 'Start turn' })).toBeNull();
  });
});
