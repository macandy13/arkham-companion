import { describe, expect, it } from 'vitest';
import {
  blankAct,
  endScenario,
  resolutionId,
  whenEachUndefeatedInvestigatorResigned,
  blankLocation,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
  cardName,
  type LoggedEvent,
} from '@arkham/engine';
import { theGathering } from '@arkham/scenarios';
import {
  checkedStep,
  checkRun,
  gameEnd,
  logDifference,
  pastRoundCap,
  playRun,
  resumeDifference,
} from './play_run';
import type { Run } from './run';
import type { Step } from './steps';

const alice = investigatorId('alice');
const study = instanceId('study');
const attic = instanceId('attic');

describe('judging one step', () => {
  const game = newGame()
    .withLocation(study, blankLocation('study'), { revealed: true })
    .withLocation(attic, blankLocation('attic'), { revealed: true })
    .withInvestigator(alice, { locationId: study })
    .withTurnOf(alice);

  it('plays a step the table accepts and whose log replays', () => {
    const table = PlayTable.start(game);

    expect(checkedStep(table, { verb: 'investigate', investigator: cardName('alice') })).toEqual({
      kind: 'played',
    });
  });

  it('plays a step, its undo and the step again, each replaying to the live state', () => {
    const table = PlayTable.start(game);
    const investigate: Step = { verb: 'investigate', investigator: cardName('alice') };

    const outcomes = [investigate, { verb: 'undo' } as const, investigate].map((step) =>
      checkedStep(table, step),
    );

    expect(outcomes).toEqual([{ kind: 'played' }, { kind: 'played' }, { kind: 'played' }]);
  });

  it('counts a refusal players could meet at the table', () => {
    const table = PlayTable.start(game);

    expect(
      checkedStep(table, {
        verb: 'moveTo',
        investigator: cardName('alice'),
        location: instanceId('attic'),
      }),
    ).toEqual({
      kind: 'refused',
      code: 'notConnected',
    });
  });

  it('counts a step the table cannot name as a misuse', () => {
    const table = PlayTable.start(game);

    expect(checkedStep(table, { verb: 'answer', option: 'pass' })).toEqual({ kind: 'misused' });
  });

  it('fails the refusal check for a refusal that should never happen', () => {
    const table = PlayTable.start(game);

    const outcome = checkedStep(table, {
      verb: 'useCardAction',
      investigator: cardName('alice'),
      card: study,
      action: 5,
    });

    expect(outcome).toMatchObject({ kind: 'failed', failed: { check: 'refusal' } });
  });

  it('fails the liveness check when an answer to an open test is refused', () => {
    const table = PlayTable.start(game);
    table.investigate(alice, { result: 'open' });

    const outcome = checkedStep(table, {
      verb: 'resolveTest',
      investigator: cardName('alice'),
      tokens: ['-1'],
      result: { failedBy: -1 },
    });

    expect(outcome).toMatchObject({ kind: 'failed', failed: { check: 'liveness' } });
  });

  it('fails the crash check for any other error, with the board before the step', () => {
    const table = PlayTable.start(game);
    // No bot offers a verb the table lacks; this one stands in for a bug that throws.
    const broken = { verb: 'dance' } as unknown as Step;

    expect(checkedStep(table, broken)).toMatchObject({
      kind: 'failed',
      failed: { check: 'crash', boardBefore: table.formatted() },
    });
    expect(checkedStep(table, broken)).not.toHaveProperty('failed.boardAfter');
  });
});

describe('playing a run', () => {
  const run: Run = {
    scenario: theGathering.id,
    difficulty: 'standard',
    seats: [cardName('Roland Banks')],
    blanks: [],
    gameSeed: 24,
    style: 'wild',
    botSeed: 1,
  };

  it('plays until the step cap with no finding, and logs what its steps replay', () => {
    const result = playRun(run, { stepCap: 40 });

    expect(result).toMatchObject({ end: 'stepCap', run });
    expect(result.finding).toBeUndefined();
    expect(result.steps.length).toBeGreaterThan(0);
  });

  it('fails the liveness check when the game goes past the round cap', () => {
    const result = playRun(run, { roundCap: 1 });

    expect(result).toMatchObject({ end: 'finding', rounds: 2, finding: { check: 'liveness' } });
  });

  it('logs the same game when its steps are played again, so the determinism check passes', () => {
    expect(checkRun(run, { stepCap: 40 }).finding).toBeUndefined();
  });

  it('resumes the game from its log partway and plays on to the same log', () => {
    expect(resumeDifference(playRun(run, { stepCap: 40 }))).toBeUndefined();
  });

  it('resumes a game with undos alike, though its group ids number on from the log', () => {
    // With bot seed 3, the wild game undoes within its first 80 steps.
    const played = playRun({ ...run, botSeed: 3 }, { stepCap: 80 });

    const afterFirstUndo = played.steps.findIndex(({ verb }) => verb === 'undo') + 1;

    expect(afterFirstUndo).toBeGreaterThan(0);
    expect(resumeDifference(played, afterFirstUndo)).toBeUndefined();
  });

  it('fails the resume check when the resumed game logs other events', () => {
    const played = playRun(run, { stepCap: 40 });
    const withoutLastEvent = { ...played, log: played.log.slice(0, -1) };

    expect(resumeDifference(withoutLastEvent)).toMatch(
      /^resumed at step \d+, the game logs another event at \d+/,
    );
  });
});

