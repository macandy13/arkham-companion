import { escapeRegExp, unique } from '@arkham/util';
import { stripMarkup } from './markup';

/**
 * A kind of token a card's text places on an enemy or a location (`placedTokensOf`). The same
 * names as the engine's `TokenKind`, which carddata cannot import (it never depends on the
 * engine): keep the two in step.
 */
export type PlacedToken = 'clue' | 'doom' | 'resource' | 'damage' | 'horror';

/** The card kinds whose token bubble the table profile tailors (`TableProfile.tokens`). */
export type TokenHolder = 'enemy' | 'location';

/** One kind of token a text places on one kind of card. */
export interface TokenPlacement {
  token: PlacedToken;
  on: TokenHolder;
}

/**
 * "clues on your location", "doom on the nearest [[Cultist]] enemy", "1 resource on each
 * [[Mutated]] enemy": the token, then up to one fixed word and one word or trait before the card
 * kind, so the pattern stays linear.
 */
const PLACED =
  /\b(clues?|doom|resources?|damage|horror)(?: tokens?)? (?:on|onto) (?:(?:each|that|the|an?|this|another|every|its|your|the nearest|1|one) )?(?:\[\[[^[\]]+\]\] |[a-z-]+ )?(enem(?:y|ies)|locations?)\b/gi;

/**
 * The kinds of token a card's text places on enemies and locations, in the order it names them
 * ("Place 1 clue on the attacked enemy" gives a clue on an enemy). A text that names the card only
 * as "it" gives none, since the words don't say which kind of card it is. English card text only
 * (ArkhamDB markup), like `searchFiltersOf`.
 */
export function placedTokensOf(text: string): TokenPlacement[] {
  return [...stripMarkup(text).matchAll(PLACED)].flatMap(([, word = '', on = '']) => {
    const token = TOKEN_WORDS[word.toLowerCase()];
    if (token === undefined) return [];
    return [{ token, on: on.toLowerCase().startsWith('enem') ? 'enemy' : 'location' }];
  });
}

/**
 * "Place 1 resource on it", "place 1 resource on Nathan Wick", "on him": the token, then the card
 * named as "it", "him", "her", "this enemy" or by its own name (`{name}`, escaped by
 * `selfPlacedTokensOf`). A reminder in brackets may stand before "on" ("(from the token pool)"),
 * or the gap it leaves once `stripMarkup` drops an italic one.
 */
const PLACED_ON_SELF = String.raw`\b(clues?|doom|resources?|damage|horror)(?: tokens?)?\s+(?:\([^)]*\)\s+)?(?:on|onto) (?:it|him|her|this enemy|this card|{name})\b`;

/**
 * The kinds of token a card's own text places on the card itself, in the order it names them
 * (Harbinger of Valusia's "Place 1 resource on it", Nathan Wick's "place 1 resource on Nathan
 * Wick"), each once. Read from one card's text with that card's `name`, so "it" means that card,
 * which `placedTokensOf` can't tell from the text alone: an enemy's bubble counts these from none.
 */
export function selfPlacedTokensOf(text: string, name: string): PlacedToken[] {
  const pattern = new RegExp(PLACED_ON_SELF.replace('{name}', escapeRegExp(name)), 'gi');
  const tokens = [...stripMarkup(text).matchAll(pattern)].flatMap(
    ([, word = '']) => TOKEN_WORDS[word.toLowerCase()] ?? [],
  );
  return unique(tokens);
}

/** The token each word of `PLACED` names, singular or plural. */
const TOKEN_WORDS: Readonly<Record<string, PlacedToken>> = {
  clue: 'clue',
  clues: 'clue',
  doom: 'doom',
  resource: 'resource',
  resources: 'resource',
  damage: 'damage',
  horror: 'horror',
};
