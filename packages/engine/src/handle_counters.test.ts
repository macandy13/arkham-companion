import { describe, expect, it } from 'vitest';
import {
  blankAct,
  blankLocation,
  changeCounter,
  counterName,
  counterOf,
  endScenario,
  execute,
  ifValue,
  instanceId,
  newGame,
  PlayTable,
  resolutionId,
  whenAdvanced,
} from './index';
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

  it('keeps counters in the order they were added, a name of digits too', () => {
    const table = PlayTable.start(game);
    table.play({ type: 'ChangeScenarioCounter', name: counterName('Shelter'), by: 1 });
    table.play({ type: 'ChangeScenarioCounter', name: counterName('10'), by: 4 });

    table.play({ type: 'ChangeScenarioCounter', name: counterName('Shelter'), by: 1 });

    expect(table.board.scenarioCounters).toEqual([
      { name: 'Shelter', value: 2 },
      { name: '10', value: 4 },
    ]);
  });

  it('counts a counter named "constructor" like any other', () => {
    const table = PlayTable.start(game);

    table.play({ type: 'ChangeScenarioCounter', name: counterName('constructor'), by: 1 });

    expect(table.board.scenarioCounters).toEqual([{ name: 'constructor', value: 1 }]);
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
      command: { type: 'ChangeScenarioCounter' as const, name: counterName('  '), by: 1 },
      rejection: { code: 'blankCounterName' },
    },
    {
      what: 'Time below 0',
      command: { type: 'ChangeScenarioCounter' as const, name: time, by: -2 },
      rejection: { code: 'counterBelowZero', name: 'Time' },
    },
    {
      what: 'a change of Time by 0',
      command: { type: 'ChangeScenarioCounter' as const, name: time, by: 0 },
      rejection: { code: 'changesNothing', command: 'ChangeScenarioCounter' },
    },
    {
      what: 'removing a Shelter counter the game lacks',
      command: { type: 'RemoveScenarioCounter' as const, name: counterName('Shelter') },
      rejection: { code: 'unknownCounter', name: 'Shelter' },
    },
  ])('refuses $what, with Time at 1', ({ command, rejection }) => {
    const { context, state } = game.start();
    const withTime = execute(context, state, {
      type: 'ChangeScenarioCounter',
      name: time,
      by: 1,
    }).state;

    expect(rejectionFrom(context, withTime, command)).toEqual(rejection);
  });
});

describe('an act that reads and raises Current Depth (Journey to the Nexus, The Depths of Yoth)', () => {
  const depth = counterName('Current Depth');
  /** Its back adds 1 to the depth, and goes to R2 when that reaches 5. */
  const journey = blankAct('journey_to_the_nexus', {
    abilities: [
      whenAdvanced(changeCounter(depth, 1)),
      ifValue(counterOf(depth), { min: 4 }, whenAdvanced(endScenario(resolutionId('R2')))),
    ],
  });
  const game = newGame()
    .withLocation(hall, blankLocation('hall'))
    .withAct(instanceId('journey'), journey)
    .withAct(instanceId('next_act'), blankAct('next_act'));

  it.each([
    { depthBefore: 1, depthAfter: 2, resolution: undefined },
    { depthBefore: 4, depthAfter: 5, resolution: resolutionId('R2') },
  ])(
    'takes Current Depth from $depthBefore to $depthAfter as it advances, ending with $resolution',
    ({ depthBefore, depthAfter, resolution }) => {
      const table = PlayTable.start(game);
      table.play({ type: 'ChangeScenarioCounter', name: depth, by: depthBefore });

      table.play({ type: 'Advance', deck: 'act' });

      expect(table.board.scenarioCounters).toEqual([{ name: depth, value: depthAfter }]);
      expect(table.state.meta.resolution).toBe(resolution);
    },
  );
});
