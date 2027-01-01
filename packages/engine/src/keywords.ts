import type { AbilityCondition } from './abilities/types';
import type { CardStats, Trait } from './cards';
import type { CardCode } from './ids';
import type { CardFilter } from './lookup';
import type { CardScope } from './scopes';

/**
 * The keywords the rules react to. Mirrors `KEYWORD_NAMES` in
 * `@arkham/carddata`, which parses them from the card text at load time; the
 * engine declares its own copy so it never depends on `carddata`.
 */
export type KeywordName =
  | 'surge'
  | 'peril'
  | 'hunter'
  | 'aloof'
  | 'elite'
  | 'massive'
  | 'retaliate'
  | 'alert'
  | 'elusive'
  | 'doomed'
  /**
   * Children of Blood: in the enemy phase a ready, unengaged predator deals 1 damage to a
   * non-Elite enemy at its location with a lower fight value. Shown on the card only; the players
   * resolve it by hand until MC3.2 (#598).
   */
  | 'predator'
  | 'patrol'
  | 'prey'
  | 'spawn';

/** One keyword of a card, as parsed by `carddata`. Victory points are `CardStats.victory`. */
export interface Keyword {
  name: KeywordName;
  /** The text after `patrol`, `prey` and `spawn`, e.g. "Highest [agility]". */
  detail?: string;
}

/** Whether the card has the keyword. */
export function hasKeyword(stats: CardStats, name: KeywordName): boolean {
  return stats.keywords?.some((keyword) => keyword.name === name) ?? false;
}

/**
 * A keyword a card in play gives other cards or takes from them (`CardStats.keywordGrants`): `{
 * gains: 'aloof', of: 'enemiesAtHost', exceptTraits: [trait('Elite')] }` is Hiding Spot ("Each
 * non-Elite enemy at attached location gains aloof"), `{ loses: 'aloof', of: 'eachEnemy', traits:
 * [trait('Silver Twilight')], whileAt: { trait: trait('Sanctum') } }` Ends and Means ("Each Silver
 * Twilight enemy in a Sanctum location loses aloof"). A card with one of `exceptTraits` is left
 * alone. Read with the printed keywords by `cardHasKeyword`.
 */
export type KeywordGrant = KeywordGrantScope & ({ gains: KeywordName } | { loses: KeywordName });

/** Which cards a `KeywordGrant` gives its keyword to or takes it from. */
export interface KeywordGrantScope {
  of: Exclude<CardScope, 'itsLocation' | 'eachLocation' | 'currentAgenda'>;
  exceptTraits?: readonly Trait[];
  /** Only a card with one of these traits ("Each Silver Twilight enemy"). Any card when absent. */
  traits?: readonly Trait[];
  /**
   * Only a card with one of these codes ("Each copy of Yithian Observer gains aloof", The
   * City of Archives' act 1a), narrowing `of: 'eachEnemy'` or `'eachTreachery'`. A copy is defined by title (RR "Copy"),
   * so a scenario lists every code that prints the title it names. Any card when absent.
   */
  codes?: readonly CardCode[];
  /**
   * Only a unique card (`true`), or only one that is not unique (`false`): "If attached
   * enemy is not unique, it gains aloof. If attached enemy is unique, it gains retaliate." (Mask
   * of Umôrdhoth). Any card when absent.
   */
  unique?: boolean;
  /**
   * Only while the card is at a location this matches ("While Heretic is at a non-[[Spectral]]
   * location, it gains aloof": `{ withoutTrait: trait('Spectral') }`, `isAtLocationMatching`).
   * Wherever it is when absent.
   */
  whileAt?: CardFilter;
  /**
   * Only while this holds, read as a constant ability of the card that prints the grant
   * (`constantConditionHolds`): "If an investigator has 'found the process' …, Keeper of the Great
   * Library loses aloof and gains hunter". Always when absent.
   */
  while?: AbilityCondition;
}
