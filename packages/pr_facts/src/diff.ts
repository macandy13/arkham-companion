/**
 * The one reading of a unified diff for the PR tooling: the review tour cuts its stops from it,
 * the review digest takes its added lines for diff coverage. Plain node runs these tools without
 * an install, so they import this file by its path.
 */

/** One file of a unified diff, by {@link parseDiff}. */
export interface FileDiff {
  /** The PR adds the file, so every line is new and none is worth marking as added. */
  readonly newFile: boolean;
  readonly added: number;
  readonly removed: number;
  /** Every line the diff shows, in order; with full context (`-U1000000`) the whole head file. */
  readonly lines: readonly DiffLine[];
}

/** A line of a hunk: context and added lines carry their head line number, removed lines their base one. */
type DiffLine =
  | { readonly kind: 'context' | 'added'; readonly head: number; readonly text: string }
  | { readonly kind: 'removed'; readonly base: number; readonly text: string };

const NEW_SIDE = /^\+\+\+ (?:b\/(.+)|\/dev\/null)$/;
const HUNK = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@/;

/**
 * Parses `git diff` output into its files by head path; a deleted file has no head path and is
 * left out, since a stop can only point at head lines.
 */
export function parseDiff(diff: string): ReadonlyMap<string, FileDiff> {
  const files = new Map<
    string,
    { newFile: boolean; added: number; removed: number; lines: DiffLine[] }
  >();
  let file: { newFile: boolean; added: number; removed: number; lines: DiffLine[] } | undefined;
  let newFile = false;
  let inHeader = false;
  let base = 0;
  let head = 0;
  for (const line of diff.split('\n')) {
    if (line.startsWith('diff --git ')) {
      [file, newFile, inHeader] = [undefined, false, true];
      continue;
    }
    if (inHeader) {
      if (line.startsWith('new file mode')) newFile = true;
      const path = NEW_SIDE.exec(line);
      if (path?.[1] !== undefined) {
        file = { newFile, added: 0, removed: 0, lines: [] };
        files.set(path[1], file);
      }
    }
    const hunk = HUNK.exec(line);
    if (hunk) {
      [inHeader, base, head] = [false, Number(hunk[1]), Number(hunk[2])];
      continue;
    }
    if (inHeader || file === undefined) continue;
    const text = line.slice(1);
    if (line.startsWith('+')) {
      file.lines.push({ kind: 'added', head: head++, text });
      file.added++;
    } else if (line.startsWith('-')) {
      file.lines.push({ kind: 'removed', base: base++, text });
      file.removed++;
    } else if (line.startsWith(' ')) {
      file.lines.push({ kind: 'context', head: head++, text });
      base++;
    }
  }
  return files;
}

/**
 * The head line numbers each file gained or changed, keyed by head path; removed lines are left
 * out, since nothing can cover a line that no longer exists.
 */
export function addedLines(files: ReadonlyMap<string, FileDiff>): Map<string, number[]> {
  return new Map(
    [...files].map(([path, file]) => [
      path,
      file.lines.flatMap((line) => (line.kind === 'added' ? [line.head] : [])),
    ]),
  );
}
