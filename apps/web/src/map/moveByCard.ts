import type { BoardView, InstanceId, InvestigatorId } from '@arkham/engine';

/**
 * Whether a card stops every move from `from` to `to`, a card effect's too: one that keeps anyone
 * out of `to` (the Parlor's barrier) or in `from` (No Turning Back), `LocationView.forbidden`, or a
 * barrier between the two (In Too Deep, `BoardView.barriersBetween`). `from` is undefined for an
 * investigator not on the map yet.
 */
export function isWayBarred(board: BoardView, from: InstanceId | undefined, to: InstanceId) {
  return (
    board.location(to).forbidden?.includes('moveInto') === true ||
    (from !== undefined &&
      (board.location(from).forbidden?.includes('leave') === true ||
        board.barriersBetween(from, to) > 0))
  );
}

/**
 * The locations a card effect may move `investigator` to (`GameActions.move` by card), which the
 * map lights to pick from: every location in play, connected or not, but the one they are at and
 * those a card bars the way to (`isWayBarred`) or whose cost to enter the group can't pay
 * (`BoardView.canEnter`, Underground Cistern), which the engine would refuse.
 */
export function moveByCardTargets(board: BoardView, investigator: InvestigatorId): InstanceId[] {
  const at = board.locationOf(investigator);
  return board.locations
    .filter(
      (location) =>
        location.id !== at && !isWayBarred(board, at, location.id) && board.canEnter(location.id),
    )
    .map((location) => location.id);
}
