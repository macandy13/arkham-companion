import type { InstanceId, MapId } from './ids';
import type { GameMeta, GameState } from './state';
import { zoneKey } from './zone';

/**
 * A connection between two location instances. `printedConnections` derives the ones the cards
 * print; a `GameMap` stores only those no card prints (`AddConnection`) and the printed ones an
 * effect cut (`RemoveConnection`).
 */
export interface Edge {
  from: InstanceId;
  to: InstanceId;
  /** One-way edges only allow movement from `from` to `to`. */
  oneWay: boolean;
}

/**
 * How many grid cells one card spans across and down. Cells are a fraction of a card so a map
 * can shift a location by a third of a card and its layout need not look like a strict grid;
 * a location `GRID_CELLS_PER_CARD` cells to the right of another sits one card step away.
 */
export const GRID_CELLS_PER_CARD = 3;

/**
 * A location's cell in its map's book layout (the scenario guide's placement): the cell of its
 * top left corner on a grid `GRID_CELLS_PER_CARD` times finer than a card, with columns
 * counting to the right and rows downwards, both from 0. The screen reads it; the rules go by
 * connections, which follow it only for a card that connects adjacent locations (`adjacentCells`).
 */
export interface GridCell {
  column: number;
  row: number;
}

/**
 * The cell `columns` card steps to the right and `rows` card steps down from the layout's top
 * left corner, half steps included ("half a card lower"), rounded to the nearest cell.
 */
export function cardSteps(columns: number, rows: number): GridCell {
  return {
    column: Math.round(columns * GRID_CELLS_PER_CARD),
    row: Math.round(rows * GRID_CELLS_PER_CARD),
  };
}

/**
 * One map of the board (architecture "Game state"): a set of locations and
 * the connections between them, kept together so a map is set up, changed
 * and drawn as one unit. A scenario can have several (`Board.maps`).
 *
 * This is the map "class": plain data plus the pure functions in this module
 * instead of an object with methods. The state is event-sourced, saved as
 * JSON and compared structurally on replay, so it must not hold class
 * instances (they would lose their prototype when a game is loaded).
 *
 * The locations are the cards whose zone is `{ kind: 'location', mapId }`;
 * `mapLocations` lists them. Membership is deliberately not copied into the
 * map, so a card's zone stays the only record of where it is.
 */
export interface GameMap {
  name: string;
  visible: boolean;
  /** Connections between locations of this map. */
  connections: Edge[];
  /**
   * Printed connections from this map's locations that card text removed ("is no longer connected
   * to", `RemoveConnection`): `openConnections` leaves out the moves each allows, whatever the
   * symbols say. Printed connections are derived, never stored, so a cut is the only way to take
   * one away. Not for an effect that blocks a move: a blocked connection still counts for
   * "nearest" and hunter paths (RR "Nearest", "Hunter"). Absent until the first cut.
   */
  cutConnections?: Edge[];
  /**
   * Where the book layout draws each location of this map. A location without a cell has no
   * book position (the screen places it itself); a cell whose location has left play is ignored.
   */
  layout: Record<InstanceId, GridCell>;
  /**
   * The cells holding empty space (Before the Black Throne's Cosmos): a player card laid facedown
   * in a grid position, which is no location, so nothing enters it. A location put into play there
   * takes its place. Absent until the first one is placed.
   */
  emptySpace?: GridCell[];
}

/** True when `a` and `b` are the same cell. */
export function sameCell(a: GridCell, b: GridCell): boolean {
  return a.column === b.column && a.row === b.row;
}

/** A side of a location on its map's grid: the place one card step away in that direction. */
export type MapSide = 'right' | 'left' | 'above' | 'below';

/** One card step in each `MapSide`; columns grow rightwards, rows downwards. */
const SIDE_STEPS: Readonly<Record<MapSide, GridCell>> = {
  right: { column: GRID_CELLS_PER_CARD, row: 0 },
  left: { column: -GRID_CELLS_PER_CARD, row: 0 },
  above: { column: 0, row: -GRID_CELLS_PER_CARD },
  below: { column: 0, row: GRID_CELLS_PER_CARD },
};

/**
 * The cell one card step from `cell` towards `side`: left of the first column or above the first
 * row it is negative, and a location put there shifts its map first (`putLocationIntoPlayAt`).
 */
export function cellBeside(cell: GridCell, side: MapSide): GridCell {
  return { column: cell.column + SIDE_STEPS[side].column, row: cell.row + SIDE_STEPS[side].row };
}

/** The side opposite `side`: left for right, above for below. */
const OPPOSITE: Readonly<Record<MapSide, MapSide>> = {
  right: 'left',
  left: 'right',
  above: 'below',
  below: 'above',
};

/**
 * `side` of `location` turned to face away from the location `awayFrom` on the same map: a card
 * that says only "adjacent" may leave its sides to the map, which then grows outwards instead of
 * into the locations round it (Devil Reef's islands, away from Churning Waters). Above and below
 * swap for a location above `awayFrom`, left and right for one to its right; a location in its row
 * or column keeps that pair as printed. `side` itself while either has no cell on that map.
 */
export function sideAwayFrom(
  state: GameState,
  location: InstanceId,
  side: MapSide,
  awayFrom: InstanceId,
): MapSide {
  const zone = state.cards[location]?.zone;
  if (zone?.kind !== 'location') return side;
  const layout = state.board.maps[zone.mapId]?.layout ?? {};
  const at = layout[location];
  const from = layout[awayFrom];
  if (at === undefined || from === undefined) return side;
  const vertical = side === 'above' || side === 'below';
  const flipped = vertical ? at.row < from.row : at.column > from.column;
  return flipped ? OPPOSITE[side] : side;
}

