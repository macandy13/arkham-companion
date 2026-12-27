/**
 * The merge gate: decides whether a PR may merge without the owner's review. `gate.yml` runs
 * it on every push, review and comment and posts the outcome as the `gate` commit status, which
 * the `main` ruleset requires (milestone MA, `docs/automation.md`, "Merge gate").
 *
 * The owner reviews only what they can judge without reading code: a change to how the app looks
 * or behaves on screen, which always comes with a changed screenshot golden (coding guidelines
 * §3), and changes to the automation itself. Everything else passes on the session's verdict,
 * with the rules checker standing in for the owner on rule code.
 */
// A path, not a package: gate.yml runs the CLI with plain node, without an install.
import { latestOwnerReview, type ReviewState } from '../../pr_facts/src/owner_review.ts';
import { GOLDENS_DIR, sameChangeOutsideGoldens, type SinceApproval } from './redraw.ts';
import { parseVerdict, type MergeVerdict } from './verdict.ts';

type Brand<T, B extends string> = T & { readonly __brand: B };

/** A full 40-character git commit hash. */
export type CommitSha = Brand<string, 'CommitSha'>;

/** A GitHub account name, as the REST API's `user.login` gives it (`arkham-claude[bot]`). */
export type GitHubLogin = Brand<string, 'GitHubLogin'>;

/** A repo-relative file path as GitHub lists a PR's changed files. */
export type RepoPath = Brand<string, 'RepoPath'>;

/** A branch name without `refs/heads/`, as the REST API's `head.ref` gives it. */
export type BranchName = Brand<string, 'BranchName'>;

/** What the gate knows about a PR, read from the REST API by `gate.yml`. */
export interface PullRequestFacts {
  /** Who opened the PR (`user.login`). */
  readonly author: GitHubLogin;
  readonly headBranch: BranchName;
  readonly headSha: CommitSha;
  readonly changedFiles: readonly RepoPath[];
  /** The diff of `package.json` as the files API's `patch` gives it; empty when it isn't changed. */
  readonly packageJsonPatch: string;
  /** Submitted reviews, oldest first, as `GET /pulls/{n}/reviews` lists them. */
  readonly reviews: readonly PullRequestReview[];
  /** Conversation comments, oldest first, as `GET /issues/{n}/comments` lists them. */
  readonly comments: readonly PullRequestComment[];
  /**
   * The PR's diffs at the commit the owner last approved and at the head. `gate.yml` reads them
   * only while the owner's standing review approves an older commit, so the gate can tell whether
   * that approval still covers the head (`sameChangeOutsideGoldens`).
   */
  readonly sinceApproval?: SinceApproval;
}

/** One submitted review. Only the owner's count; comment-only reviews never change the outcome. */
export interface PullRequestReview {
  readonly author: GitHubLogin;
  /**
   * The commit the review was given on. An approval passes that commit, and a later head only when
   * it brings nothing but the base and redrawn goldens (`SinceApproval`).
   */
  readonly commit: CommitSha;
  readonly state: ReviewState;
}

/** One conversation comment; the gate looks for a `merge-verdict` block in it. */
export interface PullRequestComment {
  readonly author: GitHubLogin;
  readonly body: string;
}

/** Who the gate trusts: the owner, and the accounts allowed to post a verdict. */
export interface GatePolicy {
  readonly owner: GitHubLogin;
  /**
   * Accounts whose comments may carry a verdict. Sessions comment through the owner's
   * credential, so the owner's account is one of them; anyone else's verdict is ignored.
   */
  readonly verdictAuthors: readonly GitHubLogin[];
  /** The account `release.yml` runs Release Please as; its release PRs need no review. */
  readonly releaseAuthor: GitHubLogin;
}

/**
 * The gate's decision. `needs-owner` and `waiting` keep the status pending (the PR can't merge
 * yet, nothing is wrong); `blocked` fails it, because the session has to fix something first.
 */
export type GateOutcome =
  | { readonly kind: 'pass'; readonly reason: string }
  | { readonly kind: 'needs-owner'; readonly reason: string }
  | { readonly kind: 'waiting'; readonly reason: string }
  | { readonly kind: 'blocked'; readonly reason: string };

/**
 * Changes the owner always sees: screenshot goldens, and everything that decides what this gate
 * lets through (the workflows, the gate's own code, the session setup and the review rules the
 * verdict stands for), so the gate can't be loosened without them. The `paths` of `preview.yml`,
 * `review-tour.yml` and `pr-quality.yml` list the same prefixes, so only these PRs get the review
 * aids (`gate.test.ts` holds them to this list).
 */
export const OWNER_PATHS: readonly { readonly prefix: string; readonly what: string }[] = [
  { prefix: GOLDENS_DIR, what: 'changes a screenshot golden' },
  { prefix: '.github/', what: 'changes the GitHub automation' },
  { prefix: 'packages/merge_gate/', what: 'changes the merge gate' },
  // The gate reads the owner's reviews through this file, so it is part of the gate too.
  { prefix: 'packages/pr_facts/src/owner_review.ts', what: 'changes the merge gate' },
  { prefix: '.claude/', what: 'changes the Claude Code setup' },
  { prefix: 'CLAUDE.md', what: 'changes the session instructions' },
  { prefix: 'REVIEW.md', what: 'changes the review rules' },
];

/** Code whose game rules the rules checker has to confirm before the PR passes without the owner. */
const RULES_PATHS: readonly string[] = [
  'packages/engine/src/',
  'packages/scenarios/src/',
  'packages/carddata/src/',
  'docs/rules/',
];

