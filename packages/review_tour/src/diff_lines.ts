// A path, not a package: review-tour.yml runs the CLI with plain node, without an install.
import type { FileDiff } from '../../pr_facts/src/diff.ts';
import type { CodeRef } from './tour.ts';

/** A line the page shows at a stop, by {@link cutStopLines}; a gap stands for skipped lines. */
export type TourLine =
  | {
      readonly kind: 'context' | 'added';
      readonly number: number;
      readonly text: string;
      readonly highlighted: boolean;
    }
  | {
      readonly kind: 'removed';
      readonly number: number;
      readonly text: string;
      readonly highlighted: false;
    }
  | { readonly kind: 'gap'; readonly text: string };

/**
 * The lines a stop shows of one file: each range's head lines, with the removed lines the diff
 * puts right before a head line in the range, and a gap between ranges. `headLines` is the file
 * at the head commit, for a file the diff doesn't show (unchanged, or lines outside its hunks).
 */
export function cutStopLines(
  ref: CodeRef,
  diff: FileDiff | undefined,
  headLines: readonly string[],
): TourLine[] {
  const changes = changesByHeadLine(diff);
  return ref.ranges.flatMap((range, index) => {
    const gap: TourLine[] =
      index > 0 || range.label ? [{ kind: 'gap', text: range.label ?? '' }] : [];
    const lines = lineNumbers(range.from, range.to).flatMap((number): TourLine[] => {
      const text = headLines[number - 1];
      if (text === undefined) {
        throw new Error(
          `${ref.file} has ${headLines.length} lines at the head commit; line ${number} doesn't exist`,
        );
      }
      const change = changes.get(number);
      return [
        ...(change?.removedBefore ?? []),
        {
          kind: change?.added ? 'added' : 'context',
          number,
          text,
          highlighted: ref.highlight.includes(number),
        },
        ...(change?.removedAfter ?? []),
      ];
    });
    return [...gap, ...lines];
  });
}

interface HeadLineChange {
  readonly added: boolean;
  readonly removedBefore: readonly TourLine[];
  /** Lines removed at the end of the file, which no head line follows. */
  readonly removedAfter?: readonly TourLine[];
}

function changesByHeadLine(diff: FileDiff | undefined): ReadonlyMap<number, HeadLineChange> {
  const changes = new Map<number, HeadLineChange>();
  let removed: TourLine[] = [];
  let last: number | undefined;
  for (const line of diff?.lines ?? []) {
    if (line.kind === 'removed') {
      removed.push({ kind: 'removed', number: line.base, text: line.text, highlighted: false });
      continue;
    }
    changes.set(line.head, { added: line.kind === 'added', removedBefore: removed });
    [removed, last] = [[], line.head];
  }
  const lastChange = last === undefined ? undefined : changes.get(last);
  if (last !== undefined && lastChange && removed.length > 0) {
    changes.set(last, { ...lastChange, removedAfter: removed });
  }
  return changes;
}

function lineNumbers(from: number, to: number): number[] {
  return Array.from({ length: to - from + 1 }, (_, offset) => from + offset);
}
