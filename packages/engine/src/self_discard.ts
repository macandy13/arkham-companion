import { constantConditionHolds } from './abilities/conditions';
import { cardStats, type EngineContext } from './cards';
import { cardsWithActiveAbilities } from './doom';
import type { CardMoved, TokensChanged } from './events';
import { discardEncounterCard } from './placement';
import type { GameState } from './state';

/**
 * The discards of the cards in play that say "If …: Discard [this card]" (`CardStats.discardedIf`)
 * and whose condition holds now, with what is attached to them. The chain asks for them after every
 * batch of events it emits (`emitWithDefeatChecks` in `handle.ts`), as the text names a state of the
 * table and no event: the clues of a location can be discovered, moved by a card, corrected by hand,
 * or be gone before the card is attached there.
 */
export function selfDiscardEvents(
  ctx: EngineContext,
  state: GameState,
): (TokensChanged | CardMoved)[] {
  return cardsWithActiveAbilities(ctx, state).flatMap((card) => {
    const { discardedIf } = cardStats(ctx.cards, card.code);
    return discardedIf !== undefined && constantConditionHolds(ctx, state, discardedIf, card)
      ? discardEncounterCard(ctx, state, card.id)
      : [];
  });
}
