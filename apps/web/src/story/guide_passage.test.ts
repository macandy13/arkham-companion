import { describe, expect, it } from 'vitest';
import { cutPassage, type GuidePageText } from './guide_passage';

/*
 * Invented guide pages in the guides' layout: a letter page 612 points wide with two columns whose
 * lines start at x 70 and x 331, 9-point type on lines 11 points apart and paragraphs 15 apart.
 * Story text is set in an italic font, headings in bold, instructions upright, a step starts with
 * an ornament. No guide's words are used.
 */
const ITALIC = 'AAAAAA+GuideSerif-Italic';
const BOLD = 'BBBBBB+GuideSerif-Bold';
const UPRIGHT = 'CCCCCC+GuideSerif-Regular';
const ORNAMENT = 'DDDDDD+GuideOrnaments';
const DISPLAY = 'EEEEEE+GuideCalligraphy';

/** A run of 9-point text starting at `x`, `y`, about 4.5 points wide per letter. */
function run(text: string, x: number, y: number, font: string, size = 9) {
  return { text, x, y, width: text.length * 4.5, size, font };
}

function page(number: number, items: GuidePageText['items']): GuidePageText {
  return { page: number, width: 612, items };
}

describe('cutPassage', () => {
  it('cuts the story from the heading to the first step, one paragraph per gap', () => {
    const pages = [
      page(6, [
        run('Resolution 1:', 70, 700, BOLD),
        run('The lamp flickered over the', 70, 685, ITALIC),
        run('empty desk.', 70, 674, ITALIC),
        run('Nobody came back.', 70, 659, ITALIC),
        run('Æ', 70, 644, ORNAMENT, 11),
        run('Record that the lamp went out.', 83, 644, UPRIGHT),
      ]),
    ];

    expect(cutPassage(pages, { page: 6, heading: 'Resolution 1' })).toEqual([
      [{ text: 'The lamp flickered over the empty desk.', emphasis: false }],
      [{ text: 'Nobody came back.', emphasis: false }],
    ]);
  });

  it('starts the story on the heading line and marks upright words as stressed', () => {
    const pages = [
      page(8, [
        run('Intro 2:', 70, 700, BOLD),
        run('The door was', 110, 700, ITALIC),
        run('locked', 169, 700, UPRIGHT),
        run('. Again.', 196, 700, ITALIC),
      ]),
    ];

    expect(cutPassage(pages, { page: 8, heading: 'Intro 2' })).toEqual([
      [
        { text: 'The door was ', emphasis: false },
        { text: 'locked', emphasis: true },
        { text: '. Again.', emphasis: false },
      ],
    ]);
  });

  it('goes on after a stressed word that starts a line mid-sentence', () => {
    const pages = [
      page(9, [
        run('Resolution 3:', 70, 700, BOLD),
        run('The walls were', 70, 685, ITALIC),
        run('breathing', 70, 674, UPRIGHT),
        run('. We ran.', 111, 674, ITALIC),
        run('You suffer 1 mental trauma.', 100, 659, UPRIGHT),
      ]),
    ];

    expect(cutPassage(pages, { page: 9, heading: 'Resolution 3' })).toEqual([
      [
        { text: 'The walls were ', emphasis: false },
        { text: 'breathing', emphasis: true },
        { text: '. We ran.', emphasis: false },
      ],
    ]);
  });

  it('skips a heading over two lines and reads the paragraph on onto the next page', () => {
    const pages = [
      page(19, [
        run('If no resolution was reached (each investigator', 331, 120, BOLD),
        run('was defeated):', 331, 109, BOLD),
        run('You wake in a cold room.', 331, 94, ITALIC),
        run('The clock says three.', 331, 79, ITALIC),
        run('19', 302, 20, UPRIGHT, 16),
      ]),
      page(20, [run('It is morning.', 70, 730, ITALIC), run('Æ', 70, 715, ORNAMENT, 11)]),
    ];

    expect(cutPassage(pages, { page: 19, heading: 'If no resolution was reached' })).toEqual([
      [{ text: 'You wake in a cold room.', emphasis: false }],
      [{ text: 'The clock says three. It is morning.', emphasis: false }],
    ]);
  });

  it('reads the left column before the right one, whatever order the runs come in', () => {
    const pages = [
      page(12, [
        run('Intro 5:', 331, 700, BOLD),
        run('Right column.', 331, 685, ITALIC),
        run('Intro 4:', 70, 700, BOLD),
        run('Left column.', 70, 685, ITALIC),
        run('Intro 5 follows.', 70, 674, ITALIC),
      ]),
    ];

    expect(cutPassage(pages, { page: 12, heading: 'Intro 4' })).toEqual([
      [{ text: 'Left column. Intro 5 follows.', emphasis: false }],
    ]);
  });

  it.each([
    ['a bold reference inside a sentence', run('Go to', 70, 700, UPRIGHT), 'Resolution 1'],
    ['a longer number', run('Resolution 12:', 70, 700, BOLD), 'Resolution 1'],
  ])('ignores %s', (_, start, heading) => {
    const pages = [
      page(5, [
        start,
        run('Resolution 1', 95, 700, BOLD),
        run('.', 152, 700, UPRIGHT),
        run('Story that is not meant.', 70, 685, ITALIC),
      ]),
    ];

    expect(cutPassage(pages, { page: 5, heading })).toBeUndefined();
  });

  it('finds no passage on another page than the one given', () => {
    const pages = [page(6, [run('Resolution 1:', 70, 700, BOLD), run('Story.', 70, 685, ITALIC)])];

    expect(cutPassage(pages, { page: 7, heading: 'Resolution 1' })).toBeUndefined();
  });

  it('finds a heading indented in a box, past a bold reference to it that has no colon', () => {
    const pages = [
      page(17, [
        run('If the lamp is lit, read', 90, 700, UPRIGHT),
        run('Quiet Night', 90, 689, BOLD),
        run('. Otherwise, read on.', 140, 689, UPRIGHT),
        run('Quiet Night:', 90, 674, BOLD),
        run('Nothing stirred.', 145, 674, ITALIC),
      ]),
    ];

    expect(cutPassage(pages, { page: 17, heading: 'Quiet Night' })).toEqual([
      [{ text: 'Nothing stirred.', emphasis: false }],
    ]);
  });

  it('ends the story at a line that names the next heading in bold', () => {
    const pages = [
      page(34, [
        run('Intro 3:', 70, 700, BOLD),
        run('The door held.', 70, 685, ITALIC),
        run('If the key is lost, skip to', 100, 674, ITALIC),
        run('Intro 5', 220, 674, BOLD),
      ]),
    ];

    expect(cutPassage(pages, { page: 34, heading: 'Intro 3' })).toEqual([
      [{ text: 'The door held.', emphasis: false }],
    ]);
  });

  it('cuts the untitled opening story under a title, but not the title of another one', () => {
    const pages = [
      page(20, [
        run('Interlude III: The Long Road', 70, 727, BOLD, 18),
        run('The road went on.', 70, 700, ITALIC),
        run('Interlude II: Home', 331, 727, BOLD, 18),
        run('Read each section.', 331, 700, UPRIGHT),
      ]),
    ];

    expect(cutPassage(pages, { page: 20, heading: 'Interlude III' })).toEqual([
      [{ text: 'The road went on.', emphasis: false }],
    ]);
    expect(cutPassage(pages, { page: 20, heading: 'Interlude II' })).toBeUndefined();
  });

  it('joins a kerned capital of a display font to its word and a hyphenated line unspaced', () => {
    const pages = [
      page(35, [
        run('Resolution 1:', 331, 700, BOLD),
        run('M onday, June 1st', 331, 685, DISPLAY),
        run('The snake-', 331, 670, ITALIC),
        run('charmer left.', 331, 659, ITALIC),
      ]),
    ];

    expect(cutPassage(pages, { page: 35, heading: 'Resolution 1' })).toEqual([
      [{ text: 'Monday, June 1st', emphasis: false }],
      [{ text: 'The snake-charmer left.', emphasis: false }],
    ]);
  });
});
