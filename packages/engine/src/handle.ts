import { assetDefeatEvents } from './assets';
import { keysLeavingPlay, keysLeftPlayEvents, type KeysLeavingPlay } from './handle_keys';
import { actionPayment } from './action_costs';
import { findInvestigator, isActiveInvestigator } from './investigators';
import { effectOrigin, isUsedUpReaction, missingCopies, resolveEffect } from './abilities';
import type { EngineContext } from './cards';
import { commandSpec, type CommandSpec, type Continuation, type Step } from './command_specs';
import type { Command, DrawCard } from './commands';
import { attackOfOpportunityDecisions, isOwnTurnAction } from './attacks_of_opportunity';
import { answerCommands, plainOptionCommands } from './decisions';
import { tokenEffectCommands } from './token_effects';
import { PLAYER_CAUSE, type ChangeCause } from './change_cause';
import type { Event } from './events';
import {
  canDrawEncounter,
  encounterDraw,
  encounterCardCount,
  surgeChainCards,
  placeDrawnCard,
  surgeDraw,
} from './handle_encounter';
import { deferToPlayers } from './handle_investigator';
import {
  completeAdvance,
  releasedFromCardsOutOfPlay,
  reverseSideDecision,
} from './handle_scenario';
import { limitDefeatEvents, newLeadInvestigatorEvents } from './elimination';
import { engagementsOnceGrantsChange, engagementsOnceVengeanceChanges } from './engagement';
import { healthDefeatEvents } from './enemies';
import { selfDiscardEvents } from './self_discard';
import { attackListEvents, exhaustAfterAttack, nextStepPlan } from './phases';
import { apply } from './reducer';
import { handleSpendActions } from './turns';
import { CommandRejected, type Rejection } from './rejection';
import type { DecisionId } from './ids';
import {
  actorOf,
  opensPlayerWindow,
  waitsForStepsByHand,
  type Decision,
  type GameState,
  type HeldAction,
  type QueuedStep,
} from './state';
import { cardsInZone } from './lookup';
import { drawnZone } from './zone';
import {
  afterDrawSteps,
  afterExplorationSteps,
  followUpStep,
  MAX_TRIGGERED_COMMANDS,
  triggeredSteps,
} from './triggers';

/**
 * Validates a command against the current state and returns the resulting events.
 * Card data comes from `ctx.cards`; whatever a rule reads from it ends up in the
 * events, so `apply` never needs the `CardDb`.
 *
 * The command resolves as a queue of steps (`Step`, `run`). A step's own
 * events come first, then the follow-up commands they trigger
 * (card abilities, `triggeredSteps`), then whatever continues the step
 * (`CommandSpec.continueWith`: advancing agenda/act, placing a drawn card,
 * surge, the outstanding phase steps after `NextPhase`). Each follow-up is a
 * step of its own and goes in front of the rest, so a follow-up's chain
 * resolves before the next sibling (depth first). An answer
 * (`ResolveDecision`) is the same: the forced effects of its own events
 * come before the commands of the chosen option, as "after" abilities
 * resolve before a skill test's results (ST.6 before ST.7).
 * A step that raises a decision stops the queue: the rest waits in state
 * (`GameMeta.queue`, `StepsQueued`), and once nothing is pending any command
 * (usually the last answer) goes on with it after its own steps
 * (`StepResumed`). Outstanding phase steps do not wait: the players go on
 * with the next "Next".
 * One player command yields one list of events, which undo (M1.11) removes
 * as a unit. A rejected follow-up or a chain longer than
 * `MAX_TRIGGERED_COMMANDS` rejects the originating command, so bad card data
 * can neither hang the app nor leave half its effect behind.
 * Which commands are accepted once the scenario has ended or while a
 * decision is pending is up to their `CommandSpec`.
 * A player command that is an action provoking attacks of opportunity
 * (`CommandSpec.provokes`, `attackOfOpportunityDecisions`) yields one
 * decision per attacking enemy and queues the action until all of them are
 * answered (a card action's own costs and a played card's resources are paid before that, `CommandSpec.paysBeforeAttacks` and
 * `payThenProvoke`, so only its effects wait); follow-ups never provoke, which is why this happens here and not
 * in `resolveCommand`.
 * Pure: the same state, command and context always yield the same events.
 * Inside, the chain grows one `Resolution`, which never leaves this call.
 */
export function handle(ctx: EngineContext, state: GameState, command: Command): Event[] {
  return handleWithCauses(ctx, state, command).events;
}

/** The events of `handle` and why each happened, at the same index (`ChangeCause`). */
export interface CausedEvents {
  readonly events: Event[];
  readonly causes: ChangeCause[];
}

/**
 * `handle` with the cause of each event (M1C.2): the player's command for its own events and
 * whatever follows from them, a card's ability for that ability's effects and their chain, a
 * phase step for what the rules do between turns. A step passes its cause on to the steps it
 * queues, unless they bring their own (a card ability).
 */
