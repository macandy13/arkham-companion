import { mapValues, withoutKey } from '@arkham/util';
import { withBarriers } from './barriers';
import { sameEdge } from './board';
import type {
  ConnectionChanged,
  LayoutCellSet,
  EmptySpacePlaced,
  MapLayoutShifted,
  EmptySpaceRemoved,
  LocationPutInFrontOf,
  LocationExplored,
  FloodLevelChanged,
  BarriersChanged,
  MapAdded,
} from './events';
import { sameCell, type GameMap, type GridCell } from './map';
import { type GameState } from './state';
import { updateCard } from './reducer_updates';

/**
 * A connection between two locations added, removed or cut: the state after `ConnectionChanged`
 * (`apply`).
 */
export function applyConnectionChanged(state: GameState, e: ConnectionChanged): GameState {
  const map = state.board.maps[e.mapId];
  if (!map) return state;
  let changed: GameMap;
  switch (e.change) {
    case 'added':
      changed = { ...map, connections: [...map.connections, e.edge] };
      break;
    case 'removed':
      changed = { ...map, connections: map.connections.filter((edge) => !sameEdge(edge, e.edge)) };
      break;
    case 'cut':
      changed = { ...map, cutConnections: [...(map.cutConnections ?? []), e.edge] };
      break;
  }
  return {
    ...state,
    board: { ...state.board, maps: { ...state.board.maps, [e.mapId]: changed } },
  };
}

/** A map put into play: the state after `MapAdded` (`apply`). */
export function applyMapAdded(state: GameState, e: MapAdded): GameState {
  return { ...state, board: { ...state.board, maps: { ...state.board.maps, [e.mapId]: e.map } } };
}

/** A location placed in a cell of its map: the state after `LayoutCellSet` (`apply`). */
export function applyLayoutCellSet(state: GameState, e: LayoutCellSet): GameState {
  const map = state.board.maps[e.mapId];
  if (!map) return state;
  const layout = { ...map.layout, [e.cardId]: e.at };
  return {
    ...state,
    board: { ...state.board, maps: { ...state.board.maps, [e.mapId]: { ...map, layout } } },
  };
}

/**
 * An empty space placed on or removed from a map: the state after `EmptySpacePlaced` or
 * `EmptySpaceRemoved` (`apply`).
 */
export function applyEmptySpace(
  state: GameState,
  e: EmptySpacePlaced | EmptySpaceRemoved,
): GameState {
  const map = state.board.maps[e.mapId];
  if (!map) return state;
  const others = (map.emptySpace ?? []).filter((cell) => !sameCell(cell, e.at));
  const emptySpace = e.type === 'EmptySpacePlaced' ? [...others, e.at] : others;
  return {
    ...state,
    board: { ...state.board, maps: { ...state.board.maps, [e.mapId]: { ...map, emptySpace } } },
  };
}

/** A map's grid shifted: the state after `MapLayoutShifted` (`apply`). */
export function applyMapLayoutShifted(state: GameState, e: MapLayoutShifted): GameState {
  const map = state.board.maps[e.mapId];
  if (!map) return state;
  const shifted = (cell: GridCell): GridCell => ({
    column: cell.column + e.by.column,
    row: cell.row + e.by.row,
  });
  const layout = mapValues(map.layout, shifted);
  return {
    ...state,
    board: {
      ...state.board,
      maps: {
        ...state.board.maps,
        [e.mapId]: {
          ...map,
          layout,
          ...(map.emptySpace === undefined ? {} : { emptySpace: map.emptySpace.map(shifted) }),
        },
      },
    },
  };
}

/** A location's flood level changed: the state after `FloodLevelChanged` (`apply`). */
export function applyFloodLevelChanged(state: GameState, e: FloodLevelChanged): GameState {
  return updateCard(state, e.locationId, (card) =>
    e.to === 'unflooded' ? withoutKey(card, 'flood') : { ...card, flood: e.to },
  );
}

/** The barriers between two locations changed: the state after `BarriersChanged` (`apply`). */
export function applyBarriersChanged(state: GameState, e: BarriersChanged): GameState {
  return { ...state, board: withBarriers(state.board, e.between, e.to) };
}

/**
 * A location found by exploring: the state after `LocationExplored` (`apply`). The one it was found
 * alongside may have been found first, before anything named this one, so both name each other here.
 */
export function applyLocationExplored(state: GameState, e: LocationExplored): GameState {
  const explored = updateCard(state, e.cardId, (card) => ({
    ...card,
    exploredBy: e.investigatorId,
    ...(e.alongside !== undefined && { exploredAlongside: e.alongside }),
  }));
  return e.alongside === undefined
    ? explored
    : updateCard(explored, e.alongside, (card) => ({ ...card, exploredAlongside: e.cardId }));
}

/** A location put in front of another: the state after `LocationPutInFrontOf` (`apply`). */
export function applyLocationPutInFrontOf(state: GameState, e: LocationPutInFrontOf): GameState {
  return updateCard(state, e.cardId, (card) => ({ ...card, inFrontOf: e.investigatorId }));
}
