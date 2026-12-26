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
