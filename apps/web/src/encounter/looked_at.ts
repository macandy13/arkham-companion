import type { InstanceId } from '@arkham/engine';
import { isSubsequence, takeWhile } from '@arkham/util';

/**
 * What the players saw of a deck's top on its Draw tab (MF.21b, MF.21e): the cards they turned
 * over, top card first, and the order of the cards under them when they looked (`rest`), which
 * tells a deck that was shuffled since (`cardsLookedAt`).
 */
export interface DeckLook {
  ids: readonly InstanceId[];
  rest: readonly InstanceId[];
}

/** No card looked at. */
export const NO_LOOK: DeckLook = { ids: [], rest: [] };

/** The look at `ids` on a deck whose cards are `deck`, top first. */
export function lookAt(ids: readonly InstanceId[], deck: readonly InstanceId[]): DeckLook {
  return { ids, rest: deck.filter((id) => !ids.includes(id)) };
}

/**
 * The cards of `look` still lying on top of `deck` (top first), in a row from the top: a card the
 * players drew, discarded or put at the bottom leaves the row, and one they moved among the others
 * keeps its place in it. A deck whose other cards no longer lie in the order they had (a shuffle,
 * or a card put into it) ends the look, as the players no longer know its top. The board tells no
 * shuffle apart from the order it leaves, so a shuffle that happens to keep that order (a deck of
 * one or two cards under the look) keeps the look as well.
 */
export function cardsLookedAt(look: DeckLook, deck: readonly InstanceId[]): InstanceId[] {
  const others = deck.filter((id) => !look.ids.includes(id));
  if (!isSubsequence(others, look.rest)) return [];
  return takeWhile(deck, (id) => look.ids.includes(id));
}
