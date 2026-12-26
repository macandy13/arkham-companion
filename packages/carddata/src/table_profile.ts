import { groupBy, uniqueBy } from '@arkham/util';
import type { CardTexts } from './card_texts';
import { searchFilterKey, searchFiltersOf, type SearchFilter } from './encounter_search';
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
}

/** The profile of a game whose cards ask for nothing in particular (or whose texts are unknown). */
export const EMPTY_TABLE_PROFILE: TableProfile = { searches: [], moves: new Set() };

/**
 * The table profile of a scenario from the texts of its cards (encounter cards, agendas, acts,
 * locations, both sides each): every search target its cards name, the one most cards ask for
 * first (a card counts once, whichever sides ask), ties in the order the cards come; and every
 * place by the act or agenda they put cards.
 */
export function tableProfileOf(texts: readonly CardTexts[]): TableProfile {
  const sides = texts.flatMap(({ text, backText }) => [text, backText]);
  const found = texts.flatMap(({ text, backText }) =>
    uniqueBy(
      [text, backText].flatMap((side) => (side === undefined ? [] : searchFiltersOf(side))),
      searchFilterKey,
    ),
  );
  return {
    searches: groupBy(found, searchFilterKey)
      .sort((a, b) => b.items.length - a.items.length)
      .flatMap(({ items: [first] }) => (first === undefined ? [] : [first])),
    moves: new Set(sides.flatMap((side) => (side === undefined ? [] : stageMovesOf(side)))),
  };
}
