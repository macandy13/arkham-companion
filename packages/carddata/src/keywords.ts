import { uniqueBy } from '@arkham/util';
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
const REVELATION_LINE = /^(?:\([^)]*\)\s*)?revelation\s*[-–—]/i;
const BULLET_LINE = /^[-–—]/;
const TEST_WORD = /\btests?\s+/gi;
// Sticky, so each step reads exactly where the last one ended.
const SKILL_ICON = /\s*(?:,\s*)?(?:or\s+)?\[(willpower|intellect|combat|agility)\]/iy;
const DIFFICULTY = /\s*\((\d+|X)\)/iy;
const OR_NEXT = /\s*or\s+(?=\[)/iy;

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

/** A skill a card tests, as ArkhamDB's text writes its icon (`[willpower]`). */
export type TestedSkill = 'willpower' | 'intellect' | 'combat' | 'agility';

const TESTED_SKILLS: readonly TestedSkill[] = ['willpower', 'intellect', 'combat', 'agility'];

/**
 * A skill test a treachery's revelation asks for ("Test [willpower] (3)"): the skill and the
 * printed difficulty, absent for an X the text works out ("(X), where X is the number of …").
 */
export interface PrintedTest {
  skill: TestedSkill;
  difficulty?: number;
}

/**
 * The skill tests the revelation of `text` asks for, in its order: one per skill named
 * ("Test [willpower] (3)", "tests [agility] (2)"), each of "[willpower] or [intellect] (4)" and
 * "[willpower] (4) or [agility] (4)" too, as the drawer picks one. A test in another ability ("[action]: Test [intellect] (3) to discard
 * X") is the players' to start later, not part of the draw, so it doesn't count.
 */
export function revelationTests(text: string | undefined): PrintedTest[] {
  const tests = revelationLines(text).flatMap((line) =>
    [...line.matchAll(TEST_WORD)].flatMap((found) => testsAt(line, found.index + found[0].length)),
  );
  return uniqueBy(tests, ({ skill, difficulty }) => `${skill}:${difficulty ?? 'X'}`);
}

/**
 * The lines of the text's revelation: the one it starts on ("Revelation - …", "(Day [day])
 * Revelation - …") and the bulleted ones that follow it, its choices ("You must either (choose
 * one): - Take 2 horror. - Test [willpower] (X) …").
 */
function revelationLines(text: string | undefined): string[] {
  const lines: string[] = [];
  let inRevelation = false;
  for (const line of plainLines(text ?? '')) {
    inRevelation = REVELATION_LINE.test(line) || (inRevelation && BULLET_LINE.test(line));
    if (inRevelation) lines.push(line);
  }
  return lines;
}

/**
 * The tests written from `at` on: skill icons joined by "or" or commas, then the difficulty in
 * brackets, and again after an "or" (Kidnapped!: "[willpower] (4) or [agility] (4)"). Read step by step with sticky patterns instead of one regex with a repeated group,
 * which would backtrack on a long run of icons.
 */
function testsAt(line: string, at: number): PrintedTest[] {
  const skills: TestedSkill[] = [];
  let from = at;
  for (;;) {
    SKILL_ICON.lastIndex = from;
    const icon = SKILL_ICON.exec(line)?.[1]?.toLowerCase();
    const skill = TESTED_SKILLS.find((name) => name === icon);
    if (skill === undefined) break;
    skills.push(skill);
    from = SKILL_ICON.lastIndex;
  }
  DIFFICULTY.lastIndex = from;
  const difficulty = DIFFICULTY.exec(line)?.[1];
  if (skills.length === 0 || difficulty === undefined) return [];
  const printed = difficulty.toUpperCase() === 'X' ? {} : { difficulty: Number(difficulty) };
  const tests = skills.map((skill) => ({ skill, ...printed }));
  OR_NEXT.lastIndex = DIFFICULTY.lastIndex;
  return OR_NEXT.test(line) ? [...tests, ...testsAt(line, OR_NEXT.lastIndex)] : tests;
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

/**
 * Drops `<i>…</i>` reminder text (case-insensitive) and every other `<…>` tag,
 * and any stray `<` or `>`, so the result never contains angle brackets.
 *
 * A `<i>` inside another tag still starts reminder text (as if reminder text
 * were removed first), so `<<i>x</i>` loses only the lone `<`. Once a search
 * for `</i>` or `>` has reached the end of the text (`hasClose`, `hasGt`) it
 * is not repeated, which keeps inputs such as thousands of unmatched `<i>` or
 * `<` linear. The text after an unterminated tag is kept.
 */
function stripMarkup(text: string): string {
  let out = '';
  let hasClose = true;
  let hasGt = true;
  let i = 0;
  while (i < text.length) {
    const ch = text[i] as string;
    if (ch === '>') {
      i += 1;
    } else if (ch !== '<') {
      out += ch;
      i += 1;
    } else if (hasClose && startsWithIgnoreCase(text, i, '<i>')) {
      const close = indexOfIgnoreCase(text, '</i>', i + 3);
      hasClose = close !== -1;
      i = hasClose ? close + 4 : i + 3;
    } else {
      let end = i + 1;
      while (
        hasGt &&
        end < text.length &&
        text[end] !== '>' &&
        !(text[end] === '<' && startsWithIgnoreCase(text, end, '<i>'))
      ) {
        end++;
      }
      hasGt = hasGt && end < text.length;
      if (hasGt && text[end] === '>') {
        i = end + 1;
      } else {
        // The scan stopped at a `<i>` or the end: the chars before it hold no
        // `>`, so each `<` among them would stop at the same place. Skipping
        // them at once avoids rescanning them from every `<`.
        out += text.slice(i + 1, end).replaceAll('<', '');
        i = end;
      }
    }
  }
  return out;
}

/**
 * Replaces `[[Trait]]` with `Trait`; an unmatched `[[` stays as literal text.
 *
 * The position of the next `]` is cached because many `[[` can share one far
 * away `]`, and a search that found none is not repeated: both keep the scan
 * linear where a regex would backtrack.
 */
function unwrapTraits(text: string): string {
  let out = '';
  let close = 0;
  let i = 0;
  while (i < text.length) {
    if (text.startsWith('[[', i)) {
      if (close !== -1 && close < i + 2) close = text.indexOf(']', i + 2);
      if (close > i + 2 && text[close + 1] === ']') {
        out += text.slice(i + 2, close);
        i = close + 2;
        continue;
      }
    }
    out += text[i];
    i += 1;
  }
  return out;
}

function startsWithIgnoreCase(text: string, at: number, needle: string): boolean {
  return text.slice(at, at + needle.length).toLowerCase() === needle;
}

/** Index of the lower-case `needle` in `text` from `from`, ignoring case, or -1. */
function indexOfIgnoreCase(text: string, needle: string, from: number): number {
  for (let i = from; i + needle.length <= text.length; i++) {
    if (startsWithIgnoreCase(text, i, needle)) return i;
  }
  return -1;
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
