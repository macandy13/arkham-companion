import type { EngineContext } from './cards';
import { execute } from './execute';
import type { SkillTestContext } from './skill_modifiers';
import type { ChaosToken, GameState } from './state';
import { revealedEffectCommands } from './token_effects';

/**
 * The board `test`'s values are read from once `tokens` came out: `state` with the chaos symbols'
 * revealed effects resolved (`revealedEffectCommands`), as the Rules Reference applies them at
 * ST.4, before ST.5 reads the modified skill value. So the suggestion and the odds count a breach
 * the cultist places on the location a skull reads in the same test, although the app resolves
 * those effects only once the players answer. The test's own question is left out first, as
 * the answer leaves it, since the effects follow the answer in its chain; an effect that asks
 * something stops there, as the rest waits for that answer. `state` itself where no drawn token
 * has such an effect. Throws `CommandRejected` like the answer would.
 */
export function boardAsRevealed(
  ctx: EngineContext,
  state: GameState,
  test: SkillTestContext,
  tokens: readonly ChaosToken[],
): GameState {
  const commands = revealedEffectCommands(ctx, state, test, tokens);
  if (commands.length === 0) return state;
  let board: GameState = { ...state, pending: [] };
  for (const command of commands) {
    if (board.pending.length > 0) break;
    board = execute(ctx, board, command).state;
  }
  return board;
}
