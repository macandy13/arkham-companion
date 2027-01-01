// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { PipRing } from './PipRing';

describe('PipRing', () => {
  afterEach(cleanup);

  it.each([
    { max: 9, taken: 0, marks: '.........' },
    { max: 9, taken: 3, marks: '......xxx' },
    { max: 5, taken: 5, marks: 'xxxxx' },
    { max: 0, taken: 0, marks: '' },
  ])('draws $max pips with the last $taken taken: $marks', ({ max, taken, marks }) => {
    const { container } = render(
      <svg>
        <PipRing max={max} taken={taken} radius={17} />
      </svg>,
    );

    const pips = [...container.querySelectorAll('[data-pips] path')];
    expect(pips.map((pip) => (pip.hasAttribute('data-taken') ? 'x' : '.')).join('')).toBe(marks);
  });

  it.each([
    { max: 20, taken: 6, lines: ['taken', 'left'] },
    { max: 20, taken: 0, lines: ['taken', 'left'] },
    { max: 20, taken: 20, lines: ['taken'] },
  ])('draws $max points with $taken taken as lines rather than pips', ({ max, taken, lines }) => {
    const { container } = render(
      <svg>
        <PipRing max={max} taken={taken} radius={17} />
      </svg>,
    );

    const paths = [...container.querySelectorAll('[data-pips] path')];
    expect(paths.map((path) => (path.hasAttribute('data-taken') ? 'taken' : 'left'))).toEqual(
      lines,
    );
  });

  it('starts the first pip at the top and goes clockwise', () => {
    const { container } = render(
      <svg>
        <PipRing max={4} taken={0} radius={10} />
      </svg>,
    );

    // A quarter each with 12° gaps: the first runs from 6° to 84°, right of the top.
    const first = container.querySelector('[data-pips] path')?.getAttribute('d');
    expect(first).toBe('M 1.05 -9.95 A 10 10 0 0 1 9.95 -1.05');
  });
});
