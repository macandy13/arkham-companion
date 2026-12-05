import { describe, expect, it } from 'vitest';
import {
  inlineMarkdown,
  renderMarkdown,
  shortMarkdown,
  spliceTour,
  TOUR_END,
  TOUR_START,
} from './markdown.ts';
import type { PageInput, StopCode } from './render.ts';
import type { Tour } from './tour.ts';

describe('renderMarkdown', () => {
  const links = {
    page: 'https://o.github.io/r/review-tour/pr-1367/',
    spotlight: 'https://raw.githubusercontent.com/o/r/pages_commit/review-tour/pr-1367/',
  };

  /** A PR titled `feat(web): draw a weakness (ME.26c)` at head `071f14c4205`, without pictures. */
  function markdown(tour: Partial<Tour>, rest: Partial<PageInput> = {}): string {
    return renderMarkdown(
      {
        pr: {
          number: 1367,
          title: 'feat(web): draw a weakness (ME.26c)',
          url: 'https://github.com/o/r/pull/1367',
          headSha: '071f14c4205',
        },
        tour: {
          concept: 'The card draws it.',
          questions: [],
          stops: [],
          evidence: [],
          rest: [],
          ...tour,
        },
        stops: [],
        evidence: [],
        changedLines: { all: 482, onTour: 50 },
        ...rest,
      },
      links,
    );
  }

  it('sits between the tour markers and links the page', () => {
    const section = markdown({});

    expect(section.startsWith(TOUR_START)).toBe(true);
    expect(section.endsWith(TOUR_END)).toBe(true);
    expect(section).toContain(
      '_feat(web) · ME.26c · as of 071f14c · [Open the review page](https://o.github.io/r/review-tour/pr-1367/)_',
    );
  });

  it('states the problem, what changes and the questions with what was picked', () => {
    const section = markdown({
      problem: 'Players searched for the <weakness> by hand.',
      concept: 'The card draws it with `drawWeakness`.',
      questions: [{ text: 'Share the search style now?', stop: 1, picked: 'later' }],
    });

    expect(section).toContain(
      '### The problem\n\nPlayers searched for the &lt;weakness&gt; by hand.\n\n### What changes\n\nThe card draws it with `drawWeakness`.',
    );
    expect(section).toContain(
      '### Question for you\n\n1. Share the search style now? _Concerns stop 1. Picked: later._',
    );
  });

  it('shows a stop’s lines as a diff block with the highlighted line marked', () => {
    const code: StopCode = {
      file: 'apps/web/src/Draw.tsx',
      newFile: false,
      added: 1,
      removed: 1,
      diffUrl: 'https://github.com/o/r/pull/1367/files#diff-abcR3-R5',
      lines: [
        { kind: 'gap', text: 'the draw button' },
        { kind: 'context', number: 3, text: 'const deck = weaknesses();', highlighted: false },
        { kind: 'removed', number: 4, text: 'return null;', highlighted: false },
        { kind: 'added', number: 4, text: 'return draw(deck);', highlighted: true },
        { kind: 'added', number: 5, text: '// one card', highlighted: false },
      ],
    };
    const section = markdown(
      { stops: [{ title: 'The draw', tag: 'UI', text: 'A tap draws one.', code: [] }] },
      { stops: [{ code: [code], pictures: [] }] },
    );

    expect(section).toContain('### 1. The draw\n\n_UI_ — A tap draws one.');
    expect(section).toContain(
      '`apps/web/src/Draw.tsx` · +1 −1 · [Open in diff](https://github.com/o/r/pull/1367/files#diff-abcR3-R5)',
    );
    expect(section).toContain(
      '```diff\n@@ the draw button @@\n const deck = weaknesses();\n-return null;\n!return draw(deck);\n+// one card\n```',
    );
  });

  it('shows a changed golden before and after for each device', () => {
    const section = markdown(
      {
        stops: [{ title: 'The dialog', text: 'It opens.', code: [], picture: 'shots/dialog.png' }],
      },
      {
        stops: [
          {
            code: [],
            pictures: [
              {
                device: 'desktop',
                changed: true,
                before: 'https://raw/d_before.png',
                after: 'https://raw/d_after.png',
              },
              { device: 'phone', changed: true, after: 'https://raw/p_after.png' },
            ],
          },
        ],
      },
    );

    expect(section).toContain('<tr><th></th><th>Desktop</th><th>Phone</th></tr>');
    expect(section).toContain(
      '<tr><th>Before</th><td><img src="https://raw/d_before.png" alt="Desktop before" width="560"></td><td>New</td></tr>',
    );
    expect(section).toContain(
      '<tr><th>After</th><td><img src="https://raw/d_after.png" alt="Desktop after" width="560"></td><td><img src="https://raw/p_after.png" alt="Phone after" width="180"></td></tr>',
    );
  });

  it('links the spotlight pictures from the gh-pages commit that holds them', () => {
    const section = markdown(
      {},
      {
        spotlight: [
          {
            texts: ['Draw a weakness'],
            test: 'play_draw.spec.ts › draw a weakness',
            pictures: [{ device: 'desktop', changed: true, after: 'spotlight/after-1.png' }],
          },
        ],
      },
    );

    expect(section).toContain(
      '### What changes on screen\n\n**“Draw a weakness”** · `play_draw.spec.ts › draw a weakness`',
    );
    expect(section).toContain(
      'src="https://raw.githubusercontent.com/o/r/pages_commit/review-tour/pr-1367/spotlight/after-1.png"',
    );
  });

  it('says the spotlight pictures are on their way while the preview runs', () => {
    expect(markdown({}, { spotlight: 'pending' })).toContain(
      '### What changes on screen\n\n_The pictures of this push are still being taken._',
    );
  });

  it('lists the evidence with its test and the usage before and now, then folds the rest', () => {
    const section = markdown({
      evidence: [
        { claim: 'A weakness is drawn.', test: 'draw.test.ts › draws a weakness' },
        { claim: 'Draws name the deck.', example: "draw('weakness')", before: 'drawWeakness()' },
      ],
      rest: ['The `draw` icon is new.'],
    });

    expect(section).toContain(
      '### How we know it works\n\n- A weakness is drawn.\n  Checked by `draw.test.ts › draws a weakness`',
    );
    expect(section).toContain(
      "- Draws name the deck.\n\nBefore\n\n```ts\ndrawWeakness()\n```\n\nNow\n\n```ts\ndraw('weakness')\n```",
    );
    expect(section).toContain(
      '<details><summary>Not on the tour</summary>\n\n- The `draw` icon is new.\n\n</details>',
    );
  });

  it('fences code that holds a fence with more backticks', () => {
    const section = markdown({
      evidence: [{ claim: 'Fences are kept.', example: 'const md = "```ts";' }],
    });

    expect(section).toContain('````ts\nconst md = "```ts";\n````');
  });
});

