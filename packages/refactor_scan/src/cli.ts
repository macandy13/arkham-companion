/**
 * Command-line entry for the refactor scan, run with plain `node` (type stripping) by
 * `pnpm refactor:scan`, `.github/workflows/refactor-scan.yml` and the refactoring bot.
 * Lints the production sources with the report-only limits of `SCAN_RULES`, looks for
 * duplicated code, weighs each file by how often it changed and prints the ranked report's
 * Markdown (needs the git history, not a shallow clone):
 *
 *   node cli.ts [--commit <sha>] [--blob-url <url>] [--limit <files>]
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { ESLint, type Linter } from 'eslint';
import { ACCEPTED } from './accepted.ts';
import { SCAN_RULES, candidatesFromLint } from './candidates.ts';
import { findDuplicates } from './duplicates.ts';
import { countChanges, rankFiles, renderReport } from './report.ts';

/** Production code only: tests repeat setup by design, and their length is the tables'. */
const SOURCES = [
  'packages/*/src/**/*.ts',
  'apps/*/src/**/*.ts',
  'apps/*/src/**/*.tsx',
  'apps/*/scripts/**/*.ts',
];
/** Translation files are long lists by nature, and each language repeats the others' layout. */
const NOT_SOURCES = ['**/*.test.*', '**/*.test_support.*', '**/e2e/**', '**/i18n/**'];
/** Shorter runs are mostly parallel cases written out on purpose (one `case` per variant). */
const MIN_DUPLICATE_LINES = 10;
/** Long enough to see which files keep changing, short enough that finished work drops out. */
const CHURN_DAYS = 90;

const root = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
const { values } = parseArgs({
  options: {
    commit: { type: 'string', default: '' },
    'blob-url': { type: 'string', default: '' },
    limit: { type: 'string', default: '20' },
  },
});
const limit = Number(values.limit);
if (!Number.isInteger(limit) || limit < 1) {
  console.error(`--limit must be a positive whole number, not ${values.limit}`);
  process.exit(1);
}
const commit =
  values.commit ||
  execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();

const sourcePaths = execFileSync(
  'git',
  [
    'ls-files',
    '--',
    ...SOURCES.map((glob) => `:(glob)${glob}`),
    ...NOT_SOURCES.map((glob) => `:(glob,exclude)${glob}`),
  ],
  { cwd: root, encoding: 'utf8' },
)
  .split('\n')
  .filter((path) => path !== '');

const eslint = new ESLint({
  cwd: root,
  // The scan's limits are not lint errors; they only rank code for the bot.
  overrideConfig: { rules: SCAN_RULES as unknown as Linter.RulesRecord },
});
const lint = await eslint.lintFiles(sourcePaths);
const duplicates = findDuplicates(
  sourcePaths.map((path) => ({ path, text: readFileSync(`${root}/${path}`, 'utf8') })),
  MIN_DUPLICATE_LINES,
);

const changes = countChanges(
  execFileSync('git', ['log', `--since=${CHURN_DAYS}.days`, '--format=', '--name-only'], {
    cwd: root,
    encoding: 'utf8',
  }),
);

process.stdout.write(
  renderReport(
    rankFiles([...candidatesFromLint(lint, root), ...duplicates], { accepted: ACCEPTED, changes }),
    {
      commit,
      churnDays: CHURN_DAYS,
      blobUrl: values['blob-url'] || `${root}`,
      limit,
    },
  ),
);