export function handleWithCauses(
  ctx: EngineContext,
  before: GameState,
  command: Command,
): CausedEvents {
  const spec = commandSpec(command);
  const standing = assertAccepted(ctx, before, command, spec);
  // The action is paid before it provokes anything or resolves; a held action resumes without
  // paying again, since only the players' own command reaches this point.
  const payment = actionPayment(ctx, before, command);
  const paid = payment ? handleSpendActions(before, payment) : [];
  const state = paid.reduce(apply, before);
  const provoking = spec.provokes?.(command, ctx, state);
  const action = provoking && isOwnTurnAction(state, provoking) ? provoking : undefined;
  if (action && spec.costSteps && spec.costSteps(command, ctx, state).length > 0)
    return payThenProvoke(ctx, before, command, action, paid);
  const costs = action && spec.paysBeforeAttacks ? spec.handle(ctx, state, command, true) : [];
  const attacks = action
    ? attackOfOpportunityDecisions(ctx, costs.reduce(apply, state), action)
    : [];
  if (action && attacks.length > 0) {
    // An illegal action must be rejected before it provokes anything; this
    // dry run gets a resolution of its own that is dropped, the action
    // resolves after the attacks. It stops at the first decision the action's
    // chain asks, like the real run: what follows that answer is checked only
    // when it resolves, and a rejection there rejects the answer.
    run(newResolution(ctx, state), [{ kind: 'command', command }], newBudget(), {
      resumesStored: false,
    });
    const events: Event[] = [
      ...paid,
      ...costs,
      ...attacks,
      {
        type: 'StepsQueued',
        steps: [
          { kind: 'action', command: action, ...(spec.paysBeforeAttacks ? { paid: true } : {}) },
        ],
      },
    ];
    return { events, causes: events.map(() => PLAYER_CAUSE) };
  }
  const resolution = newResolution(ctx, before, askedBefore(before, command));
  emit(resolution, paid);
  // What a question held back as the scenario ended went with it (`finished`), so a
  // correction made afterwards must not set it off.
  run(resolution, [{ kind: 'command', command }], newBudget(), {
    resumesStored: before.meta.ended !== true,
  });
  if (standing === 'withoutDefeat') assertNoDefeat(before, resolution.events);
  resolution.cause = { kind: 'rule', step: 'enemiesAttack' };
  // These questions stand in player order among the step's others, not ahead of them.
  resolution.waiting = [];
  emit(resolution, attackListEvents(ctx, resolution.state));
  return finished(resolution);
}

/**
 * What the chain comes to. Once the scenario has ended, it takes back every question still open
 * first: no answer is accepted any more (`assertAccepted`), so one would stand on the screen for
 * good. Events of their own instead of a part of `ScenarioEnded`'s reducer, so that a game saved
 * before replays as it was played.
 */
function finished(resolution: Resolution): CausedEvents {
  const { meta, pending } = resolution.state;
  if (meta.ended === true)
    emit(
      resolution,
      pending.map(({ id }) => ({ type: 'DecisionWithdrawn', decisionId: id })),
    );
  return { events: resolution.events, causes: resolution.causes };
}

/**
 * `handle` for a provoking `action` whose cost card effects pay (`CommandSpec.costSteps`): they
 * can ask something, so the attacks of opportunity follow them as a step of their own. `paid` is
 * the payment in actions.
 */
function payThenProvoke(
  ctx: EngineContext,
  before: GameState,
  command: Command,
  action: HeldAction,
  paid: readonly Event[],
): CausedEvents {
  const spec = commandSpec(command);
  const state = paid.reduce(apply, before);
  // An illegal action must be rejected before anything is paid or asked.
  run(newResolution(ctx, state), [{ kind: 'command', command }], newBudget(), {
    resumesStored: false,
  });
  const resolution = newResolution(ctx, before, askedBefore(before, command));
  emit(resolution, paid);
  const triggered = emitWithEffects(resolution, spec.handle(ctx, state, command, true));
  const steps: Step[] = [
    ...triggered,
    ...(spec.costSteps?.(command, ctx, state) ?? []),
    { kind: 'attacksOfOpportunity', command: action },
  ];
  run(resolution, steps, newBudget(), { resumesStored: true });
  return finished(resolution);
}

/**
 * The growing result of one `handle` call: the state so far and the events
 * that led there. The chain appends to it (`emit`) instead of passing
 * states and event lists along and replaying them at every step. It is
 * created by `handle` and never escapes it, so `handle` stays pure.
 */
interface Resolution {
  readonly ctx: EngineContext;
  state: GameState;
  readonly events: Event[];
  /** Why each of `events` happened, at the same index. */
  readonly causes: ChangeCause[];
  /** The cause of the step being resolved, which `emit` gives its events. */
  cause: ChangeCause;
  /**
   * The cards that left play with keys on them since the last defeat check, noted by `emit` as
   * each event moves one, while the card's location can still be read; `emitWithDefeatChecks`
   * moves their keys.
   */
  keysLeavingPlay: KeysLeavingPlay[];
  /**
   * The decisions that waited before the chain began (`askedBefore`): what the chain asks goes in
   * front of them (`DecisionRequested.before`).
   */
  waiting: readonly Decision[];
}

function newResolution(
  ctx: EngineContext,
  state: GameState,
  waiting: readonly Decision[] = [],
): Resolution {
  return {
    ctx,
    state,
    events: [],
    causes: [],
    cause: PLAYER_CAUSE,
    keysLeavingPlay: [],
    waiting,
  };
}

/**
 * The decisions that wait while `command` resolves: every pending one but the one it answers.
 * Questions the command's chain raises belong to what resolves now, so they are asked before these.
 */
function askedBefore(state: GameState, command: Command): readonly Decision[] {
  const answered = command.type === 'ResolveDecision' ? command.decisionId : undefined;
  return state.pending.filter((decision) => decision.id !== answered);
}

/** `event` as the chain emits it: a question goes in front of those that waited before the chain. */
function placed(resolution: Resolution, event: Event): Event {
  if (event.type !== 'DecisionRequested' || event.before !== undefined) return event;
  // Not only the first one that waited: the chain may have taken that away (a defeated attacker).
  const before = resolution.state.pending.find((decision) => resolution.waiting.includes(decision));
  return before === undefined ? event : { ...event, before: before.id };
}