/**
 * The branch Release Please opens its release PR for `main` from: it ends in the component, the
 * `package-name` in `release-please-config.json`.
 */
const RELEASE_BRANCH = 'release-please--branches--main--components--arkham-companion';

/** What a release PR changes: the version number and the changelog, nothing that runs. */
const RELEASE_FILES: readonly string[] = [
  'CHANGELOG.md',
  'package.json',
  '.release-please-manifest.json',
];

/**
 * Decides the gate for a PR. The owner's approval of the head commit always passes it; their
 * latest review asking for changes always sends it back to them. An approval of an earlier commit
 * passes it too while the PR still makes the approved change outside its goldens, as after a base
 * merge and the redraw of the goldens it brings; otherwise a push after it is judged like any other. Release Please's PR passes when
 * it changes only the version and changelog. Otherwise, without the owner, a PR passes only when it changes
 * nothing the owner reviews, the newest trusted verdict is for the head commit, the reviewer
 * passed it, and, when rule code changed, the rules checker did too.
 */
export function decideGate(pr: PullRequestFacts, policy: GatePolicy): GateOutcome {
  const ownerReview = latestOwnerReview(pr.reviews, policy.owner);
  if (ownerReview?.state === 'APPROVED' && ownerReview.commit === pr.headSha) {
    return { kind: 'pass', reason: 'Approved by the owner.' };
  }
  if (ownerReview?.state === 'APPROVED' && approvalStillCovers(pr.sinceApproval, ownerReview)) {
    return {
      kind: 'pass',
      reason: `Approved by the owner on ${ownerReview.commit.slice(0, 7)}; since then only the base and the goldens changed.`,
    };
  }
  if (ownerReview?.state === 'CHANGES_REQUESTED') {
    return {
      kind: 'needs-owner',
      reason: 'The owner asked for changes; their approval is needed.',
    };
  }

  const ownerReasons = OWNER_PATHS.filter(({ prefix }) =>
    pr.changedFiles.some((file) => file.startsWith(prefix)),
  ).map(({ what }) => what);
  if (ownerReasons.length > 0) {
    return {
      kind: 'needs-owner',
      reason: `Needs the owner's review: the PR ${ownerReasons.join(' and ')}.`,
    };
  }

  if (isReleasePr(pr, policy)) {
    return { kind: 'pass', reason: 'Release PR: only the version and changelog change.' };
  }

  const verdict = latestVerdict(pr.comments, policy.verdictAuthors);
  const shortSha = pr.headSha.slice(0, 7);
  if (verdict?.sha !== pr.headSha) {
    return { kind: 'waiting', reason: `Waiting for the session's review verdict on ${shortSha}.` };
  }
  if (verdict.reviewer === 'fail') {
    return { kind: 'blocked', reason: `The reviewer found blocking issues on ${shortSha}.` };
  }
  const touchesRules = pr.changedFiles.some((file) =>
    RULES_PATHS.some((prefix) => file.startsWith(prefix)),
  );
  if (touchesRules && verdict.rules !== 'pass') {
    return {
      kind: 'blocked',
      reason: `The PR changes rule code and the rules checker didn't confirm it on ${shortSha}.`,
    };
  }
  return {
    kind: 'pass',
    reason: touchesRules
      ? `Reviewer and rules checker passed ${shortSha}.`
      : `Reviewer passed ${shortSha}.`,
  };
}

function approvalStillCovers(
  since: SinceApproval | undefined,
  approval: PullRequestReview,
): boolean {
  return (
    since?.approvedCommit === approval.commit &&
    // The gate's own files must stay exactly as approved, even where the base changed them too.
    sameChangeOutsideGoldens(since, (path) =>
      OWNER_PATHS.some(({ prefix }) => path.startsWith(prefix)),
    )
  );
}

// Releases are for the owner alone, so a release PR merges by itself (docs/automation.md,
// "Release Please"). It is trusted only from Release Please's account and branch, and only while
// it touches nothing but the release files and package.json's version line: a script or
// packageManager edit there would run in CI and on the owner's machine unreviewed.
function isReleasePr(pr: PullRequestFacts, policy: GatePolicy): boolean {
  return (
    pr.author === policy.releaseAuthor &&
    pr.headBranch === RELEASE_BRANCH &&
    pr.changedFiles.length > 0 &&
    pr.changedFiles.every((file) => RELEASE_FILES.includes(file)) &&
    (!pr.changedFiles.includes('package.json' as RepoPath) ||
      changesOnlyVersion(pr.packageJsonPatch))
  );
}

const VERSION_LINE = /^[+-]\s*"version": "[^"]*",?$/;

// A unified diff's changed lines start with + or -; context lines and @@ hunk headers don't.
// GitHub leaves the patch out of a diff too large to show, so no changed lines fails too.
function changesOnlyVersion(patch: string): boolean {
  const changed = patch.split('\n').filter((line) => line.startsWith('+') || line.startsWith('-'));
  return changed.length > 0 && changed.every((line) => VERSION_LINE.test(line));
}

function latestVerdict(
  comments: readonly PullRequestComment[],
  authors: readonly GitHubLogin[],
): MergeVerdict | undefined {
  return comments
    .filter((comment) => authors.includes(comment.author))
    .map((comment) => parseVerdict(comment.body))
    .filter((verdict) => verdict !== undefined)
    .at(-1);
}
