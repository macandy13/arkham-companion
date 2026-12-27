import { createContext, useContext, useMemo } from 'react';
import {
  EMPTY_TABLE_PROFILE,
  tableProfileOf,
  type TableProfile,
  type TokenHolder,
} from '@arkham/carddata';
import { unique } from '@arkham/util';
import type { BoardView, TokenKind } from '@arkham/engine';
import type { CardTextLookup } from './cardTexts';

/**
 * The table profile of the scenario in play (`tableProfileOf` over the catalog texts of the
 * game's cards), which the shared dialogs ask to put this scenario's choices first: the encounter
 * search's "This scenario" filters (MF.22). `GameScreen` provides it once the catalog has loaded;
 * without a provider (before that, or in a test) the profile asks for nothing, so dialogs show
 * only their generic choices.
 */
export const TableProfileContext = createContext<TableProfile>(EMPTY_TABLE_PROFILE);

/** The table profile of the scenario in play (`TableProfileContext`). */
export function useTableProfile(): TableProfile {
  return useContext(TableProfileContext);
}

/**
 * The table profile of the game on `board`, from the catalog's texts (`texts`) of its cards
 * (`BoardView.cardCodes`): read again after each step, so a card that a step brings into the game
 * counts too.
 */
export function useTableProfileOf(
  board: BoardView | undefined,
  texts: CardTextLookup,
): TableProfile {
  return useMemo(
    () =>
      board === undefined
        ? EMPTY_TABLE_PROFILE
        : tableProfileOf(board.cardCodes.flatMap((code) => texts(code) ?? [])),
    [board, texts],
  );
}

/**
 * The token kinds a `holder`'s bubble counts from none (`TokenBubble.usual`): its own `usual` ones,
 * then the kinds the scenario's cards place on that kind of card (`TableProfile.tokens`), such as
 * clues on an enemy, so they take one tap like the usual ones.
 */
export function useUsualTokens(
  usual: readonly TokenKind[],
  holder: TokenHolder,
): readonly TokenKind[] {
  return unique([...usual, ...useTableProfile().tokens[holder]]);
}
