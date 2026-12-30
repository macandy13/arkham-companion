import { describe, expect, it } from 'vitest';
import {
  atLocation,
  blankEnemy,
  blankLocation,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
  type CardStats,
} from './index';

const station = instanceId('railroad_station');
const bookshop = instanceId('little_bookshop');
const grocery = instanceId('first_national_grocery');
const square = instanceId('innsmouth_square');
const ravager = instanceId('ravager');
const alice = investigatorId('alice');

/** A hunter enemy with no other keyword. */
const ravagerFromTheDeep = blankEnemy('ravager_from_the_deep', { keywords: [{ name: 'hunter' }] });
/** "When Innsmouth Shoggoth moves via its hunter keyword, it ignores all barriers." */
const innsmouthShoggoth = blankEnemy('innsmouth_shoggoth', {
  keywords: [{ name: 'hunter' }],
  huntsPastBarriers: true,
});

/**
 * The hunter `enemy` at the Station and Alice at the Square, 2 steps away along either of two
 * ways: through the Bookshop or through the Grocery. No barrier stands anywhere yet.
 */
const innsmouth = (enemy: CardStats) =>
  newGame()
    .withLocation(station, blankLocation('railroad_station'), { revealed: true })
    .withLocation(bookshop, blankLocation('little_bookshop'), { revealed: true })
    .withLocation(grocery, blankLocation('first_national_grocery'), { revealed: true })
    .withLocation(square, blankLocation('innsmouth_square'), { revealed: true })
    .withConnection(station, bookshop)
    .withConnection(station, grocery)
    .withConnection(bookshop, square)
    .withConnection(grocery, square)
    .withInvestigator(alice, { locationId: square })
    .withCard(ravager, enemy, atLocation(station));

describe('a hunter moving toward an investigator past barriers', () => {
  it('steps to the Grocery, the way to Alice without a barrier, as 1 stands between the Station and the Bookshop', () => {
    const table = PlayTable.start(
      innsmouth(ravagerFromTheDeep).withBarriers([station, bookshop], 1),
    );

    table.play({ type: 'MoveHunters' });

    expect(table.board.enemiesAt(grocery).map(({ id }) => id)).toEqual([ravager]);
  });

  it('ignores barriers when every way to Alice holds one, and asks which of the 2 equal steps to take', () => {
    const table = PlayTable.start(
      innsmouth(ravagerFromTheDeep)
        .withBarriers([station, bookshop], 1)
        .withBarriers([station, grocery], 1),
    );

    table.play({ type: 'MoveHunters' });

    expect(table.state.pending).toMatchObject([
      { options: [{ target: bookshop }, { target: grocery }] },
    ]);
  });

  it('lets the Innsmouth Shoggoth choose either way, as it ignores all barriers while hunting', () => {
    const table = PlayTable.start(
      innsmouth(innsmouthShoggoth).withBarriers([station, bookshop], 1),
    );

    table.play({ type: 'MoveHunters' });

    expect(table.state.pending).toMatchObject([
      { options: [{ target: bookshop }, { target: grocery }] },
    ]);
  });
});

describe('a hunter choosing its investigator before going around barriers', () => {
  const church = instanceId('new_church_green');
  const pier = instanceId('pier');
  const dock = instanceId('dock');
  const wharf = instanceId('wharf');
  const bob = investigatorId('bob');

  /**
   * The Ravager at the Station. Alice at the Square is 2 steps away through the Bookshop, but a
   * barrier stands between the Bookshop and the Square, so her way without one is 3 steps long:
   * Station, Grocery, Church, Square. Bob at the Wharf is 3 steps away (Pier, Dock, Wharf), with no
   * barrier.
   */
  const twoInvestigators = newGame()
    .withLocation(station, blankLocation('railroad_station'), { revealed: true })
    .withLocation(bookshop, blankLocation('little_bookshop'), { revealed: true })
    .withLocation(grocery, blankLocation('first_national_grocery'), { revealed: true })
    .withLocation(church, blankLocation('new_church_green'), { revealed: true })
    .withLocation(square, blankLocation('innsmouth_square'), { revealed: true })
    .withLocation(pier, blankLocation('pier'), { revealed: true })
    .withLocation(dock, blankLocation('dock'), { revealed: true })
    .withLocation(wharf, blankLocation('wharf'), { revealed: true })
    .withConnection(station, bookshop)
    .withConnection(bookshop, square)
    .withConnection(station, grocery)
    .withConnection(grocery, church)
    .withConnection(church, square)
    .withConnection(station, pier)
    .withConnection(pier, dock)
    .withConnection(dock, wharf)
    .withBarriers([bookshop, square], 1)
    .withInvestigator(alice, { locationId: square })
    .withInvestigator(bob, { locationId: wharf })
    .withCard(ravager, ravagerFromTheDeep, atLocation(station));

  it('heads for Alice, nearer by the usual distance, along her longer way without a barrier: to the Grocery', () => {
    const table = PlayTable.start(twoInvestigators);

    table.play({ type: 'MoveHunters' });

    expect([table.state.pending, table.board.enemiesAt(grocery).map(({ id }) => id)]).toEqual([
      [],
      [ravager],
    ]);
  });
});

describe('an enemy moving other than as a hunter', () => {
  it('moves through the barrier between the Station and the Bookshop on its way to the Square', () => {
    const deepOne = instanceId('deep_one');
    const table = PlayTable.start(
      newGame()
        .withLocation(station, blankLocation('railroad_station'), { revealed: true })
        .withLocation(bookshop, blankLocation('little_bookshop'), { revealed: true })
        .withLocation(square, blankLocation('innsmouth_square'), { revealed: true })
        .withConnection(station, bookshop)
        .withConnection(bookshop, square)
        .withBarriers([station, bookshop], 1)
        .withInvestigator(alice, { locationId: square })
        .withCard(deepOne, blankEnemy('young_deep_one'), atLocation(station)),
    );

    table.play({ type: 'MoveEnemy', enemyId: deepOne, toward: square });

    expect(table.board.enemiesAt(bookshop).map(({ id }) => id)).toEqual([deepOne]);
  });
});
