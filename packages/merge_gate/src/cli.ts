/**
 * Command-line entry for the merge gate, run with plain `node` (type stripping) by
 * `.github/workflows/gate.yml` from the base branch, never from the PR's own code. Reads what the
 * workflow fetched from the REST API and prints the outcome as one JSON line,
 * `{"kind":"pass","reason":"…"}`, which the workflow turns into the `gate` commit status.
 *
 *   node cli.ts --head <sha> --branch <head ref> --author <login> --owner <login>
 *     --files <files.ndjson> --reviews <reviews.ndjson> --comments <comments.ndjson>
 *     [--approved-commit <sha> --approved-files <files.ndjson> --base-files <paths.txt>]
 *
 * The `.ndjson` files hold one record per line, oldest first: a `FileDiff` of the PR's diff
 * (`{"path","previousPath","status","blob","patch"}`), a `{"author","state","commit"}` review or
 * an `{"author","body"}` comment. `--approved-files` is the PR's diff at `--approved-commit`, the
 * older commit the owner's standing review approves, and `--base-files` lists one path per line
 * that the base changed since (`SinceApproval`); the workflow passes these three only then.
 */
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import {
  decideGate,
  type BranchName,
  type CommitSha,
  type GitHubLogin,
  type PullRequestComment,
  type PullRequestReview,
  type RepoPath,
} from './gate.ts';
import type { FileDiff } from './redraw.ts';

/**
 * The GitHub App that opens the sessions' PRs (`open-pr.yml`) and Release Please's (`release.yml`);
 * it may post verdicts too.
 */
const PR_BOT = 'arkham-claude[bot]' as GitHubLogin;

// An empty default lets the check below name all missing required options at once.
const stringOption = { type: 'string', default: '' } as const;
const sinceApprovalOptions = ['approved-commit', 'approved-files', 'base-files'];
const { values } = parseArgs({
  options: {
    head: stringOption,
    branch: stringOption,
    author: stringOption,
    owner: stringOption,
    files: stringOption,
    reviews: stringOption,
    comments: stringOption,
    'approved-commit': stringOption,
    'approved-files': stringOption,
    'base-files': stringOption,
  },
});
const missing = Object.entries(values).filter(
  ([name, value]) => value === '' && !sinceApprovalOptions.includes(name),
);
if (missing.length > 0) {
  console.error(`missing options: ${missing.map(([name]) => `--${name}`).join(', ')}`);
  process.exit(1);
}

function lines(path: string): string[] {
  return readFileSync(path, 'utf8')
    .split('\n')
    .filter((line) => line.trim() !== '');
}

// The workflow's jq filters build these records, so their shape is known here.
function fileDiffs(path: string): FileDiff[] {
  return lines(path).map((line) => JSON.parse(line) as FileDiff);
}

const files = fileDiffs(values.files);
const reviews = lines(values.reviews).map((line) => JSON.parse(line) as PullRequestReview);
const comments = lines(values.comments).map((line) => JSON.parse(line) as PullRequestComment);
const owner = values.owner as GitHubLogin;

const outcome = decideGate(
  {
    author: values.author as GitHubLogin,
    headBranch: values.branch as BranchName,
    headSha: values.head as CommitSha,
    changedFiles: files.map((file) => file.path),
    packageJsonPatch: files.find((file) => file.path === 'package.json')?.patch ?? '',
    reviews,
    comments,
    sinceApproval: sinceApprovalOptions.some((name) => values[name as keyof typeof values] === '')
      ? undefined
      : {
          approvedCommit: values['approved-commit'] as CommitSha,
          approvedFiles: fileDiffs(values['approved-files']),
          headFiles: files,
          baseFiles: lines(values['base-files']) as RepoPath[],
        },
  },
  { owner, verdictAuthors: [owner, PR_BOT], releaseAuthor: PR_BOT },
);
console.log(JSON.stringify(outcome));
