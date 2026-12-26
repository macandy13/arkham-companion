import type { EngineContext } from './cards';
import { execute } from './execute';
import {
  skillTestContext,
  skillTestSuggestion,
  type SkillTestContext,
  type SkillTestInput,
} from './skill_modifiers';
import type { ChaosToken, Decision, GameState, SkillTestSuggestion } from './state';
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

/**
 * The suggestion for a pending `skillTestResult` decision with what the players entered so far,
 * valued on the board as the drawn tokens' revealed effects leave it (`boardAsRevealed`), as the
 * screen's (`BoardView.skillTest`); `undefined` where `skillTestContext` has no test. The UI
 * calls this whenever the players change their modifier or reveal a token (see `SkillTestInput`
 * for when that happens), and the play tester answers with it.
 */
export function suggestSkillTest(
  ctx: EngineContext,
  state: GameState,
  decision: Decision,
  input: SkillTestInput = {},
): SkillTestSuggestion | undefined {
  const test = skillTestContext(state, decision);
  if (test === undefined) return undefined;
  return skillTestSuggestion(
    ctx,
    boardAsRevealed(ctx, state, test, input.tokens ?? []),
    test,
    input,
  );
}
