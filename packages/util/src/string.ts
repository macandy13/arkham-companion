/** `text` without one trailing dot; any other dot, and everything else, stays. */
export function stripTrailingDot(text: string): string {
  return text.endsWith('.') ? text.slice(0, -1) : text;
}

/** Words as a card prints a list of them, each ending in a full stop: `Curse. Omen.` */
export function sentences(words: readonly string[]): string {
  return words.map((word) => `${word}.`).join(' ');
}

/** A camelCase identifier as lower-case words: `failedBy` becomes `failed by`. */
export function camelCaseToWords(text: string): string {
  return text.replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase();
}

/** `text` with every RegExp special character escaped, so `new RegExp(escapeRegExp(text))` matches it literally. */
export function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * `texts` with a running number after each text that occurs more than once
 * (`['Cellar', 'Hall', 'Cellar']` becomes `['Cellar 1', 'Hall', 'Cellar 2']`),
 * so every entry can be told apart by its text. A number can still collide
 * with a text that already ends in one (`['A 1', 'A', 'A']`); callers pass
 * names, which don't.
 */
export function numberedDuplicates(texts: readonly string[]): string[] {
  const seen = new Map<string, number>();
  return texts.map((text) => {
    if (texts.indexOf(text) === texts.lastIndexOf(text)) return text;
    const number = (seen.get(text) ?? 0) + 1;
    seen.set(text, number);
    return `${text} ${number}`;
  });
}

/**
 * The words `a` and `b` both start with, joined by single spaces (`'Edge of the Earth Campaign
 * Expansion'` and `'Edge of the Earth Investigator Expansion'` give `'Edge of the Earth'`); empty
 * when their first words differ. Words are split at whitespace and compared exactly.
 */
export function commonWordPrefix(a: string, b: string): string {
  const left = a.split(/\s+/).filter((word) => word !== '');
  const right = b.split(/\s+/).filter((word) => word !== '');
  const shared: string[] = [];
  for (const [i, word] of left.entries()) {
    if (right[i] !== word) break;
    shared.push(word);
  }
  return shared.join(' ');
}

/** `text` without the characters of `characters` it ends in (`withoutTrailing('Name –', ' –')` is `Name`). */
export function withoutTrailing(text: string, characters: string): string {
  let end = text.length;
  while (end > 0 && characters.includes(text.charAt(end - 1))) end -= 1;
  return text.slice(0, end);
}

/**
 * `text` as a file name stem: every run of characters other than letters and digits becomes one
 * dash, with none at either end, so the stem holds no path separator or character a file system
 * reserves (`Night of the Zealot: 1/3` becomes `Night-of-the-Zealot-1-3`). Gives `fallback` when
 * nothing is left.
 */
export function fileStem(text: string, fallback: string): string {
  // Splitting at the runs and joining the words takes linear time; trimming dashes with an
  // anchored `-+$` can backtrack on a long run of them (CodeQL js/polynomial-redos).
  return (
    text
      .split(/[^\p{L}\p{N}]+/u)
      .filter((word) => word !== '')
      .join('-') || fallback
  );
}

/**
 * Whether `text` contains `search`, ignoring case and the spaces around `search`, as the app's
 * search boxes match a name (an empty search matches everything).
 */
export function containsIgnoringCase(text: string, search: string): boolean {
  return text.toLowerCase().includes(search.trim().toLowerCase());
}

/** The text with its first character in upper case: `desktop` → `Desktop`. */
export function capitalise(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Text made safe for HTML content and double-quoted attributes: `<a href="x">` → `&lt;a href=&quot;x&quot;&gt;`. */
export function escapeHtml(text: string): string {
  return text.replace(/[&<>"]/g, (char) => HTML_ESCAPES[char] ?? char);
}

const HTML_ESCAPES: Readonly<Record<string, string>> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
};

/** A count with its noun, which takes an `s` unless the count is one: `countOf(2, 'flow')` is `2 flows`. */
export function countOf(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? '' : 's'}`;
}
