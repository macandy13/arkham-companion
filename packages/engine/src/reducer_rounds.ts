import { withoutModifiersEndingAt } from './lasting_modifiers';
import { takenNow } from './action_costs';
import { attackDecisionId, attackPrompt } from './forced_attacks';
import { withoutKey } from '@arkham/util';
import { withoutConnectionsEndingAt } from './map';
import { withoutRemindersEndingAt } from './reminders';
import type { StepsQueued, ActionsSpent, PhaseChanged, TurnEnded, TurnStarted } from './events';
import { type GameState, type Investigator, type PhaseStep, type QueuedStep } from './state';
import { applyInvestigator } from './reducer_updates';

/**
 * Ends `investigatorId`'s turn: no current turn, and they join the investigators who have taken
 * theirs this round.
 */
export function endTurn(state: GameState, investigatorId: Investigator['id']): GameState {
  const meta = withoutKey(state.meta, 'turn');
  return { ...state, meta: { ...meta, turnsTaken: [...meta.turnsTaken, investigatorId] } };
}

/** `PhaseChanged`: the state after it (`apply`). */
export function applyPhaseChanged(state: GameState, event: PhaseChanged): GameState {
  return {
    ...state,
    meta: {
      ...withoutRemindersEndingAt(
        withoutKey(withoutKey(state.meta, 'agendaAdvanceHeld'), 'incursions'),
        'phase',
      ),
      phase: event.phase,
      round: event.round,
      steps: event.steps,
    },
  };
}

/** `RoundEnded`: the state after it (`apply`). */
export function applyRoundEnded(state: GameState): GameState {
  return {
    ...state,
    meta: {
      ...withoutModifiersEndingAt(
        withoutRemindersEndingAt(
          withoutKey(
            withoutKey(
              withoutKey(
                withoutKey(
                  withoutKey(
                    withoutKey(withoutConnectionsEndingAt(state.meta, 'round'), 'actionsTaken'),
                    'lastingRestrictions',
                  ),
                  'exhaustedThroughUpkeep',
                ),
                'cannotReadyThisRound',
              ),
              'cluesDiscovered',
            ),
            'encounterDraws',
          ),
          'round',
        ),
        'round',
      ),
      turnsTaken: [],
    },
  };
}

/** `TurnStarted`: the state after it (`apply`). */
export function applyTurnStarted(state: GameState, event: TurnStarted): GameState {
  return {
    ...state,
    meta: {
      ...state.meta,
      turn: { investigatorId: event.investigatorId },
    },
  };
}

/** `ActionsSpent`: the state after it (`apply`). */
export function applyActionsSpent(state: GameState, event: ActionsSpent): GameState {
  const spent = applyInvestigator(state, event, (inv) => ({
    ...inv,
    actionsRemaining: inv.actionsRemaining - event.amount,
  }));
  if (event.for.kind !== 'basic') return spent;
  const taken = takenNow(state, event.investigatorId, event.for.action);
  return {
    ...spent,
    meta: { ...spent.meta, actionsTaken: [...(spent.meta.actionsTaken ?? []), taken] },
  };
}

/** `TurnEnded`: the state after it (`apply`). */
export function applyTurnEnded(state: GameState, event: TurnEnded): GameState {
  // RR "Lasting Effects": an effect "until the end of the turn" expires at that timing point,
  // before an "at the end of your turn" ability may initiate.
  const expired: GameState = {
    ...state,
    meta: withoutModifiersEndingAt(withoutRemindersEndingAt(state.meta, 'turn'), 'turn'),
  };
  const forfeited = applyInvestigator(expired, event, (inv) => ({
    ...inv,
    actionsRemaining: inv.actionsRemaining - (event.forfeitedActions ?? 0),
  }));
  return endTurn(forfeited, event.investigatorId);
}

/** `StepsQueued`: the state after it (`apply`). */
export function applyStepsQueued(state: GameState, event: StepsQueued): GameState {
  return {
    ...state,
    meta: {
      ...state.meta,
      queue: [...storedSteps(event), ...(state.meta.queue ?? [])],
    },
  };
}

/** Takes the step that resolves now off `GameMeta.queue`, dropping the queue once it is empty. */
export function withoutFirstQueuedStep(state: GameState): GameState {
  const rest = state.meta.queue?.slice(1) ?? [];
  const meta = withoutKey(state.meta, 'queue');
  return { ...state, meta: rest.length > 0 ? { ...meta, queue: rest } : meta };
}

/**
 * The phase's outstanding steps change: an enemy phase attack no longer listed is no longer asked.
 */
export function applyPhaseSteps(state: GameState, steps: PhaseStep[]): GameState {
  const [step] = steps;
  const listed = step?.id === 'enemiesAttack' ? (step.attacks ?? []) : [];
  const ids = listed.map(({ enemyId, investigatorId }) =>
    attackDecisionId('enemyPhase', enemyId, investigatorId),
  );
  const pending = state.pending.filter(
    (d) => d.prompt !== attackPrompt('enemyPhase') || ids.includes(d.id),
  );
  return { ...state, pending, meta: { ...state.meta, steps } };
}

/** The steps of `e` as they are stored, each knowing the decisions it does not wait for. */
function storedSteps(e: StepsQueued): QueuedStep[] {
  const { over } = e;
  return over === undefined ? e.steps : e.steps.map((step) => ({ ...step, over }));
}
