import { isDeepStrictEqual } from 'node:util';
import { addCount, firstDifference } from '@arkham/util';
import {
  CommandRejected,
  InvariantBroken,
  PlayTable,
  replay,
  TableError,
  undoLastGroup,
  type AgendaView,
  type BoardView,
  type GameState,
  type LoggedEvent,
  type RejectionCode,
} from '@arkham/engine';
import { DeckBot } from './deck_bot';
import { playerStep } from './player';
import { brokenRule } from './oracles';
import { cardActionRefusal, refusalKind } from './refusals';
import { SeededRandom, setUpTable, type Run } from './run';
import { describeStep, playStep, type Step } from './steps';

/**
 * The checks a game is judged by (product.md "Continuous play tester"): `crash` an error other
 * than a refusal or a misused table, `refusal` a refusal marked `never`, `invariants` a state
 * `checkInvariants` rejects, `rules` a step that breaks a rule an oracle checks (`brokenRule`),
 * `replay` an event log that no longer replays to the live state, `undo` a step that undo right
 * after it does not take back exactly, `determinism` a run whose steps log other events when
 * played again, `resume` a run that logs other events when resumed from its log partway, and
 * `liveness` a game that gets stuck: an offered answer refused, a "Next" that changes nothing, a
 * game past the round cap (`pastRoundCap`).
 */
export type CheckId =
  | 'crash'
  | 'refusal'
  | 'invariants'
  | 'rules'
  | 'replay'
  | 'undo'
  | 'determinism'
  | 'resume'
  | 'liveness';

/**
 * A failed check: which one, the step that failed it (`step` counts the played steps before it,
 * so it is the index the failing step would have had; for `determinism` and `resume`, which compare whole
 * games, all the steps of the first play), the error or difference, the board before that step and,
 * when the step left it changed (a log that no longer replays), the board after it; a refused or
 * broken step leaves the table as it was.
 */
export interface Finding {
  readonly check: CheckId;
  readonly step: number;
  readonly attempted?: Step;
  readonly message: string;
  readonly boardBefore: string;
  readonly boardAfter?: string;
}

/**
 * How a game ended: at a resolution, with every investigator out (`resigned` when any of them
 * resigned, a no-resolution ending that scenarios like Threads of Fate grade by the progress made,
 * else `eliminated`), or cut off at the step cap or,
 * when its agenda sets no deadline, past the round cap (`roundCap`).
 */
type GameEnd = 'resolution' | 'resigned' | 'eliminated' | 'stepCap' | 'roundCap';

/**
 * One played run: the steps the table accepted, in order (they replay the game on a fresh table),
 * the event log they wrote, how and in which round it ended, its first finding (the game stops there) and the steps the
 * table refused or the bot misused, which are only counted.
 */
export interface RunResult {
  readonly run: Run;
  readonly steps: readonly Step[];
  readonly log: readonly LoggedEvent[];
  readonly end: GameEnd | 'finding';
  readonly rounds: number;
  readonly finding?: Finding;
  readonly refusals: Partial<Record<RejectionCode, number>>;
  readonly misuses: number;
}

/** The steps of `result` with its failing one last, as a replay of it plays them. */
export function attempts({
  steps,
  finding,
}: Pick<RunResult, 'steps' | 'finding'>): readonly Step[] {
  return finding?.attempted ? [...steps, finding.attempted] : steps;
}

/** How many steps a game may take before it is cut off, a bound on the tester's own time. */
export const STEP_CAP = 5000;

/**
 * The round a game must have ended by. The Gathering's agendas run out after about 15 rounds of
 * doom; a game still going at twice that is stuck, so it is a `liveness` finding.
 */
export const ROUND_CAP = 30;

/**
 * What going past `roundCap` means for `board`'s game, or `undefined` while it is not past it.
 * `stuck` while its agenda still counts doom towards a threshold: the game should have ended, a
 * `liveness` finding. `cutOff` when the agenda prints none (For the Greater Good's The Greater
 * Good, The Devourer Below's Vengeance Awaits, The Depths of Yoth's VENGEANCE): such a game ends
 * only by its objective, resigning or defeat, so a bot too weak for that is not stuck, and the
 * tester stops it there rather than at the step cap, since The Depths of Yoth, unwinnable in
 * Standalone Mode, lets blank investigators play on for 200 rounds, minutes of the smoke run.
 */
