import type { GuidePassage } from '@arkham/scenarios';

/**
 * One run of text on a page of a campaign guide PDF, as pdf.js reads it (`loadGuidePages`),
 * reduced to what cutting out a passage needs: the text, where it starts in PDF points (y grows
 * upwards), how wide and tall it is and the PostScript name of its font ("ABCDEF+ArnoPro-Italic").
 */
interface GuideTextItem {
  readonly text: string;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly size: number;
  readonly font: string;
}

/** The text of one guide page (`GuidePassage.page` counts the same way) and the page's width. */
export interface GuidePageText {
  readonly page: number;
  readonly width: number;
  readonly items: readonly GuideTextItem[];
}

/**
 * A stretch of story text in one style. The guides set story text in italics and stress a word
 * in upright type ("The ruins were *alive*"), so `emphasis` marks the upright words.
 */
interface StoryRun {
  readonly text: string;
  readonly emphasis: boolean;
}

/** One paragraph of a story passage, as `cutPassage` returns it. */
export type StoryParagraph = readonly StoryRun[];

/**
 * What a run of text is in a guide's layout, told by its font: story text is italic, headings
 * bold, instructions upright, a step of instructions starts with an ornament, and anything set
 * larger than body text is a title. Other fonts (the calligraphic date of a journal entry) belong
 * to the story around them.
 */
type Role = 'story' | 'heading' | 'rules' | 'bullet' | 'title';

/** Body text of the guides is 9 pt; titles, "DO NOT READ" and page numbers are larger. */
const LARGEST_BODY_SIZE = 12;

/** Below this height in points is the page's foot with its page number, never part of a passage. */
const FOOT_OF_PAGE = 40;

/** How far apart two runs may sit vertically and still be one line. */
const SAME_LINE = 2;

/** How close to its column's left edge a heading starts, where a reference in a sentence doesn't. */
const COLUMN_EDGE = 3;

/**
 * A gap between two lines larger than this many times the type size starts a new paragraph:
 * lines are set about 1.2 sizes apart and paragraphs about 1.7.
 */
const PARAGRAPH_GAP = 1.45;

/** A horizontal gap wider than this between two runs of one line is a space. */
const WORD_GAP = 1;

/** The body fonts of the guides' text; any other font is a display font. */
const BODY_FONT = /Bold|Italic|Regular|Roman|Book/i;

function roleOf(item: GuideTextItem): Role {
  if (item.size > LARGEST_BODY_SIZE) return 'title';
  if (/Ornament/i.test(item.font)) return 'bullet';
  if (/Bold/i.test(item.font)) return 'heading';
  if (/Italic/i.test(item.font)) return 'story';
  if (/Regular|Roman|Book/i.test(item.font)) return 'rules';
  return 'story';
}

interface Run extends GuideTextItem {
  readonly role: Role;
}

interface Line {
  readonly page: number;
  readonly column: number;
  readonly y: number;
  /** The left edge of the line's column, where most of its lines start (`mostCommon`). */
  readonly left: number;
  readonly runs: readonly Run[];
}

/**
 * The lines of a page in reading order: the guides set two columns, so the left column top to
 * bottom, then the right one. The order runs come in from the PDF is not the reading order.
 */
function linesOf({ page, width, items }: GuidePageText): Line[] {
  const runs: Run[] = items
    .filter((item) => item.text.trim() !== '' && item.y > FOOT_OF_PAGE)
    .map((item) => ({ ...item, role: roleOf(item) }));
  const columnOf = (run: Run) => (run.x < width / 2 ? 0 : 1);
  const lines: { column: number; y: number; runs: Run[] }[] = [];
  for (const run of runs) {
    const column = columnOf(run);
    const line = lines.find(
      (each) => each.column === column && Math.abs(each.y - run.y) < SAME_LINE,
    );
    if (line) line.runs.push(run);
    else lines.push({ column, y: run.y, runs: [run] });
  }
  const sorted = lines.map((line) => ({ ...line, runs: [...line.runs].sort((a, b) => a.x - b.x) }));
  const left = [0, 1].map((column) =>
    mostCommon(
      sorted
        .filter((line) => line.column === column)
        .map((line) => Math.round(line.runs[0]?.x ?? 0)),
    ),
  );
  return sorted
    .map((line) => ({ ...line, page, left: left[line.column] ?? 0 }))
    .sort((a, b) => a.column - b.column || b.y - a.y);
}

/**
 * The value `values` hold most often. A column's left edge is where most of its lines start:
 * a title sticks out to the left of it, an indented instruction starts to the right.
 */
function mostCommon(values: readonly number[]): number {
  const counts = new Map<number, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts].reduce((best, entry) => (entry[1] > best[1] ? entry : best), [0, 0])[0];
}

/** The bold runs a line starts with, as one text. */
function leadingHeading(line: Line): string {
  const end = line.runs.findIndex((run) => run.role !== 'heading');
  return (end < 0 ? line.runs : line.runs.slice(0, end)).map((run) => run.text).join('');
}

