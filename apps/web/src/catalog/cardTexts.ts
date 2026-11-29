import { createContext, useContext } from 'react';
import type { CardTexts } from '@arkham/carddata';
import type { CardCode } from '@arkham/engine';

/** Finds the game text a card prints by its code (`cardTextsOf` on the loaded card catalog). */
export type CardTextLookup = (code: CardCode) => CardTexts | undefined;

/**
 * The card catalog's game texts for the cards the play screen opens (`GameScreen` provides it
 * once the catalog has loaded). A context, since the card zoom and the drawn cards that print the
 * text sit deep under dialogs that have no other use for the catalog; without a provider (before
 * the catalog loads, or in a test) no card has text.
 */
export const CardTextsContext = createContext<CardTextLookup>(() => undefined);

/** What the card `code` prints in its text box, if the loaded catalog has it. */
export function useCardTexts(code: CardCode | undefined): CardTexts | undefined {
  const lookup = useContext(CardTextsContext);
  return code === undefined ? undefined : lookup(code);
}