export function pastRoundCap(
  board: Pick<BoardView, 'round'> & { readonly agenda?: Pick<AgendaView, 'threshold'> },
  roundCap: number,
): 'stuck' | 'cutOff' | undefined {
  if (board.round <= roundCap) return undefined;
  return board.agenda?.threshold === undefined ? 'cutOff' : 'stuck';
}

/**
 * Plays `run` with its bot until the game ends, a check fails (a game stuck past `roundCap` is
 * one), it is cut off past `roundCap` (`pastRoundCap`) or `stepCap` steps were tried, checking
 * after every step.
 */
export function playRun(run: Run, { stepCap = STEP_CAP, roundCap = ROUND_CAP } = {}): RunResult {
  const table = setUpTable(run);
  const random = new SeededRandom(run.botSeed);
  const deck = DeckBot.forRun(run, random);
  const steps: Step[] = [];
  const refusals: Partial<Record<RejectionCode, number>> = {};
  let misuses = 0;
  const result = (end: RunResult['end'], finding?: Finding): RunResult => ({
    run,
    steps,
    log: table.entries,
    end,
    rounds: table.board.round,
    ...(finding && { finding }),
    refusals,
    misuses,
  });
  for (let tried = 0; tried < stepCap; tried++) {
    const end = gameEnd(table);
    if (end) return result(end);
    const past = pastRoundCap(table.board, roundCap);
    if (past === 'cutOff') return result('roundCap');
    if (past === 'stuck')
      return result('finding', {
        check: 'liveness',
        step: steps.length,
        message: `the game is still going in round ${table.board.round}, past the cap of ${roundCap}`,
        boardBefore: table.formatted(),
      });
    const step = playerStep(run.style, table, random, deck);
    const outcome = checkedStep(table, step);
    if (outcome.kind === 'played') steps.push(step);
    else if (outcome.kind === 'refused') addCount(refusals, outcome.code);
    else if (outcome.kind === 'misused') misuses++;
    else return result('finding', { ...outcome.failed, step: steps.length, attempted: step });
  }
  return result('stepCap');
}

/**
 * Plays `run` (`playRun`) and adds the whole-game checks: its steps played again on a fresh table
 * must log the same events in the same undo groups (`determinism`), and so must a table resumed from the log
 * partway (`resumeDifference`). Returns the first play, with the finding if any.
 */
export function checkRun(
  run: Run,
  options: { stepCap?: number; roundCap?: number } = {},
): RunResult {
  const first = playRun(run, options);
  if (first.finding) return first;
  const failed = (check: CheckId, message: string): RunResult => ({
    ...first,
    end: 'finding',
    finding: { check, step: first.steps.length, message, boardBefore: setUpTable(run).formatted() },
  });
  const replayed = replayDifference(first);
  if (replayed !== undefined) return failed('determinism', replayed);
  const resumed = resumeDifference(first);
  return resumed === undefined ? first : failed('resume', resumed);
}

/**
 * Plays the steps of the first play again on a fresh table of its run, without the bot and the step
 * checks, and returns how its log differs from the first play's, or `undefined`. The bot only
 * picks the steps and the first play checked each one, so this is what proves the engine logs the
 * same game for the same steps, at a fraction of a second play's cost.
 */
function replayDifference({ run, steps, log }: RunResult): string | undefined {
  const table = setUpTable(run);
  for (const [index, step] of steps.entries()) {
    try {
      playStep(table, step);
    } catch (error) {
      return `played again on a fresh table, the game refused step ${index} (${describeStep(step)}) it played the first time: ${error instanceof Error ? error.message : String(error)}`;
    }
  }
  const at = firstDifference(log, table.entries, isDeepStrictEqual);
  return at === undefined
    ? undefined
    : `played again on a fresh table, the run logs another event at ${at}: ${JSON.stringify(table.entries[at])} instead of ${JSON.stringify(log[at])}`;
}