/** Appends `events` to the chain and applies them to its state. */
function emit(resolution: Resolution, emitted: readonly Event[]): void {
  for (const raw of emitted) {
    const event = placed(resolution, raw);
    const before = resolution.state;
    resolution.state = apply(before, event);
    if (before.keys !== undefined)
      resolution.keysLeavingPlay.push(
        ...keysLeavingPlay(resolution.ctx, before, resolution.state, event),
      );
    resolution.events.push(event);
    resolution.causes.push(resolution.cause);
  }
}

/** A way back to the chain as it is now: the returned function takes back everything emitted since. */
function checkpoint(resolution: Resolution): () => void {
  const { state } = resolution;
  const length = resolution.events.length;
  const leaving = [...resolution.keysLeavingPlay];
  return () => {
    resolution.state = state;
    resolution.events.length = length;
    resolution.causes.length = length;
    resolution.keysLeavingPlay = leaving;
  };
}

/**
 * How a command from outside stands while a decision is pending: taken whatever it does, or only
 * when its chain defeats no investigator (`assertNoDefeat`).
 */
type Standing = 'always' | 'withoutDefeat';

/**
 * Rejects a command from outside that its spec does not accept now: after
 * the scenario has ended (`allowedAfterEnd`) or while a decision is pending. Then it takes an
 * `allowedWhilePending` command, a by-hand step not taken as an action while a `byHand` or
 * `reverseSide` decision, or one that takes them (`Decision.byHandWhileOpen`), waits for those
 * (`isByHandStep`), a payment (`paysWhilePending`) and a
 * step on the board that costs no action while the question stands at a player window
 * (`isWindowStep`); the last two only without a defeat. Only
 * checked for commands from outside; the rest of a chain still resolves.
 */
function assertAccepted<C extends Command>(
  ctx: EngineContext,
  state: GameState,
  command: C,
  spec: CommandSpec<C>,
): Standing {
  if (state.meta.ended && !spec.allowedAfterEnd)
    throw new CommandRejected({ code: 'scenarioEnded', command: command.type });
  const [pending] = state.pending;
  if (pending === undefined || spec.allowedWhilePending || isByHandStep(pending, command, spec))
    return 'always';
  if (spec.paysWhilePending || isWindowStep(ctx, state, pending, command, spec))
    return 'withoutDefeat';
  throw new CommandRejected({ code: 'decisionPending', decisionId: pending.id });
}

/**
 * Whether `command` is a step by hand that the `pending` decision waits for: one its spec marks
 * `byHand`, not taken as an action, while a `byHand` or `reverseSide` decision, or one that takes
 * them (`Decision.byHandWhileOpen`, the upkeep draw's question), is open.
 */
function isByHandStep<C extends Command>(
  pending: Decision,
  command: C,
  spec: CommandSpec<C>,
): boolean {
  return (
    (waitsForStepsByHand(pending.kind) || pending.byHandWhileOpen === true) &&
    spec.byHand === true &&
    !takenAsAction(command)
  );
}

/**
 * A step taken as an action (a move, a key handed over) is an investigator's turn, not a change
 * made by hand or in a player window, so it waits like any other. One a card makes free waits too:
 * it is still that turn's action, which a "first action" cost counts.
 */
function takenAsAction(command: Command): boolean {
  return 'asAction' in command && command.asAction !== undefined;
}

/**
 * Whether `command` is what a fast card, a free ability or a reaction does to the board while
 * the `pending` question stands at a player window (`opensPlayerWindow`): a step by hand
 * (`CommandSpec.byHand`) or one its spec opens the window for (`inPlayerWindow`), which costs no
 * action. Actions are taken between the windows of one's own turn, never inside a skill test or
 * the enemy phase.
 */
function isWindowStep<C extends Command>(
  ctx: EngineContext,
  state: GameState,
  pending: Decision,
  command: C,
  spec: CommandSpec<C>,
): boolean {
  if (!opensPlayerWindow(pending) || !(spec.byHand || spec.inPlayerWindow)) return false;
  return !takenAsAction(command) && actionPayment(ctx, state, command) === undefined;
}

/**
 * Rejects a command taken over a pending decision only as long as it defeats nobody (`Standing`)
 * whose chain defeated an investigator: the open question, or the steps stored behind it, would
 * be left to someone out of the game. The players answer first.
 */
function assertNoDefeat(before: GameState, events: readonly Event[]): void {
  const [pending] = before.pending;
  const defeated = events.find((event) => event.type === 'InvestigatorDefeated');
  if (pending !== undefined && defeated)
    throw new CommandRejected({
      code: 'defeatWhileDecisionPending',
      investigatorId: defeated.investigatorId,
      decisionId: pending.id,
    });
}

/** How many follow-up commands the current chain may still run; shared by the whole chain. */
interface TriggerBudget {
  remaining: number;
  /**
   * Surge draws so far, and the cards the deck and discard held before the
   * first surging draw of this `handle` call. A deck made only of surge cards
   * would reshuffle and draw forever, so one call makes at most that many
   * draws in surge chains. A stored surge resumes in a later call and counts
   * afresh; it only waits there because the players have to answer first.
   */
  surges: number;
  encounterCards?: number;
}

function newBudget(): TriggerBudget {
  return { remaining: MAX_TRIGGERED_COMMANDS, surges: 0 };
}

