import { assertNever } from '@arkham/util';
import { deferredOutcomes } from './abilities/resolve';
import { conditionHolds } from './abilities/conditions';
import type { OpenedWindow } from './abilities/window_listeners';
import { cardStats, type EngineContext, type TokenRule, type TokenRuleEffect } from './cards';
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
import type { ChaosToken, Decision, GameState, SkillTestOutcome } from './state';

/**
 * The effects with `timing` the symbol tokens a skill test revealed have beyond their value
 * (`SymbolTokenEffect.effects`), as `ResolveEffect`s to run once the players answer the test, in
 * the order the tokens came out and each token's sentences in printed order. `handle` runs the
 * `revealed` ones before the abilities that wait for the test's outcome, as the chaos symbol
 * effects are applied before the result is determined (Rules Reference, Appendix I, ST.4), and
 * the `failed` ones ("If you fail, …") after those abilities, with the test's results (ST.7), as
 * they depend on the outcome, and the `afterFailedTest` ones once the test has ended (ST.8). Those
 * with `unlessPassedBy` resolve for a narrow pass too, a pass without a margin counting as by 0. Each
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
  // Without a margin in the answer, a fail counts as one by 1, as for a test's own outcomes.
  const margin = command.margin ?? (outcome === 'fail' ? 1 : 0);
  return symbolEffects(ctx, state, tokens, timing, { outcome, opened, margin });
}

/**
 * The `revealed` effects of the symbol `tokens` drawn for `test`, as `tokenEffectCommands` runs
 * them once the players answer, for the board the test's values are read from before that
 * (`boardAsRevealed`). They come before the result is determined (ST.4), so they read no outcome
 * and no margin: their window names a pass only because a test's window carries one. None for a
 * test about no card, which no answer in the app resolves, so its tokens resolve at the table.
 */
export function revealedEffectCommands(
  ctx: EngineContext,
  state: GameState,
  test: SkillTestContext,
  tokens: readonly ChaosToken[],
): Command[] {
  if (test.subject === undefined) return [];
  const opened: OpenedWindow = {
    window: { on: 'tested', outcome: 'pass', ...(test.action ? { action: test.action } : {}) },
    scope: 'self',
    cardId: test.subject,
    investigatorId: test.investigatorId,
    ...(test.locationId === undefined ? {} : { locationId: test.locationId }),
  };
  return symbolEffects(ctx, state, tokens, 'revealed', { outcome: 'pass', opened, margin: 0 });
}

/** How the test ended, as its token effects read it: the outcome, its margin and its window. */
interface AnsweredTest {
  outcome: SkillTestOutcome;
  opened: OpenedWindow;
  margin: number;
}

/**
 * The effects with `timing` of the symbol `tokens` on the reference card side for the game's
 * difficulty, in the order the tokens came out and each token's sentences in printed order, each
 * whose condition holds in the test's window, with the test's margin applied.
 */
function symbolEffects(
  ctx: EngineContext,
  state: GameState,
  tokens: readonly ChaosToken[],
  timing: TokenEffect['timing'],
  answered: AnsweredTest,
): Command[] {
  const { opened, margin } = answered;
  const side = ctx.scenario?.reference[pickReferenceSide(state.meta.difficulty)];
  return tokens
    .filter(isSymbolToken)
    .flatMap((token) =>
      (side?.[token]?.effects ?? [])
        .filter((effect) => effect.timing === timing && applies(ctx, state, effect, answered))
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

/** Whether `effect` applies to the answered test: its timing and its condition. */
function applies(
  ctx: EngineContext,
  state: GameState,
  effect: TokenEffect,
  { outcome, opened, margin }: AnsweredTest,
): boolean {
  const narrowPass = outcome === 'pass' && margin < (effect.unlessPassedBy ?? 0);
  if (!narrowPass && !timingFits(effect.timing, outcome)) return false;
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
 * tester reveal another (`tokensRevealingAnother`), and the location's `TokenRule`: one extra
 * reveal (`revealAdditional`: Lakeside while investigating, Wooden Bridge while evading; once per
 * test, so never more than one), or the first of some tokens revealing another
 * (`firstRevealsAnother`, Mu in every test of an investigator there, whichever location the test
 * is against). The draw (`drawTokens`, `continueDraw`) and the odds (`skillTestOdds`) take them.
 */
export function revealRules(
  ctx: EngineContext,
  state: GameState,
  test: Pick<SkillTestContext, 'investigatorId' | 'locationId' | 'action' | 'subject'>,
): RevealRules {
  const { investigatorId, locationId } = test;
  const effects = locationTokenRules(ctx, state, test);
  const firstRevealing = effects.flatMap((effect) =>
    effect.kind === 'firstRevealsAnother' ? effect.tokens : [],
  );
  return {
    revealing: tokensRevealingAnother(ctx, state, investigatorId, locationId),
    ...(firstRevealing.length === 0 ? {} : { firstRevealing }),
    extra: effects.some((effect) => effect.kind === 'revealAdditional') ? 1 : 0,
  };
}

/**
 * The effects of the location `TokenRule`s that hold for `test`: the investigated location's for
 * an investigation ("while investigating this location", which In the Know puts elsewhere), the
 * tester's location's for any other ("an evasion attempt at this location", "while you are at Mu").
 */
function locationTokenRules(
  ctx: EngineContext,
  state: GameState,
  test: Pick<SkillTestContext, 'locationId' | 'action' | 'subject'>,
): TokenRuleEffect[] {
  const { locationId, action, subject } = test;
  const investigated = action === 'investigate' ? (subject ?? locationId) : undefined;
  const ruleOf = (at: InstanceId | undefined): TokenRule | undefined => {
    const location = at === undefined ? undefined : state.cards[at];
    return location && cardStats(ctx.cards, location.code).tokenRule;
  };
  const atInvestigated = ruleOf(investigated);
  const atTester = ruleOf(locationId);
  return [
    ...(atInvestigated?.during === 'investigate' ? [atInvestigated.effect] : []),
    ...(atTester !== undefined &&
    atTester.during !== 'investigate' &&
    (atTester.during === undefined || atTester.during === action)
      ? [atTester.effect]
      : []),
  ];
}
