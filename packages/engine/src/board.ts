import { combinations, groupBy, isNonNegativeInteger, neighbourPairs, unique } from '@arkham/util';
import {
  cardStats,
  printedSymbols,
  printsConnectionTo,
  resolveValue,
  type ConnectionRule,
  type EngineContext,
  type PrintedSymbols,
} from './cards';
import type { CardFlipped, TokensChanged } from './events';
import type { Brand, InstanceId, MapId } from './ids';
import { agendaGoneOn, cardsInPlay, isBlank } from './doom';
import type { InvestigatorId } from './ids';
import { cardsNamed, cardsOfType, matchesCard, requireCard, type CardFilter } from './lookup';
import { adjacentCells, mapLocations, type Edge, type GameMap, type GridCell } from './map';
import { CommandRejected } from './rejection';
import { isRestricted } from './restrictions';
import type { CardInstance, GameState } from './state';

/**
 * True if both edges are the same connection: an undirected edge matches in
 * either direction, a one-way edge only exactly, and the two kinds never match.
 */
export function sameEdge(a: Edge, b: Edge): boolean {
  if (a.oneWay !== b.oneWay) return false;
  if (a.from === b.from && a.to === b.to) return true;
  return !a.oneWay && a.from === b.to && a.to === b.from;
}

/** Every connection on the board with the map that owns it, in map order. */
export function allConnections(state: GameState): { mapId: MapId; edge: Edge }[] {
  return (Object.entries(state.board.maps) as [MapId, GameMap][]).flatMap(([mapId, map]) =>
    map.connections.map((edge) => ({ mapId, edge })),
  );
}

/**
 * What the location `card` prints on the side that is up: its symbol and the symbols it
 * connects to change when it is revealed.
 */
export function shownSymbols(ctx: EngineContext, card: CardInstance): PrintedSymbols {
  return printedSymbols(cardStats(ctx.cards, card.code), card.faceUp ? 'revealed' : 'unrevealed');
}

/**
 * The connections the locations in play print, from the sides that are up: an edge between two
 * locations when one's connection symbols name the other's symbol, one-way when only one of them
 * prints it, since a move follows the symbols on the card it starts from (RR "Move"). They are
 * derived on each call instead of stored, so revealing a location or one entering or leaving play
 * changes them with nothing to recompute. Maps don't matter: the symbols connect across them.
 */
function printedConnections(ctx: EngineContext, state: GameState): Edge[] {
  const shown = locationsInPlay(ctx, state).map((card) => ({
    id: card.id,
    symbols: shownSymbols(ctx, card),
  }));
  return shown.flatMap((a, i) =>
    shown.slice(i + 1).flatMap((b): Edge[] => {
      const ab = printsConnectionTo(a.symbols, b.symbols);
      const ba = printsConnectionTo(b.symbols, a.symbols);
      if (ab) return [{ from: a.id, to: b.id, oneWay: !ba }];
      return ba ? [{ from: b.id, to: a.id, oneWay: true }] : [];
    }),
  );
}

/**
 * Every connection that holds now: the printed ones no effect cut (`uncutPrintedConnections`),
 * then the open ones the maps declare for what no card prints (`GameMap.connections`: card text
 * such as the Main Path's "is connected to each other Woods location", or an effect) and those an
 * effect makes for a while (`GameMeta.lastingConnections`), each pair of locations once; none while a card has the players ignore all connections
 * (`ConnectionRule.replacesPrinted`), which leaves those cards make (`ConnectionRule.link`).
 */
export function openConnections(ctx: EngineContext, state: GameState): Edge[] {
  const ignored = connectionRulesInPlay(ctx, state).some((rule) => rule.replacesPrinted === true);
  const printed = ignored ? [] : uncutPrintedConnections(ctx, state);
  const declared = ignored
    ? []
    : allConnections(state)
        .map(({ edge }) => edge)
        .filter((edge) => isConnectionOpen(state, edge));
  const forAWhile = ignored
    ? []
    : (state.meta.lastingConnections ?? [])
        .map(({ from, to }): Edge => ({ from, to, oneWay: false }))
        .filter((edge) => isConnectionOpen(state, edge));
  const made = [
    ...declared,
    ...forAWhile,
    ...inFrontConnections(ctx, state),
    ...adjacentConnections(ctx, state),
    ...rowConnections(ctx, state),
    ...columnConnections(ctx, state),
    ...traitConnections(ctx, state),
  ];
  return joinSamePairs([...printed, ...made]);
}

