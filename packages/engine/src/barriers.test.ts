import { describe, expect, it } from 'vitest';
import { rejectionOf } from '../test/utils';
import {
  barriersAround,
  blankLocation,
  direct,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
  takeHorror,
  timesValueOf,
  yourLocation,
} from './index';

const station = instanceId('railroad_station');
const bookshop = instanceId('little_bookshop');
const grocery = instanceId('first_national_grocery');
const jail = instanceId('innsmouth_jail');
const alice = investigatorId('alice');

/**
 * Alice on her turn at the Railroad Station, connected to the Little Bookshop and the Grocery; the
 * Jail is in play but connected to neither. No barrier stands anywhere yet.
 */
const innsmouth = newGame()
  .withLocation(station, blankLocation('railroad_station'), { revealed: true })
  .withLocation(bookshop, blankLocation('little_bookshop'), { revealed: true })
  .withLocation(grocery, blankLocation('first_national_grocery'), { revealed: true })
  .withLocation(jail, blankLocation('innsmouth_jail'), { revealed: true })
  .withConnection(station, bookshop)
  .withConnection(station, grocery)
  .withInvestigator(alice, { locationId: station })
  .withTurnOf(alice);

describe('placing and removing barriers between two locations', () => {
  it.each<{ placed: number; delta: number; left: number }>([
    { placed: 0, delta: 1, left: 1 },
    { placed: 0, delta: 4, left: 4 },
    { placed: 2, delta: -1, left: 1 },
    { placed: 2, delta: -5, left: 0 },
    { placed: 0, delta: -1, left: 0 },
  ])(
    'leaves $left between the Station and the Bookshop after $delta on $placed',
    ({ placed, delta, left }) => {
      const table = PlayTable.start(
        placed === 0 ? innsmouth : innsmouth.withBarriers([station, bookshop], placed),
      );

      table.play({ type: 'ChangeBarriers', between: [bookshop, station], delta });

      expect(table.board.barriersBetween(station, bookshop)).toBe(left);
    },
  );

  it('shows each location the barriers toward its connecting locations', () => {
    const table = PlayTable.start(
      innsmouth.withBarriers([station, bookshop], 2).withBarriers([grocery, station], 1),
    );

    expect([
      table.board.location(station).barriers,
      table.board.location(bookshop).barriers,
      table.board.location(jail).barriers,
    ]).toEqual([
      [
        { to: bookshop, count: 2 },
        { to: grocery, count: 1 },
      ],
      [{ to: station, count: 2 }],
      undefined,
    ]);
  });

  it('refuses a barrier between the Station and the Jail, which are not connected', () => {
    const table = PlayTable.start(innsmouth);

    const rejection = rejectionOf(() =>
      table.play({ type: 'ChangeBarriers', between: [station, jail], delta: 1 }),
    );

    expect(rejection).toEqual({ code: 'notConnected', from: station, to: jail });
  });

  it('takes the barriers around the Bookshop away as it leaves play', () => {
    const table = PlayTable.start(innsmouth.withBarriers([station, bookshop], 3));

    table.play({ type: 'MoveCard', cardId: bookshop, to: { kind: 'outOfGame' } });

    expect(table.board.location(station).barriers).toBeUndefined();
  });
});

describe('an investigator moving past barriers', () => {
  it('stops Alice moving from the Station to the Bookshop while 1 barrier stands between them', () => {
    const table = PlayTable.start(innsmouth.withBarriers([bookshop, station], 1));

    const rejection = rejectionOf(() => table.moveTo(alice, bookshop));

    expect(rejection).toEqual({ code: 'barred', from: station, to: bookshop });
  });

  it('stops a card moving Alice to the Bookshop too, "even if they are connected"', () => {
    const table = PlayTable.start(innsmouth.withBarriers([station, bookshop], 1));

    const rejection = rejectionOf(() =>
      table.play({
        type: 'MoveInvestigator',
        investigatorId: alice,
        to: bookshop,
        ignoreConnections: true,
      }),
    );

    expect(rejection?.code).toBe('barred');
  });

  it('lets a card move Alice to the Bookshop "ignoring all barriers"', () => {
    const table = PlayTable.start(innsmouth.withBarriers([station, bookshop], 2));

    table.play({
      type: 'MoveInvestigator',
      investigatorId: alice,
      to: bookshop,
      ignoreBarriers: true,
    });

    expect(table.board.locationOf(alice)).toBe(bookshop);
  });

  it('lets Alice move to the Grocery, whose path holds no barrier, past the barred Bookshop', () => {
    const table = PlayTable.start(innsmouth.withBarriers([station, bookshop], 1));

    table.moveTo(alice, grocery);

    expect(table.board.locationOf(alice)).toBe(grocery);
  });

  it('lets Alice move to the Bookshop once its last barrier is removed', () => {
    const table = PlayTable.start(innsmouth.withBarriers([station, bookshop], 1));
    table.play({ type: 'ChangeBarriers', between: [station, bookshop], delta: -1 });

    table.moveTo(alice, bookshop);

    expect(table.board.locationOf(alice)).toBe(bookshop);
  });
});

describe('the barriers between a location and all its connecting locations', () => {
  it('scares Alice once per barrier around the Station, 2 toward the Bookshop and 1 toward the Grocery', () => {
    const scaryStation = blankLocation('railroad_station', {
      actions: [{ effects: [timesValueOf(barriersAround(yourLocation()), direct(takeHorror(1)))] }],
    });
    const table = PlayTable.start(
      newGame()
        .withLocation(station, scaryStation, { revealed: true })
        .withLocation(bookshop, blankLocation('little_bookshop'), { revealed: true })
        .withLocation(grocery, blankLocation('first_national_grocery'), { revealed: true })
        .withConnection(station, bookshop)
        .withConnection(station, grocery)
        .withBarriers([station, bookshop], 2)
        .withBarriers([grocery, station], 1)
        .withInvestigator(alice, { locationId: station })
        .withTurnOf(alice),
    );

    table.useCardAction(alice, station);

    expect(table.board.investigator(alice).horror).toBe(3);
  });
});