/**
 * Replays the steps of `played` up to `resumeAt` (by default one its run's seeds pick), resumes a new table from that
 * log (`PlayTable.resume`, as the app does with a saved game) and plays the rest there. What
 * differs from the straight play, or `undefined`. One resume point per run keeps a run's cost
 * linear; across a night's runs it lands on every kind of step.
 */
export function resumeDifference(
  played: RunResult,
  resumeAt = new SeededRandom(played.run.gameSeed ^ played.run.botSeed).between(
    0,
    played.steps.length,
  ),
): string | undefined {
  const { run, steps, log } = played;
  const before = setUpTable(run);
  steps.slice(0, resumeAt).forEach((step) => playStep(before, step));
  const table = PlayTable.resume(before.ctx, before.entries);
  try {
    steps.slice(resumeAt).forEach((step) => playStep(table, step));
  } catch (error) {
    return `resumed at step ${resumeAt}, the game refused a step it played straight through: ${error instanceof Error ? error.message : String(error)}`;
  }
  return logDifference(`resumed at step ${resumeAt}, the game`, log, table.entries);
}

/**
 * Where `actual` (what `who` logged) first differs from `expected`, by event and by the place of
 * its undo group (`numberedGroups`), or `undefined`. Shared by the resume check and the web
 * replay (`apps/web/src/playtest/`).
 */
export function logDifference(
  who: string,
  expected: readonly LoggedEvent[],
  actual: readonly LoggedEvent[],
): string | undefined {
  const want = numberedGroups(expected);
  const got = numberedGroups(actual);
  const at = firstDifference(want, got, isDeepStrictEqual);
  return at === undefined
    ? undefined
    : `${who} logs another event at ${at}: ${JSON.stringify(got[at])} instead of ${JSON.stringify(want[at])}`;
}

/**
 * `log` with each group id replaced by the group's place in it. A resumed table numbers its
 * groups on from the log, while the straight play also counted groups an undo took back, so the
 * ids differ though the events and their grouping are the same.
 */
function numberedGroups(
  log: readonly LoggedEvent[],
): { group: number; event: LoggedEvent['event'] }[] {
  const groups = new Map<string, number>();
  return log.map(({ commandId, event }) => {
    if (!groups.has(commandId)) groups.set(commandId, groups.size);
    return { group: groups.get(commandId) ?? 0, event };
  });
}

/** What one step did: played, refused as expected, misused the table, or failed a check. */
type StepOutcome =
  | { kind: 'played' }
  | { kind: 'refused'; code: RejectionCode }
  | { kind: 'misused' }
  | { kind: 'failed'; failed: Omit<Finding, 'step' | 'attempted'> };

/**
 * Plays `step` and judges it: a refused answer the board offered, a refusal by its kind
 * (`refusalKind`), a broken invariant, a crash, a "Next" that changed nothing, a rule an oracle
 * checks (`brokenRule`), the replay of the whole log against the live state, then undo right
 * after the step (`undoesTo`). A `TableError` is the bot asking for
 * something the board lets it name but not do (a test that waits for attacks of opportunity, a
 * decision whose card has several), so it only counts.
 */