/** The connection rules of the cards in play that are not blank (`CardStats.connections`). */
function connectionRulesInPlay(ctx: EngineContext, state: GameState): ConnectionRule[] {
  return cardsInPlay(state).flatMap((card) => {
    const rule = cardStats(ctx.cards, card.code).connections;
    return rule === undefined || isBlank(ctx, state, card) ? [] : [rule];
  });
}

/** Whether a card in play, not blank, connects locations by `link` (`ConnectionRule.link`). */
function cardInPlayLinking(
  ctx: EngineContext,
  state: GameState,
  link: NonNullable<ConnectionRule['link']>,
): boolean {
  return connectionRulesInPlay(ctx, state).some((rule) => rule.link === link);
}

/**
 * Each location of `map` (map `mapId`) that has a layout cell, with that cell, in zone order: the
 * locations the layout-derived connections (`adjacentConnections`, `rowConnections`, `columnConnections`) link.
 */
function placedLocations(
  state: GameState,
  mapId: MapId,
  map: GameMap,
): { id: InstanceId; at: GridCell }[] {
  return mapLocations(state, mapId).flatMap((id) => {
    const at = map.layout[id];
    return at ? [{ id, at }] : [];
  });
}

/**
 * The connections a card makes along each row of the layout, none while no such card is in play:
 * with `ConnectionRule` `sameRow` (The Doom of Eztli's act 3) one two-way edge between each
 * location and the nearest one to its right in the same row of its map; with `wholeRow` (A Light
 * in the Fog's agendas) one between every two locations of a row. Derived from the layout, so a
 * location the players reposition or a card puts into play connects to its new row at once.
 */
function rowConnections(ctx: EngineContext, state: GameState): Edge[] {
  const wholeRow = cardInPlayLinking(ctx, state, 'wholeRow');
  if (!wholeRow && !cardInPlayLinking(ctx, state, 'sameRow')) return [];
  return (Object.entries(state.board.maps) as [MapId, GameMap][]).flatMap(([mapId, map]) => {
    const placed = placedLocations(state, mapId, map);
    return groupBy(placed, ({ at }) => at.row).flatMap(({ items }) => {
      const row = [...items].sort((a, b) => a.at.column - b.at.column);
      // Every pair of a row holds its neighbours' pairs too, so `wholeRow` needs no `sameRow` merge.
      const pairs = wholeRow ? combinations(row, 2) : neighbourPairs(row);
      return pairs.map(([left, right]) => ({ from: left!.id, to: right!.id, oneWay: false }));
    });
  });
}

/**
 * The connections of each location in play, not blank, that is "connected to each [[Cave]]
 * location, and vice versa" (`ConnectionRule.toEachWithTrait`, The Lair of Dagon's Grand
 * Entryway): one two-way edge to each other location in play with that trait, derived each time,
 * so a Cave put into play later connects at once.
 */
function traitConnections(ctx: EngineContext, state: GameState): Edge[] {
  const locations = locationsInPlay(ctx, state);
  return locations.flatMap((hub) => {
    const trait = cardStats(ctx.cards, hub.code).connections?.toEachWithTrait;
    if (trait === undefined || isBlank(ctx, state, hub)) return [];
    return locations
      .filter((other) => other.id !== hub.id && matchesCard(ctx, state, other, { trait }))
      .map((other) => ({ from: hub.id, to: other.id, oneWay: false }));
  });
}

/**
 * The road's connections (`ScenarioDefinition.connectsNextColumns`, Horror in High Gear): one
 * two-way edge between each location and each one in the nearest occupied column right of it on
 * its map, whatever their rows, and none within a column. Derived from the layout, so a new column
 * put in front or the rear column set aside connects the road at once.
 */
