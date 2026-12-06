import type { Candidate } from './candidates.ts';

/** A source file as the duplicate finder reads it. */
export interface SourceFile {
  /** Repository-relative path. */
  readonly path: string;
  readonly text: string;
}

/** A line that says something, with its 1-based number in the file. */
interface CodeLine {
  readonly text: string;
  readonly line: number;
}

/** Where a run of `minLines` code lines starts: which file, and its index among the file's code lines. */
interface Spot {
  readonly file: number;
  readonly index: number;
}

/** One run of code lines that appears twice; `length` counts code lines. */
interface Repeat {
  readonly first: Spot;
  readonly second: Spot;
  readonly length: number;
}

/**
 * Blank lines, comments, imports and lines of only closing brackets repeat everywhere, so
 * they neither start nor count toward a duplicate; indentation is ignored, so a block moved
 * into a nested function still matches.
 */
function codeLines(text: string): CodeLine[] {
  return text.split('\n').flatMap((raw, i) => {
    const line = raw.trim();
    const trivial =
      line === '' ||
      /^(\/\/|\/\*|\*)/.test(line) ||
      /^import\b/.test(line) ||
      /^\} from /.test(line) ||
      /^[\])};,]+$/.test(line);
    return trivial ? [] : [{ text: line, line: i + 1 }];
  });
}

/**
 * Finds runs of at least `minLines` code lines that appear in two places (in two files, or
 * twice in one file without overlapping) and reports each run once, at its first place. A
 * run repeated in many places is matched against its first appearance only, so boilerplate
 * shared by ten files gives nine candidates on the first file, not forty-five pairs.
 */
export function findDuplicates(files: readonly SourceFile[], minLines: number): Candidate[] {
  const lines = files.map((file) => codeLines(file.text));
  return mergeRuns(matchingWindows(lines, minLines)).map(({ first, second, length }) => {
    const firstFile = files[first.file]!;
    const secondFile = files[second.file]!;
    const secondLine = lines[second.file]![second.index]!.line;
    return {
      kind: 'duplicate',
      file: firstFile.path,
      line: lines[first.file]![first.index]!.line,
      measure: length,
      limit: minLines,
      detail: `${length} code lines repeat at ${secondFile.path}:${secondLine}`,
    };
  });
}

/** Every pair of places where the same `size` code lines start, the earlier place first. */
function matchingWindows(lines: readonly CodeLine[][], size: number): Repeat[] {
  const firstSeen = new Map<string, Spot>();
  const repeats: Repeat[] = [];
  lines.forEach((fileLines, file) => {
    for (let index = 0; index + size <= fileLines.length; index++) {
      const key = fileLines
        .slice(index, index + size)
        .map((line) => line.text)
        .join('\n');
      const first = firstSeen.get(key);
      if (!first) firstSeen.set(key, { file, index });
      else if (first.file !== file || index - first.index >= size)
        repeats.push({ first, second: { file, index }, length: size });
    }
  });
  return repeats;
}

/** Joins windows that continue each other on both sides into one longer run. */
function mergeRuns(windows: readonly Repeat[]): Repeat[] {
  const runs: Repeat[] = [];
  for (const window of windows) {
    const previous = runs.at(-1);
    const continues =
      previous !== undefined &&
      previous.first.file === window.first.file &&
      previous.second.file === window.second.file &&
      window.first.index === previous.first.index + previous.length - window.length + 1 &&
      window.second.index === previous.second.index + previous.length - window.length + 1;
    if (continues) runs[runs.length - 1] = { ...previous, length: previous.length + 1 };
    else runs.push(window);
  }
  return runs;
}
