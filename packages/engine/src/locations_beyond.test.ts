import { describe, expect, it } from 'vitest';
import {
  blankLocation,
  eachInPlay,
  forEachCard,
  instanceId,
  investigatorId,
  newGame,
  placeDoomOn,
  PlayTable,
  thatCard,
  yourLocation,
  type MapSide,
} from './index';
import { locationsBeyond } from './map';

const bookshop = instanceId('little_bookshop');
const grocery = instanceId('first_national_grocery');
const square = instanceId('innsmouth_square');
const bridge = instanceId('fish_street_bridge');
const gilman = instanceId('gilman_house');
const alice = investigatorId('alice');

/**
 * Alice at the Grocery on her turn, in a row from west to east: Bookshop, Grocery, Square,
 * Bridge, and Gilman House below the Grocery. The Grocery's action places 1 doom on each location
 * to the east of Alice's on her row.
 */
const innsmouth = newGame()
  .withLocation(bookshop, blankLocation('little_bookshop'), {
    revealed: true,
    at: { column: 0, row: 0 },
  })
  .withLocation(
    grocery,
    blankLocation('first_national_grocery', {
      actions: [
        {
          effects: [
            forEachCard(
              eachInPlay({ typeCode: 'location', beyond: { of: yourLocation(), side: 'right' } }),
              placeDoomOn(thatCard(), 1),
            ),
          ],
        },
      ],
    }),
    { revealed: true, at: { column: 3, row: 0 } },
  )
  .withLocation(square, blankLocation('innsmouth_square'), {
    revealed: true,
    at: { column: 6, row: 0 },
  })
  .withLocation(bridge, blankLocation('fish_street_bridge'), {
    revealed: true,
    at: { column: 9, row: 0 },
  })
  .withLocation(gilman, blankLocation('gilman_house'), {
    revealed: true,
    at: { column: 3, row: 3 },
  })
  .withInvestigator(alice, { locationId: grocery })
  .withTurnOf(alice);

describe('the locations to one side of the Grocery, in its row or column', () => {
  it.each<{ side: MapSide; beyond: string[] }>([
    { side: 'right', beyond: ['innsmouth_square', 'fish_street_bridge'] },
    { side: 'left', beyond: ['little_bookshop'] },
    { side: 'below', beyond: ['gilman_house'] },
    { side: 'above', beyond: [] },
  ])('finds $beyond to its $side', ({ side, beyond }) => {
    const table = PlayTable.start(innsmouth);

    expect(locationsBeyond(table.state, grocery, side)).toEqual(beyond.map(instanceId));
  });

  it('places doom on the Square and the Bridge, the locations east of Alice on her row, and none on Gilman House below', () => {
    const table = PlayTable.start(innsmouth);

    table.useCardAction(alice, grocery);

    expect(
      [bookshop, grocery, square, bridge, gilman].map((id) => table.board.location(id).doom ?? 0),
    ).toEqual([0, 0, 1, 1, 0]);
  });
});
