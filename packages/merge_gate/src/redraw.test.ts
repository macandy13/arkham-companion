import { describe, expect, it } from 'vitest';
import type { CommitSha, RepoPath } from './gate.ts';
import { sameChangeOutsideGoldens, type FileDiff } from './redraw.ts';

const approvedCommit = 'b'.repeat(40) as CommitSha;
const headerFile = 'apps/web/src/play/header.tsx' as RepoPath;
const goldenFile = 'apps/web/e2e/__screenshots__/screenshot/shots/play.png' as RepoPath;
const notAGolden = 'apps/web/e2e/__screenshots__/sneaky.test.ts' as RepoPath;
const gateFile = 'packages/merge_gate/src/gate.ts' as RepoPath;

const guardBeforeWork =
  '@@ -10,3 +10,4 @@ function run() {\n   start();\n+  if (!allowed) return;\n   doWork();';
const nothingIsStrict = (): boolean => false;

describe('sameChangeOutsideGoldens', () => {
  it.each<{
    name: string;
    approved: FileDiff[];
    head: FileDiff[];
    baseFiles: RepoPath[];
    same: boolean;
  }>([
    {
      name: 'a file the base left alone is the same blob',
      approved: [
        { path: headerFile, status: 'modified', blob: 'blob_one', patch: guardBeforeWork },
      ],
      head: [{ path: headerFile, status: 'modified', blob: 'blob_one', patch: guardBeforeWork }],
      baseFiles: [],
      same: true,
    },
    {
      name: 'a file the base left alone is another blob',
      approved: [
        { path: headerFile, status: 'modified', blob: 'blob_one', patch: guardBeforeWork },
      ],
      head: [{ path: headerFile, status: 'modified', blob: 'blob_two', patch: guardBeforeWork }],
      baseFiles: [],
      same: false,
    },
    {
      name: 'the base moved the hunk down and rewrote its context lines',
      approved: [
        { path: headerFile, status: 'modified', blob: 'blob_one', patch: guardBeforeWork },
      ],
      head: [
        {
          path: headerFile,
          status: 'modified',
          blob: 'blob_after_base_merge',
          patch:
            '@@ -42,3 +42,4 @@ function run(game) {\n   start(game);\n+  if (!allowed) return;\n   doWork(game);',
        },
      ],
      baseFiles: [headerFile],
      same: true,
    },
    {
      name: 'the PR moved its line past a context line',
      approved: [
        { path: headerFile, status: 'modified', blob: 'blob_one', patch: guardBeforeWork },
      ],
      head: [
        {
          path: headerFile,
          status: 'modified',
          blob: 'blob_after_base_merge',
          patch:
            '@@ -42,3 +42,4 @@ function run() {\n   start();\n   doWork();\n+  if (!allowed) return;',
        },
      ],
      baseFiles: [headerFile],
      same: false,
    },
    {
      name: 'an added line changed in a file the base changed too',
      approved: [
        { path: headerFile, status: 'modified', blob: 'blob_one', patch: guardBeforeWork },
      ],
      head: [
        {
          path: headerFile,
          status: 'modified',
          blob: 'blob_after_base_merge',
          patch: guardBeforeWork.replace('!allowed', 'allowed'),
        },
      ],
      baseFiles: [headerFile],
      same: false,
    },
    {
      name: 'a second hunk was added',
      approved: [
        { path: headerFile, status: 'modified', blob: 'blob_one', patch: guardBeforeWork },
      ],
      head: [
        {
          path: headerFile,
          status: 'modified',
          blob: 'blob_after_base_merge',
          patch: `${guardBeforeWork}\n@@ -30,2 +31,3 @@\n   finish();\n+  log();`,
        },
      ],
      baseFiles: [headerFile],
      same: false,
    },
    {
      name: 'a file the base changed lost its patch',
      approved: [
        { path: headerFile, status: 'modified', blob: 'blob_one', patch: guardBeforeWork },
      ],
      head: [{ path: headerFile, status: 'modified', blob: 'blob_after_base_merge' }],
      baseFiles: [headerFile],
      same: false,
    },
    {
      name: 'only a golden was redrawn',
      approved: [{ path: goldenFile, status: 'modified', blob: 'golden_before' }],
      head: [{ path: goldenFile, status: 'modified', blob: 'golden_redrawn' }],
      baseFiles: [],
      same: true,
    },
    {
      name: 'a golden was added since',
      approved: [],
      head: [{ path: goldenFile, status: 'added', blob: 'golden_new' }],
      baseFiles: [],
      same: true,
    },
    {
      name: 'a code file was added',
      approved: [],
      head: [
        { path: 'apps/web/src/extra.ts' as RepoPath, status: 'added', blob: 'extra', patch: '+x' },
      ],
      baseFiles: [],
      same: false,
    },
    {
      name: 'a file that is not a picture was added among the goldens',
      approved: [],
      head: [{ path: notAGolden, status: 'added', blob: 'sneaky', patch: '+run()' }],
      baseFiles: [],
      same: false,
    },
    {
      name: 'a file was renamed from somewhere else',
      approved: [
        {
          path: headerFile,
          previousPath: 'apps/web/src/play/old_header.tsx' as RepoPath,
          status: 'renamed',
          blob: 'blob_one',
        },
      ],
      head: [
        {
          path: headerFile,
          previousPath: 'apps/web/src/play/top_bar.tsx' as RepoPath,
          status: 'renamed',
          blob: 'blob_one',
        },
      ],
      baseFiles: [],
      same: false,
    },
  ])('$name: $same', ({ approved, head, baseFiles, same }) => {
    const since = { approvedCommit, approvedFiles: approved, headFiles: head, baseFiles };

    expect(sameChangeOutsideGoldens(since, nothingIsStrict)).toBe(same);
  });

  it('wants a strict file to be the same blob even where the base changed it', () => {
    const approved: FileDiff = {
      path: gateFile,
      status: 'modified',
      blob: 'gate_one',
      patch: guardBeforeWork,
    };
    const since = {
      approvedCommit,
      approvedFiles: [approved],
      headFiles: [{ ...approved, blob: 'gate_after_base_merge' }],
      baseFiles: [gateFile],
    };

    expect(sameChangeOutsideGoldens(since, (path) => path === gateFile)).toBe(false);
  });
});
