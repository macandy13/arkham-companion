import { addCount, sum } from '@arkham/util';
import type { RejectionCode } from '@arkham/engine';
import type { CheckId, RunResult } from './play_run';
import type { PlayStyle } from './run';

/**
 * A night's (or a session's) runs counted up: games, how they ended and the acts they advanced by
 * play style, findings by check, and the refusals and misuses the player met, which are only
 * reported (product.md "Continuous play tester").
 */
export interface Summary {
  readonly games: number;
  readonly ends: Partial<Record<PlayStyle, Partial<Record<RunResult['end'], number>>>>;
  /**
   * The acts advanced by play style, over all its games: how far the player gets shows when a
   * change to it helps even while wins stay rare (MP.10).
   */
  readonly acts: Partial<Record<PlayStyle, number>>;
  readonly findings: Partial<Record<CheckId, number>>;
  readonly steps: number;
  readonly refusals: Partial<Record<RejectionCode, number>>;
  readonly misuses: number;
}

/** The counts over `results`. */
export function summarise(results: readonly RunResult[]): Summary {
  const ends: Partial<Record<PlayStyle, Partial<Record<RunResult['end'], number>>>> = {};
  const findings: Partial<Record<CheckId, number>> = {};
  const refusals: Partial<Record<RejectionCode, number>> = {};
  const acts: Partial<Record<PlayStyle, number>> = {};
  for (const result of results) {
    addCount((ends[result.run.style] ??= {}), result.end);
    addCount(acts, result.run.style, actsAdvanced(result));
    if (result.finding) addCount(findings, result.finding.check);
    for (const [code, times] of Object.entries(result.refusals) as [RejectionCode, number][])
      addCount(refusals, code, times);
  }
  return {
    games: results.length,
    ends,
    acts,
    findings,
    steps: sum(results.map(({ steps }) => steps.length)),
    refusals,
    misuses: sum(results.map(({ misuses }) => misuses)),
  };
}

/** `summary` as plain lines, for the terminal (the nightly job summary formats its own). */
export function formatSummary(summary: Summary): string {
  const { games, ends, acts, findings, steps, refusals, misuses } = summary;
  const refused = sum(Object.values(refusals));
  return [
    `Games: ${games}, steps played: ${steps}`,
    `Ends: ${
      Object.entries(ends)
        .map(([style, byEnd]) => `${style}: ${byCountDescending(byEnd)}`)
        .join('; ') || 'none'
    }`,
    `Acts advanced per game: ${
      Object.entries(ends)
        .map(([style, byEnd]) => {
          const played = sum(Object.values(byEnd));
          return `${style} ${((acts[style as PlayStyle] ?? 0) / played).toFixed(2)}`;
        })
        .join('; ') || 'none'
    }`,
    `Findings: ${byCountDescending(findings)}`,
    `Expected refusals: ${refused} (${byCountDescending(refusals)}); misused steps: ${misuses}`,
  ].join('\n');
}

/** How many acts `result`'s game advanced, from its event log. */
function actsAdvanced({ log }: RunResult): number {
  return log.filter(({ event }) => event.type === 'ActAdvanced').length;
}

/** `{ a: 2, b: 1 }` as `a 2, b 1`, most first; `none` when empty. */
export function byCountDescending(byKey: Partial<Record<string, number>>): string {
  const entries = Object.entries(byKey) as [string, number][];
  if (entries.length === 0) return 'none';
  return entries
    .sort(([, a], [, b]) => b - a)
    .map(([key, times]) => `${key} ${times}`)
    .join(', ');
}
