import {
  instanceId,
  zoneKey,
  type Edge,
  type Event,
  type GameState,
  type GridCell,
  type InstanceId,
  type MapId,
  type Zone,
} from '../../src/index';

/** An undirected edge between two instance IDs, or a one-way one with `oneWay`. */
export function edge(from: string, to: string, { oneWay = false } = {}): Edge {
  return { from: instanceId(from), to: instanceId(to), oneWay };
}

/** Ids of the cards in `zone` of `state`, top first, for asserting a pile's order. */
export function idsIn(state: GameState, zone: Zone): string[] {
  return state.order[zoneKey(zone)] ?? [];
}

/** The encounter cards `events` draw, in order. */
export function drawnCards(events: readonly Event[]): InstanceId[] {
  return events.flatMap((event) => (event.type === 'EncounterCardDrawn' ? [event.cardId] : []));
}

/**
 * The clues and doom on the card `id` in `state`, 0 for a kind it holds none of
 * (`CardInstance.tokens` leaves those out), for a flip of clues to doom (Ancient Hall).
 */
export function cluesAndDoomOn(state: GameState, id: InstanceId): { clue: number; doom: number } {
  const tokens = state.cards[id]?.tokens;
  return { clue: tokens?.clue ?? 0, doom: tokens?.doom ?? 0 };
}

/** The cell of `location` on the map `map` of `state`, for asserting where a setup placed it. */
export function cellOn(state: GameState, map: MapId, location: InstanceId): GridCell {
  const cell = state.board.maps[map]?.layout[location];
  if (!cell) throw new Error(`${location} is not on the map ${map}`);
  return cell;
}
