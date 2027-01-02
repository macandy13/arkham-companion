// A path, not `@arkham/util`: review-tour.yml runs the CLI with plain node, without an install.
import { capitalise } from '../../util/src/string.ts';
import { captionTexts, splitTitle, type TourInput, type TourPicture } from './tour_input.ts';
import { MAX_PICTURES, type Tour, type TourQuestion } from './tour.ts';

/**
 * The review tour as GitHub Markdown, which `review-tour.yml` writes into the PR description below
 * the tour block, so the description itself is the tour on GitHub and in its phone app: the
 * problem, what changes, the questions and at most `MAX_PICTURES` screenshots of the change.
 * `spotlightFolder` is the PR's folder as a gh-pages commit serves it (raw.githubusercontent.com),
 * ending in `/`, which the spotlight pictures' relative URLs are resolved against.
 */
export function renderMarkdown(input: TourInput, spotlightFolder: string): string {
  const { tour } = input;
  return [
    TOUR_START,
    `_${tourKicker(input)}_`,
    ...lead(tour),
    ...questions(tour.questions),
    ...(tour.pictures.length > 0
      ? namedPictures(tour.pictures, input.pictures)
      : spotlight(input.spotlight, spotlightFolder)),
    `<sub>Written by the review tour workflow from the review-tour block above at ${input.pr.headSha.slice(0, 7)}; edits between the tour markers are overwritten.</sub>`,
    TOUR_END,
  ].join('\n\n');
}

/** The markers around the section; text outside them is the author's and stays untouched. */
export const TOUR_START = '<!-- tour:start -->';
export const TOUR_END = '<!-- tour:end -->';

/** Below GitHub's limit of 65,536 characters for a description, with room for later edits. */
const BODY_LIMIT = 60_000;

/**
 * The description with `section` between the tour markers. Without markers the section goes right
 * below the tour block, or at the end when there is no block. A section that would push the
 * description past GitHub's limit is replaced by `fallback` (`TOO_LONG`), so the edit never fails.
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

/** The section for a description too long to hold the tour: what to shorten. */
export const TOO_LONG = `${TOUR_START}\n\n_The tour doesn't fit into the description, which GitHub limits to 65,536 characters: shorten its problem, what changes and its questions._\n\n${TOUR_END}`;

function tourKicker(input: TourInput): string {
  const { labels } = splitTitle(input.pr.title);
  return [...labels, `as of ${input.pr.headSha.slice(0, 7)}`].map(escapeMarkdown).join(' · ');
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
    const picked = question.picked ? ` _Picked: ${inlineMarkdown(question.picked)}._` : '';
    return `${index + 1}. ${inlineMarkdown(question.text)}${picked}`;
  });
  return [list.length === 1 ? '### Question for you' : '### Questions for you', items.join('\n')];
}

const ON_SCREEN = '### What changes on screen';

/** The goldens the tour names, each under its name, for the change its author picked them for. */
function namedPictures(
  names: readonly string[],
  pictures: readonly (readonly TourPicture[])[],
): string[] {
  return [
    ON_SCREEN,
    ...names.flatMap((name, index) => [`\`${name}\``, ...pictureTable(pictures[index] ?? [])]),
  ];
}

/** Without named goldens, the first spotlight behaviours stand for the change. */
function spotlight(behaviours: TourInput['spotlight'], folder: string): string[] {
  if (behaviours === undefined) return [];
  if (behaviours === 'pending') {
    return [ON_SCREEN, '_The pictures of this push are still being taken._'];
  }
  if (behaviours.length === 0) return [];
  return [
    ON_SCREEN,
    ...behaviours.slice(0, MAX_PICTURES).flatMap((behaviour) => {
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

/** Pictures as an HTML table, devices side by side and before above after, as the screencasts show them. */
function pictureTable(pictures: readonly TourPicture[]): string[] {
  if (pictures.length === 0) return [];
  const rows: readonly (readonly [label: string, when: 'before' | 'after'])[] = pictures.some(
    (picture) => picture.changed,
  )
    ? [
        ['Before', 'before'],
        ['After', 'after'],
      ]
    : [['Now', 'after']];
  const cell = (picture: TourPicture, when: 'before' | 'after') => {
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
const WIDTHS: Readonly<Record<TourPicture['device'], number>> = {
  desktop: 560,
  tablet: 420,
  phone: 180,
};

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
