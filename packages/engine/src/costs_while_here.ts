import { withoutKey } from '@arkham/util';
import { constantConditionHolds } from './abilities/conditions';
import type { AbilityCondition } from './abilities/types';
import { cardStats, type EngineContext } from './cards';
import type { Explore, Investigate } from './commands';
import { requestDecision } from './decisions';
import { hasActiveAbilities } from './doom';
import type { DecisionRequested, TokensChanged } from './events';
import { optionId, type DecisionId } from './ids';
import { paidTokens } from './investigators';
import { requireCard } from './lookup';
import type { CardInstance, GameState, Investigator } from './state';

/**
 * "As an additional cost for you to investigate or explore while at Circuitous Trail, check your
 * supplies. If no investigator at your location has a compass, you must spend 3 resources."
 * (`CardStats.costWhileHere`): what an investigator at the location pays for each investigation
 * and exploration. With `owed` and `waived` both holding, the game can't tell and asks the
 * investigator (`question`, whose words are i18n keys); with one of them the cost is paid or
 * waived without a question.
 */
export interface CostWhileHere {
  resources: number;
  owed: AbilityCondition;
  waived: AbilityCondition;
  question: { id: DecisionId; prompt: string; pay: string; waive: string };
}

/**
 * What `command` still owes to the location its investigator is at (`CostWhileHere`): the payment,
 * the question whether they owe it, or none. A command with `costSettled` owes nothing more. An
 * investigator with too few resources is rejected as by `SpendResources`.
 */
export function costWhileHere(
  ctx: EngineContext,
  state: GameState,
  investigator: Investigator,
  command: Investigate | Explore,
): { payment: TokensChanged } | { question: DecisionRequested[] } | undefined {
  if (command.costSettled || investigator.locationId === undefined) return undefined;
  const location = requireCard(state.cards, investigator.locationId);
  const cost = cardStats(ctx.cards, location.code).costWhileHere;
  if (cost === undefined || !hasActiveAbilities(ctx, state, location)) return undefined;
  const holds = (condition: AbilityCondition): boolean =>
    constantConditionHolds(ctx, state, condition, location, investigator.id);
  if (!holds(cost.owed)) return undefined;
  return holds(cost.waived)
    ? { question: askWhetherOwed(state, investigator, command, location, cost) }
    : { payment: paidTokens(investigator, 'resource', cost.resources) };
}

/** The question of `cost`, whose answers go on with `command`, no action any more as it is paid already. */
function askWhetherOwed(
  state: GameState,
  { id: investigatorId }: Investigator,
  command: Investigate | Explore,
  location: CardInstance,
  { resources, question }: CostWhileHere,
): DecisionRequested[] {
  const goOn =
    command.type === 'Investigate'
      ? { ...withoutKey(command, 'asAction'), costSettled: true as const }
      : { ...command, costSettled: true as const };
  return requestDecision(state, {
    id: question.id,
    kind: 'chooseOption',
    prompt: question.prompt,
    subject: location.id,
    decider: { kind: 'investigator', investigatorId },
    options: [
      { id: optionId('waive'), label: question.waive, commands: [goOn] },
      {
        id: optionId('pay'),
        label: question.pay,
        commands: [{ type: 'SpendResources', investigatorId, amount: resources }, goOn],
      },
    ],
  });
}
