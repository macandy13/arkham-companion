import { describe, expect, it } from 'vitest';
import type { FileDiff } from '../../pr_facts/src/diff.ts';
import { cutStopLines } from './diff_lines.ts';

describe('cutStopLines', () => {
  const catalogDiff: FileDiff = {
    newFile: false,
    added: 3,
    removed: 2,
    lines: [
      { kind: 'context', head: 1, text: 'import { load } from "./load";' },
      { kind: 'removed', base: 2, text: 'const cached = () => load();' },
      { kind: 'added', head: 2, text: 'const cached = async () => {' },
      { kind: 'added', head: 3, text: '  return load();' },
      { kind: 'added', head: 4, text: '};' },
      { kind: 'context', head: 5, text: 'export { cached };' },
      { kind: 'removed', base: 4, text: 'export default cached;' },
    ],
  };
  const catalogAtHead = [
    'import { load } from "./load";',
    'const cached = async () => {',
    '  return load();',
    '};',
    'export { cached };',
  ];

  it('shows the removed lines right before the added ones that replace them', () => {
    const lines = cutStopLines(
      { file: 'src/catalog.ts', ranges: [{ from: 2, to: 3 }], highlight: [] },
      catalogDiff,
      catalogAtHead,
    );

    expect(lines).toEqual([
      { kind: 'removed', number: 2, text: 'const cached = () => load();', highlighted: false },
      { kind: 'added', number: 2, text: 'const cached = async () => {', highlighted: false },
      { kind: 'added', number: 3, text: '  return load();', highlighted: false },
    ]);
  });

  it('puts a labelled gap between ranges and marks highlighted lines', () => {
    const lines = cutStopLines(
      {
        file: 'src/catalog.ts',
        ranges: [
          { from: 1, to: 1 },
          { from: 4, to: 4, label: 'the closing brace' },
        ],
        highlight: [4],
      },
      catalogDiff,
      catalogAtHead,
    );

    expect(lines).toEqual([
      { kind: 'context', number: 1, text: 'import { load } from "./load";', highlighted: false },
      { kind: 'gap', text: 'the closing brace' },
      { kind: 'added', number: 4, text: '};', highlighted: true },
    ]);
  });

  it('shows lines removed at the end of the file after its last line', () => {
    const lines = cutStopLines(
      { file: 'src/catalog.ts', ranges: [{ from: 5, to: 5 }], highlight: [] },
      catalogDiff,
      catalogAtHead,
    );

    expect(lines).toEqual([
      { kind: 'context', number: 5, text: 'export { cached };', highlighted: false },
      { kind: 'removed', number: 4, text: 'export default cached;', highlighted: false },
    ]);
  });

  it('shows a file the PR leaves alone as context', () => {
    const lines = cutStopLines(
      { file: 'src/rules.ts', ranges: [{ from: 2, to: 2 }], highlight: [] },
      undefined,
      ['// rules', 'export const aloof = true;'],
    );

    expect(lines).toEqual([
      { kind: 'context', number: 2, text: 'export const aloof = true;', highlighted: false },
    ]);
  });

  it('fails for a line past the end of the file', () => {
    expect(() =>
      cutStopLines(
        { file: 'src/catalog.ts', ranges: [{ from: 4, to: 9 }], highlight: [] },
        catalogDiff,
        catalogAtHead,
      ),
    ).toThrow("src/catalog.ts has 5 lines at the head commit; line 6 doesn't exist");
  });
});
