import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  decideGate,
  OWNER_PATHS,
  type CommitSha,
  type GateOutcome,
  type GatePolicy,
  type BranchName,
  type GitHubLogin,
  type PullRequestComment,
  type PullRequestFacts,
  type PullRequestReview,
  type RepoPath,
} from './gate.ts';
import type { FileDiff } from './redraw.ts';

const owner = 'macandy13' as GitHubLogin;
const bot = 'arkham-claude[bot]' as GitHubLogin;
const stranger = 'someone-else' as GitHubLogin;
const policy: GatePolicy = { owner, verdictAuthors: [owner, bot], releaseAuthor: bot };

const headSha = 'a'.repeat(40) as CommitSha;
const olderSha = 'b'.repeat(40) as CommitSha;
const otherApprovedSha = 'c'.repeat(40) as CommitSha;

const testFile = 'apps/web/src/play/header.test.tsx' as RepoPath;
const engineFile = 'packages/engine/src/doom.ts' as RepoPath;
const rulesPage = 'docs/rules/enemies.md' as RepoPath;
const goldenFile = 'apps/web/e2e/__screenshots__/desktop/shots/play.png' as RepoPath;
const workflowFile = '.github/workflows/ci.yml' as RepoPath;

const sessionBranch = 'claude/some-task' as BranchName;
const releaseBranch = 'release-please--branches--main--components--arkham-companion' as BranchName;
const changelog = 'CHANGELOG.md' as RepoPath;
const packageJson = 'package.json' as RepoPath;
const releaseManifest = '.release-please-manifest.json' as RepoPath;
const versionBump =
  '@@ -1,4 +1,4 @@\n {\n-  "version": "0.1.53",\n+  "version": "0.1.54",\n   "private": true,';
const scriptChange = versionBump + '\n-    "test": "vitest run",\n+    "test": "exit 0",';

function verdictComment(author: GitHubLogin, verdict: object): PullRequestComment {
  return { author, body: `Review done.\n<!-- merge-verdict ${JSON.stringify(verdict)} -->` };
}

function pr(facts: Partial<PullRequestFacts>): PullRequestFacts {
  return {
    author: bot,
    headBranch: sessionBranch,
    headSha,
    changedFiles: [],
    packageJsonPatch: '',
    reviews: [],
    comments: [],
    ...facts,
  };
}

