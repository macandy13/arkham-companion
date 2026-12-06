import type { AcceptedFinding } from './report.ts';

/**
 * Findings the refactoring bot looked at and decided to leave, so the scan stops ranking
 * them. Each needs a reason a reviewer can check; empty until the bot's first such call.
 */
export const ACCEPTED: readonly AcceptedFinding[] = [];