function columnConnections(ctx: EngineContext, state: GameState): Edge[] {
  if (!ctx.scenario?.connectsNextColumns) return [];
  return (Object.entries(state.board.maps) as [MapId, GameMap][]).flatMap(([mapId, map]) => {
    const columns = groupBy(placedLocations(state, mapId, map), ({ at }) => at.column).sort(
      (left, right) => left.key - right.key,
    );
    return neighbourPairs(columns).flatMap(([behind, ahead]) =>
      behind.items.flatMap((from) =>
        ahead.items.map((to) => ({ from: from.id, to: to.id, oneWay: false })),
      ),
    );
  });
}

/**
 * The connections a card such as The Witching Hour's acts makes between the locations in front of
 * each investigator (`ConnectionRule` `inFront`): one two-way edge for each pair in front of the
 * same investigator, none while no such card is in play. Derived like the printed ones, so a
 * location entering a lane or the act advancing needs nothing kept in sync.
 */
function inFrontConnections(ctx: EngineContext, state: GameState): Edge[] {
  if (!cardInPlayLinking(ctx, state, 'inFront')) return [];
  const lanes = new Map<InvestigatorId, InstanceId[]>();
  for (const location of locationsInPlay(ctx, state))
    if (location.inFrontOf !== undefined)
      lanes.set(location.inFrontOf, [...(lanes.get(location.inFrontOf) ?? []), location.id]);
  return [...lanes.values()].flatMap((lane) =>
    lane.flatMap((from, i) => lane.slice(i + 1).map((to) => ({ from, to, oneWay: false }))),
  );
}

/**
 * Whether adjacent locations connect: the scenario says so for its whole length
 * (`ScenarioDefinition.connectsAdjacent`), a card in play, not blank, says so (`ConnectionRule`
 * `adjacent`), or the last agenda that said so has gone on (`agendaGoneOn`).
 */
function connectsAdjacentLocations(ctx: EngineContext, state: GameState): boolean {
  if (ctx.scenario?.connectsAdjacent) return true;
  const goneOn = agendaGoneOn(ctx, state);
  // Our reading: "the scenario is not over" keeps the last agenda's adjacency, as the Cosmos's
  // locations print no symbols and would otherwise leave the investigators stranded.
  if (goneOn !== undefined && cardStats(ctx.cards, goneOn.code).connections?.link === 'adjacent')
    return true;
  return cardInPlayLinking(ctx, state, 'adjacent');
}

/**
 * The connections a card such as Before the Black Throne's agendas makes between adjacent
 * locations (`ConnectionRule` `adjacent`): one two-way edge for each pair of locations of one map
 * one card step apart in its layout, none while no such card is in play or has gone on as the
 * last agenda (`agendaGoneOn`) and the scenario doesn't connect them throughout
 * (`ScenarioDefinition.connectsAdjacent`, The Innsmouth Conspiracy's grids). Derived from the
 * layout, so a location entering play next to another needs nothing kept in sync.
 */
function adjacentConnections(ctx: EngineContext, state: GameState): Edge[] {
  if (!connectsAdjacentLocations(ctx, state)) return [];
  return (Object.entries(state.board.maps) as [MapId, GameMap][]).flatMap(([mapId, map]) => {
    const placed = placedLocations(state, mapId, map);
    return placed.flatMap((a, i) =>
      placed
        .slice(i + 1)
        .filter((b) => adjacentCells(a.at, b.at))
        .map((b) => ({ from: a.id, to: b.id, oneWay: false })),
    );
  });
}

/**
 * The printed connections less the moves an effect cut (`GameMap.cutConnections`): a two-way
 * connection cut one way is left one-way the other, and one cut every way it goes is gone.
 */
