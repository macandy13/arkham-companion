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

/** All findings of one file, ranked by `score`: the sum of how far each goes past its limit. */
export interface FileCandidates {
  readonly file: string;
  readonly score: number;
  readonly findings: readonly Candidate[];
}

function isAccepted(finding: Candidate, accepted: readonly AcceptedFinding[]): boolean {
  return accepted.some(
    (entry) =>
      entry.file === finding.file && entry.kind === finding.kind && entry.name === finding.name,
  );
}

/**
 * Groups the findings by file, drops the accepted ones and ranks the files, worst first:
 * the bot refactors a file at a time, and a file with several findings gains most from one PR.
 */
export function rankFiles(
  findings: readonly Candidate[],
  accepted: readonly AcceptedFinding[],
): FileCandidates[] {
  const byFile = new Map<string, Candidate[]>();
  for (const finding of findings) {
    if (isAccepted(finding, accepted)) continue;
    byFile.set(finding.file, [...(byFile.get(finding.file) ?? []), finding]);
  }
  return [...byFile]
    .map(([file, fileFindings]) => ({
      file,
      score: fileFindings.reduce((sum, finding) => sum + finding.measure / finding.limit, 0),
      findings: [...fileFindings].sort((a, b) => a.line - b.line),
    }))
    .sort((a, b) => b.score - a.score || a.file.localeCompare(b.file));
}

/** What the report needs besides the ranking. */
export interface ReportContext {
  /** The commit scanned. */
  readonly commit: string;
  /** Links files at the scanned commit, `https://github.com/<owner>/<repo>/blob/<commit>`. */
  readonly blobUrl: string;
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
    return `| ${i + 1} | \`${file.file}\` | ${file.score.toFixed(1)} | ${findings} |`;
  });
  const rest = files.length - shown.length;
  return [
    '## Refactor candidates',
    '',
    `Scanned \`${context.commit.slice(0, 7)}\`: ${findingCount} findings in ${files.length} files. ` +
      'The weekly refactoring bot (`.claude/skills/refactoring-bot/SKILL.md`) takes the highest file that no open PR touches. ' +
      'Limits and accepted findings: `packages/refactor_scan/src/`.',
    '',
    '| # | File | Score | Findings |',
    '| - | ---- | ----- | -------- |',
    ...rows,
    ...(rest > 0 ? ['', `${rest} more files below these.`] : []),
    '',
  ].join('\n');
}
