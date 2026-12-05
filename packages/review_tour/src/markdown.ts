// A path, not `@arkham/util`: review-tour.yml runs the CLI with plain node, without an install.
import { capitalise } from '../../util/src/string.ts';
import type { TourLine } from './diff_lines.ts';
import {
  captionTexts,
  splitTitle,
  type PageInput,
  type StopCode,
  type StopContent,
  type StopPicture,
} from './render.ts';
import type { Tour, TourEvidence, TourQuestion, TourStop } from './tour.ts';

/**
 * The review tour as GitHub Markdown, which `review-tour.yml` writes into the PR description below
 * the tour block, so the description itself reads as the tour on GitHub and in its phone app. It
 * shows what the review page shows, in the same order; what Markdown can't do it leaves to the
 * page, which the section links: coloured code, line numbers and the before/after toggles (the
 * section shows every picture at once instead).
 */
export function renderMarkdown(input: PageInput, links: MarkdownLinks): string {
  const { tour } = input;
  return [
    TOUR_START,
    `_${tourKicker(input)} · [Open the review page](${links.page})_`,
    ...lead(tour),
    ...questions(tour.questions),
    ...spotlight(input.spotlight, links.spotlight),
    ...tour.stops.flatMap((stop, index) => renderStop(stop, index + 1, input.stops[index])),
    ...evidence(tour.evidence, input.evidence),
    ...rest(tour.rest),
    `<sub>Written by the review tour workflow from the review-tour block above at ${input.pr.headSha.slice(0, 7)}; edits between the tour markers are overwritten.</sub>`,
    TOUR_END,
  ].join('\n\n');
}

/** Where the section's links point: the review page, and the folder that holds its spotlight pictures. */
export interface MarkdownLinks {
  readonly page: string;
  /**
   * The page's folder as a gh-pages commit serves it (raw.githubusercontent.com), ending in `/`;
   * the spotlight pictures' relative URLs are resolved against it, since the description doesn't
   * sit next to them as the page does.
   */
  readonly spotlight: string;
}

/** The markers around the section; text outside them is the author's and stays untouched. */
export const TOUR_START = '<!-- tour:start -->';
export const TOUR_END = '<!-- tour:end -->';

/** Below GitHub's limit of 65,536 characters for a description, with room for later edits. */
const BODY_LIMIT = 60_000;

/**
 * The description with `section` between the tour markers. Without markers the section goes right
 * below the tour block, or at the end when there is no block. A section that would push the
 * description past GitHub's limit is replaced by `fallback`, so the edit never fails.
 */
export function spliceTour(body: string, section: string, fallback: string): string {
  const spliced = replaceTour(body, section);
  return spliced.length <= BODY_LIMIT ? spliced : replaceTour(body, fallback);
}

function replaceTour(body: string, section: string): string {
  const start = body.indexOf(TOUR_START);
  const end = body.indexOf(TOUR_END, start);
  if (start !== -1 && end !== -1) {
    return body.slice(0, start) + section + body.slice(end + TOUR_END.length);
  }
  if (section === '') return body;
  const block = /^<!--\s*review-tour\b[\s\S]*?-->/m.exec(body);
  if (!block) return `${body.trimEnd()}\n\n${section}\n`;
  const after = block.index + block[0].length;
  return `${body.slice(0, after)}\n\n${section}\n${body.slice(after)}`;
}

/** The section for a description too long to hold the tour: only the link to the page. */
export function shortMarkdown(page: string): string {
  return `${TOUR_START}\n\n_The tour is too long for the description: [open the review page](${page})._\n\n${TOUR_END}`;
}

function tourKicker({ pr }: PageInput): string {
  return [...splitTitle(pr.title).labels, `as of ${pr.headSha.slice(0, 7)}`]
    .map(escapeMarkdown)
    .join(' · ');
}

function lead(tour: Tour): string[] {
  return [
    ...(tour.problem === undefined ? [] : ['### The problem', inlineMarkdown(tour.problem)]),
    '### What changes',
    inlineMarkdown(tour.concept),
  ];
}

function questions(list: readonly TourQuestion[]): string[] {
  if (list.length === 0) return [];
  const items = list.map((question, index) => {
    const about = [
      question.stop && `Concerns stop ${question.stop}.`,
      question.picked && `Picked: ${inlineMarkdown(question.picked)}.`,
    ].filter(Boolean);
    const note = about.length > 0 ? ` _${about.join(' ')}_` : '';
    return `${index + 1}. ${inlineMarkdown(question.text)}${note}`;
  });
  return [list.length === 1 ? '### Question for you' : '### Questions for you', items.join('\n')];
}

function spotlight(behaviours: PageInput['spotlight'], folder: string): string[] {
  if (behaviours === undefined) return [];
  const heading = '### What changes on screen';
  if (behaviours === 'pending') {
    return [heading, '_The pictures of this push are still being taken._'];
  }
  if (behaviours.length === 0) return [];
  return [
    heading,
    ...behaviours.flatMap((behaviour) => {
      const caption =
        behaviour.goldens === undefined
          ? escapeMarkdown(captionTexts(behaviour.texts))
          : `A change ${behaviour.goldens === 1 ? 'one golden shows' : `${behaviour.goldens} goldens show`}`;
      const pictures = behaviour.pictures.map((picture) => ({
        ...picture,
        ...(picture.before !== undefined && { before: folder + picture.before }),
        ...(picture.after !== undefined && { after: folder + picture.after }),
      }));
      return [`**${caption}** · \`${behaviour.test}\``, ...pictureTable(pictures)];
    }),
  ];
}

