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
import type { CommitSha, RepoPath } from './gate.ts';

/** Where the E2E screenshot goldens live; only `.png` files there count as goldens. */
export const GOLDENS_DIR = 'apps/web/e2e/__screenshots__/';

/** A file's status in a diff, as GitHub's files and compare APIs give it. */
type FileStatus = 'added' | 'removed' | 'modified' | 'renamed' | 'copied' | 'changed' | 'unchanged';

/**
 * One file of a PR's diff against its merge base with the base branch, as `GET /pulls/{n}/files`
 * (the head) and `GET /compare/{base}...{commit}` (an earlier commit) list it.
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
 * What `gate.yml` reads while the owner's standing review approves an older commit than the head:
 * the PR's diff at that commit and at the head, each against its own merge base with the base
 * branch, and what the base changed between those two merge bases.
 */
export interface SinceApproval {
  /** The commit the owner approved; the diffs count only while it is their standing approval. */
  readonly approvedCommit: CommitSha;
  readonly approvedFiles: readonly FileDiff[];
  readonly headFiles: readonly FileDiff[];
  /** The files the base branch changed from the approved commit's merge base to the head's. */
  readonly baseFiles: readonly RepoPath[];
}

/**
 * Whether the head makes the same change as the approved commit in every file but the goldens.
 *
 * A file the base didn't change in between must end up as the very same blob, since it starts from
 * the same content. In a file the base did change, the base may shift the PR's hunks and rewrite
 * their context lines, so there each hunk must keep its added and removed lines in the same places
 * among its context lines, whatever those now say. `strict` names files that must be the same blob
 * even then, as the owner must see any change to them again.
 */
export function sameChangeOutsideGoldens(
  since: SinceApproval,
  strict: (path: RepoPath) => boolean,
): boolean {
  const looseFiles = new Set(since.baseFiles.filter((path) => !strict(path)));
  const before = changeKeys(since.approvedFiles, looseFiles);
  const after = changeKeys(since.headFiles, looseFiles);
  return before.length === after.length && before.every((key, i) => key === after[i]);
}

function isGolden(path: RepoPath): boolean {
  return path.startsWith(GOLDENS_DIR) && path.endsWith('.png');
}

function changeKeys(files: readonly FileDiff[], looseFiles: ReadonlySet<RepoPath>): string[] {
  return files
    .filter((file) => !isGolden(file.path))
    .map((file) => {
      const change =
        looseFiles.has(file.path) && file.patch !== undefined
          ? changeShape(file.patch)
          : `blob ${file.blob}`;
      return `${file.status} ${file.previousPath ?? ''} ${file.path}\n${change}`;
    })
    .sort();
}

// A hunk header carries line numbers that a base change above it shifts, so only its start is
// kept, to keep hunks apart. A context line keeps its place but not its text, which the base may
// have rewritten; so a line the PR moves past its context still counts as a change.
function changeShape(patch: string): string {
  return patch
    .split('\n')
    .map((line) => {
      if (line.startsWith('@@')) return '@@';
      if (line.startsWith('+') || line.startsWith('-')) return line;
      return ' ';
    })
    .join('\n');
}
