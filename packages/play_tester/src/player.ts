import type { PlayTable } from '@arkham/engine';
import type { DeckBot } from './deck_bot';
import { goalWeights } from './goal_bot';
import { lookaheadStep } from './lookahead_bot';
import { isRare, offeredSteps, rareShareWeights } from './random_bot';
import { PLAY_STYLES, type PlayStyle, type SeededRandom } from './run';
import type { Step } from './steps';
import { drawnTestAnswer } from './test_answers';

/**
 * The player's next step on `table` in a run of `style` (`PLAY_STYLES`): with the style's
 * randomness a random step (`randomStep`), else the deck bot's step, which leaves the steps
 * without a card to the lookahead bot planning with the hand; the `shortcut` style first advances
 * an act by hand once its objective is due (`objectiveByHand`). A random step waits while the deck
 * bot has steps queued (a card's cost before its effect), so it never cuts a card play in half.
 */
export function playerStep(
  style: PlayStyle,
  table: PlayTable,
  random: SeededRandom,
  deck: DeckBot,
): Step {
  const { randomness, rareShare, objectivesByHand } = PLAY_STYLES[style];
  if (objectivesByHand && !deck.busy && objectiveByHand(table)) return { verb: 'advanceActByHand' };
  if (!deck.busy && random.fraction() < randomness) return randomStep(table, random, rareShare);
  return deck.step(table, random, (now, r) => lookaheadStep(now, r, deck));
}

/**
 * How many rounds the bots try an act's objective before the `shortcut` style advances it by hand:
 * long enough for the boosted investigators to meet some for real (The Gathering's Ghoul Priest),
 * short enough that the agenda rarely runs out first.
 */
const OBJECTIVE_ROUNDS = 2;

/**
 * Whether the current act's objective is one to advance by hand now: an act the investigators
 * can't advance by their clues (`ActView.advance` names none, or wants clues on the act itself,
 * which the bots never place), current for `OBJECTIVE_ROUNDS` ended rounds, during a turn with no
 * decision open, when players reach for the button.
 */
export function objectiveByHand(table: PlayTable): boolean {
  const { act, turn } = table.board;
  if (!act || turn === undefined || table.state.pending.length > 0) return false;
  if (act.advance && act.advance.kind !== 'cluesOnAct') return false;
  let rounds = 0;
  for (const { event } of [...table.entries].reverse()) {
    if (event.type === 'ActAdvanced') break;
    if (event.type === 'RoundEnded') rounds++;
  }
  return rounds >= OBJECTIVE_ROUNDS;
}

/**
 * Any step the board offers, at random (`offeredSteps`): the rare ones (undo, corrections,
 * extra encounter draws: `isRare`) and resigning get `rareShare` of the picks. An open test of
 * one investigator is answered first by tokens drawn from the bag, as players settle a test before
 * anything else.
 */
export function randomStep(table: PlayTable, random: SeededRandom, rareShare: number): Step {
  const drawn = drawnTestAnswer(table, random);
  if (drawn) return drawn;
  const offered = offeredSteps(table);
  const weights = rareShareWeights(
    offered,
    (step) => isRare(step) || resigns(table, step),
    rareShare,
  );
  return offered[random.pickWeighted(weights)]!;
}

/**
 * The goal bot's step (`goalWeights`), an open test answered by a draw first: the greedy picks
 * the deck bot leaves its steps without a card to when it plays alone.
 */
export function goalStep(table: PlayTable, random: SeededRandom): Step {
  const drawn = drawnTestAnswer(table, random);
  if (drawn) return drawn;
  const offered = offeredSteps(table);
  return offered[random.pickWeighted(goalWeights(table, offered))]!;
}

/** Whether `step` is a card action that resigns (a location's "[action] Resign."). */
function resigns(table: PlayTable, step: Step): boolean {
  if (step.verb !== 'useCardAction') return false;
  const turn = table.board.turn;
  return (
    turn !== undefined &&
    table.board.cardAction(turn, step.card, step.action)?.designator === 'resign'
  );
}
