import {
  abilitySteps,
  drawResolvedWindows,
  exploredFromWindows,
  windowsOpenedBy,
  type AbilityStep,
} from './abilities';
import type { EngineContext } from './cards';
import type { InstanceId, InvestigatorId } from './ids';
import type { Command } from './commands';
import type { EncounterCardDrawn, Event } from './events';
import { reminderDueDecision, remindersDueWith, type DueReminder } from './reminders_due';
import { apply } from './reducer';
import type { GameState, QueuedStep } from './state';

/**
 * Upper bound on the follow-up commands one player command may cause, counted
 * over the whole chain. Most forced-effect chains are a handful of steps, but
 * one that clears the table counts a command per card: The Depths of Yoth's
 * act 1b takes more than 60 with 4 investigators on a crowded map. Reaching the
 * bound means card abilities keep re-triggering each other (a mistake in card
 * data).
 */
export const MAX_TRIGGERED_COMMANDS = 500;

/**
 * A follow-up to resolve: one effect of a card ability, the choice of a new
 * lead after the lead left (`newLeadInvestigator`), or a plain command that
 * continues a step (`followUpStep`).
 */
export type TriggeredStep =
  Extract<QueuedStep, { kind: 'command' | 'newLeadInvestigator' }> | AbilityStep;

/** A forced effect that matched an event, not yet evaluated. */
type PendingTrigger = (state: GameState) => readonly TriggeredStep[];

/**
 * The follow-up steps the card abilities in `ctx`'s card data return for
 * `events`, which a command produced from `before`: each ability effect as a
 * step of its own that resolves when its turn comes (`resolveEffect`).
 * Windows open against the state right after each event but abilities are
 * evaluated against the state after all of them, so every ability sees the
 * command's complete outcome. Order: by event. The lead leaving queues a
 * `newLeadInvestigator` step like a forced effect of the departure, so a
 * forced effect of an earlier event of the same command still sees no lead.
 * Reactions and the objectives players may use come last (`waitsForForced`): Rules Reference,
 * "Forced abilities on a timing point resolve before reactions to it"; the engine holds them back
 * behind the forced effects of the command's whole outcome, as its events share one timing point
 * for the players.
 * Once the scenario has ended nothing triggers any more: the rest of a chain still resolves (Sluice
 * Control's "(→R3)" then defeats each enemy), but an objective such as "if Elokoss is defeated,
 * (→R1)" cannot end it a second time.
 */
export function triggeredSteps(
  ctx: EngineContext,
  before: GameState,
  events: readonly Event[],
): TriggeredStep[] {
  const pending: PendingTrigger[] = [];
  let state = before;
  for (const event of events) {
    const next = apply(state, event);
    if (next.meta.ended) break;
    if (leadLeft(state, event)) pending.push(() => [{ kind: 'newLeadInvestigator' }]);
    const opened = windowsOpenedBy(ctx, next, event, events);
    pending.push(
      ...opened.map((window) => (after: GameState) => abilitySteps(ctx, after, window)),
      ...remindersDueWith(state, next, event, opened).map(
        (due) => (after: GameState) => reminderStep(ctx, after, due),
      ),
    );
    state = next;
  }
  return forcedFirst(pending.flatMap((trigger) => trigger(state)));
}

/** Whether `step` is a reaction's or an objective's question (`Ability.objective`). */
function waitsForForced(step: TriggeredStep): boolean {
  return step.kind === 'ability' && step.afterForced === true;
}

/** Forced abilities on a timing point resolve before the reactions and objectives on it are asked. */
function forcedFirst(steps: readonly TriggeredStep[]): TriggeredStep[] {
  return [...steps.filter((step) => !waitsForForced(step)), ...steps.filter(waitsForForced)];
}

/**
 * The steps of the abilities that wait for the draw of `drawn` to be over ("after you draw a
 * [[Hex]] card", `drawResolved`); none once the scenario has ended, like `triggeredSteps`.
 */
export function afterDrawSteps(
  ctx: EngineContext,
  state: GameState,
  drawn: EncounterCardDrawn,
): TriggeredStep[] {
  if (state.meta.ended) return [];
  return forcedFirst(
    drawResolvedWindows(ctx, state, drawn).flatMap((opened) => abilitySteps(ctx, state, opened)),
  );
}

/**
 * The steps of the abilities "after you explore while at" the location an exploration that found
 * nothing began at (`explorationOver`); none once the scenario has ended.
 */
export function afterExplorationSteps(
  ctx: EngineContext,
  state: GameState,
  { locationId, investigatorId }: { locationId: InstanceId; investigatorId: InvestigatorId },
): TriggeredStep[] {
  if (state.meta.ended) return [];
  return forcedFirst(
    exploredFromWindows(ctx, state, locationId, investigatorId).flatMap((opened) =>
      abilitySteps(ctx, state, opened),
    ),
  );
}

/**
 * The question of a reminder that came back (`reminderDueDecision`), asked after the forced effects
 * of the same event as the players do it at the table; nothing once it is gone or already asks.
 */
function reminderStep(ctx: EngineContext, state: GameState, due: DueReminder): TriggeredStep[] {
  const decision = reminderDueDecision(ctx, state, due);
  return decision ? [followUpStep({ type: 'RequestDecision', decision })] : [];
}

function leadLeft(before: GameState, event: Event): boolean {
  return (
    (event.type === 'InvestigatorDefeated' || event.type === 'InvestigatorResigned') &&
    event.investigatorId === before.meta.leadInvestigator
  );
}

/** A follow-up command as a step of its own, naming its type as the origin a rejection reports. */
export function followUpStep(command: Command): TriggeredStep {
  return { kind: 'command', command, origin: command.type };
}
