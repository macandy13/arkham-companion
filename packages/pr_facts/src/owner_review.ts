/**
 * Where the owner stands on a PR, read the same way by the merge gate (whether a PR may merge)
 * and the "Merged without you" page (which merged PRs the owner never approved), so the two can't drift.
 */

/** A submitted review as `GET /pulls/{n}/reviews` lists it: who, its state, on which commit. */
export interface SubmittedReview {
  readonly author: string;
  readonly state: ReviewState;
  readonly commit: string;
}

/** A review's `state` as the REST API gives it. */
export type ReviewState = 'APPROVED' | 'CHANGES_REQUESTED' | 'COMMENTED' | 'DISMISSED' | 'PENDING';

const DECIDING_STATES: readonly ReviewState[] = ['APPROVED', 'CHANGES_REQUESTED', 'DISMISSED'];

/**
 * The owner's last approving, rejecting or dismissed review: GitHub lists every review ever
 * submitted, and a later comment-only review doesn't withdraw an approval, while a request for
 * changes or a dismissal does.
 */
export function latestOwnerReview<R extends SubmittedReview>(
  reviews: readonly R[],
  owner: string,
): R | undefined {
  return reviews
    .filter((review) => review.author === owner && DECIDING_STATES.includes(review.state))
    .at(-1);
}

/** Whether the owner's standing review approves `headSha`; an approval of an earlier commit doesn't count. */
export function ownerApprovedHead(
  reviews: readonly SubmittedReview[],
  owner: string,
  headSha: string,
): boolean {
  const latest = latestOwnerReview(reviews, owner);
  return latest?.state === 'APPROVED' && latest.commit === headSha;
}