/** Gives the chain a fresh budget from here on (`newBudget`), for steps that share its object. */
function resetBudget(budget: TriggerBudget): void {
  delete budget.encounterCards;
  Object.assign(budget, newBudget());
}

/**
 * Resolves `steps` in order, each step's own steps in front of the rest,
 * until none is left or one raised a decision; then the rest is stored
 * (`suspend`). Decisions that were already pending when the run began do
 * not stop it: answering one of several attacks of opportunity resolves that
 * attack now. With `resumesStored`, an empty queue goes on with the stored
 * steps once no decision they wait for is pending (`resumeStored`).
 */
function run(
  resolution: Resolution,
  steps: readonly Step[],
  budget: TriggerBudget,
  { resumesStored }: { resumesStored: boolean },
): void {
  const queue = [...steps];
  // By identity, not id: a card drawn again in the same chain asks under its old decision's id.
  const pendingBefore = new Set(resolution.state.pending);
  for (;;) {
    if (resolution.state.pending.some((decision) => !pendingBefore.has(decision))) {
      const over = resolution.state.pending.filter((decision) => pendingBefore.has(decision));
      suspend(
        resolution,
        queue,
        over.map(({ id }) => id),
      );
      return;
    }
    const step = queue.shift();
    const repeated = step && askedAgain(resolution.state, step);
    if (step && repeated) {
      // The same question asked again while open: it waits for the open one's answer instead of
      // being refused, so both are answered in turn (two attacks each setting off a haunted
      // choice). Every other open decision is let through, as the stored steps would be.
      suspend(
        resolution,
        [step, ...queue],
        resolution.state.pending.flatMap(({ id }) => (id === repeated ? [] : [id])),
      );
      return;
    }
    if (
      step?.kind === 'drawResolved' &&
      letDrawnTogetherResolve(resolution, step, queue, resumesStored)
    )
      continue;
    if (step) queue.unshift(...resolveCausedStep(resolution, step, budget));
    else if (!resumesStored || !resumeStored(resolution, queue)) return;
  }
}

/**
 * The id of the decision `step` asks again while it is still open, or `undefined`: a
 * `RequestDecision` whose id is pending, unless it is asked only once (`unlessOpen`).
 */
function askedAgain(state: GameState, step: Step): DecisionId | undefined {
  if (step.kind !== 'command' || step.command.type !== 'RequestDecision') return undefined;
  const { decision, unlessOpen } = step.command;
  if (unlessOpen) return undefined;
  return state.pending.some(({ id }) => id === decision.id) ? decision.id : undefined;
}

/**
 * Puts `step`, what comes "after you draw" a card, behind the next step while other cards drawn
 * together with it still wait: all aspects of an effect resolve before any "after …" they bring
 * about (Rules Reference, "Effects"), so the reaction waits for "draw 2 cards" to be over. That
 * next step, taken from the stored ones when `queue` has none (`resumeStored`), draws the
 * remaining cards. False when no card waits, or nothing is left that could draw it.
 */
function letDrawnTogetherResolve(
  resolution: Resolution,
  step: Step,
  queue: Step[],
  resumesStored: boolean,
): boolean {
  if (cardsInZone(resolution.state, drawnZone).length === 0) return false;
  while (queue.every(({ kind }) => kind === 'drawResolved'))
    if (!resumesStored || !resumeStored(resolution, queue)) return false;
  const next = queue.findIndex(({ kind }) => kind !== 'drawResolved');
  queue.unshift(...queue.splice(next, 1), step);
  return true;
}

/**
 * Stores the steps that wait for a decision (`StepsQueued`), in front of any
 * that already wait. A `finishAdvance` remembers that a decision came first:
 * on the last card, its answer is what ends the scenario. One already `shown` keeps `asked` as it
 * was, since the reverse side's page it waits for asks nothing about the outcome.
 */
function suspend(
  resolution: Resolution,
  queue: readonly Step[],
  over: readonly DecisionId[],
): void {
  const steps = queue.flatMap((step): QueuedStep[] => {
    if (step.kind === 'phaseStep') return [];
    return step.kind === 'finishAdvance' && step.shown === undefined
      ? [{ ...step, asked: true }]
      : [step];
  });
  if (steps.length > 0)
    emit(resolution, [{ type: 'StepsQueued', steps, ...(over.length > 0 ? { over } : {}) }]);
}

/**
 * Takes the first stored step (`StepResumed`) into `queue` once nothing is
 * pending; false when there is none or a decision is still open.
 */
function resumeStored(resolution: Resolution, queue: Step[]): boolean {
  const [step] = resolution.state.meta.queue ?? [];
  if (step === undefined || waitsForAnswer(resolution.state, step)) return false;
  // A held action takes itself off, so that dropping it can roll back to before.
  if (step.kind !== 'action') emit(resolution, [{ type: 'StepResumed' }]);
  queue.push(step);
  return true;
}

/**
 * Whether the stored `step` still waits: for any pending decision, but not for those that were
 * already asked when it was stored (`QueuedStep.over`), such as the enemy phase's other attacks.
 */
function waitsForAnswer(state: GameState, step: QueuedStep): boolean {
  const { over = [] } = step;
  return state.pending.some((decision) => !over.includes(decision.id));
}

/**
 * One step under its own cause (`QueuedStep.cause`, else the one in force), which the steps it
 * queues inherit unless they bring their own: a card's forced ability is that card's doing.
 */
