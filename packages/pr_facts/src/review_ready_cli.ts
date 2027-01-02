/**
 * Tells `request-review.yml` whether a PR is ready for the owner's review ({@link reviewReadiness}).
 * It reads the API's answers as the workflow saved them and prints `ready`, or what the PR still
 * waits for, one line each; the exit code is 0 when ready and 3 when not, so a crash (1) can't
 * pass for either.
 *
 *   node review_ready_cli.ts --pr pr.json --checks check_runs.json --status status.json
 *
 * `pr.json` is `GET /pulls/{n}`, `check_runs.json` `GET /commits/{head}/check-runs?per_page=100`,
 * `status.json` `GET /commits/{head}/status`.
 */
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { reviewReadiness, type CheckRunFacts, type CommitStatusFacts } from './review_ready.ts';

const { values } = parseArgs({
  options: {
    pr: { type: 'string' },
    checks: { type: 'string' },
    status: { type: 'string' },
  },
});
if (values.pr === undefined || values.checks === undefined || values.status === undefined) {
  console.error('usage: review_ready_cli.ts --pr <file> --checks <file> --status <file>');
  process.exit(1);
}

const readJson = (path: string): unknown => JSON.parse(readFileSync(path, 'utf8'));
const pr = readJson(values.pr) as { labels: { name: string }[] };
const checks = readJson(values.checks) as { check_runs: CheckRunFacts[] };
const status = readJson(values.status) as { statuses: CommitStatusFacts[] };

const readiness = reviewReadiness({
  checkRuns: checks.check_runs,
  statuses: status.statuses,
  labels: pr.labels.map((label) => label.name),
});
if (readiness.ready) {
  console.log('ready');
} else {
  console.log(readiness.waitingFor.join('\n'));
  process.exit(3);
}
