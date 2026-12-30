import { deepEqual, nonEmptySubsets } from '@arkham/util';
import type { EngineContext } from './cards';
import { cardHasKeyword } from './card_keywords';
import type { MoveEnemy, MoveHunters } from './commands';
import { cardOptionLabels, requestDecision } from './decisions';
import type { Event } from './events';
import { handleMoveEnemy } from './handle_enemy';
import { decisionId, type InstanceId, targetOption } from './ids';
import { cardsOfType } from './lookup';
import { replay } from './reducer';
import type { CardInstance, GameState } from './state';
import { triggeredSteps } from './triggers';

/**
 * `MoveHunters`: the ready, unengaged hunters in play without an investigator
 * at their location each move one step towards the nearest one (Rules
 * Reference, "Hunter"). Hunters that move at the same time are resolved in an
 * order the lead investigator chooses (our reading of Rules Reference,
 * "Choices": the lead settles a choice between several valid options; no rule
 * orders hunters explicitly), one at a time, so a hunter's engagement on
 * arrival and its own choices are settled before the next hunter moves. Hence:
 *
 * - no hunter would move: no events;
 * - exactly one would move: it moves (or raises its own tie decision, see
 *   `EnemyDestination`);
 * - two or more would move, in any order to the same outcome (`orderMatters`):
 *   they move one after the other in card order, with no question, as asking
 *   the lead to order them would only cost the players a dialog;
 * - two or more would move and the order can change the outcome: a
 *   `chooseCard` decision `hunterOrder` for the lead investigator, one option
 *   per such hunter (option id and target: the hunter's instance ID), and
 *   nothing moves yet.
 *
 * Answering `hunterOrder` is `ResolveDecision` (M1.9). The chosen option must
 * run the chosen hunter's step (`MoveEnemy` toward its prey), then `MoveHunters
 * { hunters: <the other options> }`, which asks again if two or more of the rest
 * would still move. The `hunters` list is what keeps a hunter that has already
 * moved this phase (and did not engage) from moving a second time; omit it to
 * consider every hunter in play. A hunter with an open decision about itself
 * is skipped until that is answered.
 */
export function handleMoveHunters(
  ctx: EngineContext,
  state: GameState,
  command: MoveHunters,
): Event[] {
  const movers = hunters(ctx, state, command.hunters)
    .filter((hunter) => !state.pending.some((decision) => decision.subject === hunter.id))
    .map((hunter) => ({ hunter, events: handleMoveEnemy(ctx, state, huntStep(hunter.id)) }))
    .filter(({ events }) => events.length > 0);
  const [only] = movers;
  if (only === undefined) return [];
  if (movers.length === 1) return only.events;
  if (!orderMatters(ctx, state, movers)) return inCardOrder(ctx, state, movers);
  const labels = cardOptionLabels(
    ctx,
    state,
    movers.map(({ hunter }) => hunter.id),
  );
  return requestDecision(state, {
    id: decisionId('hunterOrder'),
    kind: 'chooseCard',
    decider: { kind: 'lead' },
    prompt: 'decision.chooseHunterOrder',
    options: movers.map(({ hunter }, i) => ({
      id: targetOption(hunter.id),
      label: labels[i] ?? hunter.id,
      target: hunter.id,
      commands: [
        huntStep(hunter.id),
        {
          type: 'MoveHunters',
          hunters: movers
            .filter((mover) => mover.hunter.id !== hunter.id)
            .map((mover) => mover.hunter.id),
        },
      ],
    })),
  });
}

/** A hunter that would move, with the events of its step taken first, from the state as it is. */
interface Mover {
  readonly hunter: CardInstance;
  readonly events: readonly Event[];
}

/**
 * The most hunters whose orders `orderMatters` compares; with more it asks, as each extra hunter
 * doubles the groups of hunters to try and such a crowd is rare at a table.
 */
const MAX_COMPARED_HUNTERS = 6;

/**
 * Whether the order the hunters `movers` step in could change what happens. It can't when each
 * step is the same whichever other hunters moved before it, and no step asks anything or sets off
 * an ability: two hunters heading into the same empty location, or one after the other down the
 * same corridor. Whom a hunter engages on arrival is part of its step, so a prey that reads where
 * the other hunters are makes the order matter. An ability on an arrival could do anything
 * before the next hunter moves, and a hunter's own question waits for the players, so either
 * keeps the question, as does a crowd too large to compare.
 *
 * Each hunter's step is tried after every group of the others has moved, not just after each one
 * alone: a step can change only once two others have moved (a prey nearest to two Ghouls). While
 * every step stays the same, the table after a group is the same whatever order the group moved
 * in, so trying each group once, in card order, covers every order.
 */
function orderMatters(ctx: EngineContext, state: GameState, movers: readonly Mover[]): boolean {
  if (movers.length > MAX_COMPARED_HUNTERS) return true;
  return [[], ...nonEmptySubsets(movers)].some((moved) => {
    const after = replay(
      moved.flatMap(({ events }) => events),
      state,
    );
    return movers.some((mover) => {
      if (moved.includes(mover)) return false;
      const events = handleMoveEnemy(ctx, after, huntStep(mover.hunter.id));
      return asksOrTriggers(ctx, after, events) || !deepEqual(events, mover.events);
    });
  });
}

/** Whether a hunter's step raises a question or sets off any card ability. */
function asksOrTriggers(ctx: EngineContext, state: GameState, events: readonly Event[]): boolean {
  return (
    events.some((event) => event.type === 'DecisionRequested') ||
    triggeredSteps(ctx, state, events).length > 0
  );
}

/** Each of `movers` takes its step in turn, in card order, each from the state the ones before left. */
function inCardOrder(ctx: EngineContext, state: GameState, movers: readonly Mover[]): Event[] {
  const events: Event[] = [];
  for (const { hunter } of movers)
    events.push(...handleMoveEnemy(ctx, replay(events, state), huntStep(hunter.id)));
  return events;
}

/** Ready, unengaged hunters at a location, in card order; only those in `only` when it is given. */
function hunters(
  ctx: EngineContext,
  state: GameState,
  only?: readonly InstanceId[],
): CardInstance[] {
  return cardsOfType(ctx, state, 'enemy').filter(
    (card) =>
      (only === undefined || only.includes(card.id)) &&
      card.zone.kind === 'atLocation' &&
      !card.exhausted &&
      cardHasKeyword(ctx, state, card, 'hunter'),
  );
}

/** A hunter's step: toward its prey (Rules Reference, "Hunter"). */
function huntStep(enemyId: InstanceId): MoveEnemy {
  return { type: 'MoveEnemy', enemyId, toward: 'prey' };
}