function resolveCausedStep(resolution: Resolution, step: Step, budget: TriggerBudget): Step[] {
  const outer = resolution.cause;
  if (step.kind !== 'phaseStep' && step.cause !== undefined) resolution.cause = step.cause;
  try {
    // Read after the step: a phase step names its own rule (`resolvePhaseStep`).
    const queued = resolveStep(resolution, step, budget);
    const cause = resolution.cause;
    return queued.map((next) => withCause(next, cause));
  } finally {
    resolution.cause = outer;
  }
}

/** `step` with the cause it inherits from the step that queued it, unless it has one. */
function withCause(step: Step, inherited: ChangeCause): Step {
  if (step.kind === 'phaseStep' || step.cause !== undefined) return step;
  // A card's action is the player's doing; only a forced ability is the card's.
  if (step.kind === 'ability' && step.opened.window.on !== 'action') {
    const { cardId, window } = step.opened;
    return { ...step, cause: { kind: 'card', cardId, window } };
  }
  // The player's cause is the default (`newResolution`), so a stored step leaves it out.
  return inherited.kind === 'player' ? step : { ...step, cause: inherited };
}

/** One step, naming the follow-up it belongs to when it is rejected. */
function resolveStep(resolution: Resolution, step: Step, budget: TriggerBudget): Step[] {
  switch (step.kind) {
    case 'phaseStep':
      return resolvePhaseStep(resolution, budget);
    case 'action':
      resumeHeldAction(resolution, step, budget);
      return [];
    default: {
      if (step.kind === 'command' && step.origin !== undefined) spend(budget);
      try {
        return resolveQueuedStep(resolution, step, budget);
      } catch (error) {
        // Rethrow nested wrappers and loop reports as they are: the innermost reason is the useful one.
        if (!(error instanceof CommandRejected) || step.origin === undefined) throw error;
        if (isChainRejection(error.rejection)) throw error;
        throw new CommandRejected({
          code: 'triggeredCommandRejected',
          command: step.origin,
          reason: error.rejection,
        });
      }
    }
  }
}

/** Counts one follow-up against the loop guard. */
function spend(budget: TriggerBudget): void {
  if (budget.remaining === 0)
    throw new CommandRejected({ code: 'triggerLoop', limit: MAX_TRIGGERED_COMMANDS });
  budget.remaining -= 1;
}

function resolveQueuedStep(
  resolution: Resolution,
  step: Exclude<QueuedStep, { kind: 'action' }>,
  budget: TriggerBudget,
): Step[] {
  const { ctx, state } = resolution;
  switch (step.kind) {
    case 'command':
      if (step.command.type === 'ResolveEffect') {
        const { effect, opened } = step.command;
        return [{ kind: 'ability', effect, opened, origin: effectOrigin(effect) }];
      }
      if (step.checksOptions)
        return resolveAbilityCommands(
          resolution,
          withResolvableOptions(resolution, step.command),
          step.origin,
          budget,
        );
      return resolveCommand(resolution, step.command, step.origin, budget);
    case 'finishAdvance': {
      const page = step.shown ? undefined : reverseSideDecision(ctx, state, step.cardId);
      if (page !== undefined) {
        // An advance that could not finish (a last card naming no resolution) is refused whole,
        // as before the page, rather than leaving the players a Done that always fails.
        completeAdvance(ctx, state, step.command, step.cardId, step.asked === true);
        emit(resolution, [{ type: 'DecisionRequested', decision: page }]);
        return [{ ...step, shown: true }];
      }
      const events = completeAdvance(ctx, state, step.command, step.cardId, step.asked === true);
      return emitWithEffects(resolution, [
        ...events,
        ...engagementsOnceGrantsChange(ctx, state, events),
      ]);
    }
    case 'attacksOfOpportunity': {
      const { command } = step;
      if (!isActiveInvestigator(state, actorOf(command))) return [];
      const attacks = attackOfOpportunityDecisions(ctx, state, command);
      emit(resolution, attacks);
      return attacks.length > 0
        ? [{ kind: 'action', command, paid: true }]
        : (commandSpec(command).continueWith?.(command, [], ctx, state) ?? []);
    }
    case 'placeDrawnCard': {
      const { drawn } = step;
      const events = placeDrawnCard(ctx, state, drawn);
      // A printed surge is queued with the draw already (`surgeDraw`); placing the card clears a
      // gained one, and an enemy without a spawn location may gain it only then.
      const gained =
        !drawn.surge &&
        (state.cards[drawn.cardId]?.gainedSurge === true ||
          events.some(({ type }) => type === 'SurgeGained'));
      const placed = emitWithEffects(resolution, events);
      if (!gained) return placed;
      // Counted as before the draw, like a printed surge: the drawn card is still resolving.
      budget.encounterCards ??= encounterCardCount(ctx, state) + 1;
      const surge: Continuation = {
        kind: 'surge',
        draw: encounterDraw(drawn.investigatorId),
      };
      return [...placed, ...withOrigin(withinSurgeLimit([surge], budget), step.origin)];
    }
    case 'thenAfterDraw':
      if (!isActiveInvestigator(state, step.investigatorId)) return [];
      return step.then.map(({ effect, opened }) => ({
        kind: 'ability',
        effect,
        opened,
        origin: effectOrigin(effect),
      }));
    case 'surge':
      return resolveSurge(resolution, step.draw);
    case 'drawResolved':
      return afterDrawSteps(ctx, state, step.drawn);
    case 'explorationOver':
      return afterExplorationSteps(ctx, state, step);
    case 'newLeadInvestigator':
      return emitWithEffects(resolution, newLeadInvestigatorEvents(state));
    case 'playByHand':
      return emitWithEffects(resolution, deferToPlayers(ctx, state, step.command));
    case 'exhaustAfterAttack':
      return emitWithEffects(resolution, exhaustAfterAttack(ctx, state, step.enemyId));
    case 'ability': {
      if (isUsedUpReaction(ctx, state, step)) return [];
      const effectCommands = resolveEffect(ctx, state, step.effect, step.opened);
      const [asked, ...others] = effectCommands;
      // Held as its own step, so `run` keeps a question asked again until the open one is answered;
      // its options are checked once it is asked.
      if (asked && others.length === 0 && askedAgain(state, followUpStep(asked)))
        return [{ kind: 'command', command: asked, origin: asked.type, checksOptions: true }];
      const commands = effectCommands.flatMap((command) =>
        withResolvableOptions(resolution, command),
      );
      // An effect deferred to resolve after the ones before it (`OnChosen` naming one card) is
      // queued in order, so each reads the state the one before it left.
      if (commands.some((command) => command.type === 'ResolveEffect'))
        return commands.map(followUpStep);
      if (commands.length > 0)
        return resolveAbilityCommands(resolution, commands, step.origin, budget);
      // A drawer who has left names nobody by the rules; a missing scenario card is for the players to
      // fix, even when the effect also names such a drawer: they should know the data is off.
      const missing = missingCopies(state, step.effect);
      if (missing.length > 0) {
        const { cardId } = step.opened;
        emit(resolution, [
          { type: 'AbilityEffectSkipped', cardId, effect: step.effect.type, missing },
        ]);
      }
      return [];
    }
  }
}

