import { describe, expect, it } from 'vitest';
import { addedLines, parseDiff } from './diff.ts';

const CHANGED_FILE_DIFF = [
  'diff --git a/src/catalog.ts b/src/catalog.ts',
  'index 1111111..2222222 100644',
  '--- a/src/catalog.ts',
  '+++ b/src/catalog.ts',
  '@@ -1,3 +1,4 @@',
  ' import { load } from "./load";',
  '-const cached = () => load();',
  '+const cached = async () => {',
  '+  return load();',
  '+};',
  ' export { cached };',
].join('\n');

const NEW_FILE_DIFF = [
  'diff --git a/src/groups.ts b/src/groups.ts',
  'new file mode 100644',
  'index 0000000..3333333',
  '--- /dev/null',
  '+++ b/src/groups.ts',
  '@@ -0,0 +1,2 @@',
  "+export type Group = 'theirs' | 'basic';",
  '+export const groups = [];',
].join('\n');

describe('parseDiff', () => {
  it('reads each file by its head path, with its counts and lines', () => {
    const files = parseDiff(`${CHANGED_FILE_DIFF}\n${NEW_FILE_DIFF}`);

    expect(files.get('src/catalog.ts')).toEqual({
      newFile: false,
      added: 3,
      removed: 1,
      lines: [
        { kind: 'context', head: 1, text: 'import { load } from "./load";' },
        { kind: 'removed', base: 2, text: 'const cached = () => load();' },
        { kind: 'added', head: 2, text: 'const cached = async () => {' },
        { kind: 'added', head: 3, text: '  return load();' },
        { kind: 'added', head: 4, text: '};' },
        { kind: 'context', head: 5, text: 'export { cached };' },
      ],
    });
    expect(files.get('src/groups.ts')).toMatchObject({ newFile: true, added: 2, removed: 0 });
  });
});

describe('addedLines', () => {
  it('lists the head lines each file gained, without context or removed lines', () => {
    const added = addedLines(parseDiff(`${CHANGED_FILE_DIFF}\n${NEW_FILE_DIFF}`));

    expect(Object.fromEntries(added)).toEqual({
      'src/catalog.ts': [2, 3, 4],
      'src/groups.ts': [1, 2],
    });
  });
});
