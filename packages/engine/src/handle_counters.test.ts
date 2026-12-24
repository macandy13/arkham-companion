import { describe, expect, it } from 'vitest';
import {
  blankAct,
  blankLocation,
  byName,
  changeCounter,
  counterName,
  counterOf,
  execute,
  instanceId,
  newGame,
  PlayTable,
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

describe('Current Depth on the scenario card (The Depths of Yoth)', () => {
  const depth = counterName('Current Depth');
  /** Abandoned Site: shroud X, X being the current depth level. */
  const abandonedSite = blankLocation('abandoned_site', {
    modifiers: [{ value: 'shroud', of: 'self', by: { per: counterOf(depth), by: 1 } }],
  });
  /** Act 1b's first line, "Add 1 resource to the current depth level". */
  const journey = blankAct('journey_to_the_nexus', {
    abilities: [whenAdvanced(changeCounter(depth, 1))],
  });
  const game = newGame()
    .withLocation(instanceId('abandoned_site'), abandonedSite, { revealed: true })
    .withAct(instanceId('journey'), journey)
    .withAct(instanceId('next_act'), blankAct('next_act'));

  it('gives the Abandoned Site shroud 0 while the game keeps no Current Depth', () => {
    const table = PlayTable.start(game);

    expect(table.board.location(byName('abandoned_site'))).toMatchObject({ shroud: 0 });
  });

  it('gives the Abandoned Site shroud 3 with Current Depth at 3', () => {
    const table = PlayTable.start(game);

    table.play({ type: 'ChangeScenarioCounter', name: depth, by: 3 });

    expect(table.board.location(byName('abandoned_site'))).toMatchObject({ shroud: 3 });
  });

  it('adds 1 to Current Depth as act 1 advances', () => {
    const table = PlayTable.start(game);
    table.play({ type: 'ChangeScenarioCounter', name: depth, by: 1 });

    table.play({ type: 'Advance', deck: 'act' });

    expect(table.board.scenarioCounters).toEqual([{ name: depth, value: 2 }]);
  });
});
