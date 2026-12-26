import { uniqueBy } from '@arkham/util';
import { stripMarkup, unwrapTraits } from './markup';

/** The card types a search of the encounter deck names ("a [[Ghoul]] enemy", "a treachery"). */
export type SearchedType = 'enemy' | 'treachery';

/**
 * One thing a card tells the players to search the encounter deck for (`searchFiltersOf`), and a
 * filter of the encounter search dialog that finds it (`matchesSearchFilter`): a card type, a trait
 * (of that type when the text names one), a card by its printed name, a non-Elite enemy, or the
 * top cards only. A card is named by its name rather than its code because that is what the text
 * prints, and every copy of a card shares it.
 */
export type SearchFilter =
  | { kind: 'type'; type: SearchedType }
  | { kind: 'trait'; trait: string; type?: SearchedType }
  | { kind: 'name'; name: string }
  | { kind: 'nonElite' }
  | { kind: 'top'; count: number };

/** What `matchesSearchFilter` reads of a card: the encounter deck's card views carry all three. */
export interface SearchableCard {
  name: string;
  type: string;
  traits: readonly string[];
}

/** The search instruction up to its target: "search the encounter deck and discard pile for …". */
const SEARCH =
  /\bsearch(?:es)? (?:the (top (\d+) cards of the )?|each )?encounter deck\b[^.:;]*? for ((?:(?!\bsearch\b)[^.:;])+)/gi;

/** A trait, as ArkhamDB marks it: `[[Ghoul]]`. */
const TRAIT = /\[\[([^[\]]+)\]\]/g;

/**
 * The words that open a target before what it names: "a", "1 copy of", "both copies of", "any
 * 1-health" …
 */
const COUNT_WORDS = String.raw`(?:(?:a|an|the|any|one|\d+|both|each)\s+)?(?:\[per_investigator\]\s+)?(?:cop(?:y|ies) (?:each )?of\s+(?:the\s+)?)?(?:\d+-health\s+)?`;

/** A card name: capitalised words, joined by the small words that names keep ("Swarm of Rats"). */
const NAME = String.raw`[A-Z][\w'’!-]*(?:\s+(?:(?:of|the|in|a|from|at)\s+)*[A-Z][\w'’!-]*)*`;

/** A target that names a card: "Nahab", "a copy of Swarm of Rats", "the Beings of Ib enemy". */
const NAMED = new RegExp(String.raw`^${COUNT_WORDS}(${NAME})(?:\s+(?:enemy|treachery)\b)?`);

/** A target that names only a type: "an enemy", "a treachery card". */
const TYPE_ONLY = new RegExp(String.raw`^${COUNT_WORDS}(enemy|treachery)\b`);

/** A target that names a non-Elite enemy: "a non-[[Elite]] enemy". */
const NON_ELITE = /^(?:a\s+|an\s+)?non-\[\[Elite\]\]/i;

/**
 * What a card's text tells the players to search the encounter deck for, in the order it says
 * so: "Search the encounter deck and discard pile for a [[Ghoul]] enemy" gives the Ghoul enemy
 * trait, "… for a [[Risen]] or [[Ghoul]] enemy" both traits, "… for the Ghoul Priest" the name,
 * "Search the top 9 cards of the encounter deck for …" the top nine too. A target joined by "and"
 * or a comma ("both copies of Locked Door and both copies of Secrets in the Attic") gives each of
 * its names. A target the patterns can't read (a colour of card, "him") gives nothing, as the
 * dialog's name field and generic chips still find it. English card text only (ArkhamDB markup).
 */
export function searchFiltersOf(text: string): SearchFilter[] {
  const filters = [...stripMarkup(text).matchAll(SEARCH)].flatMap(([, top, count, target]) => [
    ...(top === undefined ? [] : [{ kind: 'top', count: Number(count) } as const]),
    ...targetFilters(target ?? ''),
  ]);
  return uniqueBy(filters, searchFilterKey);
}

/** The filters one target names: its traits, else a non-Elite enemy, a bare type or names. */
function targetFilters(target: string): SearchFilter[] {
  const typed = /^[^,]*?\b(enemy|enemies|treachery|treacheries)\b/i.exec(target)?.[1];
  const type = typed === undefined ? undefined : typeOf(typed);
  const firstPart = target.split(/,|\(|\band\b|\bthen\b/)[0] ?? '';
  const traits = [...firstPart.matchAll(TRAIT)].map(([, trait]) => trait ?? '');
  if (NON_ELITE.test(firstPart)) return [{ kind: 'nonElite' }];
  if (traits.length > 0) {
    return traits.map((trait) => ({ kind: 'trait', trait, ...(type && { type }) }));
  }
  if (TYPE_ONLY.test(firstPart.trim()) && type !== undefined) return [{ kind: 'type', type }];
  return namesOf(unwrapTraits(target));
}

/** `enemy` or `treachery` for the word of the text that names it, singular or plural. */
function typeOf(word: string): SearchedType {
  return word.toLowerCase().startsWith('enem') ? 'enemy' : 'treachery';
}

/**
 * The cards a target names, each part of a list ("X and Y", "X, Y, and Z") read on its own; a
 * part that names no card (a pronoun, "a random location") ends the list, as what follows is no
 * longer the target.
 */
function namesOf(target: string): SearchFilter[] {
  const names: SearchFilter[] = [];
  const parts = target.split(/,|\band\b/).map((part) => part.trim());
  for (const part of parts.filter((part) => part !== '')) {
    const name = NAMED.exec(part)?.[1];
    if (name === undefined) break;
    names.push({ kind: 'name', name });
  }
  return names;
}

/**
 * Whether `card` is one that `filter` searches for: its type, a trait (and type, when the filter
 * names one), its name (ignoring case), or an enemy without the Elite trait. The top-N filter
 * matches every card: it limits where to look (the dialog keeps only the deck's top cards), not
 * which card counts.
 */
export function matchesSearchFilter(card: SearchableCard, filter: SearchFilter): boolean {
  switch (filter.kind) {
    case 'type':
      return card.type === filter.type;
    case 'trait':
      return (
        (filter.type === undefined || card.type === filter.type) &&
        card.traits.includes(filter.trait)
      );
    case 'name':
      return card.name.toLowerCase() === filter.name.toLowerCase();
    case 'nonElite':
      return card.type === 'enemy' && !card.traits.includes('Elite');
    case 'top':
      return true;
  }
}

/** A key that is the same for equal filters: for React lists and for counting them. */
export function searchFilterKey(filter: SearchFilter): string {
  switch (filter.kind) {
    case 'type':
      return `type:${filter.type}`;
    case 'trait':
      return `trait:${filter.trait}:${filter.type ?? ''}`;
    case 'name':
      return `name:${filter.name.toLowerCase()}`;
    case 'nonElite':
      return 'nonElite';
    case 'top':
      return `top:${filter.count}`;
  }
}
