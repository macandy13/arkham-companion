/**
 * Whether a PR is ready for the owner's review: its screenshots are ready and its CI has passed.
 * `request-review.yml` asks for the owner's review only then, so the owner never opens a PR whose
 * goldens are still being redrawn, whose tour pictures are still on their way or whose checks
 * are still running or red (docs/automation.md, "Review queue"). Plain node runs this file's CLI
 * without an install, so it imports nothing from other packages.
 */

/** A check run on the PR's head as `GET /commits/{sha}/check-runs` lists it (latest run per name). */
export interface CheckRunFacts {
  readonly name: string;
  /** Only `completed` runs have a conclusion. */
  readonly status: 'queued' | 'in_progress' | 'completed' | 'waiting' | 'requested' | 'pending';
  readonly conclusion:
    | 'success'
    | 'failure'
    | 'neutral'
    | 'cancelled'
    | 'skipped'
    | 'timed_out'
    | 'action_required'
    | 'stale'
    | null;
}

/** A commit status on the PR's head as `GET /commits/{sha}/status` lists it (latest per context). */
export interface CommitStatusFacts {
  readonly context: string;
  readonly state: 'success' | 'pending' | 'failure' | 'error';
}

/** What {@link reviewReadiness} reads: the head's checks and statuses, and the PR's labels. */
export interface ReviewReadinessInput {
  readonly checkRuns: readonly CheckRunFacts[];
  readonly statuses: readonly CommitStatusFacts[];
  readonly labels: readonly string[];
}

/** Ready, or the things the PR still waits for, one readable line each. */
export type ReviewReadiness =
  { readonly ready: true } | { readonly ready: false; readonly waitingFor: readonly string[] };

/**
 * The checks every PR that waits for the owner gets: CI's jobs, the title check, and the review
 * tour, which posts the `pictures` status. A check missing from the head hasn't been queued yet,
 * which a run triggered by an early finisher would otherwise read as passed.
 */
const EXPECTED_CHECKS: readonly string[] = ['check', 'smoke', 'e2e', 'title', 'tour'];

/**
 * The merge gate's `gate` status and its `gate decision` check run wait for the owner's approval,
 * so waiting for them before asking for that approval would never end.
 */
const OWNER_GATED = new Set(['gate', 'gate decision']);

/** The label that has the bot redraw the goldens (`update-screenshots.yml`), removed once it has pushed them. */
const REDRAW_LABEL = 'update-screenshots';

/** The review tour's status saying whether its pictures show the PR's UI change; a head without it hasn't had them checked. */
const PICTURES_STATUS = 'pictures';

const PASSED_CONCLUSIONS = new Set<CheckRunFacts['conclusion']>(['success', 'skipped', 'neutral']);

/**
 * Reads whether the PR is ready for the owner's review: no golden redraw pending, every expected
 * check present, every check run but the gate's completed without failing, and every commit
 * status but the gate's (the tour's `pictures` among them) a success.
 */
export function reviewReadiness(input: ReviewReadinessInput): ReviewReadiness {
  const waitingFor: string[] = [];
  if (input.labels.includes(REDRAW_LABEL)) {
    waitingFor.push('the bot is redrawing the screenshots');
  }
  const names = new Set(input.checkRuns.map((run) => run.name));
  for (const expected of EXPECTED_CHECKS) {
    if (!names.has(expected)) waitingFor.push(`${expected} hasn't started`);
  }
  for (const run of input.checkRuns) {
    if (OWNER_GATED.has(run.name)) continue;
    if (run.status !== 'completed') {
      waitingFor.push(`${run.name} is still running`);
    } else if (!PASSED_CONCLUSIONS.has(run.conclusion)) {
      waitingFor.push(`${run.name}: ${run.conclusion ?? 'no conclusion'}`);
    }
  }
  if (!input.statuses.some((status) => status.context === PICTURES_STATUS)) {
    waitingFor.push("the tour's pictures haven't been checked");
  }
  for (const status of input.statuses) {
    if (OWNER_GATED.has(status.context) || status.state === 'success') continue;
    waitingFor.push(`${status.context}: ${status.state}`);
  }
  return waitingFor.length === 0 ? { ready: true } : { ready: false, waitingFor };
}
