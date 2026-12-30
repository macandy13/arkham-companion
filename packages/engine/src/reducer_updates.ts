import type { InstanceId } from './ids';
import { type CardInstance, type GameState, type Investigator } from './state';

/** Replaces one card with `update(card)`; unknown cards leave the state as is. */
export function updateCard(
  state: GameState,
  cardId: InstanceId,
  update: (card: CardInstance) => CardInstance,
): GameState {
  const card = state.cards[cardId];
  if (!card) return state;
  return { ...state, cards: { ...state.cards, [cardId]: update(card) } };
}

/** Replaces the event's investigator with `update(investigator)`; unknown IDs leave the state as is. */
export function applyInvestigator(
  state: GameState,
  event: { investigatorId: Investigator['id'] },
  update: (investigator: Investigator) => Investigator,
): GameState {
  return {
    ...state,
    investigators: state.investigators.map((inv) =>
      inv.id === event.investigatorId ? update(inv) : inv,
    ),
  };
}
