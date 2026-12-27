import { matchesSearchFilter, searchFilterKey, type SearchFilter } from '@arkham/carddata';
import type { EncounterCardView } from '@arkham/engine';

/**
 * The quick filters every deck search offers (MF.21d), after the scenario's own
 * (`TableProfile.searches`): what the encounter cards most often search for, by a scan of every
 * "search the encounter deck … for …" (any enemy, a treachery, a non-Elite enemy, the top nine).
 */
const GENERIC_SEARCHES: readonly SearchFilter[] = [
  { kind: 'type', type: 'enemy' },
  { kind: 'type', type: 'treachery' },
  { kind: 'nonElite' },
  { kind: 'top', count: 9 },
];

/**
 * The generic quick filters (`GENERIC_SEARCHES`) the scenario's own (`scenario`) don't already
 * offer, so a filter shows up once, in the scenario's row.
 */
export function genericSearchesBeside(scenario: readonly SearchFilter[]): SearchFilter[] {
  const offered = new Set(scenario.map(searchFilterKey));
  return GENERIC_SEARCHES.filter((filter) => !offered.has(searchFilterKey(filter)));
}

/**
 * Whether `card` matches what the players typed into the search field: part of its name or of
 * one of its traits, ignoring case, as a card text names a card or a trait ("a Ghoul enemy"). An
 * empty field matches every card.
 */
function matchesSearchText(card: EncounterCardView, text: string): boolean {
  const wanted = text.trim().toLowerCase();
  return [card.name, ...card.traits].some((word) => word.toLowerCase().includes(wanted));
}

/** What the players asked the deck search for: the field's text and the quick filter picked. */
export interface DeckQuery {
  text: string;
  filter: SearchFilter | undefined;
}

/** Whether the players asked for anything yet: until then the search shows no cards. */
export function isAsking({ text, filter }: DeckQuery): boolean {
  return text.trim() !== '' || filter !== undefined;
}

/**
 * The cards a deck search finds (MF.21d) among the deck's cards (`deck`, top first) and, when the
 * players search it too, the discard pile's (`discard`): those matching the field's text and the
 * quick filter. A top-N filter looks only at the deck's top `count` cards, never the discard pile,
 * as "search the top 9 cards of the encounter deck" names no pile. Found cards are sorted by name,
 * so the deck's order stays hidden; `inDeckOrder` keeps the order instead, deck first, for the
 * players who ticked "Show all cards in deck order".
 */
export function deckSearchMatches(
  deck: readonly EncounterCardView[],
  discard: readonly EncounterCardView[],
  { text, filter }: DeckQuery,
  inDeckOrder: boolean,
): EncounterCardView[] {
  const pool = filter?.kind === 'top' ? deck.slice(0, filter.count) : [...deck, ...discard];
  const found = pool.filter(
    (card) =>
      matchesSearchText(card, text) && (filter === undefined || matchesSearchFilter(card, filter)),
  );
  return inDeckOrder ? found : found.sort((a, b) => a.name.localeCompare(b.name));
}
