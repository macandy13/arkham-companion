import Anthropic from '@anthropic-ai/sdk';
import type { PlayTable } from '@arkham/engine';
import type { DeckBot } from './deck_bot';
import { goalWeights } from './goal_bot';
import { lookaheadStep } from './lookahead_bot';
import { goalStep } from './player';
import { offeredSteps } from './random_bot';
import type { SeededRandom } from './run';
import { describeStep, type Step } from './steps';
import { drawnTestAnswer } from './test_answers';

/**
 * What the Claude player is shown for one pick: the board as text (`PlayTable.formatted`), the
 * last steps played, and the steps it chooses among.
 */
export interface StepPrompt {
  readonly board: string;
  readonly recent: readonly Step[];
  readonly steps: readonly Step[];
}

/**
 * Picks one of a prompt's steps by its index; `undefined` (or an index out of range) leaves the
 * pick to the lookahead bot. `claudeChooser` asks Claude; tests pass a fixed choice.
 */
export type StepChooser = (prompt: StepPrompt) => Promise<number | undefined>;

/**
 * The Claude player's next step on `table`, for a baseline of how well a strong player does
 * (`playBaseline`; never nightly, as each pick costs an API call). The deck bot keeps its card
 * plays and an open test is settled by a draw, as for the bots; of the other steps, `choose` picks
 * among those the goal bot would ever take (`goalWeights`), so Claude is not offered the undo,
 * corrections and resigning a bot never plays either. With one such step there is nothing to ask.
 */
export async function claudePlayerStep(
  table: PlayTable,
  random: SeededRandom,
  deck: DeckBot,
  choose: StepChooser,
  recent: readonly Step[],
): Promise<Step> {
  let leftToPlayer = false;
  const card = deck.step(table, random, (now, r) => {
    leftToPlayer = true;
    return goalStep(now, r);
  });
  if (!leftToPlayer) return card;
  const drawn = drawnTestAnswer(table, random);
  if (drawn) return drawn;
  const offered = offeredSteps(table);
  const weights = goalWeights(table, offered);
  const steps = offered.filter((_, i) => weights[i]! > 0);
  if (steps.length <= 1) return steps[0] ?? offered[random.pickWeighted(weights)]!;
  const pick = await choose({ board: table.formatted(), recent, steps });
  return (pick === undefined ? undefined : steps[pick]) ?? lookaheadStep(table, random, deck);
}

/** How the Claude player plays, sent once per pick and cached. */
const RULES = `You play Arkham Horror: The Card Game as all investigators together, cooperatively; an app runs the scenario side. Each time you see the board and a numbered list of legal steps, answer with the number of the best step.

How you win: advance the act deck. The board's Act line says what the current act needs (clues spent, clues held by investigators at a location when the round ends, an enemy defeated, ...); follow it. A location's clues are not investigators' clues: investigate to move clues from a location onto an investigator. The last act's objective resolves the scenario; it often needs a strong enemy defeated, so keep your fighter healthy and gather the party for it.
How you lose: doom is added each Mythos phase, and when the agenda's doom threshold is reached the agenda advances; the last agenda ends the game in a loss. An investigator is defeated when damage reaches health or horror reaches sanity; when all are defeated you lose. So hurry, but don't throw investigators away.

Rules that matter for your choices:
- Each investigator has 3 actions a turn: investigate (test vs. the location's shroud, discovers a clue), move to a connected location, fight an enemy (combat test vs. its fight, deals damage), evade (agility test vs. its evade; an evaded enemy is exhausted and disengaged), engage, take a resource, draw a card, play a card, use an ability. Ending a turn early wastes actions.
- An investigator engaged with a ready enemy provokes an attack of opportunity with any action other than fight, evade, parley or resign. Ready engaged enemies attack in the enemy phase; an exhausted enemy does not attack. One investigator can evade an enemy so that another fights it safely.
- Pick the investigator for a job by skills: fight with high combat, investigate with high intellect, evade with high agility.
- "nextPhase" moves the game on; prefer real actions while actions are left.
Think briefly, then answer with JSON {"reason": short reason, "choice": number}.`;

/** The prompt's text: the board, the recent steps, and the numbered steps to choose among. */
function promptText({ board, recent, steps }: StepPrompt): string {
  return [
    board,
    `Recent steps:\n${recent.map(describeStep).join('\n') || 'none'}`,
    `Legal steps:\n${steps.map((step, i) => `${i}: ${describeStep(step)}`).join('\n')}`,
  ].join('\n\n');
}

/** What one baseline's picks cost: API calls and their tokens, for the summary. */
export interface ClaudeUsage {
  calls: number;
  inputTokens: number;
  outputTokens: number;
  failures: number;
}

/**
 * A chooser that asks Claude `model` for each pick, adding what it spent to `usage`. A failed call
 * or an unreadable answer is warned about and counted, and leaves that pick to the lookahead bot.
 */
export function claudeChooser(client: Anthropic, model: string, usage: ClaudeUsage): StepChooser {
  return async (prompt) => {
    try {
      const response = await client.messages.create({
        model,
        max_tokens: 4000,
        system: [{ type: 'text', text: RULES, cache_control: { type: 'ephemeral' } }],
        messages: [{ role: 'user', content: promptText(prompt) }],
        output_config: {
          effort: 'medium',
          format: {
            type: 'json_schema',
            schema: {
              type: 'object',
              properties: { reason: { type: 'string' }, choice: { type: 'integer' } },
              required: ['reason', 'choice'],
              additionalProperties: false,
            },
          },
        },
      });
      usage.calls++;
      usage.inputTokens +=
        response.usage.input_tokens + (response.usage.cache_read_input_tokens ?? 0);
      usage.outputTokens += response.usage.output_tokens;
      const text = response.content.flatMap((block) => (block.type === 'text' ? [block.text] : []));
      return (JSON.parse(text.join('')) as { choice: number }).choice;
    } catch (error) {
      usage.failures++;
      console.warn('The Claude player could not pick; the lookahead bot picks instead.', error);
      return undefined;
    }
  };
}
