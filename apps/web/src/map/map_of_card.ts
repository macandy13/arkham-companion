import type { BoardView, InstanceId, MapId } from '@arkham/engine';

/**
 * The map a card lies on: a location's own, or the map of the location an enemy stands at;
 * `undefined` for a card on no map. The screen draws only the map shown, so a change to a card on
 * another map is pinned to that map's tab (`PinnedNotes`, MT.2).
 */
export function mapOfCard(board: BoardView, card: InstanceId): MapId | undefined {
  const location =
    board.locations.find(({ id }) => id === card) ??
    board.locations.find(({ id }) => board.enemiesAt(id).some((enemy) => enemy.id === card));
  return location?.map;
}
