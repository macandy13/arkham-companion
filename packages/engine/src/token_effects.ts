import { assertNever } from '@arkham/util';
import { conditionHolds, deferredOutcomes } from './abilities/resolve';
import type { OpenedWindow } from './abilities/windows';
import { cardStats, type EngineContext } from './cards';
import type { RevealRules, SkillTestContext } from './skill_modifiers';
import type { Command } from './commands';
import { answerOutcome, applyMargin, pendingDecision } from './decisions';
import {
  isSymbolToken,
  pickReferenceSide,
  SYMBOL_TOKENS,
  type SymbolToken,
  type TokenEffect,
} from './scenario';
import type { InstanceId, InvestigatorId } from './ids';
import type { Decision, GameState, SkillTestOutcome } from './state';

/**
 * The effects with `timing` the symbol tokens a skill test revealed have beyond their value
 * (`SymbolTokenEffect.effects`), as `ResolveEffect`s to run once the players answer the test, in
 * the order the tokens came out and each token's sentences in printed order. `handle` runs the
 * `revealed` ones before the abilities that wait for the test's outcome, as the chaos symbol
 * effects are applied before the result is determined (Rules Reference, Appendix I, ST.4), and
 * the `failed` ones ("If you fail, …") after those abilities, with the test's results (ST.7), as
 * they depend on the outcome, and the `afterFailedTest` ones once the test has ended (ST.8). Each
 * is the test's: the window names the tested card, the tester ("you") and their location ("your
 * location"). Nothing for an answer that is not to one investigator's test, or that lists no
 * revealed tokens. A token treated as another resolves the other's effects
 * (`ResolveDecision.resolved`). "For each point you fail by" (`ForEachPoint`, `ByMargin`) reads
 * the answer's margin, as a test's own outcomes do (`applyMargin`).
 */
export function tokenEffectCommands(
  ctx: EngineContext,
  state: GameState,
  command: Command,
  timing: TokenEffect['timing'],
): Command[] {
  if (command.type !== 'ResolveDecision') return [];
  const tokens = command.resolved ?? command.revealed;
  if (tokens === undefined) return [];
  const decision = pendingDecision(state, command.decisionId);
  const outcome = answerOutcome(command);
  const opened = decision && testWindow(state, decision, outcome);
  if (opened === undefined) return [];
  const side = ctx.scenario?.reference[pickReferenceSide(state.meta.difficulty)];
  // Without a margin in the answer, a fail counts as one by 1, as for a test's own outcomes.
  const margin = command.margin ?? (outcome === 'fail' ? 1 : 0);
  return tokens
    .filter(isSymbolToken)
    .flatMap((token) =>
      (side?.[token]?.effects ?? [])
        .filter(
          (effect) => effect.timing === timing && applies(ctx, state, effect, outcome, opened),
        )
        .flatMap((effect) => applyMargin(deferredOutcomes(effect.effects, opened), margin)),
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
  if (!timingFits(effect.timing, outcome)) return false;
  return effect.condition === undefined || conditionHolds(ctx, state, effect.condition, opened);
}

/** Whether an effect with `timing` resolves for a test answered with `outcome`. */
function timingFits(timing: TokenEffect['timing'], outcome: SkillTestOutcome): boolean {
  switch (timing) {
    case 'revealed':
      return true;
    case 'failed':
    case 'afterFailedTest':
      return outcome === 'fail';
    default:
      return assertNever(timing);
  }
}

/**
 * The symbol tokens that make `tester` reveal another token in a test now
 * (`SymbolTokenEffect.revealsAnother`) on the reference card side for the game's difficulty: each
 * whose condition holds with the tester as "you" and `locationId` as "your location". The draw
 * (`drawTokens`, `continueDraw`) and the odds (`skillTestOdds`) take them, as the bless and curse
 * tokens they know themselves. The board does not change while the tokens come out, so it is read
 * once for the whole draw.
 */
function tokensRevealingAnother(
  ctx: EngineContext,
  state: GameState,
  tester: InvestigatorId,
  locationId?: InstanceId,
): SymbolToken[] {
  const side = ctx.scenario?.reference[pickReferenceSide(state.meta.difficulty)];
  const view = { investigatorId: tester, ...(locationId === undefined ? {} : { locationId }) };
  return SYMBOL_TOKENS.filter((token) => {
    const reveals = side?.[token]?.revealsAnother;
    return (
      reveals !== undefined &&
      (reveals.condition === undefined || conditionHolds(ctx, state, reveals.condition, view))
    );
  });
}

/**
 * What makes `test` reveal more than one token (`RevealRules`): the symbol tokens that make the
 * tester reveal another (`tokensRevealingAnother`), and one extra reveal when the tester's location
 * adds a token to tests of the test's basic action (`CardStats.extraTokenWhile`: Lakeside while
 * investigating, Wooden Bridge while evading; once per test, so never more than one). The draw
 * (`drawTokens`, `continueDraw`) and the odds (`skillTestOdds`) take them.
 */
export function revealRules(
  ctx: EngineContext,
  state: GameState,
  test: Pick<SkillTestContext, 'investigatorId' | 'locationId' | 'action' | 'subject'>,
): RevealRules {
  const { investigatorId, locationId, action, subject } = test;
  // "While investigating this location" is the location investigated, which In the Know puts
  // elsewhere; "an evasion attempt at this location" stays where the tester is.
  const at = action === 'investigate' ? (subject ?? locationId) : locationId;
  const location = at === undefined ? undefined : state.cards[at];
  const adds =
    action !== undefined &&
    location !== undefined &&
    cardStats(ctx.cards, location.code).extraTokenWhile === action;
  return {
    revealing: tokensRevealingAnother(ctx, state, investigatorId, locationId),
    extra: adds ? 1 : 0,
  };
}