/** An ability's commands, one on its own, several at once (`resolveAtOnce`). */
function resolveAbilityCommands(
  resolution: Resolution,
  commands: readonly Command[],
  origin: Command['type'] | undefined,
  budget: TriggerBudget,
): Step[] {
  const [command, ...more] = commands;
  if (!command) return [];
  if (more.length > 0) return resolveAtOnce(resolution, commands, origin, budget);
  spend(budget);
  return resolveCommand(resolution, command, origin, budget);
}

/**
 * `command`'s own events, then the steps that follow them: the follow-ups
 * their forced effects trigger, then the chosen option's commands if it is
 * an answer, then whatever continues it (`CommandSpec.continueWith`).
 * Triggers on an answer's events coming first is right for a skill test
 * (`SkillTestResolved`: "after you fail" is ST.6, the results ST.7). For a
 * plain choice the chosen option is part of the effect, so an "after" ability
 * on `DecisionResolved` would have to wait for it; no window opens on that
 * event yet.
 */
function resolveCommand(
  resolution: Resolution,
  command: Command,
  origin: Command['type'] | undefined,
  budget: TriggerBudget,
): Step[] {
  const spec = commandSpec(command);
  const before = resolution.state;
  const own = spec.handle(resolution.ctx, before, command, command.source === undefined);
  // After the handler, so that its own, more specific rejections (a used-up limit) come first;
  // a rejected step rejects the command as it would in the real run. No steps, nothing to judge:
  // an action with no effects is done at the table.
  const mustChange = spec.mustChangeState?.(command, resolution.ctx, before) ?? [];
  if (mustChange.length > 0 && dryRun(resolution, mustChange).length === 0)
    throw new CommandRejected({ code: 'changesNothing', command: command.type });
  if (surgeDraw(own)) budget.encounterCards ??= surgeChainCards(resolution.ctx, before, own);
  const continuation = withOrigin(
    [
      ...(spec.costSteps?.(command, resolution.ctx, before) ?? []),
      ...withinSurgeLimit(spec.continueWith?.(command, own, resolution.ctx, before) ?? [], budget),
    ],
    origin,
  );
  if (spec.firesNoTriggers) {
    emit(resolution, own);
    return continuation;
  }
  const revealedEffects = tokenEffectCommands(resolution.ctx, before, command, 'revealed');
  const failedEffects = tokenEffectCommands(resolution.ctx, before, command, 'failed');
  const afterTestEffects = tokenEffectCommands(resolution.ctx, before, command, 'afterFailedTest');
  const triggered = emitWithEffects(resolution, own);
  return [
    ...revealedEffects.map(followUpStep),
    ...triggered,
    ...failedEffects.map(followUpStep),
    ...answerCommands(before, command).map(followUpStep),
    ...(spec.followUps?.(command, own) ?? []).map(followUpStep),
    ...afterTestEffects.map(followUpStep),
    ...continuation,
  ];
}

/**
 * An effect on each investigator or enemy applies to all of them at once
 * (Rules Reference, "Priority of Simultaneous Resolution"): every command's
 * own events first, then the forced effects and continuations of all of
 * them. So "each investigator is defeated" defeats everyone before a new
 * lead is asked for (`newLeadInvestigator`), and nobody is asked when nobody is left.
 * A command that asks something (a test, a drawn card's choice) stops the
 * batch: the same rule makes each investigator's own choices in player
 * order, so the rest follow as steps of their own after the answer.
 */
