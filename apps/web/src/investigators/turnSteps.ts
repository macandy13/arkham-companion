import type { BoardView, InvestigatorView } from '@arkham/engine';

/**
 * Whether the players may start this investigator's turn now: in the investigation phase, while
 * no turn runs, for an active investigator who has not taken one this round, since the players
 * choose the order (`TurnControls`' Start turn).
 */
export function canStartTurn(board: BoardView, investigator: InvestigatorView): boolean {
  return board.phase === 'investigation' && board.turn === undefined && hasTurnToTake(investigator);
}

/** Whether an investigator still takes a turn this round: active, and not taken one yet. */
function hasTurnToTake(investigator: InvestigatorView): boolean {
  return investigator.status === 'active' && investigator.turnTaken === undefined;
}

/**
 * Whether the turn of `ending` is the round's last: no other investigator still takes one
 * (`AdvanceBeforeRoundEnds`, asked before it ends).
 */
export function isLastTurnOfRound(board: BoardView, ending: InvestigatorView): boolean {
  return !board.investigators.some((other) => other.id !== ending.id && hasTurnToTake(other));
}

/**
 * Whether an investigator's turn is the step at hand (MI.13): one runs, or one may start. Then
 * its Start turn or End is the play screen's one brass step and Next stays an outlined pill; once
 * every turn is over, Next is the brass step again.
 */
export function turnIsTheStep(board: BoardView): boolean {
  return (
    board.turn !== undefined ||
    board.investigators.some((investigator) => canStartTurn(board, investigator))
  );
}
