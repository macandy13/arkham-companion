import { GRID_CELLS_PER_CARD, type AddMapStep, type CardCode } from '@arkham/engine';

/**
 * The guide's layout sets the Wine Cellar and the Entry Hall half a card apart under the row of
 * rooms, the cellar between the Trophy Room and the Victorian Halls. The grid has thirds of a card,
 * so they sit a third off: the cellar at column 4, the Entry Hall at 7, under the halls at 6.
 */
const WINE_CELLAR_CELL = { column: 4, row: 2 * GRID_CELLS_PER_CARD };
const ENTRY_HALL_CELL = { column: 7, row: 2 * GRID_CELLS_PER_CARD };

/**
 * The manor's map (the prologue's Spectral rooms or At Death's Doorstep's rooms) with the Wine
 * Cellar `rooms.wineCellar` below it, as both Return to scenarios lay it out: the Entry Hall moves
 * right to make room, and "Victorian Halls is connected to Wine Cellar" becomes a map connection,
 * as the halls print no hourglass. The connection holds through a swap of either room for its
 * other version, as a swap keeps the card's place.
 */
export function withWineCellar(
  step: AddMapStep,
  rooms: { victorianHalls: CardCode; entryHall: CardCode; wineCellar: CardCode },
): AddMapStep {
  return {
    ...step,
    locations: [
      ...step.locations.map((location) =>
        location.code === rooms.entryHall ? { ...location, at: ENTRY_HALL_CELL } : location,
      ),
      { code: rooms.wineCellar, at: WINE_CELLAR_CELL },
    ],
    connections: [
      ...(step.connections ?? []),
      { from: rooms.victorianHalls, to: rooms.wineCellar, oneWay: true },
    ],
  };
}
