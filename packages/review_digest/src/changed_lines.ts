// A path, not a package: pr-quality.yml runs the CLI with plain node, without an install.
import { addedLines, parseDiff } from '../../pr_facts/src/diff.ts';

/**
 * Line numbers each file gained or changed in a PR, keyed by repo-relative path. Built
 * from `git diff --unified=0` by {@link parseChangedLines}; deleted lines are not part of
 * it, since nothing can cover a line that no longer exists.
 */
export type ChangedLines = ReadonlyMap<string, readonly number[]>;

/** Parses a `git diff --unified=0` into the new-side line numbers of every changed file. */
export function parseChangedLines(diff: string): ChangedLines {
  return addedLines(parseDiff(diff));
}
