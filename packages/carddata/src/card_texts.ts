import type { CardCode } from './card_code';
import type { CardCatalog } from './catalog';

/**
 * The game text a card prints in its text box (`buildCardTexts`), in ArkhamDB markup (`[[Ghoul]]`,
 * `[action]`, `<b>Forced</b>`), front and back each absent when that side prints none. A game names
 * its cards by code and the screen looks these up in the catalog (`cardTextsOf`), in the language
 * of the card data, so no card text is stored with a game or typed into the repo.
 */
export interface CardTexts {
  text?: string;
  backText?: string;
}

/** What the card `code` prints in its text box, if the catalog has its texts. */
export function cardTextsOf(catalog: CardCatalog, code: CardCode): CardTexts | undefined {
  return catalog.cardTexts?.[code];
}
