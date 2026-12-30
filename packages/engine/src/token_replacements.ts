import { assertNever } from '@arkham/util';
import { randomBreachEvents } from './breaches';
import { cardStats, type EngineContext, type TokenReplacement } from './cards';
import type { Event } from './events';
import { cardsIn } from './lookup';
import { discardEncounterCard } from './placement';
import type { CardInstance, GameState, Investigator, TokenKind } from './state';

/**
 * A placement of tokens after the forced abilities that change it (`TokenReplacement`): how many
 * go on (`amount`), the events that happen instead when one replaced it (`instead`, The Chariot ·
 * VII's breaches) and the events after it (the cards that discard themselves).
 */
export interface ReplacedPlacement {
  readonly amount: number;
  readonly instead?: readonly Event[];
  readonly after: readonly Event[];
}

/** A `TokenReplacement` with the card that has it. */
interface CardReplacement {
  readonly card: CardInstance;
  readonly rule: TokenReplacement;
}

/**
 * `amount` `token`s that would be placed on `card`, after the card's own replacements
 * (`onto: 'self'`): "When doom would be placed on this agenda: Instead, …".
 */
export function placementOnCard(
  ctx: EngineContext,
  state: GameState,
  card: CardInstance,
  token: TokenKind,
  amount: number,
): ReplacedPlacement {
  const rules = (cardStats(ctx.cards, card.code).tokenReplacements ?? [])
    .filter((rule) => rule.onto === 'self' && rule.token === token)
    .map((rule) => ({ card, rule }));
  return replaced(ctx, state, rules, amount);
}

/**
 * `amount` `token`s that would be placed on `investigator`, after the replacements of the cards in
 * their threat area (`onto: 'you'`): "When you would take 1 or more damage: Take 2 additional
 * damage and discard Psychopomp's Song". None apply to an amount of 0.
 */
export function placementOnInvestigator(
  ctx: EngineContext,
  state: GameState,
  investigator: Investigator,
  token: TokenKind,
  amount: number,
): ReplacedPlacement {
  if (amount <= 0) return { amount, after: [] };
  const rules = cardsIn(state, { kind: 'threatArea', investigatorId: investigator.id }).flatMap(
    (card) =>
      (cardStats(ctx.cards, card.code).tokenReplacements ?? [])
        .filter((rule) => rule.onto === 'you' && rule.token === token)
        .map((rule) => ({ card, rule })),
  );
  return replaced(ctx, state, rules, amount);
}

function replaced(
  ctx: EngineContext,
  state: GameState,
  rules: readonly CardReplacement[],
  amount: number,
): ReplacedPlacement {
  let placed = amount;
  let instead: Event[] | undefined;
  const after: Event[] = [];
  for (const { card, rule } of rules) {
    const { change } = rule;
    switch (change.kind) {
      case 'additional':
        placed += change.amount;
        break;
      case 'breachesInstead':
        placed = 0;
        instead = [...(instead ?? []), ...randomBreachEvents(ctx, state, change.onRandomLocations)];
        break;
      default:
        assertNever(change);
    }
    if (rule.thenDiscardSelf) after.push(...discardEncounterCard(ctx, state, card.id));
  }
  return { amount: placed, ...(instead === undefined ? {} : { instead }), after };
}
