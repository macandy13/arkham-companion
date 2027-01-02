import { describe, expect, it } from 'vitest';
import {
  inlineMarkdown,
  renderMarkdown,
  spliceTour,
  TOO_LONG,
  TOUR_END,
  TOUR_START,
} from './markdown.ts';
import type { SpotlightBehaviour } from './spotlight.ts';
import type { TourInput } from './tour_input.ts';
import type { Tour } from './tour.ts';

describe('renderMarkdown', () => {
  const spotlightFolder = 'https://raw.githubusercontent.com/o/r/pages_commit/review-tour/pr-1367/';

  /** A PR titled `feat(web): draw a weakness (ME.26c)` at head `071f14c4205`, without pictures. */
  function markdown(tour: Partial<Tour>, rest: Partial<TourInput> = {}): string {
    return renderMarkdown(
      {
        pr: { title: 'feat(web): draw a weakness (ME.26c)', headSha: '071f14c4205' },
        tour: { concept: 'The card draws it.', questions: [], pictures: [], ...tour },
        pictures: [],
        ...rest,
      },
      spotlightFolder,
    );
  }

  /** A behaviour the spotlight found by its new text `text`, pictured on the desktop. */
  function behaviour(text: string): SpotlightBehaviour {
    return {
      texts: [text],
      test: `play.spec.ts › ${text}`,
      pictures: [{ device: 'desktop', changed: true, after: `spotlight/after-${text}.png` }],
    };
  }

  it('sits between the tour markers and starts with the title’s labels and the head commit', () => {
    const section = markdown({});

    expect(section.startsWith(TOUR_START)).toBe(true);
    expect(section.endsWith(TOUR_END)).toBe(true);
    expect(section).toContain('_feat(web) · ME.26c · as of 071f14c_');
  });

  it('states the problem, what changes and the questions with what was picked', () => {
    const section = markdown({
      problem: 'Players searched for the <weakness> by hand.',
      concept: 'The card draws it with `drawWeakness`.',
      questions: [{ text: 'Share the search style now?', picked: 'later' }],
    });

    expect(section).toContain(
      '### The problem\n\nPlayers searched for the &lt;weakness&gt; by hand.\n\n### What changes\n\nThe card draws it with `drawWeakness`.',
    );
    expect(section).toContain(
      '### Question for you\n\n1. Share the search style now? _Picked: later._',
    );
  });

  it('shows a golden the tour names before and after for each device', () => {
    const section = markdown(
      { pictures: ['shots/dialog.spec.ts/dialog.png'] },
      {
        pictures: [
          [
            {
              device: 'desktop',
              changed: true,
              before: 'https://raw/d_before.png',
              after: 'https://raw/d_after.png',
            },
            { device: 'phone', changed: true, after: 'https://raw/p_after.png' },
          ],
        ],
      },
    );

    expect(section).toContain(
      '### What changes on screen\n\n`shots/dialog.spec.ts/dialog.png`\n\n<table>\n<tr><th></th><th>Desktop</th><th>Phone</th></tr>',
    );
    expect(section).toContain(
      '<tr><th>Before</th><td><img src="https://raw/d_before.png" alt="Desktop before" width="560"></td><td>New</td></tr>',
    );
    expect(section).toContain(
      '<tr><th>After</th><td><img src="https://raw/d_after.png" alt="Desktop after" width="560"></td><td><img src="https://raw/p_after.png" alt="Phone after" width="180"></td></tr>',
    );
  });

  it('shows the goldens the tour names instead of the spotlight pictures', () => {
    const section = markdown(
      { pictures: ['shots/dialog.spec.ts/dialog.png'] },
      {
        pictures: [[{ device: 'desktop', changed: false, after: 'https://raw/d_after.png' }]],
        spotlight: [behaviour('Draw a weakness')],
      },
    );

    expect(section).toContain('<tr><th>Now</th><td><img src="https://raw/d_after.png"');
    expect(section).not.toContain('Draw a weakness');
  });

  it('links the spotlight pictures from the gh-pages commit that holds them', () => {
    const section = markdown({}, { spotlight: [behaviour('Draw a weakness')] });

    expect(section).toContain(
      '### What changes on screen\n\n**“Draw a weakness”** · `play.spec.ts › Draw a weakness`',
    );
    expect(section).toContain(
      'src="https://raw.githubusercontent.com/o/r/pages_commit/review-tour/pr-1367/spotlight/after-Draw a weakness.png"',
    );
  });

  it('shows only the first three spotlight behaviours', () => {
    const section = markdown(
      {},
      { spotlight: ['First', 'Second', 'Third', 'Fourth'].map(behaviour) },
    );

    expect(section).toContain('“Third”');
    expect(section).not.toContain('“Fourth”');
  });

  it('quotes a behaviour’s first texts cut short', () => {
    const section = markdown(
      {},
      {
        spotlight: [
          {
            texts: [
              'Advance to {{card}}',
              'For an objective the app leaves to you: the act turns over.',
            ],
            test: 'play_act.spec.ts › advance the act',
            pictures: [{ device: 'desktop', changed: true, after: 'spotlight/after-act-6.png' }],
          },
        ],
      },
    );

    expect(section).toContain(
      '**“Advance to …”, “For an objective the app leaves to you:…”** · `play_act.spec.ts › advance the act`',
    );
  });

  it('captions a change only the goldens show by how many show it', () => {
    const section = markdown(
      {},
      {
        spotlight: [
          {
            texts: [],
            test: 'map.spec.ts › the map',
            goldens: 14,
            pictures: [
              { device: 'desktop', changed: true, after: 'spotlight/after-golden-map.png' },
            ],
          },
        ],
      },
    );

    expect(section).toContain('**A change 14 goldens show** · `map.spec.ts › the map`');
  });

  it('says the spotlight pictures are on their way while the preview runs', () => {
    expect(markdown({}, { spotlight: 'pending' })).toContain(
      '### What changes on screen\n\n_The pictures of this push are still being taken._',
    );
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

  it('replaces the section between the markers and keeps the rest', () => {
    const body = `intro\n\n${TOUR_START}\nold tour\n${TOUR_END}\n\n<!-- screencasts:start -->`;

    expect(spliceTour(body, section, TOO_LONG)).toBe(
      `intro\n\n${section}\n\n<!-- screencasts:start -->`,
    );
  });

  it('puts a first section right below the tour block', () => {
    const body = 'Closes #1\n\n<!-- review-tour {"concept": "x"} -->\n\n<details>else</details>';

    expect(spliceTour(body, section, TOO_LONG)).toBe(
      `Closes #1\n\n<!-- review-tour {"concept": "x"} -->\n\n${section}\n\n\n<details>else</details>`,
    );
  });

  it('removes the section when the description has no tour any more', () => {
    const body = `Closes #1\n\n${TOUR_START}\nold tour\n${TOUR_END}\n`;

    expect(spliceTour(body, '', TOO_LONG)).toBe('Closes #1\n\n\n');
  });

  it('leaves a description without section or block alone when there is no tour', () => {
    expect(spliceTour('Closes #1', '', TOO_LONG)).toBe('Closes #1');
  });

  it('says what to shorten when the tour would make the description too long', () => {
    const long = `${TOUR_START}\n${'x'.repeat(70_000)}\n${TOUR_END}`;

    expect(spliceTour('Closes #1', long, TOO_LONG)).toBe(`Closes #1\n\n${TOO_LONG}\n`);
  });
});
