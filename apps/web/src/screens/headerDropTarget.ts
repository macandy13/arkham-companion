import type { InstanceId } from '@arkham/engine';
import type { Point } from '../map/mapLayout';

/**
 * The header's act or agenda (`card`, the place `HeaderSlot` marks `data-slot`) under the screen
 * point `client`, by the card it shows (`data-token-card`), for a token dropped on it: a clue from an
 * investigator's card on the act. It names the card rather than answering yes or no because with
 * several act decks the header shows one place per deck, and the drop belongs to the deck it hit.
 * A hit test, like the map's `locationAt`, since the drag belongs to the counter it started on.
 */
export function headerCardAt(card: 'agenda' | 'act', client: Point): InstanceId | undefined {
  const slot = document
    .elementFromPoint(client.x, client.y)
    ?.closest<HTMLElement>(`[data-slot="${card}"]`);
  // The id came from `HeaderSlot`'s `holder`, an `InstanceId` of the board.
  return slot?.dataset.tokenCard as InstanceId | undefined;
}

/**
 * Whether the header's token pool (`TokenPool`'s `data-pool`) lies under the screen point `client`,
 * for a token dragged off the map back to the pool. A hit test, like `headerCardAt`.
 */
export function overTokenPool(client: Point): boolean {
  return Boolean(document.elementFromPoint(client.x, client.y)?.closest('[data-pool]'));
}
