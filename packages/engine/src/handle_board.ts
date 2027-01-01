import {
  requireLocationInPlay,
  allConnections,
  locationsInPlay,
  allowsEveryMove,
  allowsSomeMove,
  printedCluesPlaced,
  revealEvents,
  sameEdge,
  uncutPrintedConnections,
  validateConnections,
  validateEnds,
  validateGridCell,
  validateLayout,
  validateLocationCard,
  isLocationInPlay,
} from './board';
import { cardStats, type EngineContext } from './cards';
import { groupBy, isNonNegativeInteger } from '@arkham/util';
import type {
  AddConnection,
  ConnectUntil,
  FinishExploration,
  AddMap,
  MoveLocationOnMap,
  LayLocationsInLine,
  PlaceEmptySpace,
  RemoveEmptySpace,
  PutLocationIntoPlay,
  PutLocationsBeside,
  PutColumnAhead,
  RemoveConnection,
  RemoveLocation,
  RevealLocation,
} from './commands';
import { isInPlay } from './doom';
import { isEmptyLocation, readyEnemyEngagements } from './engagement';
import { investigatorMoveEvents } from './investigator_moves';
import { activeInvestigator, findInvestigator, isActiveInvestigator } from './investigators';
import { isKeptInPlace } from './restrictions';
import type {
  Event,
  CardFlipped,
  CardMoved,
  ConnectedUntil,
  ConnectionChanged,
  DecisionRequested,
  EmptySpaceRemoved,
  LayoutCellSet,
  LocationPutInFrontOf,
  MapAdded,
  MapLayoutShifted,
  PickedAtRandom,
  TokensChanged,
} from './events';
import { clearTokensEvents, discardEncounterCard, moveCardEvent, shuffleZone } from './placement';
import { cardsInZone, requireCard } from './lookup';
import { pickDistinct } from './rng';
import { replay } from './reducer';
import { vehiclesAt } from './vehicles';
import {
  cellBeside,
  createMap,
  hasEmptySpace,
  layoutOf,
  locationAtCell,
  mapLocations,
  GRID_CELLS_PER_CARD,
  type Edge,
  type GameMap,
  type GridCell,
  sideAwayFrom,
  type MapSide,
} from './map';
import { CommandRejected } from './rejection';
import {
  decisionId,
  type InstanceId,
  type InvestigatorId,
  type MapId,
  optionId,
  targetOption,
} from './ids';
import { cardOptionLabels, requestDecision } from './decisions';
import type { CardInstance, GameState } from './state';
import { atLocation, attachedTo, outOfGame, setAside, victoryDisplay } from './zone';
import { isCleared } from './victory';
import { investigatorLeavesEvents } from './elimination';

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

