import { cardStats, type EngineContext } from './cards';
import type { UseAbility } from './commands';
import type { AbilityUsed } from './events';
import type { InvestigatorId } from './ids';
import { activeInvestigator } from './investigators';
import { requireCard } from './lookup';
import { CommandRejected } from './rejection';
import type { CardInstance, GameState } from './state';
import { withinLimit, type UsageLimit } from './usage_limits';

/**
 * `UseAbility`: the card's triggered ability fires, recorded for its limit (`AbilityUsed`). A
 * reaction is used by the investigator who answered its question; a limited forced ability records
 * itself as it fires. Rejected for a card that isn't in the game, an investigator who left it, or a
 * reaction whose limit was used up since it was offered (`abilityLimitReached`): two offers of it
 * may wait at once, and only the first answered may be used. A forced ability's limit is checked
 * only as its window opens, since its effects follow this step whatever it says.
 */
export function handleUseAbility(
  ctx: EngineContext,
  state: GameState,
  cmd: UseAbility,
): AbilityUsed[] {
  const card = requireCard(state.cards, cmd.cardId);
  if (cmd.investigatorId !== undefined) activeInvestigator(state, cmd.investigatorId);
  const ability = cardStats(ctx.cards, card.code).abilities?.[cmd.ability];
  const reaction = ability?.reaction === true;
  if (reaction && !abilityWithinLimit(state, card, cmd.ability, ability.limit, cmd.investigatorId))
    throw new CommandRejected({
      code: 'abilityLimitReached',
      cardId: cmd.cardId,
      ability: cmd.ability,
      ...(cmd.investigatorId === undefined ? {} : { investigatorId: cmd.investigatorId }),
    });
  return [
    {
      type: 'AbilityUsed',
      cardId: cmd.cardId,
      ability: cmd.ability,
      ...(cmd.investigatorId === undefined ? {} : { investigatorId: cmd.investigatorId }),
      ...(reaction ? { reaction: true } : {}),
      ...(ability?.limit?.max ? { max: true } : {}),
    },
  ];
}

/**
 * Whether `limit` lets `investigatorId` (nobody, for a forced ability whose window names no one)
 * trigger ability number `ability` of `card` once more, counting its earlier uses
 * (`CardInstance.abilityUses`), and for a "Max" (`UsageLimit.max`) those of every copy of the card,
 * wherever it is now.
 */
export function abilityWithinLimit(
  state: GameState,
  card: CardInstance,
  ability: number,
  limit: UsageLimit | undefined,
  investigatorId: InvestigatorId | undefined,
): boolean {
  const copies =
    limit?.max === true
      ? Object.values(state.cards).filter((other) => other.code === card.code)
      : [card];
  const uses = copies.flatMap((copy) =>
    (copy.abilityUses ?? []).filter((use) => use.ability === ability),
  );
  return withinLimit(state, uses, limit, investigatorId);
}
