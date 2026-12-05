import { describe, expect, it } from 'vitest';
import type { Candidate } from './candidates.ts';
import { countChanges, rankFiles, renderReport } from './report.ts';

const longReducer: Candidate = {
  kind: 'long_function',
  file: 'packages/engine/src/reducer.ts',
  line: 90,
  measure: 160,
  limit: 80,
  name: 'apply',
  detail: "Function 'apply' has too many lines (160).",
};
const complexOpen: Candidate = {
  kind: 'complexity',
  file: 'apps/web/src/state/appStore.ts',
  line: 514,
  measure: 30,
  limit: 15,
  name: 'open',
  detail: "Async function 'open' has a complexity of 30.",
};
const longStore: Candidate = {
  kind: 'long_file',
  file: 'apps/web/src/state/appStore.ts',
  line: 600,
  measure: 750,
  limit: 500,
  detail: 'File has too many lines (750).',
};

describe('rankFiles', () => {
  const noChanges = new Map<string, number>();

  it('ranks complex files that keep changing above more complex files nobody touches', () => {
    const changes = new Map([
      ['packages/engine/src/reducer.ts', 6],
      ['apps/web/src/state/appStore.ts', 1],
    ]);

    const ranked = rankFiles([longReducer, longStore, complexOpen], { accepted: [], changes });

    expect(ranked.map((file) => [file.file, file.score, file.changes, file.hotspot])).toEqual([
      ['packages/engine/src/reducer.ts', 2, 6, 12],
      ['apps/web/src/state/appStore.ts', 3.5, 1, 3.5],
    ]);
  });

  it('ranks by score when no file changed', () => {
    const ranked = rankFiles([longReducer, longStore, complexOpen], {
      accepted: [],
      changes: noChanges,
    });

    expect(ranked.map((file) => file.file)).toEqual([
      'apps/web/src/state/appStore.ts',
      'packages/engine/src/reducer.ts',
    ]);
  });

  it('lists a file’s findings in line order', () => {
    const [store] = rankFiles([longStore, complexOpen], { accepted: [], changes: noChanges });

    expect(store?.findings.map((finding) => finding.line)).toEqual([514, 600]);
  });

  it.each([
    {
      accepted: {
        file: 'packages/engine/src/reducer.ts',
        kind: 'long_function',
        name: 'apply',
        reason: 'one case per event',
      },
      dropped: true,
    },
    {
      accepted: {
        file: 'packages/engine/src/reducer.ts',
        kind: 'long_function',
        name: 'describe',
        reason: 'another function',
      },
      dropped: false,
    },
    {
      accepted: {
        file: 'packages/engine/src/reducer.ts',
        kind: 'complexity',
        name: 'apply',
        reason: 'another kind',
      },
      dropped: false,
    },
  ] as const)(
    'drops an accepted finding only when file, kind and name match ($accepted.reason)',
    ({ accepted, dropped }) => {
      const ranked = rankFiles([longReducer], { accepted: [accepted], changes: noChanges });

      expect(ranked.length === 0).toBe(dropped);
    },
  );
});

describe('countChanges', () => {
  it('counts each commit that names a file', () => {
    const gitLog = [
      'packages/engine/src/reducer.ts',
      'apps/web/src/App.tsx',
      '',
      'packages/engine/src/reducer.ts',
      '',
    ].join('\n');

    expect(countChanges(gitLog)).toEqual(
      new Map([
        ['packages/engine/src/reducer.ts', 2],
        ['apps/web/src/App.tsx', 1],
      ]),
    );
  });
});

describe('renderReport', () => {
  const context = {
    commit: '53ee61f0123',
    blobUrl: 'https://github.com/owner/repo/blob/53ee61f0123',
    churnDays: 90,
    limit: 1,
  };

  it('shows hotspot, score and changes, and links each finding to its line at the scanned commit', () => {
    const reducerAt160Of80 = { ...longReducer, measure: 160, limit: 80 };
    const changes = new Map([['packages/engine/src/reducer.ts', 3]]);

    const report = renderReport(rankFiles([reducerAt160Of80], { accepted: [], changes }), context);

    expect(report).toContain(
      "| 1 | `packages/engine/src/reducer.ts` | 6.0 | 2.0 | 3 | [L90](https://github.com/owner/repo/blob/53ee61f0123/packages/engine/src/reducer.ts#L90) Function 'apply' has too many lines (160). |",
    );
  });

  it('counts the files past the limit instead of listing them', () => {
    const report = renderReport(
      rankFiles([longReducer, longStore], { accepted: [], changes: new Map() }),
      context,
    );

    expect(report).toContain('Scanned `53ee61f`: 2 findings in 2 files.');
    expect(report).toContain('1 more files below these.');
  });
});
