import { describe, expect, it } from 'vitest';
import { rejectionOf } from '../test/utils';
import {
  aLocation,
  barriersAround,
  self,
  blankLocation,
  blankTreachery,
  eachInPlay,
  forEachCard,
  thereAre,
  instanceId,
  investigatorId,
  moveBarrier,
  moveIgnoringBarriers,
  newGame,
  onlyCopy,
  placeBarrier,
  PlayTable,
  removeBarrier,
  cardCode,
  changeBarriers,
  thatCard,
  whenRevealed,
  yourLocation,
  type AbilityEffect,
  type CardStats,
} from './index';

const square = instanceId('innsmouth_square');
const bookshop = instanceId('little_bookshop');
const grocery = instanceId('first_national_grocery');
const bridge = instanceId('fish_street_bridge');
const coastline = instanceId('desolate_coastline');
const alice = investigatorId('alice');

/** Desolate Coastline: "Card effects cannot place barriers between Desolate Coastline and connecting locations." */
const desolateCoastline = blankLocation('desolate_coastline', { refusesBarriers: true });

/**
 * Alice on her turn at the Square (`square`, whose stats each test gives), in a row from west to
 * east: Bookshop, Grocery, Square, Bridge, each connected to its neighbours, and the Coastline
 * below the Square, connected to it.
 */
const innsmouth = (squareStats: CardStats) =>
  newGame()
    .withLocation(bookshop, blankLocation('little_bookshop'), {
      revealed: true,
      at: { column: 0, row: 0 },
    })
    .withLocation(grocery, blankLocation('first_national_grocery'), {
      revealed: true,
      at: { column: 3, row: 0 },
    })
    .withLocation(square, squareStats, { revealed: true, at: { column: 6, row: 0 } })
    .withLocation(bridge, blankLocation('fish_street_bridge'), {
      revealed: true,
      at: { column: 9, row: 0 },
    })
    .withLocation(coastline, desolateCoastline, { revealed: true, at: { column: 6, row: 3 } })
    .withConnection(bookshop, grocery)
    .withConnection(grocery, square)
    .withConnection(square, bridge)
    .withConnection(square, coastline)
    .withInvestigator(alice, { locationId: square })
    .withTurnOf(alice);

/** The Square with one action that does `effect` ("[action]: Parley. …"). */
const squareDoing = (effect: AbilityEffect) =>
  blankLocation('innsmouth_square', { actions: [{ effects: [effect] }] });

describe('removing a barrier between this location and a connecting location', () => {
  it('asks Alice which path to clear and takes 1 barrier off the one toward the Bridge', () => {
    const table = PlayTable.start(
      innsmouth(squareDoing(removeBarrier()))
        .withBarriers([square, grocery], 2)
        .withBarriers([square, bridge], 1),
    );

    table.useCardAction(alice, square);
    table.answerOnly('fish_street_bridge');

    expect([
      table.board.barriersBetween(square, grocery),
      table.board.barriersBetween(square, bridge),
    ]).toEqual([2, 0]);
  });

  it('clears the only path with a barrier, toward the Grocery, without asking', () => {
    const table = PlayTable.start(
      innsmouth(squareDoing(removeBarrier())).withBarriers([grocery, square], 1),
    );

    table.useCardAction(alice, square);

    expect([table.board.barriersBetween(square, grocery), table.state.pending]).toEqual([0, []]);
  });
});