/** `ConnectUntil`: the connection for a while between two different locations in play, else nothing. */
export function handleConnectUntil(
  state: GameState,
  { from, to, until }: ConnectUntil,
): ConnectedUntil[] {
  if (from === to || !isLocationInPlay(state, from) || !isLocationInPlay(state, to)) return [];
  return [{ type: 'ConnectedUntil', connection: { from, to, until } }];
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
 * `locationId` entering play at cell `at` of map `mapId`, as `PutLocationIntoPlay` puts it: the
 * map shifted first when the cell lies left of the first column or above the first row, so every
 * cell stays a whole number of 0 or more (the Cosmos and the Tidal Tunnels have no edge).
 */
export function putLocationIntoPlayAt(
  ctx: EngineContext,
  state: GameState,
  locationId: InstanceId,
  mapId: MapId,
  at: GridCell,
): Event[] {
  const by = { column: Math.max(0, -at.column), row: Math.max(0, -at.row) };
  const shift: MapLayoutShifted[] =
    by.column === 0 && by.row === 0 ? [] : [{ type: 'MapLayoutShifted', mapId, by }];
  const placed = handlePutLocationIntoPlay(ctx, replay(shift, state), {
    type: 'PutLocationIntoPlay',
    locationId,
    mapId,
    at: { column: at.column + by.column, row: at.row + by.row },
  });
  return [...shift, ...placed];
}

/** `PutLocationsBeside`: see the command. */
export function handlePutLocationsBeside(
  ctx: EngineContext,
  state: GameState,
  cmd: PutLocationsBeside,
): Event[] {
  const location = requireLocationInPlay(state, cmd.locationId);
  const mapId = location.zone.kind === 'location' ? location.zone.mapId : undefined;
  const at = mapId === undefined ? undefined : state.board.maps[mapId]?.layout[location.id];
  if (mapId === undefined || at === undefined)
    throw new CommandRejected({ code: 'notALocation', cardId: location.id });
  if (cmd.awayFrom !== undefined) {
    const { awayFrom, ...rest } = cmd;
    const sides = cmd.sides.map((side) => sideAwayFrom(state, location.id, side, awayFrom));
    return handlePutLocationsBeside(ctx, state, { ...rest, sides });
  }
  const free = cmd.sides.filter(
    (side) => locationAtCell(state, mapId, cellBeside(at, side)) === undefined,
  );
  const left = cardsInZone(state, cmd.from).length;
  if (left === 0 || free.length === 0) return [];
  // The card names places, not an order, and no one to choose: when the deck can't fill them all,
  // the lead decides which get a card (Rules Reference, "Choices, and the Grim Rule").
  if (left < free.length) return whichPlaceBeside(state, cmd, location.id, free);
  const events: Event[] = [];
  let current = state;
  for (const side of free) {
    const top = cardsInZone(current, cmd.from)[0];
    // Read afresh: a shift for an earlier side has moved the location's own cell.
    const cell = current.board.maps[mapId]?.layout[location.id];
    if (top === undefined || cell === undefined) break;
    const placed = putLocationIntoPlayAt(ctx, current, top, mapId, cellBeside(cell, side));
    events.push(...placed);
    current = replay(placed, current);
  }
  return events;
}

/** `PutColumnAhead`: see the command. */
export function handlePutColumnAhead(
  ctx: EngineContext,
  state: GameState,
  cmd: PutColumnAhead,
): Event[] {
  const location = requireLocationInPlay(state, cmd.locationId);
  const mapId = location.zone.kind === 'location' ? location.zone.mapId : undefined;
  const layout = mapId === undefined ? undefined : state.board.maps[mapId]?.layout;
  const at = layout?.[location.id];
  if (mapId === undefined || layout === undefined || at === undefined)
    throw new CommandRejected({ code: 'notALocation', cardId: location.id });
  const ahead = mapLocations(state, mapId).some((id) => (layout[id]?.column ?? 0) > at.column);
  if (ahead || cmd.count < 1) return [];
  const top = cardsInZone(state, cmd.first).slice(0, 1);
  const fill = cardsInZone(state, setAside)
    .filter((id) => requireCard(state.cards, id).code === cmd.fillWith)
    .slice(0, cmd.count - 1);
  const cards = [...top, ...fill];
  // The column centres on the revealed location's row, one card height between its places.
  const above = Math.floor(((cards.length - 1) * GRID_CELLS_PER_CARD) / 2);
  const events: Event[] = [];
  let current = state;
  const picks = pickDistinct(cards, cards.length, state.meta.rngState);
  for (const [index, [card, rngState]] of picks.entries()) {
    const picked: PickedAtRandom = { type: 'PickedAtRandom', picked: { card }, rngState };
    // Read afresh: a place above the first row shifts the map, the revealed location with it.
    const from = current.board.maps[mapId]?.layout[location.id] ?? at;
    const cell = {
      column: from.column + GRID_CELLS_PER_CARD,
      row: from.row - above + index * GRID_CELLS_PER_CARD,
    };
    const placed = putLocationIntoPlayAt(ctx, replay([picked], current), card, mapId, cell);
    events.push(picked, ...placed);
    current = replay([picked, ...placed], current);
  }
  return events;
}

/** `SetAsideRoadBehind`: see the command. */
export function handleSetAsideRoadBehind(ctx: EngineContext, state: GameState): Event[] {
  const events: Event[] = [];
  let current = state;
  for (const id of roadBehind(ctx, state)) {
    const removed = handleRemoveLocation(ctx, current, {
      type: 'RemoveLocation',
      locationId: id,
      to: setAside,
      victory: true,
    });
    events.push(...removed);
    current = replay(removed, current);
  }
  return events;
}

/** The locations `SetAsideRoadBehind` takes out of play, in the order it takes them. */
function roadBehind(ctx: EngineContext, state: GameState): InstanceId[] {
  return (Object.entries(state.board.maps) as [MapId, GameMap][]).flatMap(([mapId, map]) => {
    const columns = groupBy(
      mapLocations(state, mapId).flatMap((id) => {
        const at = map.layout[id];
        return at ? [{ id, column: at.column }] : [];
      }),
      ({ column }) => column,
    ).sort((left, right) => left.key - right.key);
    const investigatorColumns = state.investigators.flatMap(({ status, locationId }) => {
      const column = status === 'active' && locationId ? map.layout[locationId]?.column : undefined;
      return column === undefined ? [] : [column];
    });
    const rearmost = columns.findIndex(({ key }) => investigatorColumns.includes(key));
    // A map no investigator is on has no rearmost investigator to stop before: it stays whole.
    const behind = rearmost === -1 ? [] : columns.slice(0, Math.max(0, rearmost - 1));
    const stop = behind.findIndex(({ items }) =>
      items.some(
        ({ id }) => !isEmptyLocation(ctx, state, id) || vehiclesAt(ctx, state, id).length > 0,
      ),
    );
    return (stop === -1 ? behind : behind.slice(0, stop)).flatMap(({ items }) =>
      items.map(({ id }) => id),
    );
  });
}

/**
 * Asks the lead which of the `free` places beside `locationId` the deck's top card goes to, when it
 * holds fewer cards than there are places. Each option puts it there and then goes on with the
 * other places, which asks again while the deck still falls short.
 */
function whichPlaceBeside(
  state: GameState,
  cmd: PutLocationsBeside,
  locationId: InstanceId,
  free: readonly MapSide[],
): DecisionRequested[] {
  return requestDecision(state, {
    id: decisionId(`placeBeside:${locationId}`),
    kind: 'chooseOption',
    subject: locationId,
    decider: { kind: 'lead' },
    prompt: 'decision.choosePlaceBeside',
    options: free.map((side) => ({
      id: optionId(side),
      label: `decision.placeBeside.${side}`,
      commands: [
        { ...cmd, sides: [side] },
        { ...cmd, sides: free.filter((other) => other !== side) },
      ],
    })),
  });
}

/**
 * `PutLocationIntoPlay`: the map must be on the board and the card a location
 * card outside play. It stays unrevealed, as a location put into play is
 * unless the card says otherwise. In front of an investigator it enters only
 * in front of one still in the game: an eliminated investigator has no play
 * area to put it before.
 */
export function handlePutLocationIntoPlay(
  ctx: EngineContext,
  state: GameState,
  cmd: PutLocationIntoPlay,
): Event[] {
  if (!state.board.maps[cmd.mapId])
    throw new CommandRejected({ code: 'unknownMap', mapId: cmd.mapId });
  validateLocationCard(ctx, state.cards, cmd.locationId);
  const card = requireCard(state.cards, cmd.locationId);
  if (isInPlay(state, card))
    throw new CommandRejected({ code: 'cardAlreadyInPlay', cardId: card.id });
  if (cmd.inFrontOf !== undefined) activeInvestigator(state, cmd.inFrontOf);
  if (cmd.at !== undefined) {
    validateGridCell(card.id, cmd.at);
    if (locationAtCell(state, cmd.mapId, cmd.at) !== undefined)
      throw cellOccupied(cmd.mapId, cmd.at);
  }
  const cell: (EmptySpaceRemoved | LayoutCellSet)[] =
    cmd.at === undefined
      ? []
      : [
          ...(hasEmptySpace(state, cmd.mapId, cmd.at)
            ? [{ type: 'EmptySpaceRemoved' as const, mapId: cmd.mapId, at: cmd.at }]
            : []),
          { type: 'LayoutCellSet', mapId: cmd.mapId, cardId: card.id, at: cmd.at },
        ];
  const inFront: LocationPutInFrontOf[] =
    cmd.inFrontOf === undefined
      ? []
      : [{ type: 'LocationPutInFrontOf', cardId: card.id, investigatorId: cmd.inFrontOf }];
  // The explorer put it into play ("after you put Burial Pit into play by exploring"), so its
  // `enteredPlay` window names them.
  const moved: CardMoved = {
    ...moveCardEvent(card, { kind: 'location', mapId: cmd.mapId }),
    ...(card.exploredBy !== undefined && { by: card.exploredBy }),
  };
  // Turned face up before it moves, as a location turned over in play would set off its revelation
  // again (`PutLocationIntoPlay.withClues`).
  const turnedUp: CardFlipped[] =
    cmd.withClues && !card.faceUp ? [{ type: 'CardFlipped', cardId: card.id, faceUp: true }] : [];
  const entered = [...turnedUp, moved, ...cell, ...inFront];
  const placed = cmd.withClues
    ? [...entered, ...printedCluesPlaced(ctx, replay(entered, state), card.id)]
    : entered;
  if (card.exploredBy === undefined) return placed;
  const inPlay = replay(placed, state);
  const revealed = card.faceUp ? [] : revealEvents(ctx, inPlay, card.id);
  const found = [...placed, ...revealed];
  // With its explorer out of the game nobody is left to end the exploration from the card's ability.
  const waitsForItsAbility =
    cardStats(ctx.cards, card.code).explorerMovesLater &&
    isActiveInvestigator(state, card.exploredBy);
  if (waitsForItsAbility) return found;
  // Should the players take the other one off by hand before it is placed, the move is theirs too.
  const other = card.exploredAlongside && requireCard(inPlay.cards, card.exploredAlongside);
  if (other?.exploredBy !== undefined) return found;
  if (other !== undefined && isInPlay(inPlay, other)) {
    const question = askWhichWay(ctx, inPlay, card.exploredBy, [other.id, card.id]);
    if (question !== undefined) return [...found, ...question];
  }
  const finished = handleFinishExploration(ctx, replay(revealed, inPlay), {
    type: 'FinishExploration',
    locationId: card.id,
    investigatorId: card.exploredBy,
  });
  return [...found, ...finished];
}

/**
 * "Put both of those locations into play and choose 1 to move to" (Forked Path): the explorer's
 * choice between the two found locations, whose answer ends the exploration. None for an explorer
 * who can't move there, having left the game or being kept where they are.
 */
function askWhichWay(
  ctx: EngineContext,
  state: GameState,
  explorer: InvestigatorId,
  found: readonly InstanceId[],
): DecisionRequested[] | undefined {
  if (!isActiveInvestigator(state, explorer)) return undefined;
  const { locationId } = activeInvestigator(state, explorer);
  if (locationId === undefined || isKeptInPlace(ctx, state, activeInvestigator(state, explorer)))
    return undefined;
  const labels = cardOptionLabels(ctx, state, found);
  return requestDecision(state, {
    id: decisionId(`exploredWay:${locationId}`),
    kind: 'chooseLocation',
    subject: locationId,
    decider: { kind: 'investigator', investigatorId: explorer },
    prompt: 'decision.chooseLocationToMove',
    options: found.map((id, i) => ({
      id: targetOption(id),
      label: labels[i] ?? id,
      target: id,
      commands: [{ type: 'FinishExploration', locationId: id, investigatorId: explorer }],
    })),
  });
}

/** `FinishExploration`: the explorer's move to the location they found, unless they stay, then the end. */
export function handleFinishExploration(
  ctx: EngineContext,
  state: GameState,
  { locationId, investigatorId, stays }: FinishExploration,
): Event[] {
  const moves = stays ? [] : explorerMoves(ctx, state, locationId, investigatorId);
  const from = findInvestigator(state, investigatorId)?.locationId;
  return [
    ...moves,
    {
      type: 'ExplorationEnded',
      cardId: locationId,
      investigatorId,
      ...(from !== undefined && { from }),
    },
  ];
}

/**
 * `MoveLocationOnMap`: a location on a map takes a free cell of that map, keeping all it holds,
 * since only where the map draws it changes. A cell with empty space is no free cell: nothing can
 * enter empty space, and moving a location is no new location entering play that covers it.
 */
export function handleMoveLocationOnMap(state: GameState, cmd: MoveLocationOnMap): Event[] {
  const location = requireCard(state.cards, cmd.locationId);
  if (location.zone.kind !== 'location')
    throw new CommandRejected({ code: 'notALocation', cardId: location.id });
  const { mapId } = location.zone;
  validateGridCell(location.id, cmd.at);
  if (locationAtCell(state, mapId, cmd.at) !== undefined || hasEmptySpace(state, mapId, cmd.at))
    throw cellOccupied(mapId, cmd.at);
  return [{ type: 'LayoutCellSet', mapId, cardId: location.id, at: cmd.at }];
}

/** `LayLocationsInLine`: see the command. */
export function handleLayLocationsInLine(
  ctx: EngineContext,
  state: GameState,
  cmd: LayLocationsInLine,
): (LayoutCellSet | DecisionRequested)[] {
  const { zone } = requireLocationInPlay(state, cmd.left);
  const mapId = zone.kind === 'location' ? zone.mapId : undefined;
  if (mapId === undefined || cmd.left === cmd.right) return [];
  const onMap = mapLocations(state, mapId);
  if (!onMap.includes(cmd.right)) return [];
  const settled = cmd.settled ?? [];
  const placed = [cmd.left, ...settled, cmd.right];
  const unplaced = groupBy(
    onMap.filter((id) => !placed.includes(id)),
    (id) => requireCard(state.cards, id).tokens[cmd.fewestFirst] ?? 0,
  ).sort((fewer, more) => fewer.key - more.key);
  const tie = unplaced.findIndex(({ items }) => items.length > 1);
  const beforeTie = (tie === -1 ? unplaced : unplaced.slice(0, tie)).flatMap(({ items }) => items);
  const inOrder = [...settled, ...beforeTie];
  const tied = unplaced[tie];
  if (tied) return whichComesNextInLine(ctx, state, { ...cmd, settled: inOrder }, tied.items);
  return [cmd.left, ...inOrder, cmd.right].map((cardId, index) => ({
    type: 'LayoutCellSet',
    mapId,
    cardId,
    at: { column: index * GRID_CELLS_PER_CARD, row: 0 },
  }));
}

/**
 * Asks the lead which of the `tied` locations takes the next place of the line from the left; each
 * option settles it and goes on with the rest, which asks again while several are left tied.
 */
function whichComesNextInLine(
  ctx: EngineContext,
  state: GameState,
  cmd: LayLocationsInLine & { settled: readonly InstanceId[] },
  tied: readonly InstanceId[],
): DecisionRequested[] {
  const labels = cardOptionLabels(ctx, state, tied);
  return requestDecision(state, {
    id: decisionId(`nextInLine:${cmd.settled.length}`),
    kind: 'chooseLocation',
    decider: { kind: 'lead' },
    prompt: 'decision.chooseNextInLine',
    options: tied.map((id, i) => ({
      id: targetOption(id),
      label: labels[i] ?? id,
      target: id,
      commands: [{ ...cmd, settled: [...cmd.settled, id] }],
    })),
  });
}

function cellOccupied(mapId: MapId, { column, row }: GridCell): CommandRejected {
  return new CommandRejected({ code: 'cellOccupied', mapId, column, row });
}

/** Lays empty space in a free cell of whole, non-negative numbers. */
export function handlePlaceEmptySpace(state: GameState, cmd: PlaceEmptySpace): Event[] {
  if (!state.board.maps[cmd.mapId])
    throw new CommandRejected({ code: 'unknownMap', mapId: cmd.mapId });
  if (!isNonNegativeInteger(cmd.at.column) || !isNonNegativeInteger(cmd.at.row))
    throw new CommandRejected({ code: 'invalidEmptySpaceCell', mapId: cmd.mapId, ...cmd.at });
  if (
    locationAtCell(state, cmd.mapId, cmd.at) !== undefined ||
    hasEmptySpace(state, cmd.mapId, cmd.at)
  )
    throw cellOccupied(cmd.mapId, cmd.at);
  return [{ type: 'EmptySpacePlaced', mapId: cmd.mapId, at: cmd.at }];
}

/** Takes away the empty space in a cell that holds some. */
export function handleRemoveEmptySpace(state: GameState, cmd: RemoveEmptySpace): Event[] {
  if (!hasEmptySpace(state, cmd.mapId, cmd.at))
    throw new CommandRejected({ code: 'noEmptySpace', mapId: cmd.mapId, ...cmd.at });
  return [{ type: 'EmptySpaceRemoved', mapId: cmd.mapId, at: cmd.at }];
}

/**
 * An explored location put into play takes its explorer along ("put it into play and move to
 * it", `CardInstance.exploredBy`), as the explore's own instruction: past any connection, since the
 * players chose where it lies, and paying no cost to enter. It is revealed with its clues first
 * (the guide places them as it is put into play), so an explorer who has left the game meanwhile
 * still leaves the location as it should be. It holds an enemy
 * to engage only when its own ability spawned one before the move (Snake Pit). An explorer a
 * card keeps where they are (`isKeptInPlace`: No Turning Back, Entombed) stays, as "cannot" outranks the instruction; the location is in play all the same.
 */
function explorerMoves(
  ctx: EngineContext,
  state: GameState,
  locationId: InstanceId,
  explorer: InvestigatorId,
): Event[] {
  if (!isActiveInvestigator(state, explorer)) return [];
  if (isKeptInPlace(ctx, state, activeInvestigator(state, explorer))) return [];
  return investigatorMoveEvents(ctx, state, {
    type: 'MoveInvestigator',
    investigatorId: explorer,
    to: locationId,
    ignoreConnections: true,
    paidAtTable: true,
    explored: true,
  });
}

/**
 * Where the people at a removed location go: `destination`, or another location in play that takes
 * the moves into it instead (`CardStats.takesMovesInto`, Realms Beyond), other than `removed`.
 */
function redirectedDestination(
  ctx: EngineContext,
  state: GameState,
  destination: CardInstance,
  removed: CardInstance,
): CardInstance {
  return (
    locationsInPlay(ctx, state).find(
      (location) =>
        location.id !== removed.id &&
        cardStats(ctx.cards, location.code).takesMovesInto === destination.code,
    ) ?? destination
  );
}

/**
 * `RemoveLocation`: each active investigator at the location moves to `moveTo`, or to a location
 * in play that takes moves into it instead (`redirectedDestination`, Realms Beyond), as a card effect
 * moves them (`investigatorMoveEvents`, ignoring connections: an unrevealed destination is
 * revealed), without paying its cost to enter, as the removal is a mandatory instruction (RR
 * "Additional Costs"). Then each enemy still there is placed at `moveTo`. A card that keeps
 * investigators (No Turning Back) or enemies (Barricade) out of `moveTo` is ignored, since they
 * would be at no location otherwise (RR "Being at No Location"). Every other card
 * at the location (a story asset) is discarded, as each card that removes a location says. Then
 * the location leaves play as any card does (RR "Leaves Play"): its attachments are discarded and
 * its tokens returned. Engagement waits until everything has moved, so each enemy engages by the
 * rules once. Without `moveTo` nobody moves: each active investigator there is defeated by the
 * card and every enemy there discarded with the other cards; with `victory` a cleared location
 * (`isCleared`, judged before those defeats) goes to the victory display.
 */
export function handleRemoveLocation(
  ctx: EngineContext,
  state: GameState,
  cmd: RemoveLocation,
): Event[] {
  const location = requireLocationInPlay(state, cmd.locationId);
  const destination =
    cmd.moveTo === undefined
      ? undefined
      : redirectedDestination(ctx, state, requireLocationInPlay(state, cmd.moveTo), location);
  if (destination?.id === location.id)
    throw new CommandRejected({ code: 'removedLocationIsDestination', locationId: location.id });
  // Decided before anyone is defeated there: a defeated investigator's clues land on their
  // location (RR "Elimination"), which would otherwise keep a cleared location out of the display.
  const goesTo =
    cmd.victory && isCleared(ctx, state, location) ? victoryDisplay : (cmd.to ?? outOfGame);
  const events: Event[] = [];
  let current = state;
  const play = (more: readonly Event[]) => {
    events.push(...more);
    current = replay(more, current);
  };
  for (const { id, status, locationId } of state.investigators)
    if (status === 'active' && locationId === location.id)
      play(
        destination === undefined
          ? investigatorLeavesEvents(ctx, current, activeInvestigator(current, id), {
              type: 'InvestigatorDefeated',
              investigatorId: id,
              cause: 'cardEffect',
            })
          : investigatorMoveEvents(
              ctx,
              current,
              {
                type: 'MoveInvestigator',
                investigatorId: id,
                to: destination.id,
                ignoreConnections: true,
                avoidEngagement: true,
                paidAtTable: true,
              },
              { despiteClosure: true },
            ),
      );
  play(
    cardsInZone(current, atLocation(location.id)).flatMap((cardId) => {
      const card = requireCard(current.cards, cardId);
      if (destination === undefined || cardStats(ctx.cards, card.code).typeCode !== 'enemy')
        return discardEncounterCard(ctx, current, card.id);
      return [moveCardEvent(card, atLocation(destination.id))];
    }),
  );
  const removed = requireCard(current.cards, location.id);
  play([
    ...cardsInZone(current, attachedTo(location.id)).flatMap((attachedId) =>
      discardEncounterCard(ctx, current, attachedId),
    ),
    ...clearTokensEvents(removed),
    // A discarded card goes on top of its discard pile (RR "Discard Piles").
    moveCardEvent(removed, goesTo, goesTo.kind === 'encounterDiscard' ? 0 : undefined),
  ]);
  if (goesTo.kind === 'encounterDeck' || goesTo.kind === 'scenarioDeck')
    play([
      { type: 'CardFlipped', cardId: removed.id, faceUp: false },
      ...shuffleZone(current, goesTo),
    ]);
  return [...events, ...readyEnemyEngagements(ctx, current)];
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
