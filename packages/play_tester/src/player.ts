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
 * without a card to the lookahead bot planning with the hand. A random step waits while the deck
 * bot has steps queued (a card's cost before its effect), so it never cuts a card play in half.
 */
export function playerStep(
  style: PlayStyle,
  table: PlayTable,
  random: SeededRandom,
  deck: DeckBot,
): Step {
  const { randomness, rareShare } = PLAY_STYLES[style];
  if (!deck.busy && random.fraction() < randomness) return randomStep(table, random, rareShare);
  return deck.step(table, random, (now, r) => lookaheadStep(now, r, deck));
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
