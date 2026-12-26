import { stripMarkup, unwrapTraits } from './markup';

/**
 * Keywords the engine reacts to. Mirrors `KeywordName` in `@arkham/engine`
 * (the engine declares its own copy so it never imports `carddata`).
 */
export const KEYWORD_NAMES = [
  'surge',
  'peril',
  'hunter',
  'aloof',
  'elite',
  'massive',
  'retaliate',
  'alert',
  'elusive',
  'doomed',
  'predator',
  'patrol',
  'prey',
  'spawn',
] as const;

/**
 * One keyword of a card, e.g. `{ name: 'hunter' }` or `{ name: 'prey', detail: 'Highest [agility]' }`.
 * Victory points are not a keyword here: ArkhamDB has a `victory` field for
 * them (`CardDef.victory`).
 */
export interface Keyword {
  name: (typeof KEYWORD_NAMES)[number];
  /** The free text after `patrol`, `prey` and `spawn`; interpreted by the rule that uses it. */
  detail?: string;
}

const PLAIN_KEYWORDS: ReadonlySet<string> = new Set([
  'surge',
  'peril',
  'hunter',
  'aloof',
  'massive',
  'retaliate',
  'alert',
  'elusive',
  'doomed',
  'predator',
]);
const VICTORY_SENTENCE = /^victory\s+\d+$/i;
const OTHERWISE = /^otherwise,/i;
const DETAIL_KEYWORD_NAME = /^(patrol|prey|spawn)/i;
const DASHES = '-–—';
const PUT_WORD = /\b(?:put|place)s?\b/i;
const ADD_WORD = /\badds?\b/i;
const INDEFINITE_OBJECT = /^\s+an?\s/i;
// Global so that `lastIndex` makes the search start after the put/place word
// while `\b` still sees the characters before it.
const THREAT_AREA_PHRASE = /\bin your threat area\b/gi;
const TO_THREAT_AREA_PHRASE = /\bto your threat area\b/gi;
// "any investigator's" for a card the players may give to another's threat area (Psychopomp's Song).
const ANY_THREAT_AREA_PHRASE = /\bin (?:your|any investigator's) threat area\b/gi;
const TO_ANY_THREAT_AREA_PHRASE = /\bto (?:your|any investigator's) threat area\b/gi;
const ATTACH_WORD = /\battach(?:es)?\b/i;
const TO_WORD = /\bto\b/gi;
// Where the attach's target ends: "Attach X to your location and test [agility] (3)."
const TARGET_END = /[,;(]|\band\b/i;
const LOCATION_WORD = /\blocation\b/i;

/**
 * The keywords of a card, read from the ArkhamDB rules text. ArkhamDB prints
 * them as sentences on their own lines ("Hunter. Retaliate.", "Victory 1.",
 * "Spawn - Cellar."), sometimes wrapped in `<b>`.
 *
 * Only lines made up entirely of keyword sentences count. A sentence such as
 * "Surge protection is …" in the body of a card must not become a keyword, and
 * reminder text in `<i>` is dropped first so it cannot hide one. `Elite` is a
 * trait on ArkhamDB rather than part of the text, hence the `traits` argument.
 */
export function parseKeywords(text: string | undefined, traits: readonly string[]): Keyword[] {
  const fromText = plainLines(text ?? '').flatMap(keywordsOfLine);
  const elite: Keyword[] = traits.some((t) => t.toLowerCase() === 'elite')
    ? [{ name: 'elite' }]
    : [];
  return [...fromText, ...elite];
}

/**
 * Whether the text puts the card into its drawer's threat area, so that
 * a drawn treachery stays in play instead of being discarded. A heuristic on
 * "put/place … in your threat area" and "add … to your threat area" (Haunted, a weakness), but
 * not "put a set-aside … in your threat area", which puts another card there; revelation text is
 * free-form, and a wrong guess is fixed by moving the card by hand.
 */
export function entersThreatArea(text: string | undefined): boolean {
  return sentencesOf(text).some((sentence) =>
    putsIntoThreatArea(sentence, THREAT_AREA_PHRASE, TO_THREAT_AREA_PHRASE),
  );
}

/**
 * Like `entersThreatArea`, but also for "any investigator's threat area" (Psychopomp's Song): a
 * place the by-hand page offers (`CardStats.usualPlaces`), which the players may change to
 * another investigator's, but never one the game picks for them.
 */
export function offersThreatArea(text: string | undefined): boolean {
  return sentencesOf(text).some((sentence) =>
    putsIntoThreatArea(sentence, ANY_THREAT_AREA_PHRASE, TO_ANY_THREAT_AREA_PHRASE),
  );
}

/** The text's sentences, without markup, across its lines. */
function sentencesOf(text: string | undefined): string[] {
  return plainLines(text ?? '')
    .join(' ')
    .split('.');
}

/**
 * Whether the text attaches the card to a location ("Attach to your location", "attach X to the
 * nearest location without …"): a sentence whose "attach … to" names a location, so a drawn
 * treachery the game runs no rules of offers Attach (`CardStats.usualPlaces`). One naming an
 * enemy, an asset or the agenda doesn't count, nor one naming a location by its title alone
 * ("attach X to Oceiros Marsh"), which the players attach by Move to….
 */
export function attachesToLocation(text: string | undefined): boolean {
  return sentencesOf(text).some((sentence) => {
    const attach = ATTACH_WORD.exec(sentence);
    if (!attach) return false;
    TO_WORD.lastIndex = attach.index + attach[0].length;
    const to = TO_WORD.exec(sentence);
    if (!to) return false;
    const target = sentence.slice(to.index + to[0].length);
    const end = TARGET_END.exec(target);
    return LOCATION_WORD.test(end ? target.slice(0, end.index) : target);
  });
}

/**
 * Whether one sentence has `inPhrase` ("in your threat area") after a put/place word whose object
 * is the card itself, or `toPhrase` ("to your threat area") after "add". Sentence-wise and by two
 * plain searches instead of one regex with a gap (`put … [^.]* … in your threat area`), which
 * backtracks quadratically on text with many put/place words.
 */
function putsIntoThreatArea(sentence: string, inPhrase: RegExp, toPhrase: RegExp): boolean {
  return (
    (followedBy(sentence, PUT_WORD, inPhrase) && !putsAnotherCard(sentence)) ||
    followedBy(sentence, ADD_WORD, toPhrase)
  );
}

/**
 * Whether the put/place word's object is another card, named with "a" or "an" ("put a set-aside
 * Poisoned weakness into play in your threat area", Snake Bite), not the card itself.
 */
function putsAnotherCard(sentence: string): boolean {
  const found = PUT_WORD.exec(sentence);
  return found !== null && INDEFINITE_OBJECT.test(sentence.slice(found.index + found[0].length));
}

/** Whether `sentence` has `phrase` (a global regex) somewhere after the first `word`. */
function followedBy(sentence: string, word: RegExp, phrase: RegExp): boolean {
  const found = word.exec(sentence);
  if (!found) return false;
  phrase.lastIndex = found.index + found[0].length;
  return phrase.test(sentence);
}

/**
 * Text without ArkhamDB markup (reminder text, bold, `[[Trait]]`), as trimmed non-empty lines.
 *
 * Tags are removed by {@link stripMarkup}, a single linear scan, rather than by
 * regexes: lazy or repeated patterns over card text backtrack polynomially on
 * inputs with many unmatched `<`, and re-running them until stable to catch
 * tags spliced together by nested markup is no better.
 */
function plainLines(text: string): string[] {
  return unwrapTraits(stripMarkup(text))
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

/** The keywords of a line, or none if any of its sentences is not a keyword. */
function keywordsOfLine(line: string): Keyword[] {
  // Victory comes from ArkhamDB's own `victory` field; a printed "Victory X."
  // is skipped so that it neither becomes a keyword nor hides the others on its line.
  const sentences = line
    .split(/(?<=\.)\s+/)
    .map((sentence) => sentence.replace(/\.$/, '').trim())
    .filter((sentence) => sentence !== '' && !VICTORY_SENTENCE.test(sentence));
  const keywords: (Keyword | undefined)[] = [];
  for (const sentence of sentences) {
    const previous = keywords.at(-1);
    // "Spawn - Your House. Otherwise, Rivertown.": the fallback is part of the spawn instruction.
    if (previous?.name === 'spawn' && OTHERWISE.test(sentence)) {
      keywords[keywords.length - 1] = { ...previous, detail: `${previous.detail}. ${sentence}` };
    } else {
      keywords.push(parseSentence(sentence));
    }
  }
  return keywords.every((k) => k !== undefined) ? keywords : [];
}

function parseSentence(sentence: string): Keyword | undefined {
  const lower = sentence.toLowerCase();
  if (PLAIN_KEYWORDS.has(lower)) return { name: lower as Keyword['name'] };
  const named = DETAIL_KEYWORD_NAME.exec(sentence);
  if (!named) return undefined;
  const detail = detailOf(sentence.slice(named[0].length).trimStart());
  if (detail === undefined) return undefined;
  return { name: named[0].toLowerCase() as Keyword['name'], detail };
}

/**
 * The detail after a keyword name: `- Text` (any dash) or `(Text)`; undefined
 * if there is none or it is empty. Parsed by hand because a regex whose
 * whitespace and `.+` parts overlap backtracks quadratically on long runs of spaces.
 */
function detailOf(rest: string): string | undefined {
  const first = rest[0] ?? '';
  const detail =
    DASHES.includes(first) && first !== ''
      ? rest.slice(1).trim()
      : first === '(' && rest.endsWith(')')
        ? rest.slice(1, -1)
        : '';
  return detail === '' ? undefined : detail;
}
