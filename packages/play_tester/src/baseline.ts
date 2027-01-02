import { addCount, sum } from '@arkham/util';
import { CommandRejected, TableError, type LoggedEvent, type ResolutionId } from '@arkham/engine';
import { claudePlayerStep, type StepChooser } from './claude_player';
import { DeckBot } from './deck_bot';
import { lookaheadStep } from './lookahead_bot';
import { gameEnd, ROUND_CAP, STEP_CAP } from './play_run';
import { byCountDescending } from './summary';
import { SeededRandom, setUpTable, type Run } from './run';
import { playStep, type Step } from './steps';

/**
 * Who plays a baseline: `claude` the Claude player (`claudePlayerStep`), `bot` the deck bot with
 * the lookahead bot, as a realistic nightly run plays without its random steps.
 */
export type BaselinePlayer = 'claude' | 'bot';

/** How a baseline game ended: its resolution, or why it has none. */
export type BaselineEnd = ResolutionId | 'eliminated' | 'cut off' | 'no resolution';

/**
 * One game of a baseline: how it ended (the resolution, `eliminated` when every investigator is
 * out, `cut off` past the round cap), whether it was won, its rounds and the acts it advanced.
 */
export interface BaselineGame {
  readonly run: Run;
  readonly end: BaselineEnd;
  readonly won: boolean;
  readonly rounds: number;
  readonly acts: number;
}

/** How many recent steps the Claude player sees, enough to follow the turn it is in. */
const RECENT = 8;

/**
 * Plays `run` with `player` to its end, unchecked: a baseline measures how far a player gets, not
 * the engine (the checked runs do that), and the Claude player could not be replayed anyway. A
 * refused step is skipped, and the next pick goes to the lookahead bot so a refused choice is not
 * asked again forever. `choose` is needed for the Claude player only.
 */
export async function playBaseline(
  run: Run,
  player: BaselinePlayer,
  choose?: StepChooser,
): Promise<BaselineGame> {
  const table = setUpTable(run);
  const random = new SeededRandom(run.botSeed);
  const deck = DeckBot.forRun(run, random);
  const played: Step[] = [];
  let refused = false;
  for (let tried = 0; tried < STEP_CAP && !gameEnd(table); tried++) {
    if (table.board.round > ROUND_CAP) break;
    const step =
      player === 'claude' && choose && !refused
        ? await claudePlayerStep(table, random, deck, choose, played.slice(-RECENT))
        : deck.step(table, random, (now, r) => lookaheadStep(now, r, deck));
    try {
      playStep(table, step);
      played.push(step);
      refused = false;
    } catch (error) {
      // The bots meet refusals as part of play (the checked runs count them); only skip the step.
      // Anything else is an engine bug, which the baseline must not play past.
      if (!(error instanceof CommandRejected || error instanceof TableError)) throw error;
      refused = true;
    }
  }
  const end = gameEnd(table);
  const resolution = table.board.resolution;
  const ended: BaselineEnd =
    end === 'eliminated' || end === 'resigned'
      ? 'eliminated'
      : (resolution ?? (end ? 'no resolution' : 'cut off'));
  return {
    run,
    end: ended,
    won: end === 'resolution' && wonByAct(table.entries),
    rounds: table.board.round,
    acts: table.entries.filter(({ event }) => event.type === 'ActAdvanced').length,
  };
}

/**
 * Whether the scenario ended through the act deck: the last deck to advance was the act, not the
 * agenda. A resolution reached by the agenda running out (The Gathering's R3, The Midnight Masks'
 * R2) is a loss, though the game reaches a resolution.
 */
function wonByAct(log: readonly LoggedEvent[]): boolean {
  const advanced = log.filter(
    ({ event }) => event.type === 'ActAdvanced' || event.type === 'AgendaAdvanced',
  );
  return advanced.at(-1)?.event.type === 'ActAdvanced';
}

/**
 * `games` counted up as plain lines: wins over all and by difficulty group (the goal: Easy and
 * Standard won at least half the time), how the games ended and the acts advanced per game.
 */
export function formatBaseline(games: readonly BaselineGame[]): string {
  const ends: Partial<Record<BaselineEnd, number>> = {};
  for (const { end } of games) addCount(ends, end);
  const group = (difficulties: readonly string[]) => {
    const inGroup = games.filter(({ run }) => difficulties.includes(run.difficulty));
    return `${inGroup.filter(({ won }) => won).length} of ${inGroup.length} won`;
  };
  return [
    `Won: ${games.filter(({ won }) => won).length} of ${games.length}`,
    `Easy and Standard: ${group(['easy', 'standard'])}; Hard and Expert: ${group(['hard', 'expert'])}`,
    `Ends: ${byCountDescending(ends)}`,
    `Acts advanced per game: ${(sum(games.map(({ acts }) => acts)) / Math.max(games.length, 1)).toFixed(2)}`,
  ].join('\n');
}