function renderStop(stop: TourStop, number: number, content: StopContent | undefined): string[] {
  const tag = stop.tag ? `_${escapeMarkdown(stop.tag)}_ — ` : '';
  return [
    `### ${number}. ${escapeMarkdown(stop.title)}`,
    `${tag}${inlineMarkdown(stop.text)}`,
    ...pictureTable(content?.pictures ?? []),
    ...(content?.code.flatMap(codeBlock) ?? []),
  ];
}

function evidence(list: readonly TourEvidence[], pictures: PageInput['evidence']): string[] {
  if (list.length === 0) return [];
  return [
    '### How we know it works',
    ...list.flatMap((item, index) => [
      `- ${inlineMarkdown(item.claim)}${item.test ? `\n  Checked by \`${item.test}\`` : ''}`,
      ...(item.example ? example(item.example, item.before) : []),
      ...pictureTable(pictures[index] ?? []),
    ]),
  ];
}

function example(code: string, before: string | undefined): string[] {
  const now = fenced('ts', code.split('\n'));
  return before === undefined ? [now] : ['Before', fenced('ts', before.split('\n')), 'Now', now];
}

function rest(lines: readonly string[]): string[] {
  if (lines.length === 0) return [];
  const items = lines.map((line) => `- ${inlineMarkdown(line)}`).join('\n');
  return [`<details><summary>Not on the tour</summary>\n\n${items}\n\n</details>`];
}

/** Pictures as an HTML table, devices side by side and before above after, as the screencasts show them. */
function pictureTable(pictures: readonly StopPicture[]): string[] {
  if (pictures.length === 0) return [];
  const rows: readonly (readonly [label: string, when: 'before' | 'after'])[] = pictures.some(
    (picture) => picture.changed,
  )
    ? [
        ['Before', 'before'],
        ['After', 'after'],
      ]
    : [['Now', 'after']];
  const cell = (picture: StopPicture, when: 'before' | 'after') => {
    const url = picture[when];
    if (url === undefined) return `<td>${when === 'before' ? 'New' : 'Removed'}</td>`;
    const label = `${capitalise(picture.device)} ${when}`;
    return `<td><img src="${escapeAttribute(url)}" alt="${label}" width="${WIDTHS[picture.device]}"></td>`;
  };
  const header = `<tr><th></th>${pictures.map((picture) => `<th>${capitalise(picture.device)}</th>`).join('')}</tr>`;
  const body = rows.map(
    ([label, when]) =>
      `<tr><th>${label}</th>${pictures.map((picture) => cell(picture, when)).join('')}</tr>`,
  );
  return [`<table>\n${[header, ...body].join('\n')}\n</table>`];
}

/** About the same height for every device, as in the screencast section. */
const WIDTHS: Readonly<Record<StopPicture['device'], number>> = {
  desktop: 560,
  tablet: 420,
  phone: 180,
};

/**
 * A stop's lines as a `diff` block, which GitHub colours by the first character: `+` added,
 * `-` removed, `!` the highlighted line to look at, `@@` a gap. In a new file every line is
 * added, so only highlighted lines stand out there, as on the page.
 */
function codeBlock(code: StopCode): string[] {
  const badge = code.newFile ? 'new file' : `+${code.added} −${code.removed}`;
  const lines = code.lines.map((line) => diffLine(line, code.newFile));
  return [`\`${code.file}\` · ${badge} · [Open in diff](${code.diffUrl})`, fenced('diff', lines)];
}

function diffLine(line: TourLine, newFile: boolean): string {
  if (line.kind === 'gap') return `@@ ${line.text || '⋯'} @@`;
  if (line.highlighted) return `!${line.text}`;
  if (line.kind === 'removed') return `-${line.text}`;
  return `${line.kind === 'added' && !newFile ? '+' : ' '}${line.text}`;
}

/** A fence longer than any run of backticks in the code, so code holding a fence can't end it. */
function fenced(language: string, lines: readonly string[]): string {
  const runs = lines.flatMap((line) => [...line.matchAll(/`+/g)].map((run) => run[0].length));
  const longest = Math.max(2, ...runs);
  const fence = '`'.repeat(longest + 1);
  return `${fence}${language}\n${lines.join('\n')}\n${fence}`;
}

/** A tour's text with `backticks` kept as code and everything else shown as typed. */
export function inlineMarkdown(text: string): string {
  return text
    .split(/(`[^`]+`)/)
    .map((part, index) => (index % 2 === 1 ? part : escapeMarkdown(part)))
    .join('');
}

/** Characters GitHub would read as markup or HTML, escaped so plain text stays plain. */
function escapeMarkdown(text: string): string {
  return text
    .replace(/[\\`*_[\]~]/g, (char) => `\\${char}`)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeAttribute(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
}
