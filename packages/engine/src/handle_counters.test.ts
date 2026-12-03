import { describe, expect, it } from 'vitest';
import { blankLocation, counterName, execute, instanceId, newGame, PlayTable } from './index';
import { rejectionFrom } from '../test/utils';

const hall = instanceId('hall');
const time = counterName('Time');

describe('scenario counters', () => {
  const game = newGame().withLocation(hall, blankLocation('hall'));

  it.each([
    { what: 'adds Time at 0', by: 0, counters: [{ name: time, value: 0 }] },
    { what: 'adds Time at 2', by: 2, counters: [{ name: time, value: 2 }] },
  ])('$what to a game that keeps no counter', ({ by, counters }) => {
    const table = PlayTable.start(game);

    table.play({ type: 'ChangeScenarioCounter', name: time, by });

    expect(table.board.scenarioCounters).toEqual(counters);
  });

  it('raises and lowers Time, logging where it came from', () => {
    const table = PlayTable.start(game);
    table.play({ type: 'ChangeScenarioCounter', name: time, by: 3 });

    table.play({ type: 'ChangeScenarioCounter', name: time, by: -1 });

    expect(table.board.scenarioCounters).toEqual([{ name: time, value: 2 }]);
    expect(table.events.at(-1)).toEqual({
      type: 'ScenarioCounterChanged',
      name: time,
      from: 3,
      to: 2,
    });
  });

  it('keeps counters in the order they were added', () => {
    const table = PlayTable.start(game);
    table.play({ type: 'ChangeScenarioCounter', name: counterName('Shelter'), by: 1 });
    table.play({ type: 'ChangeScenarioCounter', name: time, by: 4 });

    table.play({ type: 'ChangeScenarioCounter', name: counterName('Shelter'), by: 1 });

    expect(table.board.scenarioCounters.map(({ name }) => name)).toEqual(['Shelter', 'Time']);
  });

  it('removes Time', () => {
    const table = PlayTable.start(game);
    table.play({ type: 'ChangeScenarioCounter', name: time, by: 1 });

    table.play({ type: 'RemoveScenarioCounter', name: time });

    expect(table.board.scenarioCounters).toEqual([]);
  });

  it('trims the name, so " Time " is Time', () => {
    const table = PlayTable.start(game);
    table.play({ type: 'ChangeScenarioCounter', name: time, by: 1 });

    table.play({ type: 'ChangeScenarioCounter', name: counterName(' Time '), by: 1 });

    expect(table.board.scenarioCounters).toEqual([{ name: time, value: 2 }]);
  });

  it.each([
    {
      what: 'a blank name',
      command: { type: 'ChangeScenarioCounter', name: counterName('  '), by: 1 },
      rejection: { code: 'blankCounterName' },
    },
    {
      what: 'Time below 0',
      command: { type: 'ChangeScenarioCounter', name: time, by: -2 },
      rejection: { code: 'counterBelowZero', name: 'Time' },
    },
    {
      what: 'a change of Time by 0',
      command: { type: 'ChangeScenarioCounter', name: time, by: 0 },
      rejection: { code: 'changesNothing', command: 'ChangeScenarioCounter' },
    },
    {
      what: 'removing a Shelter counter the game lacks',
      command: { type: 'RemoveScenarioCounter', name: counterName('Shelter') },
      rejection: { code: 'unknownCounter', name: 'Shelter' },
    },
  ] as const)('refuses $what, with Time at 1', ({ command, rejection }) => {
    const { context, state } = game.start();
    const withTime = execute(context, state, {
      type: 'ChangeScenarioCounter',
      name: time,
      by: 1,
    }).state;

    expect(rejectionFrom(context, withTime, command)).toEqual(rejection);
  });
});