/**
 * Whether `line` starts the heading `heading`: bold at its column's left edge, as a heading is
 * set, not a bold reference inside a sentence ("Read Resolution 1"), and not a longer number
 * ("Resolution 1" is not "Resolution 12").
 */
function startsHeading(line: Line, heading: string): boolean {
  const first = line.runs[0];
  if (first?.role !== 'heading' || first.x - line.left > COLUMN_EDGE) return false;
  const text = leadingHeading(line).trim();
  return text.startsWith(heading) && !/^\d/.test(text.slice(heading.length));
}

/**
 * Whether `line` goes on with the story after `previous`: it starts with story text, or with a
 * stressed upright word in the middle of a sentence ("The ruins were / *alive*."). A step ("Æ In
 * your Campaign Log…"), an instruction after a finished sentence ("You suffer 1 mental trauma."),
 * the next heading or a title ends the passage.
 */
function continuesStory(line: Line, previous: Line | undefined): boolean {
  const first = line.runs[0]?.role;
  if (first === 'story') return true;
  const lastText = previous?.runs.at(-1)?.text.trimEnd() ?? '';
  return first === 'rules' && lastText !== '' && !SENTENCE_END.test(lastText);
}

/** How a finished sentence ends, a closing quote or bracket included. */
const SENTENCE_END = /[.!?…:][”’")]*$/;

/**
 * A line's runs as story runs, words that sit apart spaced, upright words marked as stressed. The
 * space before a run goes to the run before it, so a stressed word carries no space of its own.
 */
function storyRuns(runs: readonly Run[]): StoryRun[] {
  const out: StoryRun[] = [];
  runs.forEach((run, index) => {
    const before = runs[index - 1];
    const last = out.at(-1);
    if (last && before && run.x - (before.x + before.width) > WORD_GAP) {
      out[out.length - 1] = { ...last, text: `${last.text} ` };
    }
    out.push({ text: tidied(run), emphasis: run.role === 'rules' });
  });
  return out;
}

/**
 * The text of `run` with its white space collapsed. A display font (the calligraphic date of a
 * journal entry) kerns its capital so far from the rest of the word that pdf.js reads a space
 * there ("T hursday"), which is taken out again.
 */
function tidied(run: Run): string {
  const text = run.text.replace(/\s+/g, ' ');
  return BODY_FONT.test(run.font) ? text : text.replace(/(^|\s)([A-Z]) (?=[a-z])/g, '$1$2');
}

/** `runs` with neighbours of the same style merged and the paragraph's outer spaces trimmed. */
function merged(runs: readonly StoryRun[]): StoryParagraph {
  const out: StoryRun[] = [];
  for (const run of runs) {
    const last = out.at(-1);
    if (last && last.emphasis === run.emphasis)
      out[out.length - 1] = { ...last, text: last.text + run.text };
    else out.push(run);
  }
  const first = out[0];
  if (first) out[0] = { ...first, text: first.text.trimStart() };
  const end = out.at(-1);
  if (end) out[out.length - 1] = { ...end, text: end.text.trimEnd() };
  return out.filter((run) => run.text !== '');
}

/**
 * The story text of `passage`, cut out of the guide's `pages` (its own page first, then the next
 * one, for a passage that runs on): from the end of its bold heading, line by line in reading order
 * across columns and onto the next page, to the first line that doesn't start with story text. The
 * steps below the story (what to record, where to go next) are the app's to do, so they are left
 * out. Undefined when the page has no such heading or no story follows it, as when a guide was
 * revised and moved its passages.
 */
export function cutPassage(
  pages: readonly GuidePageText[],
  passage: GuidePassage,
): StoryParagraph[] | undefined {
  const lines = pages.flatMap(linesOf);
  const start = lines.findIndex(
    (line) => line.page === passage.page && startsHeading(line, passage.heading),
  );
  if (start < 0) return undefined;
  const paragraphs: StoryRun[][] = [];
  let previous: Line | undefined;
  let inHeading = true;
  for (const line of lines.slice(start)) {
    let runs = line.runs;
    if (inHeading) {
      // A heading may run over two lines ("If no resolution was reached (each investigator…):").
      const end = runs.findIndex((run) => run.role !== 'heading');
      if (end < 0) continue;
      runs = runs.slice(end);
      inHeading = false;
    } else if (!continuesStory(line, previous)) break;
    const sameColumn = previous?.page === line.page && previous.column === line.column;
    const gap = sameColumn && previous ? previous.y - line.y : 0;
    const current = paragraphs.at(-1);
    if (current === undefined || gap > PARAGRAPH_GAP * (runs[0]?.size ?? 0)) {
      paragraphs.push(storyRuns(runs));
    } else {
      // A word broken at the end of a line keeps its hyphen and joins the next line unspaced;
      // otherwise the space between the lines ends the line before, as between words.
      const last = current.at(-1);
      if (last && !last.text.endsWith('-'))
        current[current.length - 1] = { ...last, text: `${last.text} ` };
      current.push(...storyRuns(runs));
    }
    previous = line;
  }
  const story = paragraphs.map(merged).filter((paragraph) => paragraph.length > 0);
  return story.length > 0 ? story : undefined;
}
