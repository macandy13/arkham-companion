import { describe, expect, it } from 'vitest';
import { findDuplicates } from './duplicates.ts';

/** Three distinct statements, so three of them make a run the tests can repeat. */
const shared = ['const total = price * count;', 'const tax = total * rate;', 'return total + tax;'];

describe('findDuplicates', () => {
  it('reports a run that two files share at its first place, naming the second', () => {
    const files = [
      { path: 'packages/a/src/first.ts', text: ['function first() {', ...shared, '}'].join('\n') },
      {
        path: 'packages/b/src/second.ts',
        text: ['', 'function second() {', ...shared, '}'].join('\n'),
      },
    ];

    const duplicates = findDuplicates(files, 3);

    expect(duplicates).toEqual([
      {
        kind: 'duplicate',
        file: 'packages/a/src/first.ts',
        line: 2,
        measure: 3,
        limit: 3,
        detail: '3 code lines repeat at packages/b/src/second.ts:3',
      },
    ]);
  });

  it('joins overlapping matches into one run', () => {
    const longer = [...shared, 'console.log(tax);', 'notify(total);'];
    const files = [
      { path: 'packages/a/src/first.ts', text: longer.join('\n') },
      { path: 'packages/b/src/second.ts', text: longer.join('\n') },
    ];

    const duplicates = findDuplicates(files, 3);

    expect(duplicates.map((duplicate) => duplicate.measure)).toEqual([5]);
  });

  it('ignores indentation, blank lines, comments, imports and closing brackets', () => {
    const files = [
      { path: 'packages/a/src/first.ts', text: shared.join('\n') },
      {
        path: 'packages/b/src/second.ts',
        text: [
          "import { rate } from './rate';",
          '    ' + shared[0],
          '',
          '// why',
          '  ' + shared[1],
          '});',
          shared[2],
        ].join('\n'),
      },
    ];

    expect(findDuplicates(files, 3)).toHaveLength(1);
  });

  it('finds no duplicate in lines that only share brackets and imports', () => {
    const boilerplate = ["import { a } from './a';", '}', '});', ''].join('\n');
    const files = [
      { path: 'packages/a/src/first.ts', text: boilerplate },
      { path: 'packages/b/src/second.ts', text: boilerplate },
    ];

    expect(findDuplicates(files, 3)).toEqual([]);
  });

  it.each([
    { lines: 5, expected: [] },
    { lines: 6, expected: [1] },
  ])(
    'reports $lines equal lines in one file only when two runs of 3 fit without overlapping',
    ({ lines, expected }) => {
      const files = [
        { path: 'packages/a/src/steps.ts', text: Array(lines).fill('step();').join('\n') },
      ];

      const duplicates = findDuplicates(files, 3);

      expect(duplicates.map((duplicate) => duplicate.line)).toEqual(expected);
    },
  );
});
