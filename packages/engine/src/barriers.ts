import { sum, withoutKey } from '@arkham/util';

import { neighbours, requireLocationInPlay } from './board';
import type { EngineContext } from './cards';
import type { ChangeBarriers } from './commands';
import type { BarriersChanged } from './events';
import type { InstanceId } from './ids';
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
export function barriersOfLocation(state: GameState, location: InstanceId): Barriers[] {
  return barriersOnBoardAround(state.board, location);
}

/**
 * "The number of barriers between your location and all connecting locations" (In Too Deep's
 * elder thing): the barriers of `location` added up.
 */
export function barrierCountAround(state: GameState, location: InstanceId): number {
  return sum(barriersOfLocation(state, location).map(({ count }) => count));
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
  return barriersOnBoardAround(board, location).reduce(
    (changed, { between }) => withBarriers(changed, between, 0),
    board,
  );
}

function barriersOnBoardAround(board: Board, location: InstanceId): Barriers[] {
  return (board.barriers ?? []).filter(({ between }) => between.includes(location));
}

/**
 * The events of `ChangeBarriers`, which the setup's barriers go through too: the count between
 * the two locations moves by `delta`, never below none. A barrier is "placed between two
 * locations" along their connection, so placing one needs a connection either way; removing one
 * does not, as it only clears what is there.
 */
export function barriersChangedEvents(
  ctx: EngineContext,
  state: GameState,
  cmd: ChangeBarriers,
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
  const from = barriersBetween(state, a, b);
  const to = Math.max(0, from + cmd.delta);
  return from === to ? [] : [{ type: 'BarriersChanged', between: [a, b], from, to }];
}
