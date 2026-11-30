import { describe, expect, it } from 'vitest';
import { cardName, instanceId } from '@arkham/engine';
import { theGathering } from '@arkham/scenarios';
import type { RunResult } from './play_run';
import type { Run } from './run';
import { formatSummary, summarise } from './summary';

const run: Run = {
  scenario: theGathering.id,
  difficulty: 'standard',
  seats: [cardName('Roland Banks')],
  blanks: [],
  gameSeed: 24,
  style: 'wild',
  botSeed: 1,
};

describe('summing up runs', () => {
  const eliminated: RunResult = {
    run,
    steps: [{ verb: 'nextPhase' }, { verb: 'nextPhase' }],
    log: [
      { commandId: 'first', event: { type: 'ActAdvanced', cardId: instanceId('trapped') } },
      { commandId: 'second', event: { type: 'ActAdvanced', cardId: instanceId('the_barrier') } },
    ],
    end: 'eliminated',
    rounds: 3,
    refusals: { notConnected: 2, decisionPending: 1 },
    misuses: 1,
  };
  const crashed: RunResult = {
    run: { ...run, style: 'realistic' },
    steps: [{ verb: 'nextPhase' }],
    log: [],
    end: 'finding',
    rounds: 1,
    finding: { check: 'crash', step: 1, message: 'threw', boardBefore: 'Round 1' },
    refusals: { notConnected: 1 },
    misuses: 0,
  };

  it('counts games, ends and acts advanced by play style, findings, steps, refusals and misuses', () => {
    expect(summarise([eliminated, crashed])).toEqual({
      games: 2,
      ends: { wild: { eliminated: 1 }, realistic: { finding: 1 } },
      acts: { wild: 2, realistic: 0 },
      findings: { crash: 1 },
      steps: 3,
      refusals: { notConnected: 3, decisionPending: 1 },
      misuses: 1,
    });
  });

  it('prints the counts, most first', () => {
    expect(formatSummary(summarise([eliminated, crashed]))).toBe(
      [
        'Games: 2, steps played: 3',
        'Ends: wild: eliminated 1; realistic: finding 1',
        'Acts advanced per game: wild 2.00; realistic 0.00',
        'Findings: crash 1',
        'Expected refusals: 4 (notConnected 3, decisionPending 1); misused steps: 1',
      ].join('\n'),
    );
  });

  it('prints none for no games', () => {
    expect(formatSummary(summarise([]))).toBe(
      [
        'Games: 0, steps played: 0',
        'Ends: none',
        'Acts advanced per game: none',
        'Findings: none',
        'Expected refusals: 0 (none); misused steps: 0',
      ].join('\n'),
    );
  });
});