describe('inlineMarkdown', () => {
  it.each([
    ['keeps `code` as code', 'keeps `code` as code'],
    ['shows *stars* and _underscores_', 'shows \\*stars\\* and \\_underscores\\_'],
    ['shows <b>tags</b>', 'shows &lt;b&gt;tags&lt;/b&gt;'],
    ['leaves `a_b * c` alone inside code', 'leaves `a_b * c` alone inside code'],
  ])('%s', (text, shown) => {
    expect(inlineMarkdown(text)).toBe(shown);
  });
});

describe('spliceTour', () => {
  const section = `${TOUR_START}\n\nnew tour\n\n${TOUR_END}`;
  const fallback = shortMarkdown('https://page/');

  it('replaces the section between the markers and keeps the rest', () => {
    const body = `intro\n\n${TOUR_START}\nold tour\n${TOUR_END}\n\n<!-- screencasts:start -->`;

    expect(spliceTour(body, section, fallback)).toBe(
      `intro\n\n${section}\n\n<!-- screencasts:start -->`,
    );
  });

  it('puts a first section right below the tour block', () => {
    const body = 'Closes #1\n\n<!-- review-tour {"concept": "x"} -->\n\n<details>else</details>';

    expect(spliceTour(body, section, fallback)).toBe(
      `Closes #1\n\n<!-- review-tour {"concept": "x"} -->\n\n${section}\n\n\n<details>else</details>`,
    );
  });

  it('removes the section when the description has no tour any more', () => {
    const body = `Closes #1\n\n${TOUR_START}\nold tour\n${TOUR_END}\n`;

    expect(spliceTour(body, '', fallback)).toBe('Closes #1\n\n\n');
  });

  it('leaves a description without section or block alone when there is no tour', () => {
    expect(spliceTour('Closes #1', '', fallback)).toBe('Closes #1');
  });

  it('only links the page when the tour would make the description too long', () => {
    const long = `${TOUR_START}\n${'x'.repeat(70_000)}\n${TOUR_END}`;

    expect(spliceTour('Closes #1', long, fallback)).toBe(`Closes #1\n\n${fallback}\n`);
  });
});
