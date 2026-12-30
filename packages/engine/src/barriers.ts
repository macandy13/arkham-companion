import { sum, withoutKey } from '@arkham/util';

import { neighbours, openConnections, requireLocationInPlay } from './board';
import { cardStats, type EngineContext } from './cards';
import type { AskedByCard, ChangeBarriers } from './commands';
import type { BarriersChanged } from './events';
import type { InstanceId } from './ids';
import type { Edge } from './map';
import { requireCard } from './lookup';
import { CommandRejected } from './rejection';
import type { Board, GameState } from './state';

/**
 * The barriers between two locations (In Too Deep): resource tokens laid on the path between
 * them, which investigators cannot move along while one or more are there, "even if they are
 * connected". They stand between the two, not on either side, so `between` names the pair in
 * either order. `Board.barriers` keeps one entry per pair with at least one barrier.
 */
export interface Barriers {
  between: readonly [InstanceId, InstanceId];
  count: number;
}

/** Whether `barriers` stand between `a` and `b`, in whichever order they were named. */
function joins(barriers: Barriers, a: InstanceId, b: InstanceId): boolean {
  const [one, other] = barriers.between;
  return (one === a && other === b) || (one === b && other === a);
}

/** How many barriers stand between locations `a` and `b`: none unless an effect placed some. */
export function barriersBetween(state: GameState, a: InstanceId, b: InstanceId): number {
  return state.board.barriers?.find((barriers) => joins(barriers, a, b))?.count ?? 0;
}

/**
 * The barriers between `location` and each location it shares barriers with, which are its
 * connecting locations, as only a connection takes a barrier (`ChangeBarriers`).
 */
export function barriersOfLocation(board: Board, location: InstanceId): Barriers[] {
  return (board.barriers ?? []).filter(({ between }) => between.includes(location));
}

/**
 * "The number of barriers between your location and all connecting locations" (In Too Deep's
 * elder thing): the barriers of `location` added up.
 */
export function barrierCountAround(state: GameState, location: InstanceId): number {
  return sum(barriersOfLocation(state.board, location).map(({ count }) => count));
}

/** The location on the other side of `barriers` from `location`. */
export function acrossBarriers(barriers: Barriers, location: InstanceId): InstanceId {
  const [one, other] = barriers.between;
  return one === location ? other : one;
}

/**
 * `board` with `count` barriers between `a` and `b`, the pair's entry dropped at none, so the
 * board lists only paths that hold a barrier.
 */
export function withBarriers(
  board: Board,
  [a, b]: readonly [InstanceId, InstanceId],
  count: number,
): Board {
  const others = (board.barriers ?? []).filter((barriers) => !joins(barriers, a, b));
  const barriers = count > 0 ? [...others, { between: [a, b] as const, count }] : others;
  return barriers.length > 0 ? { ...board, barriers } : withoutKey(board, 'barriers');
}

/** `board` without the barriers around `location`, which has left play and takes none with it. */
export function withoutBarriersAround(board: Board, location: InstanceId): Board {
  return barriersOfLocation(board, location).reduce(
    (changed, { between }) => withBarriers(changed, between, 0),
    board,
  );
}

/**
 * The events of `ChangeBarriers`, which the setup's barriers go through too: the count between
 * the two locations moves by `delta`, never below none. A barrier is "placed between two
 * locations" along their connection, so placing one needs a connection either way; removing one
 * does not, as it only clears what is there. A card effect (one with a `source`) places none next
 * to a location that refuses them (`CardStats.refusesBarriers`, Desolate Coastline); the players
 * by hand still can, as a correction.
 */
export function barriersChangedEvents(
  ctx: EngineContext,
  state: GameState,
  cmd: ChangeBarriers & AskedByCard,
): BarriersChanged[] {
  const [a, b] = cmd.between;
  requireLocationInPlay(state, a);
  requireLocationInPlay(state, b);
  if (a === b) throw new CommandRejected({ code: 'selfConnection', cardId: a });
  if (!Number.isInteger(cmd.delta) || cmd.delta === 0)
    throw new CommandRejected({ code: 'invalidTokenDelta', delta: cmd.delta });
  if (
    cmd.delta > 0 &&
    !neighbours(ctx, state, a).includes(b) &&
    !neighbours(ctx, state, b).includes(a)
  )
    throw new CommandRejected({ code: 'notConnected', from: a, to: b });
  if (
    cmd.delta > 0 &&
    cmd.source !== undefined &&
    [a, b].some((end) => refusesBarriers(ctx, state, end))
  )
    return [];
  const from = barriersBetween(state, a, b);
  const to = Math.max(0, from + cmd.delta);
  return from === to ? [] : [{ type: 'BarriersChanged', between: [a, b], from, to }];
}

/**
 * Whether card effects cannot place barriers next to `location`: "Card effects cannot place
 * barriers between Desolate Coastline and connecting locations" (`CardStats.refusesBarriers`).
 */
export function refusesBarriers(
  ctx: EngineContext,
  state: GameState,
  location: InstanceId,
): boolean {
  return cardStats(ctx.cards, requireCard(state.cards, location).code).refusesBarriers === true;
}

/**
 * The open connections with no barrier on them (`openConnections`): the paths a hunter in In Too
 * Deep follows first, "the shortest path not blocked by barriers".
 */
export function unbarredConnections(ctx: EngineContext, state: GameState): Edge[] {
  return openConnections(ctx, state).filter(
    (edge) => barriersBetween(state, edge.from, edge.to) === 0,
  );
}
