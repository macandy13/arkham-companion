/**
 * Spotlight pictures: one picture of each UI behaviour a PR changes, before and after, on the
 * tablet and the phone, for its review page (`docs/automation.md`, "Spotlight pictures"). A
 * behaviour is found by its texts: the English UI texts the PR adds or rewords (`newUiTexts`),
 * since almost every new control or dialog brings a label. A run of every test photographs each
 * text the first time a test shows it (`e2e/fixtures/spotlight.ts`), `pickBehaviours` keeps one
 * picture per behaviour, and the picked tests are replayed on the phone and on the base branch at
 * the same step (`SpotlightReplay`) for the other pictures, which `behaviours` puts together.
 */

// The file itself, not `@arkham/util`: plain `node` strips types but can't resolve the package's
// extensionless re-exports.
import { escapeRegExp } from '../../../../packages/util/src/string.ts';

/** A text as the page should show it, with the pattern the page matches it by. */
export interface SpotlightText {
  /** The translation string as written, `{{placeholders}}` and all; the picture's caption. */
  readonly text: string;
  /** A whole-text regular expression source: placeholders match any text. */
  readonly pattern: string;
}

/**
 * One picture the spotlight fixture took, written next to it as JSON. Taken just before the
 * test's next action (or as it ends), so the base branch's run of the same test can be
 * photographed at the same step.
 */
export interface SpotlightRecord {
  /** The spec file and test titles, `play_act.spec.ts › advance the act to a chosen act`. */
  readonly test: string;
  /** `spotlight` (tablet) or `spotlight-phone`. */
  readonly project: SpotlightProject;
  /** The 1-based action the picture was taken before, or `end` once the test was done. */
  readonly action: number | 'end';
  /** The new texts that appeared since the test's previous picture; none in a replay. */
  readonly texts: readonly string[];
  /** The picture's file name, next to the record. */
  readonly picture: string;
}

/** The Playwright projects that take spotlight pictures (`playwright.config.ts`). */
export type SpotlightProject = 'spotlight' | 'spotlight-phone';

/** A step at which a replay photographs a test: one picked picture's test and action. */
export interface SpotlightReplay {
  readonly test: string;
  readonly project: SpotlightProject;
  readonly action: number | 'end';
}

const STRING = /'((?:\\.|[^'\\])*)'|"((?:\\.|[^"\\])*)"|`((?:\\.|[^`\\])*)`/g;
const PLACEHOLDER = /\{\{\s*[\w.]+\s*\}\}/g;

/**
 * Each string literal on an added line of a unified diff that the translations didn't hold before
 * (`before`, their source at the base), so a text that only moved, or that a new key reuses, is
 * left out: the page showed it already. Texts with fewer than three letters besides their
 * placeholders (`'({{cause}})'`) would match too much of a page.
 */
export function newUiTexts(diff: string, before: string): SpotlightText[] {
  const added = diff
    .split('\n')
    .filter((line) => line.startsWith('+') && !line.startsWith('+++'))
    .flatMap(literals);
  const textsAtBase = new Set(literals(before));
  const texts = added.filter(
    (text) =>
      !textsAtBase.has(text) && (text.replace(PLACEHOLDER, '').match(/\p{L}/gu)?.length ?? 0) >= 3,
  );
  return [...new Set(texts)].map((text) => ({ text, pattern: textPattern(text) }));
}

/** `'{{count}} doom'` → `^.+? doom$`, matched against an element's text with its spaces collapsed. */
function textPattern(text: string): string {
  const parts = text.replace(/\s+/g, ' ').trim().split(PLACEHOLDER).map(escapeRegExp);
  return `^${parts.join('.+?')}$`;
}

function literals(source: string): string[] {
  return [...source.matchAll(STRING)].map((m) => unescape(m[1] ?? m[2] ?? m[3] ?? ''));
}

function unescape(literal: string): string {
  return literal.replace(/\\(.)/g, '$1');
}