function resolveAtOnce(
  resolution: Resolution,
  commands: readonly Command[],
  origin: Command['type'] | undefined,
  budget: TriggerBudget,
): Step[] {
  const before = resolution.state;
  const events: Event[] = [];
  const continuations: Step[] = [];
  for (const [index, command] of commands.entries()) {
    spend(budget);
    const spec = commandSpec(command);
    const handledIn = resolution.state;
    const own = spec.handle(resolution.ctx, handledIn, command, command.source === undefined);
    if (surgeDraw(own)) budget.encounterCards ??= surgeChainCards(resolution.ctx, handledIn, own);
    emit(resolution, own);
    events.push(...own);
    continuations.push(
      ...withOrigin(
        withinSurgeLimit(
          spec.continueWith?.(command, own, resolution.ctx, handledIn) ?? [],
          budget,
        ),
        origin,
      ),
      ...(spec.followUps?.(command, own) ?? []).map(followUpStep),
    );
    if (resolution.state.pending.length > before.pending.length) {
      const rest = commands.slice(index + 1).map(followUpStep);
      const emitted = [...events, ...emitWithDefeatChecks(resolution, [], before)];
      return [...triggeredSteps(resolution.ctx, before, emitted), ...continuations, ...rest];
    }
  }
  const emitted = [...events, ...emitWithDefeatChecks(resolution, [], before)];
  return [...triggeredSteps(resolution.ctx, before, emitted), ...continuations];
}

/** Emits `events` and returns the follow-ups their forced effects trigger. */
function emitWithEffects(resolution: Resolution, events: readonly Event[]): Step[] {
  const before = resolution.state;
  const emitted = emitWithDefeatChecks(resolution, events);
  return triggeredSteps(resolution.ctx, before, emitted);
}

/**
 * `events`, then the defeats they cause by changing an investigator's health or sanity
 * (`limitDefeatEvents`), an enemy's health (`healthDefeatEvents`) or an asset's wounds
 * (`assetDefeatEvents`), as defeat is checked
 * constantly, then the cards that discard themselves in what is left (`selfDiscardEvents`), then the
 * tokens sealed on cards that have left play back into the bag
 * (`releasedFromCardsOutOfPlay`), then the keys of the cards that have left play (`keysLeftPlayEvents`):
 * an enemy's to the investigator the group names as its cause, or to its location, another card's
 * to its location, then the enemies that lose aloof as vengeance reaches the victory display and
 * engage (`engagementsOnceVengeanceChanges`); returns all of them, for their triggers. A batch that
 * emitted its events already (`resolveAtOnce`) passes the state `before` them.
 */
function emitWithDefeatChecks(
  resolution: Resolution,
  events: readonly Event[],
  before = resolution.state,
): Event[] {
  emit(resolution, events);
  const defeats = limitDefeatEvents(resolution.ctx, resolution.state);
  emit(resolution, defeats);
  const enemyDefeats = healthDefeatEvents(resolution.ctx, resolution.state);
  emit(resolution, enemyDefeats);
  const assetDefeats = assetDefeatEvents(resolution.ctx, resolution.state);
  emit(resolution, assetDefeats);
  const selfDiscards = selfDiscardEvents(resolution.ctx, resolution.state);
  emit(resolution, selfDiscards);
  const released = releasedFromCardsOutOfPlay(resolution.state);
  emit(resolution, released);
  const left = resolution.keysLeavingPlay.splice(0);
  const keyTakers = left.flatMap((card) => keysLeftPlayEvents(resolution.state, card));
  emit(resolution, keyTakers);
  const engagements = engagementsOnceVengeanceChanges(resolution.ctx, before, resolution.state);
  emit(resolution, engagements);
  return [
    ...events,
    ...defeats,
    ...enemyDefeats,
    ...assetDefeats,
    ...selfDiscards,
    ...released,
    ...keyTakers,
    ...engagements,
  ];
}

/** Continuation steps of a follow-up belong to it, so a rejection names it. */
function withOrigin(steps: readonly Continuation[], origin: Command['type'] | undefined): Step[] {
  return origin === undefined ? [...steps] : steps.map((step) => ({ ...step, origin }));
}

/**
 * The next of the outstanding phase steps after `NextPhase`: a step's
 * commands come first, then the forced effects of its own events
 * (`RoundEnded` -> `roundEnds`), then the next phase step. Nothing once
 * none is left, the step pauses at a player window or an enemy attack waits for the players. Each step gets its
 * own loop budget: a phase has a fixed, small number of steps, and the
 * guard is about abilities re-triggering each other within one of them.
 */
function resolvePhaseStep(resolution: Resolution, budget: TriggerBudget): Step[] {
  const plan = nextStepPlan(resolution.ctx, resolution.state);
  if (!plan) return [];
  resetBudget(budget);
  const [step] = resolution.state.meta.steps;
  if (step) resolution.cause = { kind: 'rule', step: step.id };
  const before = resolution.state;
  const emitted = emitWithDefeatChecks(resolution, plan.events);
  return [
    ...plan.commands.map(followUpStep),
    ...triggeredSteps(resolution.ctx, before, emitted),
    ...(plan.pauses ? [] : [{ kind: 'phaseStep' as const }]),
  ];
}

/**
 * `steps` without a surge the chain may not make any more, counting each one
 * it may: no more surge draws than the cards the deck and discard held
 * (`TriggerBudget.encounterCards`). Counted when the surge is queued, so a
 * surge stored for an answer keeps the count of the call that drew its card.
 */
function withinSurgeLimit(steps: readonly Continuation[], budget: TriggerBudget): Continuation[] {
  const allowed: Continuation[] = [];
  for (const step of steps) {
    // The first draw counts too.
    if (step.kind === 'surge' && budget.surges + 1 >= (budget.encounterCards ?? 0)) continue;
    if (step.kind === 'surge') budget.surges += 1;
    allowed.push(step);
  }
  return allowed;
}

/**
 * The surge draw, once the surging card has been placed and its forced
 * effects have resolved; if one of them asked something, this step waited
 * in state until the answer. Nothing when the drawer has left the scenario
 * or no card is left.
 */
