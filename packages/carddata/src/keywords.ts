import { uniqueBy } from '@arkham/util';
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
const REVELATION_LINE = /^(?:\([^)]*\)\s*)?revelation\s*[-–—]/i;
const BULLET_LINE = /^[-–—]/;
const TEST_WORD = /\btests?\s+/gi;
// Sticky, so each step reads exactly where the last one ended.
const SKILL_ICON = /\s*(?:,\s*)?(?:or\s+)?\[(willpower|intellect|combat|agility)\]/iy;
const DIFFICULTY = /\s*\((\d+|X)\)/iy;
const OR_NEXT = /\s*or\s+(?=\[)/iy;
// Only a "take" the drawer does: an order ("Take 2 horror", "If you fail, take …"), "you take" or
// one that hits each investigator, or each at the drawer's location. "An investigator with …
// takes" or "each investigator who is poisoned takes" may well spare the drawer.
const TAKE_WORD =
  /(?:^|[-–—.,:;!"”]\s*|\b(?:you|then|and|or|either|must|fails?)\s+|\beach investigator(?: at your location)?\s+)takes?\s+/gi;
const PLACE_WORD = /\bplaces?\s+/gi;
const NEXT_TO_AGENDA = /\bnext to the agenda deck\b/gi;
const ADD_OR_PLACE = /\b(?:add|place)s?\s+/gi;
const VICTORY_DISPLAY = /\b(?:to|in|into) the victory display\b/i;
// "a"/"an" card, a count of tokens ("1 strength"), or every card of a kind: not the card itself.
const OTHER_OBJECT = /^(?:an?|each|all|\d+|X)\s/i;
const SET_ITSELF_ASIDE = /\b[Ss]et\s+(?:it|this (?:card|treachery)|[A-Z][^,;]{0,40}?)\s+aside\b/;
const DOOM_PLACED = /(\d+)\s+doom\s+on\s+(the current agenda|your location)\b/iy;
const WOUND_AMOUNT = /(\d+)\s+(direct\s+)?(damage|horror)\b/iy;
const AND_NEXT = /\s+and\s+(?=\d)/iy;
const OR_NEXT_WOUND = /\s+or\s+(?=\d)/iy;
// "Take 1 damage, plus 1 additional damage for each …": an amount the card works out.
const PLUS_MORE = /,?\s+plus\b/iy;
// A line after the revelation's that goes on with its outcome ("If you reveal …, take 1 damage.").
const IF_LINE = /^if you\b/i;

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
 * Damage and horror a revelation deals the drawer in one go ("take 2 horror", "take 1 damage and 1
 * horror", "take 1 direct damage"): the amounts, both whole numbers, and whether they are direct
 * (the drawer can't assign them to assets).
 */
export interface PrintedWounds {
  damage: number;
  horror: number;
  direct?: true;
}

/**
 * The damage and horror the revelation of `text` makes the drawer take, one entry per "take …",
 * in its order and without repeats: what its outcomes deal ("If you fail, take 2 horror"), each
 * choice ("You must either (choose one): - Take 2 horror."), and the amount of one point of a
 * "for each point you fail by, take 1 damage", which the players repeat. An amount the text works
 * out ("take X horror", "take damage equal to …", "take 1 damage, plus …") is left out, as are
 * wounds of other abilities and those that need not hit the drawer ("An investigator with … takes
 * 2 damage"). "Take 2 damage or 2 horror" is two entries, one per choice.
 */
export function revelationWounds(text: string | undefined): PrintedWounds[] {
  const wounds = revelationLines(text).flatMap((line) =>
    [...line.matchAll(TAKE_WORD)].flatMap((found) =>
      woundChoicesAt(line, found.index + found[0].length),
    ),
  );
  return uniqueBy(wounds, ({ damage, horror, direct }) => `${damage}:${horror}:${direct ?? ''}`);
}

/**
 * The wounds written from `at` on: an amount of damage or horror, and another after "and" ("1
 * damage and 1 horror"). Read with sticky patterns, step by step, like `testsAt`.
 */
function woundChoicesAt(line: string, at: number): PrintedWounds[] {
  const choices: PrintedWounds[] = [];
  let from = at;
  for (;;) {
    const taken = woundsAt(line, from);
    if (taken === undefined) return [];
    if (taken.wounds !== undefined) choices.push(taken.wounds);
    OR_NEXT_WOUND.lastIndex = taken.end;
    if (!OR_NEXT_WOUND.test(line)) return choices;
    from = OR_NEXT_WOUND.lastIndex;
  }
}

/**
 * The wounds of one "1 damage and 1 horror" from `at` and where it ends, or none when the text
 * works the amount out ("…, plus 1 additional damage for each …"). A run that mixes direct and
 * other wounds counts as direct, so it never opens the split with allies; no card prints one.
 */
function woundsAt(
  line: string,
  at: number,
): { wounds: PrintedWounds | undefined; end: number } | undefined {
  const wounds = { damage: 0, horror: 0 };
  let direct = false;
  let from = at;
  let end = at;
  for (;;) {
    WOUND_AMOUNT.lastIndex = from;
    const amount = WOUND_AMOUNT.exec(line);
    if (!amount) break;
    const kind = amount[3]?.toLowerCase() === 'horror' ? 'horror' : 'damage';
    wounds[kind] += Number(amount[1]);
    direct ||= amount[2] !== undefined;
    end = WOUND_AMOUNT.lastIndex;
    AND_NEXT.lastIndex = end;
    if (!AND_NEXT.test(line)) break;
    from = AND_NEXT.lastIndex;
  }
  if (wounds.damage + wounds.horror === 0) return undefined;
  PLUS_MORE.lastIndex = end;
  if (PLUS_MORE.test(line)) return { wounds: undefined, end };
  return { wounds: direct ? { ...wounds, direct: true } : wounds, end };
}

/**
 * Doom a revelation places in one go ("place 1 doom on the current agenda"): the amount and where,
 * the current agenda or the drawer's location.
 */
export interface PrintedDoom {
  doom: number;
  on: 'agenda' | 'location';
}

/**
 * The doom the revelation of `text` places on the current agenda or on "your location", one entry
 * per "place …", in its order and without repeats. Doom on an enemy, an asset or a card named by
 * title is left out: the players place it with the tokens, as the page has no pick of those.
 */
export function revelationDoom(text: string | undefined): PrintedDoom[] {
  const doom = revelationLines(text).flatMap((line) =>
    [...line.matchAll(PLACE_WORD)].flatMap((found) => {
      DOOM_PLACED.lastIndex = found.index + found[0].length;
      const placed = DOOM_PLACED.exec(line);
      if (!placed) return [];
      const on: PrintedDoom['on'] = placed[2]?.toLowerCase().endsWith('agenda')
        ? 'agenda'
        : 'location';
      return [{ doom: Number(placed[1]), on }];
    }),
  );
  return uniqueBy(doom, ({ doom: amount, on }) => `${amount}:${on}`);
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
    inRevelation =
      REVELATION_LINE.test(line) ||
      (inRevelation && (BULLET_LINE.test(line) || IF_LINE.test(line)));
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

/**
 * The sentences of the text's revelation (`revelationLines`): a place another ability gives the
 * card later ("Forced - After you explore …: Add X to the victory display") is not where it goes
 * when drawn.
 */
function revelationSentences(text: string | undefined): string[] {
  return revelationLines(text).join(' ').split('.');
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
 * Whether the text puts the card into play next to the agenda deck ("Put X into play next to the
 * agenda deck") in its revelation, a place its by-hand page then offers as one tap
 * (`CardStats.usualPlaces`).
 */
export function entersNextToAgenda(text: string | undefined): boolean {
  return revelationSentences(text).some(
    (sentence) => followedBy(sentence, PUT_WORD, NEXT_TO_AGENDA) && !putsAnotherCard(sentence),
  );
}

/**
 * Whether the text adds the card itself to the victory display ("Add X to the victory display",
 * "Place this card in the victory display"), not another card or tokens ("add 1 strength").
 */
export function entersVictoryDisplay(text: string | undefined): boolean {
  return revelationSentences(text).some((sentence) =>
    [...sentence.matchAll(ADD_OR_PLACE)].some((found) => {
      const rest = sentence.slice(found.index + found[0].length);
      const place = VICTORY_DISPLAY.exec(rest);
      return place !== null && !OTHER_OBJECT.test(rest.slice(0, place.index));
    }),
  );
}

/**
 * Whether the text sets the card aside ("set it aside", "Set X aside, out of play"): its object is
 * "it", "this card" or a title, which starts with a capital, not "each" or "all".
 */
export function setsItselfAside(text: string | undefined): boolean {
  return revelationSentences(text).some((sentence) => SET_ITSELF_ASIDE.test(sentence));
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