/**
 * How many behaviours a review page pictures: a PR that rewords texts across the app would
 * otherwise bury its tour.
 */
const BEHAVIOUR_LIMIT = 6;

/**
 * One picture per behaviour from the tablet run's records: the fewest pictures that show every
 * new text, picking first the one that shows the most texts not yet shown (texts that appeared
 * together are one behaviour, and a control many tests reach is pictured once). Ties go to the
 * earlier test and step, so the pick is the same on every run.
 */
export function pickBehaviours(records: readonly SpotlightRecord[]): SpotlightRecord[] {
  const candidates = records
    .filter((record) => record.project === 'spotlight' && record.texts.length > 0)
    .sort((a, b) => a.test.localeCompare(b.test) || order(a.action) - order(b.action));
  const shown = new Set<string>();
  const picks: SpotlightRecord[] = [];
  while (picks.length < BEHAVIOUR_LIMIT) {
    const unseen = (record: SpotlightRecord) =>
      record.texts.filter((text) => !shown.has(text)).length;
    const best = candidates.reduce<SpotlightRecord | undefined>(
      (best, record) => (unseen(record) > (best ? unseen(best) : 0) ? record : best),
      undefined,
    );
    if (!best) break;
    best.texts.forEach((text) => shown.add(text));
    picks.push(best);
  }
  return picks;
}

function order(action: number | 'end'): number {
  return action === 'end' ? Number.MAX_SAFE_INTEGER : action;
}

/** One behaviour's pictures on one device; each absent when its run couldn't take it. */
interface BehaviourPictures {
  /** The base branch's screen at the same step; absent for a test the base doesn't have. */
  readonly before?: string;
  readonly after?: string;
}

/** One changed behaviour for the review page: its texts and its pictures per device. */
export interface Behaviour {
  readonly texts: readonly string[];
  readonly test: string;
  readonly tablet: BehaviourPictures;
  readonly phone: BehaviourPictures;
}

/**
 * The phone's picture of a picked behaviour: the same test's first phone picture that shows one
 * of its texts, since a phone may need other steps (a panel to open) to reach the same control;
 * for a flow the phone can't play, the phone picture of another test that shows the most of them.
 */
export function phoneMatch(
  pick: SpotlightRecord,
  phoneRecords: readonly SpotlightRecord[],
): SpotlightRecord | undefined {
  const shared = (record: SpotlightRecord) =>
    record.texts.filter((text) => pick.texts.includes(text)).length;
  const candidates = phoneRecords
    .filter((record) => record.project === 'spotlight-phone' && shared(record) > 0)
    .sort((a, b) => a.test.localeCompare(b.test) || order(a.action) - order(b.action));
  return (
    candidates.find((record) => record.test === pick.test) ??
    candidates.reduce<SpotlightRecord | undefined>(
      (best, record) => (shared(record) > (best ? shared(best) : 0) ? record : best),
      undefined,
    )
  );
}

/**
 * Puts each picked behaviour's pictures together: its tablet picture, the phone's
 * (`phoneMatch`), and the base run's pictures of the same tests at the same steps.
 */
export function behaviours(
  picks: readonly SpotlightRecord[],
  phoneRecords: readonly SpotlightRecord[],
  baseRecords: readonly SpotlightRecord[],
): Behaviour[] {
  const before = (record: SpotlightRecord | undefined) =>
    record &&
    baseRecords.find(
      (base) =>
        base.project === record.project &&
        base.test === record.test &&
        base.action === record.action,
    )?.picture;
  return picks.map((pick) => {
    const phone = phoneMatch(pick, phoneRecords);
    return {
      texts: pick.texts,
      test: pick.test,
      tablet: pictures(before(pick), pick.picture),
      phone: pictures(before(phone), phone?.picture),
    };
  });
}

function pictures(before: string | undefined, after: string | undefined): BehaviourPictures {
  return { ...(before !== undefined && { before }), ...(after !== undefined && { after }) };
}
