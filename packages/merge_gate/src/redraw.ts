/**
 * Whether a PR still makes the change the owner approved, apart from its screenshot goldens. The
 * merge gate carries the owner's approval of an earlier commit over to the head when it does
 * (`decideGate`), so merging the base branch in and the bot's redraw of the goldens that follows
 * it (`update-screenshots.yml`) don't send an approved PR back to the owner
 * (`docs/automation.md`, "Merge gate").
 *
 * Goldens may differ freely: once every other file makes the approved change, the goldens can only
 * be the approved code drawn on top of the newer base, and the required E2E check fails any golden
 * that isn't what that code draws.
 */
import type { RepoPath } from './gate.ts';

/** Where the E2E screenshot goldens live; only `.png` files there count as goldens. */
export const GOLDENS_DIR = 'apps/web/e2e/__screenshots__/';

/** A file's status in a diff, as GitHub's files and compare APIs give it. */
type FileStatus = 'added' | 'removed' | 'modified' | 'renamed' | 'copied' | 'changed' | 'unchanged';

/**
 * One file of a PR's diff against its base, as `GET /pulls/{n}/files` (the head) and
 * `GET /compare/{base}...{commit}` (an earlier commit) list it.
 */
export interface FileDiff {
  readonly path: RepoPath;
  /** The old path of a renamed file. */
  readonly previousPath?: RepoPath;
  readonly status: FileStatus;
  /** The file's blob hash at the compared commit. */
  readonly blob: string;
  /** The unified diff; GitHub leaves it out for binary files and diffs too large to show. */
  readonly patch?: string;
}

/**
 * Whether `head` makes the same change as `approved` in every file but the goldens. Both diffs are
 * taken against the PR's current base, so a base merged in since doesn't count as a change.
 *
 * A file's change is its added and removed lines, hunk by hunk: the base may shift the lines
 * around them or edit their context lines, which says nothing about what the PR itself does. A
 * file without a patch must be the very same blob.
 */
export function sameChangeOutsideGoldens(
  approved: readonly FileDiff[],
  head: readonly FileDiff[],
): boolean {
  const before = changeKeys(approved);
  const after = changeKeys(head);
  return before.length === after.length && before.every((key, i) => key === after[i]);
}

function isGolden(path: RepoPath): boolean {
  return path.startsWith(GOLDENS_DIR) && path.endsWith('.png');
}

function changeKeys(files: readonly FileDiff[]): string[] {
  return files
    .filter((file) => !isGolden(file.path))
    .map((file) => {
      const change = file.patch === undefined ? `blob ${file.blob}` : changedLines(file.patch);
      return `${file.status} ${file.previousPath ?? ''} ${file.path}\n${change}`;
    })
    .sort();
}

// A hunk header carries line numbers that any base change above it shifts, so only its start
// is kept, to keep hunks apart; context lines (starting with a space) are left out.
function changedLines(patch: string): string {
  return patch
    .split('\n')
    .filter((line) => line.startsWith('@@') || line.startsWith('+') || line.startsWith('-'))
    .map((line) => (line.startsWith('@@') ? '@@' : line))
    .join('\n');
}