export function uncutPrintedConnections(ctx: EngineContext, state: GameState): Edge[] {
  const cuts = Object.values(state.board.maps).flatMap((map) => map.cutConnections ?? []);
  const cut = (from: InstanceId, to: InstanceId) =>
    cuts.some((edge) => neighboursOver([edge], from).includes(to));
  return printedConnections(ctx, state).flatMap((edge): Edge[] => {
    const forth = !cut(edge.from, edge.to);
    const back = !edge.oneWay && !cut(edge.to, edge.from);
    if (forth) return [{ ...edge, oneWay: !back }];
    return back ? [{ from: edge.to, to: edge.from, oneWay: true }] : [];
  });
}

/**
 * `edges` with those between the same two locations joined into one, where the first of them stood:
 * a printed one way and a declared way back (a revealed Woods and the Main Path), or a way both a
 * card and an effect make, are one connection to draw and list.
 */
function joinSamePairs(edges: readonly Edge[]): Edge[] {
  const joined: Edge[] = [];
  for (const edge of edges) {
    const same = joined.findIndex(
      ({ from, to }) =>
        (from === edge.from && to === edge.to) || (from === edge.to && to === edge.from),
    );
    const earlier = joined[same];
    if (earlier === undefined) joined.push(edge);
    else if (!edge.oneWay || earlier.from !== edge.from)
      joined[same] = { ...earlier, oneWay: false };
  }
  return joined;
}

/** Whether `edges` allow any move `edge` allows: from its `from`, or back unless one-way. */
export function allowsSomeMove(edges: readonly Edge[], edge: Edge): boolean {
  const leads = (from: InstanceId, to: InstanceId) => neighboursOver(edges, from).includes(to);
  return leads(edge.from, edge.to) || (!edge.oneWay && leads(edge.to, edge.from));
}

/** Whether `edges` already allow each move `edge` allows: from its `from`, and back unless one-way. */
export function allowsEveryMove(edges: readonly Edge[], edge: Edge): boolean {
  const leads = (from: InstanceId, to: InstanceId) => neighboursOver(edges, from).includes(to);
  return leads(edge.from, edge.to) && (edge.oneWay || leads(edge.to, edge.from));
}

/**
 * Locations an investigator or enemy at `locationId` can move to in one step, over
 * `openConnections`: a one-way edge only from its `from`.
 */
export function neighbours(
  ctx: EngineContext,
  state: GameState,
  locationId: InstanceId,
): InstanceId[] {
  if (!isLocationInPlay(state, locationId)) return [];
  return neighboursOver(openConnections(ctx, state), locationId);
}

/** The locations `edges` let a move from `locationId` go to, in edge order. */
function neighboursOver(edges: readonly Edge[], locationId: InstanceId): InstanceId[] {
  const result = new Set<InstanceId>();
  for (const edge of edges) {
    if (edge.from === locationId) result.add(edge.to);
    else if (!edge.oneWay && edge.to === locationId) result.add(edge.from);
  }
  return [...result];
}

/**
 * True while a declared edge connects its locations: both are on a map. A scenario may declare
 * edges to locations still set aside; they wake up once both are in play.
 */
function isConnectionOpen(state: GameState, edge: Edge): boolean {
  return isLocationInPlay(state, edge.from) && isLocationInPlay(state, edge.to);
}

/**
 * Every shortest path from `from` to `to` over `neighbours`, each including both
 * ends. `[[from]]` when they are the same location, `[]` when `to` cannot be
 * reached. Hunter enemies and movement need all of them because ties are
 * resolved by the players, never guessed by the engine.
 */
export function shortestPaths(
  ctx: EngineContext,
  state: GameState,
  from: InstanceId,
  to: InstanceId,
): InstanceId[][] {
  return shortestPathsOver(state, openConnections(ctx, state), from, to);
}

/**
 * Every shortest path from `from` to `to` along `edges`, as `shortestPaths` finds them over all
 * open connections: for a search that leaves some out (a hunter going around barriers).
 */
export function shortestPathsOver(
  state: GameState,
  edges: readonly Edge[],
  from: InstanceId,
  to: InstanceId,
): InstanceId[][] {
  if (!isLocationInPlay(state, from) || !isLocationInPlay(state, to)) return [];
  return pathsBack(shortestPathPredecessors(edges, from, to), from, to);
}

