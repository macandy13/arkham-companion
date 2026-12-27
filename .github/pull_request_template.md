<!-- `Closes #n`; for a slice of a stack, which one and what comes next. The problem and the solution go in the tour's `problem` and `concept`, not here. -->

<!-- The tour block is only for a PR that waits for the owner (a golden, .github/, .claude/, the gate, CLAUDE.md, REVIEW.md). Any other PR leaves it and the box below out and says the problem, what changes and how we know it works in a few plain sentences. -->
<!-- The review tour: review-tour.yml writes it out below this block as the readable tour (between the tour:start and tour:end markers, rewritten on every run), so it carries the walkthrough. Rules: docs/coding-guidelines.md §7 "Writing the description"; format: `Tour` in packages/review_tour/src/tour.ts. Line numbers are at the head commit: update them after a push that moves them. -->
<!-- review-tour
{
  "problem": "…",
  "concept": "…",
  "questions": [],
  "stops": [
    { "title": "…", "text": "…", "code": [{ "file": "…", "ranges": [{ "from": 1, "to": 1 }], "highlight": [] }] }
  ],
  "evidence": [{ "claim": "…", "test": "…" }, { "claim": "…", "example": "…", "before": "…" }],
  "rest": []
}
-->

<details>
<summary>Everything else</summary>

<!-- One line each, with links; leave out what has nothing: the rules claims table (claim · verdict · docs/rules/ page) and a link to the rule's end-to-end step when it got one (coding guidelines §3), the docs/architecture/ page this PR updates. Plumbing goes in the tour's "rest"; no other tests. -->

</details>

<!-- Screencasts: filled in by the PR preview workflow when apps/web changes. Keep the markers; text between them is overwritten. -->
<!-- screencasts:start -->
<!-- screencasts:end -->