export function checkedStep(table: PlayTable, step: Step): StepOutcome {
  const boardBefore = table.formatted();
  const stateBefore = table.state;
  const viewBefore = table.board;
  const failed = (check: CheckId, message: string): StepOutcome => {
    const boardAfter = table.formatted();
    return {
      kind: 'failed',
      failed: { check, message, boardBefore, ...(boardAfter !== boardBefore && { boardAfter }) },
    };
  };
  const logged = table.events.length;
  try {
    playStep(table, step);
  } catch (error) {
    if (error instanceof CommandRejected) {
      const { code } =
        step.verb === 'useCardAction' ? cardActionRefusal(error.rejection) : error.rejection;
      if (step.verb === 'answer' || step.verb === 'resolveTest')
        return failed(
          'liveness',
          `the offered answer ${describeStep(step)} was refused: ${error.message}`,
        );
      return refusalKind(code) === 'expected'
        ? { kind: 'refused', code }
        : failed('refusal', `${describeStep(step)} refused: ${error.message}`);
    }
    if (error instanceof InvariantBroken) return failed('invariants', error.message);
    if (error instanceof TableError) return { kind: 'misused' };
    return failed(
      'crash',
      `${describeStep(step)} threw: ${error instanceof Error ? error.stack : String(error)}`,
    );
  }
  if (step.verb === 'nextPhase' && table.events.length === logged)
    return failed('liveness', '"Next" was accepted but changed nothing');
  const broken = brokenRule(viewBefore, table.board, step);
  if (broken)
    return failed(
      'rules',
      `${describeStep(step)} broke ${broken.oracle.id} (docs/rules/${broken.oracle.rules}): ${broken.message}`,
    );
  const before = replayedLogs.get(table);
  const replayed = replayedLog(table, before);
  if (!isDeepStrictEqual(replayed.state, table.state))
    return failed(
      'replay',
      `after ${describeStep(step)} the event log no longer replays to the live state`,
    );
  replayedLogs.set(table, replayed);
  // Undo after an undo would take back an older step, not this one; a step that logged nothing
  // has nothing to take back.
  if (
    step.verb !== 'undo' &&
    table.events.length > logged &&
    !undoesTo(table, stateBefore, startsWith(table, before, logged) ? logged : undefined)
  )
    return failed(
      'undo',
      `undo right after ${describeStep(step)} does not give back the state before it`,
    );
  return { kind: 'played' };
}

/**
 * A prefix of a table's log replayed: its `length`, its last entry (to tell whether the log still
 * starts with it) and the state it replays to.
 */
interface ReplayedLog {
  readonly length: number;
  readonly last: LoggedEvent | undefined;
  readonly state: GameState;
}

/**
 * The log of each table as `checkedStep` last replayed it, once the replay matched the live
 * state. A table's log only grows between steps, except by undo, so the next check replays only
 * the events added since: the reducer is pure, so that ends in the same state as replaying the
 * whole log, and a game of a few thousand events no longer replays it all on every step.
 */
const replayedLogs = new WeakMap<PlayTable, ReplayedLog>();

/** Whether `table`'s log starts with the replayed `prefix`, `length` entries long. */
function startsWith(table: PlayTable, prefix: ReplayedLog | undefined, length: number): boolean {
  return prefix?.length === length && table.entries[length - 1] === prefix.last;
}

/** `table`'s whole log replayed, from `before` when the log still starts with that prefix. */
function replayedLog(table: PlayTable, before: ReplayedLog | undefined): ReplayedLog {
  const { entries } = table;
  const state =
    before !== undefined && startsWith(table, before, before.length)
      ? replay(
          entries.slice(before.length).map(({ event }) => event),
          before.state,
        )
      : replay(entries.map(({ event }) => event));
  return { length: entries.length, last: entries.at(-1), state };
}

/**
 * Whether undo right after the last step gives back `before`. It undoes on a table resumed from
 * the log, so the game goes on from the step it played. Only its passing side has a test: an
 * engine whose undo misses a step cannot be built for one.
 *
 * `replayedBefore` is the length of the log before the step when that log is known to replay to
 * `before` (the previous step's replay check). Undo replays what it keeps of the log, so when it
 * keeps exactly that log it gives back `before`, and nothing needs replaying.
 */
function undoesTo(table: PlayTable, before: GameState, replayedBefore?: number): boolean {
  if (replayedBefore !== undefined && undoLastGroup(table.entries).kept.length === replayedBefore)
    return true;
  const copy = PlayTable.resume(table.ctx, table.entries);
  copy.undo();
  return isDeepStrictEqual(copy.state, before);
}

/**
 * How the game on `table` has ended, if it has. A resolution counts even when nobody is left: an
 * escape ends the scenario with its act's resolution once the last investigator resigns ("If each
 * undefeated investigator has resigned, advance", At Death's Doorstep's act 3).
 */
export function gameEnd(table: PlayTable): GameEnd | undefined {
  const { board } = table;
  if (board.ended && board.resolution !== undefined) return 'resolution';
  if (board.investigators.every(({ status }) => status !== 'active'))
    return board.investigators.some(({ status }) => status === 'resigned')
      ? 'resigned'
      : 'eliminated';
  if (board.ended) return 'resolution';
  return undefined;
}
