import type { EngineContext } from './cards';
import type { AdjustActions, EndTurn, Resign, SpendActions, StartTurn } from './commands';
import { investigatorLeavesEvents } from './elimination';
import type {
  ActionsAdjusted,
  ActionsReset,
  ActionsSpent,
  Event,
  StepsQueued,
  TurnEnded,
  TurnStarted,
} from './events';
import type { InvestigatorId } from './ids';
import { activeInvestigator, playerOrder } from './investigators';
import { CommandRejected } from './rejection';
import type { GameState, Phase } from './state';

/**
 * Actions every investigator may take in a turn (Rules Reference,
 * "Investigation Phase"); what the scenario start and upkeep step 4.2 set
 * `Investigator.actionsRemaining` to.
 */
export const BASE_ACTIONS_PER_TURN = 3;

/**
 * Upkeep step 4.2 ("reset actions"): one `ActionsReset` per active
 * investigator, back to `BASE_ACTIONS_PER_TURN`.
 */
export function actionsResetEvents(state: GameState): ActionsReset[] {
  return playerOrder(state).map((inv) => ({
    type: 'ActionsReset',
    investigatorId: inv.id,
    actions: BASE_ACTIONS_PER_TURN,
  }));
}

/** `StartTurn`: the group picks the next investigator whose turn begins. */
export function handleStartTurn(state: GameState, cmd: StartTurn): TurnStarted[] {
  requirePhase(state, 'investigation');
  const { turn } = state.meta;
  if (turn)
    throw new CommandRejected({ code: 'turnInProgress', investigatorId: turn.investigatorId });
  const investigator = activeInvestigator(state, cmd.investigatorId);
  if (state.meta.turnsTaken.includes(investigator.id))
    throw new CommandRejected({ code: 'turnAlreadyTaken', investigatorId: investigator.id });
  return [{ type: 'TurnStarted', investigatorId: investigator.id }];
}

/**
 * `EndTurn`: ends the turn in progress, which must be the investigator's.
 * Their unused actions are forfeited (Rules Reference, "Gaining, Spending, and Forfeiting Actions").
 * `TurnEnded` opens the `turnEnds` window for the cards in their threat
 * area (Frozen in Fear's test) and for the location they end it at (Flooded Crypt).
 */
export function handleEndTurn(
  state: GameState,
  cmd: EndTurn,
  strict: boolean,
): (TurnEnded | StepsQueued)[] {
  if (!strict && state.meta.turn?.investigatorId !== cmd.investigatorId) return [];
  // The action that provoked an attack of opportunity is paid for and yet to take effect. No ruling
  // says that "end your turn" takes that effect away, so the turn ends once the action is done.
  if (!strict && state.meta.queue?.some(({ kind }) => kind === 'action'))
    return [
      {
        type: 'StepsQueued',
        steps: [{ kind: 'command', command: cmd, origin: cmd.type }],
        behindHeldAction: true,
      },
    ];
  requirePhase(state, 'investigation');
  requireTurnOf(state, cmd.investigatorId);
  const unused = remainingActions(state, cmd.investigatorId);
  return [
    {
      type: 'TurnEnded',
      investigatorId: cmd.investigatorId,
      ...(unused > 0 && { forfeitedActions: unused }),
    },
  ];
}

/**
 * `Resign`: an action of the investigator's own turn, so the same phase and
 * turn rules as `EndTurn` apply, unless an effect makes them resign `immediately`; the
 * investigator leaves the scenario and the turn ends with them (see `investigatorLeavesEvents`).
 */
export function handleResign(ctx: EngineContext, state: GameState, cmd: Resign): Event[] {
  if (!cmd.immediately) requirePhase(state, 'investigation');
  const investigator = activeInvestigator(state, cmd.investigatorId);
  if (!cmd.immediately) requireTurnOf(state, investigator.id);
  return investigatorLeavesEvents(ctx, state, investigator, {
    type: 'InvestigatorResigned',
    investigatorId: investigator.id,
  });
}

/** Rejects (`turnNotInProgress`) unless it is `investigatorId`'s turn. */
export function requireTurnOf(state: GameState, investigatorId: InvestigatorId): void {
  const { turn } = state.meta;
  if (turn?.investigatorId !== investigatorId)
    throw new CommandRejected({
      code: 'turnNotInProgress',
      investigatorId,
      ...(turn ? { activeInvestigatorId: turn.investigatorId } : {}),
    });
}