/**
 * The location one card step to `side` of `location` on its map's layout (`cellBeside`): "the
 * connecting location to the east" is the one to its right. None for a location off the map or
 * without a cell, or a free place there.
 */
export function locationBeside(
  state: GameState,
  location: InstanceId,
  side: MapSide,
): InstanceId | undefined {
  const zone = state.cards[location]?.zone;
  if (zone?.kind !== 'location') return undefined;
  const cell = state.board.maps[zone.mapId]?.layout[location];
  return cell === undefined ? undefined : locationAtCell(state, zone.mapId, cellBeside(cell, side));
}

/**
 * The locations further to `side` of `location` on its map's layout, in the same row for `left`
 * and `right`, in the same column for `above` and `below`, at any distance: "each location to the
 * east of your location (on the same row)" (In Too Deep) is `locationsBeyond(state, yours, 'right')`.
 * None for a location off the map or without a cell.
 */
export function locationsBeyond(
  state: GameState,
  location: InstanceId,
  side: MapSide,
): InstanceId[] {
  const zone = state.cards[location]?.zone;
  if (zone?.kind !== 'location') return [];
  const layout = state.board.maps[zone.mapId]?.layout ?? {};
  const from = layout[location];
  if (from === undefined) return [];
  const step = SIDE_STEPS[side];
  return (Object.entries(layout) as [InstanceId, GridCell][])
    .filter(([, cell]) =>
      step.row === 0
        ? cell.row === from.row && Math.sign(cell.column - from.column) === Math.sign(step.column)
        : cell.column === from.column && Math.sign(cell.row - from.row) === Math.sign(step.row),
    )
    .map(([id]) => id);
}

/** True when `a` and `b` are one card step apart, side by side or one above the other. */
export function adjacentCells(a: GridCell, b: GridCell): boolean {
  const across = Math.abs(a.column - b.column);
  const down = Math.abs(a.row - b.row);
  return (
    (across === GRID_CELLS_PER_CARD && down === 0) || (down === GRID_CELLS_PER_CARD && across === 0)
  );
}

/** A map as `StartScenario` declares it; `createMap` fills in the defaults. */
export interface MapSpec {
  name: string;
  /** Default true; a hidden map is an area the players cannot see yet. */
  visible?: boolean;
  connections?: readonly Edge[];
  layout?: Readonly<Record<InstanceId, GridCell>>;
  /** The cells holding empty space from the start (`GameMap.emptySpace`). */
  emptySpace?: readonly GridCell[];
}

/** A location placed on a map, in its layout cell when it has one. */
export interface MapPlacement {
  id: InstanceId;
  at?: GridCell;
}

/** The layout of `placements`: the cell of each location that has one. */
export function layoutOf(placements: readonly MapPlacement[]): Record<InstanceId, GridCell> {
  return Object.fromEntries(placements.flatMap(({ id, at }) => (at ? [[id, at]] : [])));
}

/** The `GameMap` for a spec: visible, unconnected and without a layout unless the spec says otherwise. */
export function createMap(spec: MapSpec): GameMap {
  return {
    name: spec.name,
    visible: spec.visible ?? true,
    connections: [...(spec.connections ?? [])],
    layout: { ...spec.layout },
    ...(spec.emptySpace && { emptySpace: [...spec.emptySpace] }),
  };
}

/** IDs of the locations on map `mapId`, in zone order (empty for an unknown map). */
export function mapLocations(state: GameState, mapId: MapId): readonly InstanceId[] {
  return state.order[zoneKey({ kind: 'location', mapId })] ?? [];
}

/** The location of map `mapId` drawn in cell `at`, if one is. */
export function locationAtCell(
  state: GameState,
  mapId: MapId,
  at: GridCell,
): InstanceId | undefined {
  const layout = state.board.maps[mapId]?.layout ?? {};
  return mapLocations(state, mapId).find((id) => {
    const cell = layout[id];
    return cell !== undefined && sameCell(cell, at);
  });
}

/** True when cell `at` of map `mapId` holds empty space (`GameMap.emptySpace`). */
export function hasEmptySpace(state: GameState, mapId: MapId, at: GridCell): boolean {
  return (state.board.maps[mapId]?.emptySpace ?? []).some((cell) => sameCell(cell, at));
}

/** The locations on every map, the maps in the order the scenario declared them, each in map order. */
export function locationsInMapOrder(state: GameState): readonly InstanceId[] {
  return Object.keys(state.board.maps).flatMap((id) => mapLocations(state, id as MapId));
}

/**
 * A two-way connection an effect makes for a while (`ConnectUntil`), kept in
 * `GameMeta.lastingConnections` until `until` ends or either location leaves play, and read by
 * `openConnections`: 'round' for "until the end of the round", 'act' for "for the remainder of this
 * act", which ends as another card becomes the current act. Apart from `GameMap.connections`, which stay until an effect removes them.
 */
export interface LastingConnection {
  from: InstanceId;
  to: InstanceId;
  until: 'round' | 'act';
}

/** `meta` without the connections made until the `end` of the round or of the current act. */
export function withoutConnectionsEndingAt(
  meta: GameMeta,
  end: LastingConnection['until'],
): GameMeta {
  const { lastingConnections, ...rest } = meta;
  const kept = (lastingConnections ?? []).filter(({ until }) => until !== end);
  return kept.length > 0 ? { ...rest, lastingConnections: kept } : rest;
}