/** The distinct locations `paths` (from `shortestPaths`) go to first: where a one-step move along them can go. */
export function firstSteps(paths: readonly (readonly InstanceId[])[]): InstanceId[] {
  return unique(paths.flatMap((path) => path.slice(1, 2)));
}

/**
 * Whether the card is a location currently on a map. Named for locations
 * because "in play" is a broader game-rule notion (any card in a play area).
 */
export function isLocationInPlay(state: GameState, id: InstanceId): boolean {
  return state.cards[id]?.zone.kind === 'location';
}

/**
 * The card `id` as a location on a map, for a command that names a
 * destination; rejects an unknown card (`unknownCard`) and any other card
 * (`notALocation`).
 */
export function requireLocationInPlay(state: GameState, id: InstanceId): CardInstance {
  const card = requireCard(state.cards, id);
  if (card.zone.kind !== 'location')
    throw new CommandRejected({ code: 'notALocation', cardId: id });
  return card;
}

/** The location cards currently on a map, in card order. */
export function locationsInPlay(ctx: EngineContext, state: GameState): CardInstance[] {
  return cardsOfType(ctx, state, 'location').filter((card) => isLocationInPlay(state, card.id));
}

/**
 * The locations in play that match `filter` (`matchesCard`, so a blank text box drops their
 * traits): the places an act's "when an investigator enters …" objective names.
 */
export function locationsMatching(
  ctx: EngineContext,
  state: GameState,
  filter: CardFilter,
): CardInstance[] {
  return locationsInPlay(ctx, state).filter((card) => matchesCard(ctx, state, card, filter));
}

/**
 * The location cards with `name` (see `cardsNamed`: an unrevealed one in play by its unrevealed
 * side's name); with `inPlay` only
 * those on a map. Without it a location that is set aside or out of the game
 * counts too, which lets a spawn tell "no such location" from "not in play".
 */
export function locationsNamed(
  ctx: EngineContext,
  state: GameState,
  name: string,
  { inPlay = false }: { inPlay?: boolean } = {},
): CardInstance[] {
  const named = cardsNamed(ctx, state, name, { typeCode: 'location' });
  return inPlay ? named.filter((card) => isLocationInPlay(state, card.id)) : named;
}

/**
 * The number of connections on a shortest path from `from` to `to` (Rules Reference, "Nearest"),
 * Infinity when there is none: the FAQ on Mysterious Chanting treats such a location as an
 * infinite number of locations away. While a card connects adjacent locations (Before the Black
 * Throne), empty space "counts as a location for the purposes of determining the distance between
 * two locations": a path may step through the empty space adjacent to a location or to other
 * empty space, though nothing can move there. Movement itself (`shortestPaths`, hunters) still
 * goes from location to location.
 */
export function distance(
  ctx: EngineContext,
  state: GameState,
  from: InstanceId,
  to: InstanceId,
): number {
  if (!isLocationInPlay(state, from) || !isLocationInPlay(state, to)) return Infinity;
  const edges = openConnections(ctx, state);
  const across = connectsAdjacentLocations(ctx, state)
    ? emptySpaceSteps(state)
    : new Map<DistanceNode, DistanceNode[]>();
  const steps = (node: DistanceNode): readonly DistanceNode[] => [
    ...(isEmptySpaceNode(node) ? [] : neighboursOver(edges, node)),
    ...(across.get(node) ?? []),
  ];
  const seen = new Set<DistanceNode>([from]);
  let frontier: DistanceNode[] = [from];
  for (let length = 0; frontier.length > 0; length++) {
    if (frontier.includes(to)) return length;
    const next: DistanceNode[] = [];
    for (const node of frontier.flatMap(steps)) {
      if (seen.has(node)) continue;
      seen.add(node);
      next.push(node);
    }
    frontier = next;
  }
  return Infinity;
}

/**
 * The steps empty space adds to a distance (`distance`): from each empty space cell to every
 * location and empty space one card step from it on its map, and back. Keys are location ids and
 * `emptySpaceNode`s.
 */
