import { describe, expect, it } from 'vitest';
import {
  blankAgenda,
  blankLocation,
  fixed,
  raiseBottommostFloods,
  whenAdvanced,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
  type FloodLevel,
  type InstanceId,
} from './index';

const alice = investigatorId('alice');
const gatehouse = instanceId('gatehouse');
const cliffside = instanceId('cliffside');
const grotto = instanceId('grotto');
const archives = instanceId('archives');
const nursery = instanceId('nursery');
const pumpRoom = instanceId('pump_room');
const lanternRoom = instanceId('lantern_room');

/** The flood level of each of `ids` on `table`'s board, unflooded for one without a token. */
const floodsOf = (table: PlayTable, ids: readonly InstanceId[]) =>
  Object.fromEntries(ids.map((id) => [id, table.board.location(id).flood ?? 'unflooded']));

/** `table` with each location of `levels` set to its level by hand. */
const flooded = (table: PlayTable, levels: readonly [InstanceId, FloodLevel][]) => {
  for (const [locationId, change] of levels)
    table.play({ type: 'ChangeFloodLevel', locationId, change });
  return table;
};

describe('raising the flood levels of the bottommost locations (RaiseBottommostFloods)', () => {
  /**
   * Two rows: the gatehouse and the cliffside in row 0; the grotto, the archives and the nursery in
   * row 3 below them. Alice at the gatehouse.
   */
  const twoRows = () =>
    PlayTable.start(
      newGame()
        .withLocation(gatehouse, blankLocation('gatehouse'), { at: { column: 0, row: 0 } })
        .withLocation(cliffside, blankLocation('cliffside'), { at: { column: 3, row: 0 } })
        .withLocation(grotto, blankLocation('grotto'), { at: { column: 0, row: 3 } })
        .withLocation(archives, blankLocation('archives'), { at: { column: 3, row: 3 } })
        .withLocation(nursery, blankLocation('nursery'), { at: { column: 6, row: 3 } })
        .withInvestigator(alice, { locationId: gatehouse }),
    );

  it('raises the whole bottom row and then the row above it while the count lasts', () => {
    const table = twoRows();

    table.play({ type: 'RaiseBottommostFloods', count: 5 });

    expect(floodsOf(table, [gatehouse, cliffside, grotto, archives, nursery])).toEqual({
      gatehouse: 'partial',
      cliffside: 'partial',
      grotto: 'partial',
      archives: 'partial',
      nursery: 'partial',
    });
  });

  it('skips the fully flooded grotto and archives and goes up to the next row', () => {
    const table = flooded(twoRows(), [
      [grotto, 'full'],
      [archives, 'full'],
    ]);

    table.play({ type: 'RaiseBottommostFloods', count: 3 });

    expect(floodsOf(table, [gatehouse, cliffside, nursery])).toEqual({
      gatehouse: 'partial',
      cliffside: 'partial',
      nursery: 'partial',
    });
  });

  it('has the lead pick one location at a time where the row holds more than are left', () => {
    const table = twoRows();

    table.play({ type: 'RaiseBottommostFloods', count: 2 });
    table.answerOnly('archives');
    table.answerOnly('nursery');

    expect(floodsOf(table, [grotto, archives, nursery, gatehouse])).toEqual({
      grotto: 'unflooded',
      archives: 'partial',
      nursery: 'partial',
      gatehouse: 'unflooded',
    });
  });

  it('asks nothing when the pick takes the whole row', () => {
    const table = twoRows();

    table.play({ type: 'RaiseBottommostFloods', count: 3 });

    expect(table.state.pending).toEqual([]);
  });

  it('passes over a location that cannot be flooded', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(lanternRoom, blankLocation('lantern_room', { floodsAtMost: 'unflooded' }), {
          at: { column: 0, row: 3 },
        })
        .withLocation(pumpRoom, blankLocation('pump_room'), { at: { column: 3, row: 0 } })
        .withInvestigator(alice, { locationId: pumpRoom }),
    );

    table.play({ type: 'RaiseBottommostFloods', count: 1 });

    expect(floodsOf(table, [lanternRoom, pumpRoom])).toEqual({
      lantern_room: 'unflooded',
      pump_room: 'partial',
    });
  });

  it('changes nothing when no location can rise', () => {
    const table = flooded(twoRows(), [
      [gatehouse, 'full'],
      [cliffside, 'full'],
      [grotto, 'full'],
      [archives, 'full'],
      [nursery, 'full'],
    ]);

    const before = table.state;

    table.play({ type: 'RaiseBottommostFloods', count: 4 });

    expect(table.state).toEqual(before);
  });

  it('raises them as an agenda says so as it advances', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(gatehouse, blankLocation('gatehouse'), { at: { column: 0, row: 0 } })
        .withLocation(grotto, blankLocation('grotto'), { at: { column: 0, row: 3 } })
        .withInvestigator(alice, { locationId: gatehouse })
        .withAgenda(
          instanceId('the_tide_rises'),
          blankAgenda('the_tide_rises', fixed(1), {
            abilities: [whenAdvanced(raiseBottommostFloods(1))],
          }),
        )
        .withAgenda(instanceId('full_tide'), blankAgenda('full_tide', fixed(9))),
    );

    table.play({ type: 'Advance', deck: 'agenda' });

    expect(floodsOf(table, [gatehouse, grotto])).toEqual({
      gatehouse: 'unflooded',
      grotto: 'partial',
    });
  });
});
