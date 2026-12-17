// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { blankLocation, counterName, instanceId, newGame, PlayTable } from '@arkham/engine';
import { initI18n } from '../i18n';
import { PlayingOn } from '../state/gameActions.test_support';
import { ScenarioActions } from './ScenarioActions';
import { ScenarioCounterRows } from './ScenarioCounters';

const study = instanceId('study');
const time = counterName('Time');

describe('scenario counters', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(cleanup);

  const page = (table: PlayTable) => (
    <PlayingOn table={table}>
      <dl>
        <ScenarioCounterRows board={table.board} />
      </dl>
      <ScenarioActions board={table.board} />
    </PlayingOn>
  );

  it('adds a Time counter at 0 under the typed name', async () => {
    const table = PlayTable.start(newGame().withLocation(study, blankLocation('study')));
    const { rerender } = render(page(table));

    fireEvent.click(screen.getByRole('button', { name: 'Add a counter' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Counter name' }), {
      target: { value: 'Time' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    await act(async () => {});
    rerender(page(table));

    expect(table.board.scenarioCounters).toEqual([{ name: time, value: 0 }]);
    expect(screen.getByRole('button', { name: 'Time: 0, change' })).toBeTruthy();
  });

  it('raises Time from 2 to 3 in its bubble', async () => {
    const table = PlayTable.start(newGame().withLocation(study, blankLocation('study')));
    table.play({ type: 'ChangeScenarioCounter', name: time, by: 2 });
    const { rerender } = render(page(table));

    fireEvent.click(screen.getByRole('button', { name: 'Time: 2, change' }));
    fireEvent.click(screen.getByRole('button', { name: 'Raise Time by 1' }));
    await act(async () => {});
    rerender(page(table));

    expect(table.board.scenarioCounters).toEqual([{ name: time, value: 3 }]);
  });

  it('offers no lowering of Time at 0', () => {
    const table = PlayTable.start(newGame().withLocation(study, blankLocation('study')));
    table.play({ type: 'ChangeScenarioCounter', name: time, by: 0 });
    render(page(table));

    fireEvent.click(screen.getByRole('button', { name: 'Time: 0, change' }));

    expect(screen.getByRole('button', { name: 'Lower Time by 1' })).toHaveProperty(
      'disabled',
      true,
    );
  });

  it('removes Time from its bubble', async () => {
    const table = PlayTable.start(newGame().withLocation(study, blankLocation('study')));
    table.play({ type: 'ChangeScenarioCounter', name: time, by: 1 });
    render(page(table));

    expect(screen.queryByRole('button', { name: 'Remove Time' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Time: 1, change' }));
    fireEvent.click(screen.getByRole('button', { name: 'Remove Time' }));
    await act(async () => {});

    expect(table.board.scenarioCounters).toEqual([]);
  });
});