/** `AdjustActions`: changes the investigator's remaining actions; as a card asks, no more than remain. */
export function handleAdjustActions(
  state: GameState,
  cmd: AdjustActions,
  strict: boolean,
): ActionsAdjusted[] {
  if (!strict) return cardActionsAdjusted(state, cmd.investigatorId, cmd.delta);
  // Not `-remaining`: with none left that is -0, which a rejection would report.
  const delta =
    cmd.delta === 'allRemaining' ? 0 - remainingActions(state, cmd.investigatorId) : cmd.delta;
  return [actionsAdjusted(state, cmd.investigatorId, delta)];
}

/**
 * `SpendActions`: the investigator pays `amount` of their remaining actions; rejected
 * (`invalidActionAdjustment`) for a negative or fractional amount or more than remain. A free
 * action (`amount` 0) still produces its `ActionsSpent`, since it was taken.
 */
export function handleSpendActions(state: GameState, cmd: SpendActions): ActionsSpent[] {
  const { id, actionsRemaining } = activeInvestigator(state, cmd.investigatorId);
  if (!Number.isInteger(cmd.amount) || cmd.amount < 0 || cmd.amount > actionsRemaining)
    throw new CommandRejected({
      code: 'invalidActionAdjustment',
      investigatorId: id,
      delta: -cmd.amount,
      actionsRemaining,
    });
  return [{ type: 'ActionsSpent', investigatorId: id, amount: cmd.amount, for: cmd.for }];
}

/**
 * The `ActionsAdjusted` of an `AdjustActions` a card asked for: a loss stops at zero remaining
 * actions, so it is none at all once they are gone. Before the investigator's turn it takes from
 * the actions upkeep gave them for this round (Rules Reference, "Action"), so "lose all remaining
 * actions" in the mythos phase leaves them none for their turn; after it, until upkeep, there are
 * none left to take.
 */
function cardActionsAdjusted(
  state: GameState,
  investigatorId: InvestigatorId,
  delta: AdjustActions['delta'],
): ActionsAdjusted[] {
  const remaining = remainingActions(state, investigatorId);
  const actual = delta === 'allRemaining' ? -remaining : Math.max(delta, -remaining);
  return actual === 0 ? [] : [actionsAdjusted(state, investigatorId, actual)];
}

function remainingActions(state: GameState, investigatorId: InvestigatorId): number {
  return activeInvestigator(state, investigatorId).actionsRemaining;
}

/**
 * The `ActionsAdjusted` of `AdjustActions` and of a `ManualAdjust` of kind
 * `actions`: `delta` must be a non-zero integer and the active investigator's
 * remaining actions must not drop below zero. Allowed in any phase and turn:
 * encounter cards take actions away in the mythos phase, and the players
 * count down during the turn, which the engine does not police.
 */
export function actionsAdjusted(
  state: GameState,
  investigatorId: InvestigatorId,
  delta: number,
): ActionsAdjusted {
  const { actionsRemaining } = activeInvestigator(state, investigatorId);
  if (!Number.isInteger(delta) || delta === 0 || actionsRemaining + delta < 0)
    throw new CommandRejected({
      code: 'invalidActionAdjustment',
      investigatorId,
      delta,
      actionsRemaining,
    });
  return { type: 'ActionsAdjusted', investigatorId, delta };
}

/**
 * Rejects leaving the investigation phase (Rules Reference 2.2/2.3: turns
 * follow each other until each investigator has taken one, then the phase
 * ends) while a turn is in progress or an active investigator has not had
 * theirs. Rejecting is simpler than a confirmation and costs the group
 * little: a turn without actions is just `StartTurn` and `EndTurn`.
 */
export function assertTurnsTaken(state: GameState): void {
  const { turn, turnsTaken } = state.meta;
  if (turn)
    throw new CommandRejected({ code: 'turnInProgress', investigatorId: turn.investigatorId });
  const untaken = playerOrder(state)
    .map((inv) => inv.id)
    .filter((id) => !turnsTaken.includes(id));
  if (untaken.length > 0)
    throw new CommandRejected({ code: 'turnsNotTaken', investigatorIds: untaken });
}

function requirePhase(state: GameState, expected: Phase): void {
  if (state.meta.phase !== expected)
    throw new CommandRejected({ code: 'wrongPhase', expected, actual: state.meta.phase });
}
