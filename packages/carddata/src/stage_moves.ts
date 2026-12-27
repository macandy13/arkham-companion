import { stripMarkup } from './markup';

/**
 * A place by the act or agenda that a card can tell the players to put a card (`stageMovesOf`):
 * beneath the act or agenda deck (Return to the Midnight Masks' Innocent Reveler, the Devourer's
 * Monsters), or in play next to it (Tough Crowd). Few scenarios use any, so the Move to… menu
 * keeps them behind its More places line unless the scenario's cards name them (MF.22b).
 */
export type StageMove = 'beneathAct' | 'beneathAgenda' | 'nextToAct' | 'nextToAgenda';

/**
 * "beneath the act deck", "underneath the current agenda", "next to the act or agenda decks":
 * the place, then the deck or decks it names. The words between are short and fixed, so the
 * pattern stays linear.
 */
const STAGE =
  /\b(beneath|underneath|under|next to) (?:the )?(?:current |each )?(act|agenda)(?: (?:or|and) (act|agenda))?\b/gi;

/**
 * The places by the act or agenda that a card's text puts cards, in the order it names them.
 * English card text only (ArkhamDB markup), like `searchFiltersOf`.
 */
export function stageMovesOf(text: string): StageMove[] {
  return [...stripMarkup(text).matchAll(STAGE)].flatMap(([, place, first, second]) => {
    const moves = place?.toLowerCase() === 'next to' ? NEXT_TO : BENEATH;
    return [first, second].flatMap((deck) =>
      deck === undefined ? [] : [deck.toLowerCase() === 'act' ? moves.act : moves.agenda],
    );
  });
}

/** The move beneath each deck ("beneath", "underneath", "under" alike). */
const BENEATH = { act: 'beneathAct', agenda: 'beneathAgenda' } as const;
/** The move next to each deck. */
const NEXT_TO = { act: 'nextToAct', agenda: 'nextToAgenda' } as const;
