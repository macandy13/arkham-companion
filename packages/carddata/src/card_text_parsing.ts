import { withLinkedCards } from './linked_cards';
import { z } from 'zod';
import type { CardCode } from './card_code';
import type { CardTexts } from './card_texts';
import { CardCodeSchema, opt } from './raw_schema';

// Apart from card_texts.ts, so the app's start-up code, which needs only the types, doesn't pull
// in zod: this parses fetched data only (`fetchCatalog`).

/** The raw ArkhamDB fields of a card's game text. */
const RawCardTextSchema = z.object({
  code: CardCodeSchema,
  text: opt(z.string()),
  back_text: opt(z.string()),
  flavor: opt(z.string()),
  back_flavor: opt(z.string()),
});

/**
 * The game and flavour texts of every card in `rawCards` (ArkhamDB's cards list) that prints any,
 * by card code, so the card details can print what a card says when its picture isn't there to
 * say it. A card printed on another's back counts as a card of its own (`withLinkedCards`).
 * A card without text on either side is left out, to keep the cached catalog small.
 */
export function buildCardTexts(rawCards: unknown): Record<CardCode, CardTexts> {
  return Object.fromEntries(
    withLinkedCards(rawCards).flatMap((raw: unknown) => {
      const card = RawCardTextSchema.safeParse(raw);
      if (!card.success) return [];
      const { code, text, back_text: backText, flavor, back_flavor: backFlavor } = card.data;
      const texts: CardTexts = {
        ...(text && { text }),
        ...(backText && { backText }),
        ...(flavor && { flavor }),
        ...(backFlavor && { backFlavor }),
      };
      return Object.keys(texts).length === 0 ? [] : [[code, texts]];
    }),
  );
}
