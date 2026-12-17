import { describe, expect, it } from 'vitest';
import { ownerApprovedHead, type SubmittedReview } from './owner_review.ts';

describe('ownerApprovedHead', () => {
  it.each<{ name: string; reviews: SubmittedReview[]; approved: boolean }>([
    { name: 'no review', reviews: [], approved: false },
    {
      name: "the owner's approval of the head",
      reviews: [{ author: 'macandy13', state: 'APPROVED', commit: 'head_after_fix' }],
      approved: true,
    },
    {
      name: "the owner's approval of an earlier commit",
      reviews: [{ author: 'macandy13', state: 'APPROVED', commit: 'head_before_fix' }],
      approved: false,
    },
    {
      name: "someone else's approval of the head",
      reviews: [{ author: 'arkham-claude[bot]', state: 'APPROVED', commit: 'head_after_fix' }],
      approved: false,
    },
    {
      name: "the owner's approval, then a comment",
      reviews: [
        { author: 'macandy13', state: 'APPROVED', commit: 'head_after_fix' },
        { author: 'macandy13', state: 'COMMENTED', commit: 'head_after_fix' },
      ],
      approved: true,
    },
    {
      name: "the owner's comment on the head",
      reviews: [{ author: 'macandy13', state: 'COMMENTED', commit: 'head_after_fix' }],
      approved: false,
    },
    {
      name: "the owner's approval, then a request for changes",
      reviews: [
        { author: 'macandy13', state: 'APPROVED', commit: 'head_after_fix' },
        { author: 'macandy13', state: 'CHANGES_REQUESTED', commit: 'head_after_fix' },
      ],
      approved: false,
    },
    {
      name: "the owner's approval, then its dismissal",
      reviews: [
        { author: 'macandy13', state: 'APPROVED', commit: 'head_after_fix' },
        { author: 'macandy13', state: 'DISMISSED', commit: 'head_after_fix' },
      ],
      approved: false,
    },
  ])('with $name the head is approved: $approved', ({ reviews, approved }) => {
    expect(ownerApprovedHead(reviews, 'macandy13', 'head_after_fix')).toBe(approved);
  });
});
