import { groupBy, uniqueBy } from '@arkham/util';
import type { CardTexts } from './card_texts';
import { searchFilterKey, searchFiltersOf, type SearchFilter } from './encounter_search';
import {
  placedTokensOf,
  type PlacedToken,
  type TokenHolder,
  type TokenPlacement,
} from './placed_tokens';
import { cardTriggerKey, reminderTriggerOf, type CardTrigger } from './reminder_trigger';
import { stageMovesOf, type StageMove } from './stage_moves';

/**
 * What a scenario's cards ask the players to do at the table (`tableProfileOf`), so the shared
 * dialogs can put the scenario's own choices first and leave the rest behind ⋮, without ever
 * asking for a scenario by name (MF.22). Read from the card catalog's texts each time a game
 * opens, never stored with a game, so a better pattern improves old games too.
 */
export interface TableProfile {
  /** What the cards search the encounter deck for (`searchFiltersOf`), most often asked first. */
  searches: readonly SearchFilter[];
  /** The places by the act or agenda its cards put cards (`stageMovesOf`), in no order. */
  moves: ReadonlySet<StageMove>;
  /**
   * The kinds of token its cards place on enemies and on locations (`placedTokensOf`), which their
   * token bubbles count from none like the usual ones instead of leaving to the place row.
   */
  tokens: Readonly<Record<TokenHolder, ReadonlySet<PlacedToken>>>;
  /**
   * The moments its cards' lines wait for (`reminderTriggerOf` over each line), the most printed
   * first, each printed on at least two lines: the Remind dialog's Comes back pills put these first
   * where a card names none of its own. One line alone doesn't lift a rare moment over a holder's
   * usual ones.
   */
  triggers: readonly CardTrigger[];
}

/** The profile of a game whose cards ask for nothing in particular (or whose texts are unknown). */
export const EMPTY_TABLE_PROFILE: TableProfile = {
  searches: [],
  moves: new Set(),
  tokens: { enemy: new Set(), location: new Set() },
  triggers: [],
};

/**
 * The table profile of a scenario from the texts of its cards (encounter cards, agendas, acts,
 * locations, both sides each): every search target its cards name, the one most cards ask for
 * first (a card counts once, whichever sides ask), ties in the order the cards come; every place
 * by the act or agenda they put cards; the tokens they place on enemies and locations; and the
 * moments their lines wait for, the most printed first.
 */
export function tableProfileOf(texts: readonly CardTexts[]): TableProfile {
  const sides = texts
    .flatMap(({ text, backText }) => [text, backText])
    .filter((side) => side !== undefined);
  const placements = sides.flatMap(placedTokensOf);
  const found = texts.flatMap(({ text, backText }) =>
    uniqueBy(
      [text, backText].flatMap((side) => (side === undefined ? [] : searchFiltersOf(side))),
      searchFilterKey,
    ),
  );
  return {
    searches: mostFirst(found, searchFilterKey),
    moves: new Set(sides.flatMap(stageMovesOf)),
    tokens: { enemy: tokensOn('enemy', placements), location: tokensOn('location', placements) },
    triggers: groupBy(
      sides.flatMap((side) => side.split('\n').flatMap((line) => reminderTriggerOf(line) ?? [])),
      cardTriggerKey,
    )
      .filter(({ items }) => items.length >= REPEATED)
      .sort((a, b) => b.items.length - a.items.length)
      .flatMap(({ items: [first] }) => (first === undefined ? [] : [first])),
  };
}

/** How many lines must wait for a moment before the profile counts it (`TableProfile.triggers`). */
const REPEATED = 2;

/** `items` without repeats, the one that comes most often first, ties in their first order. */
function mostFirst<T>(items: readonly T[], keyOf: (item: T) => string): T[] {
  return groupBy(items, keyOf)
    .sort((a, b) => b.items.length - a.items.length)
    .flatMap(({ items: [first] }) => (first === undefined ? [] : [first]));
}

/** The kinds of token `placements` put on `holder`. */
function tokensOn(holder: TokenHolder, placements: readonly TokenPlacement[]): Set<PlacedToken> {
  return new Set(placements.filter(({ on }) => on === holder).map(({ token }) => token));
}
