import type { CardCode } from './card_code';
import type { CardSide } from './campaign_guides';
import type { CardCatalog } from './catalog';

/**
 * The words a card prints in its text box (`buildCardTexts`): its game text in ArkhamDB markup
 * (`[[Ghoul]]`, `[action]`, `<b>Forced</b>`) and its flavour text in italics under it, front and
 * back each absent when that side prints none. Many cards print only flavour on a side (the
 * Study, the front of most agendas and acts), so a drawing without it shows an empty box. A game names
 * its cards by code and the screen looks these up in the catalog (`cardTextsOf`), in the language
 * of the card data, so no card text is stored with a game or typed into the repo.
 */
export interface CardTexts {
  text?: string;
  backText?: string;
  flavor?: string;
  backFlavor?: string;
}

/** What one side of a card prints in its text box (`sideTextOf`). */
export interface SideText {
  text?: string;
  flavor?: string;
}

/** What `side` of the card with `texts` prints, each part absent when the side prints none. */
export function sideTextOf(texts: CardTexts | undefined, side: CardSide): SideText {
  const text = side === 'front' ? texts?.text : texts?.backText;
  const flavor = side === 'front' ? texts?.flavor : texts?.backFlavor;
  return { ...(text && { text }), ...(flavor && { flavor }) };
}

/** What the card `code` prints in its text box, if the catalog has its texts. */
export function cardTextsOf(catalog: CardCatalog, code: CardCode): CardTexts | undefined {
  return catalog.cardTexts?.[code];
}
