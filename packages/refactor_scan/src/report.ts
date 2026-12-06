import type { Candidate, CandidateKind } from './candidates.ts';

/**
 * A finding the refactoring bot looked at and left as it is, with the reason (an exhaustive
 * `switch` over a big union is long but plain). Matched by file, kind and function name, or
 * by file and kind for a finding without a name, so it keeps matching after lines move.
 * Listed in `accepted.ts`, where adding one is a reviewable change.
 */
export interface AcceptedFinding {
  readonly file: string;
  readonly kind: CandidateKind;
  readonly name?: string;
  readonly reason: string;
}

/**
 * All findings of one file. `score` sums how far each finding goes past its limit; `changes`
 * counts the commits that touched the file lately; `hotspot` is their product, which ranks
 * the files: complex code that keeps changing costs every thread that touches it, while
 * complex code nobody touches costs little.
 */
export interface FileCandidates {
  readonly file: string;
  readonly score: number;
  readonly changes: number;
  readonly hotspot: number;
  readonly findings: readonly Candidate[];
}

/** What {@link rankFiles} weighs the findings with. */
export interface RankingInputs {
  readonly accepted: readonly AcceptedFinding[];
  /** Commits per repository-relative path in the churn window, from {@link countChanges}. */
  readonly changes: ReadonlyMap<string, number>;
}

function isAccepted(finding: Candidate, accepted: readonly AcceptedFinding[]): boolean {
  return accepted.some(
    (entry) =>
      entry.file === finding.file && entry.kind === finding.kind && entry.name === finding.name,
  );
}

/**
 * Groups the findings by file, drops the accepted ones and ranks the files by hotspot, then
 * by score: the bot refactors a file at a time, and a file it keeps seeing in PRs gains most.
 */
export function rankFiles(findings: readonly Candidate[], inputs: RankingInputs): FileCandidates[] {
  const byFile = new Map<string, Candidate[]>();
  for (const finding of findings) {
    if (isAccepted(finding, inputs.accepted)) continue;
    byFile.set(finding.file, [...(byFile.get(finding.file) ?? []), finding]);
  }
  return [...byFile]
    .map(([file, fileFindings]) => {
      const score = fileFindings.reduce((sum, finding) => sum + finding.measure / finding.limit, 0);
      const changes = inputs.changes.get(file) ?? 0;
      return {
        file,
        score,
        changes,
        hotspot: score * changes,
        findings: [...fileFindings].sort((a, b) => a.line - b.line),
      };
    })
    .sort((a, b) => b.hotspot - a.hotspot || b.score - a.score || a.file.localeCompare(b.file));
}

/**
 * Counts how many commits touched each file, from `git log --format= --name-only` (one path
 * per line, blank lines between commits). Main is squash-merged, so this is close to the
 * number of PRs that changed the file.
 */
export function countChanges(gitLog: string): Map<string, number> {
  const changes = new Map<string, number>();
  for (const path of gitLog.split('\n')) {
    if (path.trim() === '') continue;
    changes.set(path, (changes.get(path) ?? 0) + 1);
  }
  return changes;
}

/** What the report needs besides the ranking. */
export interface ReportContext {
  /** The commit scanned. */
  readonly commit: string;
  /** Links files at the scanned commit, `https://github.com/<owner>/<repo>/blob/<commit>`. */
  readonly blobUrl: string;
  /** How far back `changes` counts commits. */
  readonly churnDays: number;
  /** How many files the report lists; the rest are counted. */
  readonly limit: number;
}

/**
 * Renders the ranking as the Markdown body of the `refactor-scan` issue, which the weekly
 * scan rewrites: a table of the worst files with their findings, each linked to its line.
 */
export function renderReport(files: readonly FileCandidates[], context: ReportContext): string {
  const findingCount = files.reduce((sum, file) => sum + file.findings.length, 0);
  const shown = files.slice(0, context.limit);
  const rows = shown.map((file, i) => {
    const findings = file.findings
      .map(
        (finding) =>
          `[L${finding.line}](${context.blobUrl}/${file.file}#L${finding.line}) ${finding.detail}`,
      )
      .join('<br>');
    return `| ${i + 1} | \`${file.file}\` | ${file.hotspot.toFixed(1)} | ${file.score.toFixed(1)} | ${file.changes} | ${findings} |`;
  });
  const rest = files.length - shown.length;
  return [
    '## Refactor candidates',
    '',
    `Scanned \`${context.commit.slice(0, 7)}\`: ${findingCount} findings in ${files.length} files. ` +
      'Hotspot = score (how far the findings go past their limits) × changes (commits that touched the file). ' +
      'The weekly refactoring bot (`.claude/skills/refactoring-bot/SKILL.md`) uses this as one of its inputs. ' +
      'Limits and accepted findings: `packages/refactor_scan/src/`.',
    '',
    `| # | File | Hotspot | Score | Changes (${context.churnDays} days) | Findings |`,
    '| - | ---- | ------- | ----- | ------- | -------- |',
    ...rows,
    ...(rest > 0 ? ['', `${rest} more files below these.`] : []),
    '',
  ].join('\n');
}