function resolveSurge(resolution: Resolution, surge: DrawCard): Step[] {
  return canDrawEncounter(resolution.ctx, resolution.state, surge.investigatorId)
    ? [followUpStep(surge)]
    : [];
}

/**
 * The held action once nothing is pending any more: `StepResumed` and the
 * action's own chain, or `ActionDropped` when an attack of opportunity
 * defeated the investigator or the action has become illegal meanwhile (an
 * attack's forced effect moved them, say). Dropping rather than rejecting
 * keeps the answer that released it valid. The chain runs in a run of its
 * own, so a rejection anywhere in it drops all of it. An action whose costs are
 * `paid` is not checked again: only its effects are left, and they resolve even
 * when its card has left play meanwhile (Rules Reference, "Initiation Sequence").
 */
function resumeHeldAction(
  resolution: Resolution,
  { command: held, paid }: Extract<QueuedStep, { kind: 'action' }>,
  budget: TriggerBudget,
): void {
  const investigator = findInvestigator(resolution.state, actorOf(held));
  if (investigator?.status !== 'active') {
    emit(resolution, [
      {
        type: 'ActionDropped',
        command: held,
        reason: { code: 'investigatorNotActive', investigatorId: actorOf(held) },
      },
    ]);
    return;
  }
  const restore = checkpoint(resolution);
  try {
    emit(resolution, [{ type: 'StepResumed' }]);
    const steps: Step[] = paid
      ? (commandSpec(held).continueWith?.(held, [], resolution.ctx, resolution.state) ?? [])
      : [{ kind: 'command', command: held }];
    run(resolution, steps, budget, { resumesStored: false });
  } catch (error) {
    if (!(error instanceof CommandRejected)) throw error;
    restore();
    emit(resolution, [{ type: 'ActionDropped', command: held, reason: error.rejection }]);
  }
}

/**
 * An ability's choice ("you must either …") with only the options that can be
 * resolved now: a player who must choose picks an option that can change the
 * game state (RR "Must"), so "spend 1 clue" is no option without a clue, nor
 * "heal 1 damage" without damage. Each option's commands, with the reactions
 * they trigger, get a dry run on the state before the ability's other commands
 * run; one rejection or no event at all drops the option, although the rule
 * would still allow an option that resolves in part (no Night of the Zealot
 * card has one). The same holds for the investigator an effect picks (`anInvestigator`): "heal 1
 * horror from an investigator" offers only those with horror. A choice with no option left is
 * dropped. A choice inside a test's outcome is raised by the answer, not here,
 * so it keeps all its options, and so does the choice of an investigator for a part
 * (`RequestDecision.offersAll`).
 */
function withResolvableOptions(resolution: Resolution, command: Command): Command[] {
  if (
    command.type !== 'RequestDecision' ||
    command.offersAll ||
    (command.decision.kind !== 'chooseOption' && command.decision.kind !== 'chooseInvestigator')
  )
    return [command];
  const options = command.decision.options.filter((option) => {
    const commands = plainOptionCommands(option);
    // An option with no commands is done at the table (What's Going On?!'s random discard).
    if (commands === undefined || commands.length === 0) return true;
    return changesState(resolution, commands.map(followUpStep));
  });
  if (options.length === 0) return [];
  // An investigator to pick asks nothing once one is left, as an unfiltered single candidate doesn't.
  const [only, ...others] = options;
  if (command.decision.kind === 'chooseInvestigator' && only && others.length === 0)
    return plainOptionCommands(only) ?? [];
  return [{ ...command, decision: { ...command.decision, options } }];
}

/** Whether `steps` would be accepted now and change the game state (`dryRun`). */
function changesState(resolution: Resolution, steps: readonly Step[]): boolean {
  try {
    return dryRun(resolution, steps).length > 0;
  } catch (error) {
    // A rejection is the answer here: the steps cannot be resolved.
    if (!(error instanceof CommandRejected)) throw error;
    return false;
  }
}

/**
 * The events `steps` would emit now, on a resolution of their own that is dropped. Throws
 * `CommandRejected` when they would be rejected.
 */
function dryRun(resolution: Resolution, steps: readonly Step[]): readonly Event[] {
  const dry = newResolution(resolution.ctx, resolution.state);
  run(dry, steps, newBudget(), { resumesStored: false });
  return dry.events;
}

/**
 * Whether `command` would change the game state where its spec asks for that
 * (`CommandSpec.mustChangeState`), so the screens offer only actions that do
 * something. Steps that would be rejected count as a change: whether the
 * command is allowed at all is for `handle` to say when it is taken.
 */
export function changesGameState(ctx: EngineContext, state: GameState, command: Command): boolean {
  const steps = commandSpec(command).mustChangeState?.(command, ctx, state) ?? [];
  return steps.length === 0 || stepsChangeState(ctx, state, steps);
}

/**
 * Whether running `steps` from `state` would produce any event that `counts`: a dry run, its result
 * thrown away. Steps that would be rejected count as a change, as `changesGameState` says. A
 * limited forced ability asks this before it records a use (`forcedSteps`), counting every event
 * but the use records themselves.
 */
export function stepsChangeState(
  ctx: EngineContext,
  state: GameState,
  steps: readonly Step[],
  counts: (event: Event) => boolean = () => true,
): boolean {
  try {
    return dryRun(newResolution(ctx, state), steps).some(counts);
  } catch (error) {
    if (!(error instanceof CommandRejected)) throw error;
    return true;
  }
}

function isChainRejection(rejection: Rejection): boolean {
  return rejection.code === 'triggerLoop' || rejection.code === 'triggeredCommandRejected';
}
