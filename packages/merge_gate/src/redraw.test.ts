import { describe, expect, it } from 'vitest';
import type { RepoPath } from './gate.ts';
import { sameChangeOutsideGoldens, type FileDiff } from './redraw.ts';

const headerFile = 'apps/web/src/play/header.tsx' as RepoPath;
const goldenFile = 'apps/web/e2e/__screenshots__/screenshot/shots/play.png' as RepoPath;
const notAGolden = 'apps/web/e2e/__screenshots__/sneaky.test.ts' as RepoPath;

const addTitle =
  '@@ -10,3 +10,4 @@ export function Header() {\n   <header>\n+    <h1>Title</h1>\n   </header>';

describe('sameChangeOutsideGoldens', () => {
  it.each<{ name: string; approved: FileDiff[]; head: FileDiff[]; same: boolean }>([
    {
      name: 'the very same diff',
      approved: [{ path: headerFile, status: 'modified', blob: 'blob_one', patch: addTitle }],
      head: [{ path: headerFile, status: 'modified', blob: 'blob_one', patch: addTitle }],
      same: true,
    },
    {
      name: 'the base moved the hunk down and edited its context lines',
      approved: [{ path: headerFile, status: 'modified', blob: 'blob_one', patch: addTitle }],
      head: [
        {
          path: headerFile,
          status: 'modified',
          blob: 'blob_after_base_merge',
          patch:
            '@@ -42,3 +42,4 @@ export function Header({ game }) {\n   <header id="top">\n+    <h1>Title</h1>\n   </header>',
        },
      ],
      same: true,
    },
    {
      name: 'only a golden was redrawn',
      approved: [
        { path: headerFile, status: 'modified', blob: 'blob_one', patch: addTitle },
        { path: goldenFile, status: 'modified', blob: 'golden_before' },
      ],
      head: [
        { path: headerFile, status: 'modified', blob: 'blob_one', patch: addTitle },
        { path: goldenFile, status: 'modified', blob: 'golden_redrawn' },
      ],
      same: true,
    },
    {
      name: 'a golden was added since',
      approved: [{ path: headerFile, status: 'modified', blob: 'blob_one', patch: addTitle }],
      head: [
        { path: headerFile, status: 'modified', blob: 'blob_one', patch: addTitle },
        { path: goldenFile, status: 'added', blob: 'golden_new' },
      ],
      same: true,
    },
    {
      name: 'an added line changed',
      approved: [{ path: headerFile, status: 'modified', blob: 'blob_one', patch: addTitle }],
      head: [
        {
          path: headerFile,
          status: 'modified',
          blob: 'blob_two',
          patch: addTitle.replace('Title', 'Other title'),
        },
      ],
      same: false,
    },
    {
      name: 'a second hunk was added',
      approved: [{ path: headerFile, status: 'modified', blob: 'blob_one', patch: addTitle }],
      head: [
        {
          path: headerFile,
          status: 'modified',
          blob: 'blob_two',
          patch: `${addTitle}\n@@ -30,2 +31,3 @@\n   <footer>\n+    <p>More</p>`,
        },
      ],
      same: false,
    },
    {
      name: 'a code file was added',
      approved: [{ path: headerFile, status: 'modified', blob: 'blob_one', patch: addTitle }],
      head: [
        { path: headerFile, status: 'modified', blob: 'blob_one', patch: addTitle },
        { path: 'apps/web/src/extra.ts' as RepoPath, status: 'added', blob: 'extra', patch: '+x' },
      ],
      same: false,
    },
    {
      name: 'a file that is not a picture was added among the goldens',
      approved: [],
      head: [{ path: notAGolden, status: 'added', blob: 'sneaky', patch: '+run()' }],
      same: false,
    },
    {
      name: 'a file without a patch changed its blob',
      approved: [
        { path: 'apps/web/public/icon.svg' as RepoPath, status: 'added', blob: 'icon_one' },
      ],
      head: [{ path: 'apps/web/public/icon.svg' as RepoPath, status: 'added', blob: 'icon_two' }],
      same: false,
    },
    {
      name: 'a file lost its patch',
      approved: [{ path: headerFile, status: 'modified', blob: 'blob_one', patch: addTitle }],
      head: [{ path: headerFile, status: 'modified', blob: 'blob_one' }],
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
          patch: addTitle,
        },
      ],
      head: [
        {
          path: headerFile,
          previousPath: 'apps/web/src/play/top_bar.tsx' as RepoPath,
          status: 'renamed',
          blob: 'blob_one',
          patch: addTitle,
        },
      ],
      same: false,
    },
  ])('$name: $same', ({ approved, head, same }) => {
    expect(sameChangeOutsideGoldens(approved, head)).toBe(same);
  });
});