describe('how a game ended (gameEnd)', () => {
  /** "Objective – If each undefeated investigator has resigned, (→R1)." */
  const escapeAct = blankAct('escape', {
    abilities: [whenEachUndefeatedInvestigatorResigned(endScenario(resolutionId('R1')))],
  });

  it.each([
    { act: escapeAct, end: 'resolution', why: 'the act her escape meets ends it with R1' },
    { act: blankAct('plain_act'), end: 'resigned', why: 'nothing ends it with a resolution' },
  ])('says $end once alice, the only investigator, resigns and $why', ({ act, end }) => {
    const table = PlayTable.start(
      newGame()
        .withAct(instanceId('act'), act)
        .withLocation(study, blankLocation('study'), { revealed: true })
        .withInvestigator(alice, { locationId: study }),
    );

    table.play({ type: 'Resign', investigatorId: alice, immediately: true });

    expect(gameEnd(table)).toBe(end);
  });

  it('says eliminated once alice, the only investigator, is defeated', () => {
    const table = PlayTable.start(
      newGame()
        .withAct(instanceId('act'), blankAct('plain_act'))
        .withLocation(study, blankLocation('study'), { revealed: true })
        .withInvestigator(alice, { locationId: study }),
    );

    table.play({ type: 'DefeatInvestigator', investigatorId: alice });

    expect(gameEnd(table)).toBe('eliminated');
  });
});

describe('what going past round 30 means for a game (pastRoundCap)', () => {
  it.each([
    { round: 31, agenda: { threshold: 10 }, past: 'stuck', why: 'its agenda counts doom' },
    { round: 30, agenda: { threshold: 10 }, past: undefined, why: 'the cap is not passed yet' },
    { round: 31, agenda: {}, past: 'cutOff', why: 'its agenda prints no doom threshold' },
    { round: 31, agenda: undefined, past: 'cutOff', why: 'no agenda is current' },
  ] as const)('says $past in round $round when $why', ({ round, agenda, past }) => {
    expect(pastRoundCap({ round, ...(agenda && { agenda }) }, 30)).toBe(past);
  });
});

describe('comparing two logs', () => {
  const doomOnAgenda: LoggedEvent['event'] = {
    type: 'TokensChanged',
    cardId: instanceId('agenda'),
    token: 'doom',
    delta: 1,
  };
  const clueOnStudy: LoggedEvent['event'] = {
    type: 'TokensChanged',
    cardId: instanceId('study'),
    token: 'clue',
    delta: -1,
  };

  it('accepts the same events in the same groups, whatever the groups are called', () => {
    const table = [
      { commandId: 'command-0', event: doomOnAgenda },
      { commandId: 'command-3', event: clueOnStudy },
    ];
    const app = [
      { commandId: 'command-0', event: doomOnAgenda },
      { commandId: 'command-1', event: clueOnStudy },
    ];

    expect(logDifference('the app', table, app)).toBeUndefined();
  });

  it('reports two events the app logs in one group that the table logs in two', () => {
    const table = [
      { commandId: 'command-0', event: doomOnAgenda },
      { commandId: 'command-1', event: clueOnStudy },
    ];
    const app = [
      { commandId: 'command-0', event: doomOnAgenda },
      { commandId: 'command-0', event: clueOnStudy },
    ];

    expect(logDifference('the app', table, app)).toBe(
      `the app logs another event at 1: ${JSON.stringify({ group: 0, event: clueOnStudy })} instead of ${JSON.stringify({ group: 1, event: clueOnStudy })}`,
    );
  });

  it('reports an event the app leaves out', () => {
    const table = [{ commandId: 'command-0', event: doomOnAgenda }];

    expect(logDifference('the app', table, [])).toBe(
      `the app logs another event at 0: undefined instead of ${JSON.stringify({ group: 0, event: doomOnAgenda })}`,
    );
  });
});
