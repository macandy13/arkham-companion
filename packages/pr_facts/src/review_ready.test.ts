import { describe, expect, it } from 'vitest';
import { reviewReadiness, type CheckRunFacts, type CommitStatusFacts } from './review_ready.ts';

describe('reviewReadiness', () => {
  const passed = (name: string): CheckRunFacts => ({
    name,
    status: 'completed',
    conclusion: 'success',
  });
  const everyExpectedCheckPassed: CheckRunFacts[] = [
    passed('check'),
    passed('smoke'),
    passed('e2e'),
    passed('title'),
    passed('tour'),
  ];
  const picturesReady: CommitStatusFacts = { context: 'pictures', state: 'success' };

  it('is ready once every check passed and the pictures are ready', () => {
    expect(
      reviewReadiness({
        checkRuns: everyExpectedCheckPassed,
        statuses: [picturesReady],
        labels: ['needs-owner'],
      }),
    ).toEqual({ ready: true });
  });

  it('ignores the merge gate, which waits for the owner', () => {
    expect(
      reviewReadiness({
        checkRuns: [
          ...everyExpectedCheckPassed,
          { name: 'gate decision', status: 'completed', conclusion: 'cancelled' },
        ],
        statuses: [picturesReady, { context: 'gate', state: 'pending' }],
        labels: [],
      }),
    ).toEqual({ ready: true });
  });

  it.each<{ name: string; run: CheckRunFacts }>([
    { name: 'skipped', run: { name: 'bundle-size', status: 'completed', conclusion: 'skipped' } },
    { name: 'neutral', run: { name: 'bundle-size', status: 'completed', conclusion: 'neutral' } },
  ])('counts a $name check as passed', ({ run }) => {
    expect(
      reviewReadiness({
        checkRuns: [...everyExpectedCheckPassed, run],
        statuses: [picturesReady],
        labels: [],
      }),
    ).toEqual({ ready: true });
  });

  it.each<{ name: string; run: CheckRunFacts; waitingFor: string }>([
    {
      name: 'a running check',
      run: { name: 'preview', status: 'in_progress', conclusion: null },
      waitingFor: 'preview is still running',
    },
    {
      name: 'a queued check',
      run: { name: 'preview', status: 'queued', conclusion: null },
      waitingFor: 'preview is still running',
    },
    {
      name: 'a failed check',
      run: { name: 'preview', status: 'completed', conclusion: 'failure' },
      waitingFor: 'preview: failure',
    },
    {
      name: 'a cancelled check',
      run: { name: 'preview', status: 'completed', conclusion: 'cancelled' },
      waitingFor: 'preview: cancelled',
    },
  ])('waits for $name', ({ run, waitingFor }) => {
    expect(
      reviewReadiness({
        checkRuns: [...everyExpectedCheckPassed, run],
        statuses: [picturesReady],
        labels: [],
      }),
    ).toEqual({ ready: false, waitingFor: [waitingFor] });
  });

  it('waits for an expected check that has not started yet', () => {
    expect(
      reviewReadiness({
        checkRuns: [passed('check'), passed('smoke'), passed('title'), passed('tour')],
        statuses: [picturesReady],
        labels: [],
      }),
    ).toEqual({ ready: false, waitingFor: ["e2e hasn't started"] });
  });

  it('waits while the tour has not checked its pictures', () => {
    expect(
      reviewReadiness({ checkRuns: everyExpectedCheckPassed, statuses: [], labels: [] }),
    ).toEqual({ ready: false, waitingFor: ["the tour's pictures haven't been checked"] });
  });

  it.each<{ name: string; state: CommitStatusFacts['state'] }>([
    { name: 'still on their way', state: 'pending' },
    { name: 'missing', state: 'failure' },
  ])('waits for tour pictures $name', ({ state }) => {
    expect(
      reviewReadiness({
        checkRuns: everyExpectedCheckPassed,
        statuses: [{ context: 'pictures', state }],
        labels: [],
      }),
    ).toEqual({ ready: false, waitingFor: [`pictures: ${state}`] });
  });

  it('waits while the bot redraws the screenshots', () => {
    expect(
      reviewReadiness({
        checkRuns: everyExpectedCheckPassed,
        statuses: [picturesReady],
        labels: ['needs-owner', 'update-screenshots'],
      }),
    ).toEqual({ ready: false, waitingFor: ['the bot is redrawing the screenshots'] });
  });
});