function emptySpaceSteps(state: GameState): Map<DistanceNode, DistanceNode[]> {
  const steps = new Map<DistanceNode, DistanceNode[]>();
  const link = (a: DistanceNode, b: DistanceNode) => {
    steps.set(a, [...(steps.get(a) ?? []), b]);
    steps.set(b, [...(steps.get(b) ?? []), a]);
  };
  for (const [mapId, map] of Object.entries(state.board.maps) as [MapId, GameMap][]) {
    const spaces = map.emptySpace ?? [];
    const placed = mapLocations(state, mapId).flatMap((id) => {
      const at = map.layout[id];
      return at ? [{ node: id, at }] : [];
    });
    spaces.forEach((at, i) => {
      const node = emptySpaceNode(mapId, at);
      for (const location of placed) if (adjacentCells(at, location.at)) link(node, location.node);
      for (const other of spaces.slice(i + 1))
        if (adjacentCells(at, other)) link(node, emptySpaceNode(mapId, other));
    });
  }
  return steps;
}

/** A cell of empty space as a step of a distance (`distance`), told apart from location ids. */
type EmptySpaceNode = Brand<string, 'EmptySpaceNode'>;

/** A step of a distance: a location, or empty space, which counts as one there. */
type DistanceNode = InstanceId | EmptySpaceNode;

const EMPTY_SPACE_PREFIX = 'emptySpace:';

/** The node of the empty space in cell `at` of map `mapId`. */
function emptySpaceNode(mapId: MapId, { column, row }: GridCell): EmptySpaceNode {
  return `${EMPTY_SPACE_PREFIX}${mapId}:${column},${row}` as EmptySpaceNode;
}

function isEmptySpaceNode(node: DistanceNode): node is EmptySpaceNode {
  return node.startsWith(EMPTY_SPACE_PREFIX);
}

/**
 * Breadth-first search from `from`, stopping after the level that reaches `to`.
 * Maps each visited location to all its neighbours one step closer to `from`.
 */
function shortestPathPredecessors(
  edges: readonly Edge[],
  from: InstanceId,
  to: InstanceId,
): Map<InstanceId, InstanceId[]> {
  const predecessors = new Map<InstanceId, InstanceId[]>([[from, []]]);
  let frontier = [from];
  while (frontier.length > 0 && !predecessors.has(to)) {
    const next: InstanceId[] = [];
    for (const current of frontier) {
      for (const neighbour of neighboursOver(edges, current)) {
        const known = predecessors.get(neighbour);
        if (known === undefined) {
          predecessors.set(neighbour, [current]);
          next.push(neighbour);
        } else if (next.includes(neighbour)) {
          // Discovered earlier on this same level, so this is an equally short route.
          known.push(current);
        }
      }
    }
    frontier = next;
  }
  return predecessors;
}

/** Expands the predecessor map into the paths ending at `to`. */
function pathsBack(
  predecessors: ReadonlyMap<InstanceId, InstanceId[]>,
  from: InstanceId,
  to: InstanceId,
): InstanceId[][] {
  if (!predecessors.has(to)) return [];
  if (to === from) return [[from]];
  return (predecessors.get(to) ?? []).flatMap((previous) =>
    pathsBack(predecessors, from, previous).map((path) => [...path, to]),
  );
}

/**
 * Rejects `cardId` unless it is a known location card. Where it currently is
 * does not matter: connections may name locations that are still set aside.
 */
export function validateLocationCard(
  ctx: EngineContext,
  cards: Readonly<Record<InstanceId, CardInstance>>,
  cardId: InstanceId,
): void {
  const card = requireCard(cards, cardId);
  if (cardStats(ctx.cards, card.code).typeCode !== 'location')
    throw new CommandRejected({ code: 'notALocation', cardId });
}

/**
 * Rejects starting maps whose connections name non-locations or self-loops, or
 * repeat an edge (also across maps, since an edge is stored on exactly one map).
 * The ends may be on any map; see `AddConnection` for who owns a cross-map edge.
 */
