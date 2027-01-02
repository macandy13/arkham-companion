/**
 * The review tour a session writes into a PR body as a hidden JSON block,
 * `<!-- review-tour {…} -->`. `review-tour.yml` writes it out in the description
 * (`renderMarkdown`): the problem, what changes, the questions and at most
 * `MAX_PICTURES` screenshots of the change. The owner relies on the session's own reviews for the
 * code, so the tour walks through no code (until 2027-01 it had stops with diff lines, evidence and
 * a folded rest, which made some descriptions pass GitHub's 65,536 characters).
 */
export interface Tour {
  /**
   * What is wrong or missing before this PR and why it matters, the tour's first section, so the
   * reviewer knows the problem before reading the answer. Optional only so that tours written
   * before it existed still build; `docs/coding-guidelines.md` §7 asks for it.
   */
  readonly problem?: string;
  /** How the PR solves the problem, in a few plain sentences: the tour's "What changes". */
  readonly concept: string;
  readonly questions: readonly TourQuestion[];
  /**
   * The goldens that show the change best, each as its path below its project directory in
   * `apps/web/e2e/__screenshots__/` (`shots/game_screen.spec.ts/<test>.png`); the tour shows each
   * for every device that has it, before and after. Without any, it shows the first spotlight
   * pictures instead.
   */
  readonly pictures: readonly string[];
  /**
   * Why a PR that changes UI files has no picture of the change (a refactor that looks the same),
   * which passes the `pictures` check (`pictureCheck`) without one.
   */
  readonly noPicture?: string;
}

/** A decision the reviewer should check, answered on GitHub. */
export interface TourQuestion {
  readonly text: string;
  /** What the PR went with meanwhile. */
  readonly picked?: string;
}

/** How many screenshots a tour shows, so the description stays short enough to read on a phone. */
export const MAX_PICTURES = 3;

/** At the start of a line, so a body that mentions the block in its text isn't taken for one. */
const BLOCK = /^<!--\s*review-tour\s*([\s\S]*?)-->/m;

/**
 * Reads the tour block from a PR body; undefined when the body has none. A malformed block
 * throws with what is wrong, so the workflow's log tells the session how to fix it.
 */
export function parseTour(body: string): Tour | undefined {
  const block = BLOCK.exec(body);
  if (!block) return undefined;
  let json: unknown;
  try {
    json = JSON.parse(block[1] ?? '');
  } catch (error) {
    throw new Error(`The review-tour block is not valid JSON: ${String(error)}`, { cause: error });
  }
  return readTour(json);
}

function readTour(json: unknown): Tour {
  const tour = record(json, 'the tour', TOUR_FIELDS, LEGACY_TOUR_FIELDS);
  const pictures = list(tour.pictures, 'pictures').map((picture, i) =>
    text(picture, `pictures[${i}]`),
  );
  if (pictures.length > MAX_PICTURES) {
    throw new Error(
      `pictures names ${pictures.length} goldens; pick the ${MAX_PICTURES} that show the change best`,
    );
  }
  return {
    ...optional('problem', tour.problem, (value) => text(value, 'problem')),
    concept: text(tour.concept, 'concept'),
    questions: list(tour.questions, 'questions').map((question, i) =>
      readQuestion(question, `questions[${i}]`),
    ),
    pictures,
    ...optional('noPicture', tour.noPicture, (value) => text(value, 'noPicture')),
  };
}

function readQuestion(json: unknown, path: string): TourQuestion {
  const question = record(json, path, QUESTION_FIELDS, ['stop']);
  return {
    text: text(question.text, `${path}.text`),
    ...optional('picked', question.picked, (value) => text(value, `${path}.picked`)),
  };
}

// Each object's fields, so a misnamed one fails the check instead of quietly dropping what it
// holds (a stop's `golden` instead of `picture` once left a UI stop without its screenshot).
const TOUR_FIELDS = [
  'problem',
  'concept',
  'questions',
  'pictures',
  'noPicture',
] as const satisfies readonly (keyof Tour)[];
const QUESTION_FIELDS = ['text', 'picked'] as const satisfies readonly (keyof TourQuestion)[];

/**
 * Fields of the longer tour before 2027-01, read past without a word, so a PR opened before the
 * change keeps its tour (questions pointed at a stop too).
 */
const LEGACY_TOUR_FIELDS = ['stops', 'evidence', 'rest'];

function record(
  json: unknown,
  path: string,
  fields: readonly string[],
  legacy: readonly string[] = [],
): Record<string, unknown> {
  if (typeof json !== 'object' || json === null || Array.isArray(json)) {
    throw new Error(`${path} must be an object`);
  }
  const unknown = Object.keys(json).filter((key) => !fields.includes(key) && !legacy.includes(key));
  if (unknown.length > 0) {
    throw new Error(
      `${path} has unknown field ${unknown.join(', ')}; its fields are ${fields.join(', ')}`,
    );
  }
  return json as Record<string, unknown>;
}

/** A missing list reads as empty, so a tour leaves out what it has nothing for. */
function list(json: unknown, path: string): readonly unknown[] {
  if (json === undefined) return [];
  if (!Array.isArray(json)) throw new Error(`${path} must be a list`);
  return json;
}

function text(json: unknown, path: string): string {
  if (typeof json !== 'string' || json.trim() === '')
    throw new Error(`${path} must be a non-empty string`);
  return json;
}

/** `{ [key]: read(value) }` when the field is there, so optional fields stay absent, not undefined. */
function optional<K extends string, T>(
  key: K,
  json: unknown,
  read: (value: unknown) => T,
): { [P in K]?: T } {
  return json === undefined ? {} : ({ [key]: read(json) } as { [P in K]?: T });
}
