/**
 * What the weekly refactor scan looks for, and how ESLint's findings become candidates.
 * The scan runs report-only (`cli.ts`): none of these rules is part of `pnpm lint`, so a
 * candidate never fails CI; it only ranks the code the refactoring bot looks at first.
 */

/** Kinds of finding the scan reports; each but `duplicate` comes from one ESLint rule in {@link SCAN_RULES}. */
export type CandidateKind =
  'complexity' | 'long_function' | 'long_file' | 'deep_nesting' | 'many_params' | 'duplicate';

/**
 * One place in the code that crosses a limit. `measure / limit` is how far past the limit it
 * goes, which ranks it (`report.ts`); `name` is the function or method it is about when the
 * finding names one, so an accepted finding keeps matching after its lines move.
 */
export interface Candidate {
  readonly kind: CandidateKind;
  /** Repository-relative path. */
  readonly file: string;
  readonly line: number;
  readonly measure: number;
  readonly limit: number;
  readonly name?: string;
  /** One readable sentence, such as ESLint's message or where a duplicate repeats. */
  readonly detail: string;
}

/**
 * The limits, as ESLint rule options. Loose enough that a finding is worth a look: the
 * coding guidelines' ~30 lines per function is a hint for the author, 80 is where the bot
 * steps in.
 */
export const SCAN_RULES = {
  complexity: ['warn', { max: 15, variant: 'modified' }],
  'max-lines-per-function': ['warn', { max: 80, skipBlankLines: true, skipComments: true }],
  'max-lines': ['warn', { max: 500, skipBlankLines: true, skipComments: true }],
  'max-depth': ['warn', 4],
  'max-params': ['warn', 5],
} as const;

type ScanRule = keyof typeof SCAN_RULES;

const KIND_OF_RULE: Readonly<Record<ScanRule, CandidateKind>> = {
  complexity: 'complexity',
  'max-lines-per-function': 'long_function',
  'max-lines': 'long_file',
  'max-depth': 'deep_nesting',
  'max-params': 'many_params',
};

/** The part of ESLint's JSON result the scan reads (`ESLint.LintResult`). */
export interface LintResult {
  readonly filePath: string;
  readonly messages: readonly {
    readonly ruleId: string | null;
    readonly message: string;
    readonly line: number;
  }[];
}

function isScanRule(ruleId: string | null): ruleId is ScanRule {
  return ruleId !== null && ruleId in KIND_OF_RULE;
}

/**
 * Turns ESLint's results into candidates, with paths relative to `root`. The measure and the
 * limit are read from the message ("has a complexity of 23. Maximum allowed is 15."), since
 * ESLint's JSON carries no numbers of its own; other rules' messages are left out.
 */
export function candidatesFromLint(results: readonly LintResult[], root: string): Candidate[] {
  return results.flatMap((result) =>
    result.messages.flatMap((message) => {
      if (!isScanRule(message.ruleId)) return [];
      const measure = /complexity of (\d+)|\((\d+)\)/.exec(message.message);
      const limit = /Maximum allowed is (\d+)/.exec(message.message);
      if (!measure || !limit) return [];
      const name = /'([^']+)'/.exec(message.message)?.[1];
      return [
        {
          kind: KIND_OF_RULE[message.ruleId],
          file: relativeTo(root, result.filePath),
          line: message.line,
          measure: Number(measure[1] ?? measure[2]),
          limit: Number(limit[1]),
          ...(name === undefined ? {} : { name }),
          detail: message.message.replace(/\s*Maximum allowed is \d+\.?$/, ''),
        },
      ];
    }),
  );
}

function relativeTo(root: string, path: string): string {
  const prefix = root.endsWith('/') ? root : `${root}/`;
  return path.startsWith(prefix) ? path.slice(prefix.length) : path;
}
