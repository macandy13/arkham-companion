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

  it('takes a longer way around a barrier: Station, Grocery, then the Bookshop, while the Bookshop–Square path is open', () => {
    const table = PlayTable.start(
      innsmouth(ravagerFromTheDeep)
        .withBarriers([station, bookshop], 1)
        .withBarriers([grocery, square], 1)
        .withConnection(grocery, bookshop),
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

    expect(table.state.pending.map(({ options }) => options.length)).toEqual([2]);
  });

  it('lets the Innsmouth Shoggoth choose either way, as it ignores all barriers while hunting', () => {
    const table = PlayTable.start(
      innsmouth(innsmouthShoggoth).withBarriers([station, bookshop], 1),
    );

    table.play({ type: 'MoveHunters' });

    expect(table.state.pending.map(({ options }) => options.length)).toEqual([2]);
  });
});
