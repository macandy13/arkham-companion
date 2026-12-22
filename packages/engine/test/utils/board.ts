import { instanceId, zoneKey, type Edge, type GameState, type Zone } from '../../src/index';

/** An undirected edge between two instance IDs, or a one-way one with `oneWay`. */
export function edge(from: string, to: string, { oneWay = false } = {}): Edge {
  return { from: instanceId(from), to: instanceId(to), oneWay };
}

/** Ids of the cards in `zone` of `state`, top first, for asserting a pile's order. */
export function idsIn(state: GameState, zone: Zone): string[] {
  return state.order[zoneKey(zone)] ?? [];
}