describe('placing a barrier toward a connecting location', () => {
  /** The tablet's "choose a connecting location with no barriers between it and your location". */
  const unbarred = aLocation({
    connectedTo: yourLocation(),
    barriersToward: { location: yourLocation(), max: 0 },
    takesBarriers: true,
  });

  it('places it toward the Bridge, the only unbarred path, as the Grocery has one and the Coastline takes none', () => {
    const table = PlayTable.start(
      innsmouth(squareDoing(placeBarrier(unbarred))).withBarriers([square, grocery], 1),
    );

    table.useCardAction(alice, square);

    expect([
      table.board.barriersBetween(square, grocery),
      table.board.barriersBetween(square, bridge),
      table.board.barriersBetween(square, coastline),
    ]).toEqual([1, 1, 0]);
  });

  it('places it toward the connecting location to the west of the Square, the Grocery', () => {
    const west = aLocation({
      connectedTo: yourLocation(),
      beside: { of: yourLocation(), side: 'left' },
    });
    const table = PlayTable.start(innsmouth(squareDoing(placeBarrier(west))));

    table.useCardAction(alice, square);

    expect(table.board.barriersBetween(square, grocery)).toBe(1);
  });

  it('refuses a card action that would place one toward the Coastline, though the players can by hand', () => {
    const table = PlayTable.start(
      innsmouth(squareDoing(placeBarrier(onlyCopy(desolateCoastline.code)))),
    );

    const byCard = rejectionOf(() => table.useCardAction(alice, square))?.code;
    table.play({ type: 'ChangeBarriers', between: [square, coastline], delta: 1 });

    expect([byCard, table.board.barriersBetween(square, coastline)]).toEqual(['changesNothing', 1]);
  });

  it('places 1 toward each connecting location with no barrier yet ("Inundated"), only the Bridge', () => {
    const inundated = blankTreachery('inundated', {
      abilities: [
        whenRevealed(
          forEachCard(
            eachInPlay({
              typeCode: 'location',
              connectedTo: yourLocation(),
              barriersToward: { location: yourLocation(), max: 0 },
              takesBarriers: true,
            }),
            changeBarriers(yourLocation(), thatCard(), 1),
          ),
        ),
      ],
    });
    const table = PlayTable.start(
      innsmouth(blankLocation('innsmouth_square'))
        .withBarriers([square, grocery], 2)
        .withCard(instanceId('inundated'), inundated, { kind: 'encounterDeck' }),
    );

    table.drawEncounterCard(alice);
    table.resolveRevelation(instanceId('inundated'));

    expect([
      table.board.barriersBetween(square, grocery),
      table.board.barriersBetween(square, bridge),
      table.board.barriersBetween(square, coastline),
    ]).toEqual([2, 1, 0]);
  });

  it('finds no free path toward the Coastline to place a barrier on, though the one from the Square holds none', () => {
    const pathsFromTheCoastline = eachInPlay({
      typeCode: 'location',
      connectedTo: onlyCopy(desolateCoastline.code),
      barriersToward: { location: onlyCopy(desolateCoastline.code), max: 0 },
      takesBarriers: true,
    });
    const table = PlayTable.start(
      innsmouth(
        blankLocation('innsmouth_square', {
          actions: [
            {
              condition: thereAre(pathsFromTheCoastline, { min: 1 }),
              effects: [placeBarrier(onlyCopy(cardCode('fish_street_bridge')))],
            },
          ],
        }),
      ),
    );

    expect(rejectionOf(() => table.useCardAction(alice, square))?.code).toBe(
      'cardActionConditionUnmet',
    );
  });
});

describe('moving a barrier to a different connecting location', () => {
  it('moves 1 of the 2 barriers toward the Grocery to the Bridge, as the Coastline takes none', () => {
    const table = PlayTable.start(
      innsmouth(squareDoing(moveBarrier())).withBarriers([square, grocery], 2),
    );

    table.useCardAction(alice, square);

    expect([
      table.board.barriersBetween(square, grocery),
      table.board.barriersBetween(square, bridge),
    ]).toEqual([1, 1]);
  });
});

describe('moving to the connecting location to the east, ignoring all barriers', () => {
  it('moves Alice from the Square to the Bridge past its 2 barriers', () => {
    const east = aLocation({
      connectedTo: yourLocation(),
      beside: { of: yourLocation(), side: 'right' },
    });
    const table = PlayTable.start(
      innsmouth(squareDoing(moveIgnoringBarriers(east))).withBarriers([square, bridge], 2),
    );

    table.useCardAction(alice, square);

    expect(table.board.locationOf(alice)).toBe(bridge);
  });
});

describe('a location whose shroud rises with the barriers around it', () => {
  it('gives the Bridge shroud 3, its printed 1 and 1 for each of the 2 barriers toward the Square', () => {
    const fishStreetBridge = blankLocation('fish_street_bridge', {
      shroud: 1,
      modifiers: [{ value: 'shroud', of: 'self', by: { per: barriersAround(self()), by: 1 } }],
    });
    const table = PlayTable.start(
      newGame()
        .withLocation(square, blankLocation('innsmouth_square'), { revealed: true })
        .withLocation(bridge, fishStreetBridge, { revealed: true })
        .withConnection(square, bridge)
        .withBarriers([square, bridge], 2)
        .withInvestigator(alice, { locationId: square }),
    );

    expect(table.board.location(bridge)).toMatchObject({ shroud: 3 });
  });
});
