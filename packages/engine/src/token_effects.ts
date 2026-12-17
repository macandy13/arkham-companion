import { conditionHolds } from './abilities/resolve';
import type { OpenedWindow } from './abilities/windows';
import type { EngineContext } from './cards';
import type { Command, ResolveEffect } from './commands';
import { answerOutcome, pendingDecision } from './decisions';
import { pickReferenceSide, SYMBOL_TOKENS, type SymbolToken, type TokenEffect } from './scenario';
import type { ChaosToken, Decision, GameState, SkillTestOutcome } from './state';

/**
 * The effects the symbol tokens a skill test revealed have beyond their value
 * (`SymbolTokenEffect.effects`), as `ResolveEffect`s to run once the players answer the test, in
 * the order the tokens came out and each token's sentences in printed order. They resolve before
 * the test's results and the abilities that wait for its outcome, as the chaos symbol effects are
 * applied before the result is determined (Rules Reference, Appendix I, ST.4); one that applies
 * "if you fail" reads the answer. Each is the test's: the window names the tested card, the
 * tester ("you") and their location ("your location"). Nothing for an answer that is not to one
 * investigator's test, or that lists no revealed tokens.
 */
export function tokenEffectCommands(
  ctx: EngineContext,
  state: GameState,
  command: Command,
): ResolveEffect[] {
  if (command.type !== 'ResolveDecision' || command.revealed === undefined) return [];
  const decision = pendingDecision(state, command.decisionId);
  const outcome = answerOutcome(command);
  const opened = decision && testWindow(state, decision, outcome);
  if (opened === undefined) return [];
  const side = ctx.scenario?.reference[pickReferenceSide(state.meta.difficulty)];
  return command.revealed.filter(isSymbolToken).flatMap((token) =>
    (side?.[token]?.effects ?? [])
      .filter((effect) => applies(ctx, state, effect, outcome, opened))
      .flatMap((effect) =>
        effect.effects.map((each): ResolveEffect => ({
          type: 'ResolveEffect',
          effect: each,
          opened,
        })),
      ),
  );
}

/** The window a token effect of `decision`'s test resolves in, or none for a group's test. */
function testWindow(
  state: GameState,
  decision: Decision,
  outcome: SkillTestOutcome,
): OpenedWindow | undefined {
  const { skillTest, subject, decider } = decision;
  if (skillTest === undefined || subject === undefined || decider.kind !== 'investigator')
    return undefined;
  const tester = state.investigators.find(({ id }) => id === decider.investigatorId);
  return {
    window: {
      on: 'tested',
      outcome,
      ...(skillTest.action === undefined ? {} : { action: skillTest.action }),
    },
    scope: 'self',
    cardId: subject,
    investigatorId: decider.investigatorId,
    ...(tester?.locationId === undefined ? {} : { locationId: tester.locationId }),
  };
}

/** Whether `effect` applies to a test answered with `outcome`: its timing and its condition. */
function applies(
  ctx: EngineContext,
  state: GameState,
  effect: TokenEffect,
  outcome: SkillTestOutcome,
  opened: OpenedWindow,
): boolean {
  if (effect.timing === 'failed' && outcome !== 'fail') return false;
  return effect.condition === undefined || conditionHolds(ctx, state, effect.condition, opened);
}

function isSymbolToken(token: ChaosToken): token is SymbolToken {
  return (SYMBOL_TOKENS as readonly ChaosToken[]).includes(token);
}