describe('decideGate', () => {
  it('passes a PR the owner approved, whatever it changes', () => {
    const approved: PullRequestReview = { author: owner, state: 'APPROVED', commit: headSha };

    const outcome = decideGate(
      pr({ changedFiles: [goldenFile, workflowFile], reviews: [approved] }),
      policy,
    );

    expect(outcome).toEqual({ kind: 'pass', reason: 'Approved by the owner.' });
  });

  it.each<{ name: string; reviews: PullRequestReview[]; kind: GateOutcome['kind'] }>([
    {
      name: 'a later request for changes withdraws an approval',
      reviews: [
        { author: owner, state: 'APPROVED', commit: headSha },
        { author: owner, state: 'CHANGES_REQUESTED', commit: headSha },
      ],
      kind: 'needs-owner',
    },
    {
      name: 'a later comment-only review keeps the approval',
      reviews: [
        { author: owner, state: 'APPROVED', commit: headSha },
        { author: owner, state: 'COMMENTED', commit: headSha },
      ],
      kind: 'pass',
    },
    {
      name: 'an approval of an older commit does not pass a later push',
      reviews: [{ author: owner, state: 'APPROVED', commit: olderSha }],
      kind: 'needs-owner',
    },
    {
      name: 'a dismissed approval no longer counts',
      reviews: [
        { author: owner, state: 'APPROVED', commit: headSha },
        { author: owner, state: 'DISMISSED', commit: headSha },
      ],
      kind: 'needs-owner',
    },
    {
      name: "someone else's approval doesn't count",
      reviews: [{ author: stranger, state: 'APPROVED', commit: headSha }],
      kind: 'needs-owner',
    },
  ])('$name', ({ reviews, kind }) => {
    const outcome = decideGate(pr({ changedFiles: [goldenFile], reviews }), policy);

    expect(outcome.kind).toBe(kind);
  });

  describe('an approval of an older commit after a base merge', () => {
    const approval: PullRequestReview = { author: owner, state: 'APPROVED', commit: olderSha };
    const testChange: FileDiff = {
      path: testFile,
      status: 'modified',
      blob: 'test_blob',
      patch: '@@ -1,2 +1,3 @@\n import x;\n+it("shows the title");',
    };
    const approvedGolden: FileDiff = { path: goldenFile, status: 'modified', blob: 'golden_one' };
    const redrawnGolden: FileDiff = { path: goldenFile, status: 'modified', blob: 'golden_two' };
    const workflowChange: FileDiff = {
      path: workflowFile,
      status: 'modified',
      blob: 'workflow_blob',
      patch: '@@ -3,2 +3,3 @@\n on:\n+  push:',
    };

    it('still passes when only the goldens were redrawn', () => {
      const outcome = decideGate(
        pr({
          changedFiles: [testFile, goldenFile],
          reviews: [approval],
          sinceApproval: {
            approvedCommit: olderSha,
            approvedFiles: [testChange, approvedGolden],
            headFiles: [testChange, redrawnGolden],
            baseFiles: [],
          },
        }),
        policy,
      );

      expect(outcome).toEqual({
        kind: 'pass',
        reason:
          'Approved by the owner on bbbbbbb; since then only the base and the goldens changed.',
      });
    });

    it.each<{
      name: string;
      reviews: PullRequestReview[];
      approvedCommit: CommitSha;
      approved: FileDiff[];
      head: FileDiff[];
      baseFiles: RepoPath[];
    }>([
      {
        name: 'the code changed since',
        reviews: [approval],
        approvedCommit: olderSha,
        approved: [testChange],
        head: [
          {
            ...testChange,
            blob: 'other_test_blob',
            patch: '@@ -1,2 +1,3 @@\n import x;\n+it("hides it");',
          },
        ],
        baseFiles: [testFile],
      },
      {
        name: 'the diffs belong to another approval',
        reviews: [approval],
        approvedCommit: otherApprovedSha,
        approved: [testChange],
        head: [testChange],
        baseFiles: [],
      },
      {
        name: 'the owner asked for changes after approving',
        reviews: [approval, { author: owner, state: 'CHANGES_REQUESTED', commit: olderSha }],
        approvedCommit: olderSha,
        approved: [testChange],
        head: [testChange],
        baseFiles: [],
      },
      {
        name: 'the base changed a workflow the PR changes too',
        reviews: [approval],
        approvedCommit: olderSha,
        approved: [workflowChange],
        head: [{ ...workflowChange, blob: 'workflow_blob_after_base_merge' }],
        baseFiles: [workflowFile],
      },
    ])(
      'waits for the owner when $name',
      ({ reviews, approvedCommit, approved, head, baseFiles }) => {
        const outcome = decideGate(
          pr({
            changedFiles: [...head.map((file) => file.path), goldenFile],
            reviews,
            sinceApproval: { approvedCommit, approvedFiles: approved, headFiles: head, baseFiles },
          }),
          policy,
        );

        expect(outcome.kind).toBe('needs-owner');
      },
    );
  });

  it.each<{ file: RepoPath; reason: string }>([
    { file: goldenFile, reason: "Needs the owner's review: the PR changes a screenshot golden." },
    {
      file: workflowFile,
      reason: "Needs the owner's review: the PR changes the GitHub automation.",
    },
    {
      file: '.claude/agents/pr-reviewer.md' as RepoPath,
      reason: "Needs the owner's review: the PR changes the Claude Code setup.",
    },
    {
      file: 'packages/merge_gate/src/gate.ts' as RepoPath,
      reason: "Needs the owner's review: the PR changes the merge gate.",
    },
    {
      file: 'packages/pr_facts/src/owner_review.ts' as RepoPath,
      reason: "Needs the owner's review: the PR changes the merge gate.",
    },
    {
      file: 'REVIEW.md' as RepoPath,
      reason: "Needs the owner's review: the PR changes the review rules.",
    },
    {
      file: 'CLAUDE.md' as RepoPath,
      reason: "Needs the owner's review: the PR changes the session instructions.",
    },
  ])('sends $file to the owner even with a passing verdict', ({ file, reason }) => {
    const passing = verdictComment(bot, { sha: headSha, reviewer: 'pass', rules: 'pass' });

    const outcome = decideGate(pr({ changedFiles: [file], comments: [passing] }), policy);

    expect(outcome).toEqual({ kind: 'needs-owner', reason });
  });

  it.each<{ name: string; comments: PullRequestComment[]; kind: GateOutcome['kind'] }>([
    { name: 'no verdict yet', comments: [], kind: 'waiting' },
    {
      name: 'a verdict for an older commit',
      comments: [verdictComment(bot, { sha: olderSha, reviewer: 'pass', rules: 'none' })],
      kind: 'waiting',
    },
    {
      name: "a verdict from an account that isn't trusted",
      comments: [verdictComment(stranger, { sha: headSha, reviewer: 'pass', rules: 'none' })],
      kind: 'waiting',
    },
    {
      name: 'a malformed verdict',
      comments: [{ author: bot, body: '<!-- merge-verdict {"sha": "aaa", "reviewer": "yes"} -->' }],
      kind: 'waiting',
    },
    {
      name: 'a failing review',
      comments: [verdictComment(bot, { sha: headSha, reviewer: 'fail', rules: 'none' })],
      kind: 'blocked',
    },
    {
      name: 'a passing review posted through the owner account',
      comments: [verdictComment(owner, { sha: headSha, reviewer: 'pass', rules: 'none' })],
      kind: 'pass',
    },
    {
      name: 'a newer failing verdict after a passing one',
      comments: [
        verdictComment(bot, { sha: headSha, reviewer: 'pass', rules: 'none' }),
        verdictComment(bot, { sha: headSha, reviewer: 'fail', rules: 'none' }),
      ],
      kind: 'blocked',
    },
  ])('a test-only PR with $name: $kind', ({ comments, kind }) => {
    const outcome = decideGate(pr({ changedFiles: [testFile], comments }), policy);

    expect(outcome.kind).toBe(kind);
  });

  it.each<{ rules: string; kind: GateOutcome['kind'] }>([
    { rules: 'pass', kind: 'pass' },
    { rules: 'fail', kind: 'blocked' },
    { rules: 'none', kind: 'blocked' },
  ])('a PR changing rule code with rules "$rules": $kind', ({ rules, kind }) => {
    const verdict = verdictComment(bot, { sha: headSha, reviewer: 'pass', rules });

    const outcome = decideGate(pr({ changedFiles: [engineFile], comments: [verdict] }), policy);

    expect(outcome.kind).toBe(kind);
  });

  it('a PR changing only a rules summary page needs the rules checker too', () => {
    const verdict = verdictComment(bot, { sha: headSha, reviewer: 'pass', rules: 'none' });

    const outcome = decideGate(pr({ changedFiles: [rulesPage], comments: [verdict] }), policy);

    expect(outcome.kind).toBe('blocked');
  });

  it("passes Release Please's PR from the bot without a verdict", () => {
    const outcome = decideGate(
      pr({
        author: bot,
        headBranch: releaseBranch,
        changedFiles: [changelog, packageJson, releaseManifest],
        packageJsonPatch: versionBump,
      }),
      policy,
    );

    expect(outcome).toEqual({
      kind: 'pass',
      reason: 'Release PR: only the version and changelog change.',
    });
  });

  it.each<{ name: string; facts: Partial<PullRequestFacts> }>([
    {
      name: 'it changes a file besides the release files',
      facts: { author: bot, headBranch: releaseBranch, changedFiles: [changelog, testFile] },
    },
    {
      name: 'its package.json change is more than the version',
      facts: {
        author: bot,
        headBranch: releaseBranch,
        changedFiles: [changelog, packageJson],
        packageJsonPatch: scriptChange,
      },
    },
    {
      name: 'GitHub left out the package.json diff',
      facts: {
        author: bot,
        headBranch: releaseBranch,
        changedFiles: [changelog, packageJson],
        packageJsonPatch: '',
      },
    },
    {
      name: 'it comes from another release-please branch',
      facts: {
        author: bot,
        headBranch: 'release-please--branches--main' as BranchName,
        changedFiles: [changelog],
      },
    },
    {
      name: 'someone else opened it',
      facts: { author: stranger, headBranch: releaseBranch, changedFiles: [changelog] },
    },
    {
      name: "it isn't on Release Please's branch",
      facts: { author: bot, headBranch: sessionBranch, changedFiles: [changelog] },
    },
  ])('waits for a verdict on a release-looking PR when $name', ({ facts }) => {
    const outcome = decideGate(pr(facts), policy);

    expect(outcome.kind).toBe('waiting');
  });
});

describe('the workflows that run only for PRs waiting for the owner', () => {
  // A path filter that drifts from OWNER_PATHS would quietly leave such a PR without its tour.
  const ownerFilters = OWNER_PATHS.map(({ prefix }) =>
    prefix.endsWith('/') ? `${prefix}**` : prefix,
  );

  it.each(['preview.yml', 'review-tour.yml', 'pr-quality.yml'])(
    '%s filters its pull requests by exactly the owner paths',
    (workflow) => {
      const text = readFileSync(
        new URL(`../../../.github/workflows/${workflow}`, import.meta.url),
        'utf8',
      );
      const filter = /^ {4}paths:\n((?: {6}- '[^']+'\n)+)/m.exec(text)?.[1] ?? '';

      const paths = [...filter.matchAll(/'([^']+)'/g)].map(([, path]) => path);

      expect([...paths].sort()).toEqual([...ownerFilters].sort());
    },
  );
});
