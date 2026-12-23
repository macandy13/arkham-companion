/**
 * ArkhamDB's cards list with each card printed on another card's back as an entry of its own.
 * ArkhamDB nests such a card in its front's `linked_card` (The Wages of Sin's Spectral location
 * sides, 05166b; a Heretic's Unfinished Business side) rather than listing it, so without this
 * its texts and stats would be missing. The back follows its front, so the list keeps pack order.
 */
export function withLinkedCards(rawCards: unknown): unknown[] {
  if (!Array.isArray(rawCards)) throw new Error('Expected an array of cards');
  return rawCards.flatMap((raw: unknown) => {
    const linked = linkedCardOf(raw);
    return linked === undefined ? [raw] : [raw, linked];
  });
}

function linkedCardOf(raw: unknown): object | undefined {
  if (typeof raw !== 'object' || raw === null || !('linked_card' in raw)) return undefined;
  const { linked_card: linked } = raw;
  return typeof linked === 'object' && linked !== null ? linked : undefined;
}