export function validateConnections(
  ctx: EngineContext,
  cards: Readonly<Record<InstanceId, CardInstance>>,
  maps: Readonly<Record<MapId, GameMap>>,
): void {
  const edges = Object.values(maps).flatMap((map) => map.connections);
  edges.forEach((edge, i) => {
    validateEnds(ctx, cards, edge);
    if (edges.slice(0, i).some((earlier) => sameEdge(earlier, edge)))
      throw new CommandRejected({ code: 'duplicateConnection', from: edge.from, to: edge.to });
  });
}

/**
 * Checks a map's book layout: every cell belongs to one of the map's own locations (`onMap`) and
 * is a pair of non-negative integers, so a typo in scenario data fails at setup, not on screen.
 */
export function validateLayout(mapId: MapId, map: GameMap, onMap: ReadonlySet<InstanceId>): void {
  for (const [cardId, { column, row }] of Object.entries(map.layout) as [InstanceId, GridCell][]) {
    if (!onMap.has(cardId)) throw new CommandRejected({ code: 'layoutNotOnMap', cardId, mapId });
    validateGridCell(cardId, { column, row });
  }
}

/** Rejects a layout cell for `cardId` that is not a pair of non-negative integers. */
export function validateGridCell(cardId: InstanceId, { column, row }: GridCell): void {
  if (!isNonNegativeInteger(column) || !isNonNegativeInteger(row))
    throw new CommandRejected({ code: 'invalidGridCell', cardId, column, row });
}

/** Rejects an edge whose ends are not known location cards, or are the same card. */
export function validateEnds(
  ctx: EngineContext,
  cards: Readonly<Record<InstanceId, CardInstance>>,
  edge: Edge,
): void {
  validateLocationCard(ctx, cards, edge.from);
  validateLocationCard(ctx, cards, edge.to);
  if (edge.from === edge.to)
    throw new CommandRejected({ code: 'selfConnection', cardId: edge.from });
}

/**
 * The events of revealing a location: it flips and, if it has clues, they are
 * placed (its printed `clues`, resolved for the player count – the same amount
 * setup places on locations that start revealed), unless a card forbids placing clues
 * there (`placeClues`, Where Doom Awaits' act 2), read on the revealed side. For
 * `RevealLocation` and for a move onto an unrevealed location. Rejects a card that is not a
 * location in play or is already revealed.
 */
export function revealEvents(
  ctx: EngineContext,
  state: GameState,
  locationId: InstanceId,
): (CardFlipped | TokensChanged)[] {
  const card = requireCard(state.cards, locationId);
  if (card.zone.kind !== 'location')
    throw new CommandRejected({ code: 'notALocation', cardId: card.id });
  if (card.faceUp) throw new CommandRejected({ code: 'alreadyRevealed', cardId: card.id });

  const flipped: CardFlipped = { type: 'CardFlipped', cardId: card.id, faceUp: true };
  // Read on the revealed side, so a "cannot" the location itself prints there counts too.
  const revealed = { ...card, faceUp: true };
  const after = { ...state, cards: { ...state.cards, [card.id]: revealed } };
  return [flipped, ...printedCluesPlaced(ctx, after, card.id)];
}

/**
 * The printed clues placed on a revealed location (`TokensChanged`), for the player count: none
 * when it prints none, or when a "cannot" forbids placing clues on it. Revealing a location places
 * them (`revealEvents`), and so does a single-sided location entering play face up
 * (`PutLocationIntoPlay.withClues`).
 */
export function printedCluesPlaced(
  ctx: EngineContext,
  state: GameState,
  locationId: InstanceId,
): TokensChanged[] {
  const card = requireCard(state.cards, locationId);
  const printed = cardStats(ctx.cards, card.code).clues;
  const clues = printed ? resolveValue(printed, state.meta.playerCount) : 0;
  if (clues === 0 || isRestricted(ctx, state, card, 'placeClues')) return [];
  return [{ type: 'TokensChanged', cardId: card.id, token: 'clue', delta: clues }];
}
