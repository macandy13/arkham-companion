import { cardStats, resolveValue, type EngineContext } from './cards';
import type { ClueSpend } from './commands';
import type { TokensChanged } from './events';
import { cluesHeldForObjective, objectiveLocationId } from './abilities/objectives';
import type { GroupClueCost } from './card_actions';
import { cluePaymentsAt } from './investigators';
import { CommandRejected } from './rejection';
import type { CardInstance, GameState, Investigator } from './state';
import type { InstanceId } from './ids';

/** `location`'s printed cost to enter, while it holds: only unrevealed, on the side it is printed. */
function enterCostOf(ctx: EngineContext, location: CardInstance): GroupClueCost | undefined {
  return location.faceUp ? undefined : cardStats(ctx.cards, location.code).enterCost;
}

/**
 * The clues the investigators spend as a group to enter `location` (`CardStats.enterCost`), for
 * the starting player count: only while it is unrevealed, since the cost is printed on that side
 * (Underground Cistern); entering reveals it, and entering again costs nothing.
 */
export function enterCost(
  ctx: EngineContext,
  state: GameState,
  location: CardInstance,
): number | undefined {
  const cost = enterCostOf(ctx, location);
  return cost === undefined ? undefined : resolveValue(cost.amount, state.meta.playerCount);
}

/**
 * Whether the investigators who may pay `location`'s cost to enter hold that many clues: those at
 * the location the cost names (`at`, "investigators in the Moldy Halls must spend 1
 * [per_investigator] clues, as a group", Walter Gilman's Room; nobody while it is not in play),
 * or everyone. True without a cost.
 */
export function canPayEnterCost(
  ctx: EngineContext,
  state: GameState,
  location: CardInstance,
): boolean {
  const required = enterCost(ctx, state, location);
  return (
    required === undefined ||
    cluesHeldForObjective(ctx, state, enterCostOf(ctx, location)?.at) >= required
  );
}

/**
 * The location whose investigators alone pay the cost to enter `location`: the copy in play of the
 * cost's `at` (`objectiveLocationId`), or undefined when anyone may pay (`canPayEnterCost` found it in play first).
 */
export function enterCostPayersAt(
  ctx: EngineContext,
  state: GameState,
  location: CardInstance,
): InstanceId | undefined {
  const at = enterCostOf(ctx, location)?.at;
  return at === undefined ? undefined : objectiveLocationId(state, at);
}

/**
 * The payments of `investigator`'s cost to enter `location`, made before they move (Rules
 * Reference, "Additional Costs"): by `spend`, or the mover first and the others in seat order,
 * only by those at the location the cost names (`enterCostPayersAt`, rejecting anyone else with
 * `investigatorNotAtLocation`). Rejected when they hold too few clues (`enterCostUnpaid`), or
 * names payers for a location without a cost (`noGroupCost`).
 */
export function enterCostPayment(
  ctx: EngineContext,
  state: GameState,
  investigator: Investigator,
  location: CardInstance,
  spend: readonly ClueSpend[] | undefined,
): TokensChanged[] {
  const required = enterCost(ctx, state, location);
  if (required === undefined) {
    if (spend !== undefined) throw new CommandRejected({ code: 'noGroupCost' });
    return [];
  }
  if (!canPayEnterCost(ctx, state, location))
    throw new CommandRejected({ code: 'enterCostUnpaid', locationId: location.id, required });
  return cluePaymentsAt(
    ctx,
    state,
    spend,
    required,
    enterCostPayersAt(ctx, state, location),
    investigator.id,
  );
}
