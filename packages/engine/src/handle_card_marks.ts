import type { EngineContext } from './cards';
import type { MarkCard } from './commands';
import type { CardMarked } from './events';
import { requireCard } from './lookup';
import type { GameState } from './state';

/** `MarkCard`: a card that has the mark already keeps it, so nothing changes. */
export function handleMarkCard(_ctx: EngineContext, state: GameState, cmd: MarkCard): CardMarked[] {
  const card = requireCard(state.cards, cmd.cardId);
  return card.flags[cmd.mark] === true
    ? []
    : [{ type: 'CardMarked', cardId: card.id, mark: cmd.mark }];
}
