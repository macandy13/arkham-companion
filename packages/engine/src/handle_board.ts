import {
  allConnections,
  allowsEveryMove,
  allowsSomeMove,
  revealEvents,
  sameEdge,
  uncutPrintedConnections,
  validateConnections,
  validateEnds,
  validateGridCell,
  validateLayout,
  validateLocationCard,
} from './board';
import type { EngineContext } from './cards';
import type {
  AddConnection,
  AddMap,
  PutLocationIntoPlay,
  RemoveConnection,
  RevealLocation,
} from './commands';
import { isInPlay } from './doom';
import type {
  CardFlipped,
  CardMoved,
  ConnectionChanged,
  LayoutCellSet,
  MapAdded,
  TokensChanged,
} from './events';
import { moveCardEvent } from './placement';
import { requireCard } from './lookup';
import { createMap, layoutOf, type Edge } from './map';
import { CommandRejected } from './rejection';
import type { GameState } from './state';

/** `AddConnection`: validates the map and both ends, and rejects an edge that already exists. */
export function handleAddConnection(
  ctx: EngineContext,
  state: GameState,
  cmd: AddConnection,
): [ConnectionChanged] {
  if (!state.board.maps[cmd.mapId])
    throw new CommandRejected({ code: 'unknownMap', mapId: cmd.mapId });
  const edge = validatedEdge(ctx, state, cmd);
  if (allConnections(state).some(({ edge: existing }) => sameEdge(existing, edge)))
    throw new CommandRejected({ code: 'duplicateConnection', from: edge.from, to: edge.to });
  return [{ type: 'ConnectionChanged', change: 'added', mapId: cmd.mapId, edge }];
}

/**
 * `AddMap`: the map must be new and each location a location card outside
 * play, named once; its connections are validated like starting ones,
 * against every edge already on the board.
 */
export function handleAddMap(
  ctx: EngineContext,
  state: GameState,
  cmd: AddMap,
): [MapAdded, ...CardMoved[]] {
  if (state.board.maps[cmd.mapId])
    throw new CommandRejected({ code: 'duplicateMap', mapId: cmd.mapId });
  const map = createMap({ ...cmd.map, layout: layoutOf(cmd.locations) });
  const locationIds = cmd.locations.map(({ id }) => id);
  const moves = locationIds.map((cardId, i): CardMoved => {
    if (locationIds.indexOf(cardId) !== i)
      throw new CommandRejected({ code: 'duplicateCard', cardId });
    validateLocationCard(ctx, state.cards, cardId);
    const card = requireCard(state.cards, cardId);
    if (isInPlay(state, card)) throw new CommandRejected({ code: 'cardAlreadyInPlay', cardId });
    return moveCardEvent(card, { kind: 'location', mapId: cmd.mapId });
  });
  validateConnections(ctx, state.cards, { ...state.board.maps, [cmd.mapId]: map });
  validateLayout(cmd.mapId, map, new Set(locationIds));
  return [{ type: 'MapAdded', mapId: cmd.mapId, map }, ...moves];
}

/**
 * `PutLocationIntoPlay`: the map must be on the board and the card a location
 * card outside play. It stays unrevealed, as a location put into play is
 * unless the card says otherwise.
 */
export function handlePutLocationIntoPlay(
  ctx: EngineContext,
  state: GameState,
  cmd: PutLocationIntoPlay,
): [CardMoved] | [CardMoved, LayoutCellSet] {
  if (!state.board.maps[cmd.mapId])
    throw new CommandRejected({ code: 'unknownMap', mapId: cmd.mapId });
  validateLocationCard(ctx, state.cards, cmd.locationId);
  const card = requireCard(state.cards, cmd.locationId);
  if (isInPlay(state, card))
    throw new CommandRejected({ code: 'cardAlreadyInPlay', cardId: card.id });
  const moved = moveCardEvent(card, { kind: 'location', mapId: cmd.mapId });
  if (cmd.at === undefined) return [moved];
  validateGridCell(card.id, cmd.at);
  return [moved, { type: 'LayoutCellSet', mapId: cmd.mapId, cardId: card.id, at: cmd.at }];
}

/**
 * `RemoveConnection` ("is no longer connected to"): removes the edge from the map that declares
 * it, and cuts what the cards print of it on the map of its `from` location (printed connections
 * are derived, so a cut is all there is to store), so no move it allows is left. Without a
 * declared edge, the cards must print every move it allows; anything else is rejected, unless a
 * card asks (`source`): then it is already gone and nothing changes.
 */
export function handleRemoveConnection(
  ctx: EngineContext,
  state: GameState,
  cmd: RemoveConnection,
  strict: boolean,
): ConnectionChanged[] {
  const edge = validatedEdge(ctx, state, cmd);
  const owned = allConnections(state).find(({ edge: existing }) => sameEdge(existing, edge));
  const printed = uncutPrintedConnections(ctx, state);
  const fromZone = state.cards[edge.from]?.zone;
  const cut: ConnectionChanged[] =
    fromZone?.kind === 'location' && allowsSomeMove(printed, edge)
      ? [{ type: 'ConnectionChanged', change: 'cut', mapId: fromZone.mapId, edge }]
      : [];
  if (owned)
    return [
      { type: 'ConnectionChanged', change: 'removed', mapId: owned.mapId, edge: owned.edge },
      ...cut,
    ];
  if (allowsEveryMove(printed, edge) || !strict) return cut;
  throw new CommandRejected({ code: 'connectionNotFound', from: edge.from, to: edge.to });
}

/** The edge a connection command describes, after checking both ends. */
function validatedEdge(
  ctx: EngineContext,
  state: GameState,
  cmd: AddConnection | RemoveConnection,
): Edge {
  const edge: Edge = { from: cmd.from, to: cmd.to, oneWay: cmd.oneWay ?? false };
  validateEnds(ctx, state.cards, edge);
  return edge;
}

/**
 * `RevealLocation`: flips the location and places its clues (`revealEvents`). A card's reveal
 * (not `strict`) of a location that is face up already does nothing: the players may have
 * flipped it by hand, and The Barrier's reverse side must still resolve its other effects
 * (Rules Reference, "Effects": resolve as much as possible).
 */
export function handleRevealLocation(
  ctx: EngineContext,
  state: GameState,
  cmd: RevealLocation,
  strict: boolean,
): (CardFlipped | TokensChanged)[] {
  const card = state.cards[cmd.locationId];
  if (!strict && card?.zone.kind === 'location' && card.faceUp) return [];
  return revealEvents(ctx, state, cmd.locationId);
}
