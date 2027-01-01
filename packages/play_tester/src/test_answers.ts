import {
  drawTokens,
  suggestSkillTest,
  type ChaosToken,
  type Decision,
  type InvestigatorId,
  type PlayTable,
  type SkillTestResult,
} from '@arkham/engine';
import type { SeededRandom } from './run';
import type { Step } from './steps';

/**
 * The most a token the engine cannot value (the elder sign, a symbol without a number) adds or
 * takes away; the bot picks a modifier in this range for it, as the players would read their card.
 */
const UNKNOWN_TOKEN_RANGE = 2;

/**
 * Whether the bot answers `decision` by drawing a chaos token: a skill test of one investigator,
 * whose skill the engine knows (`suggestSkillTest`), with tokens in the bag, and the only open test
 * of that investigator, since `resolveTest` names the test by who takes it. Any other test (one
 * decided by the lead or the group, a second one of the same investigator) is answered like any
 * other decision.
 */
export function answersByDraw(table: PlayTable, decision: Decision): boolean {
  const { decider } = decision;
  return (
    decider.kind === 'investigator' &&
    table.state.chaosBag.length > 0 &&
    suggestSkillTest(table.ctx, table.state, decision) !== undefined &&
    table.state.pending.filter(
      (pending) =>
        pending.kind === 'skillTestResult' &&
        pending.decider.kind === 'investigator' &&
        pending.decider.investigatorId === decider.investigatorId,
    ).length === 1
  );
}

/**
 * The answer to the first open skill test the bot answers by drawing (`answersByDraw`): tokens
 * drawn from the scenario's chaos bag as the players draw them, and the pass or fail that follows
 * (`drawnResult`). None while no such test is open.
 */
export function drawnTestAnswer(table: PlayTable, random: SeededRandom): Step | undefined {
  const decision = openDrawnTest(table);
  if (!decision) return undefined;
  const drawn = drawnResult(table, decision, random);
  if (!drawn) return undefined;
  const { name } = table.board.investigator(drawn.investigator);
  return { verb: 'resolveTest', investigator: name, tokens: drawn.tokens, result: drawn.result };
}

/**
 * The answer of a superman investigator (the `superman` play style) to `decision`, an open test
 * the bot answers by drawing (`answersByDraw`): the tokens drawn as the players draw them, then a
 * pass whatever they show, with the most a pass can confirm (`supermanAmount`). Its step replays
 * like any other, as the result is part of it. None for a test the bot doesn't draw for.
 */
export function supermanAnswer(
  table: PlayTable,
  decision: Decision,
  random: SeededRandom,
): Step | undefined {
  const drawn = drawnResult(table, decision, random);
  if (!drawn) return undefined;
  const { name } = table.board.investigator(drawn.investigator);
  const amount = supermanAmount(table, decision);
  return {
    verb: 'resolveTest',
    investigator: name,
    tokens: drawn.tokens,
    result: 'pass',
    ...(amount !== undefined && { amount }),
  };
}

/**
 * What a superman's pass of `decision` confirms: every clue the investigation may take, or the
 * damage that defeats the attacked enemy in one hit, within the range the table offers (an enemy
 * that takes only 1 damage an attack still takes 1). None when the pass has no count to set.
 */
function supermanAmount(table: PlayTable, decision: Decision): number | undefined {
  const range = decision.options.find(({ id }) => id === 'pass')?.amounts?.amount;
  if (!range) return undefined;
  const enemy =
    decision.skillTest?.action === 'fight' && decision.subject !== undefined
      ? table.board.enemy(decision.subject)
      : undefined;
  const wanted =
    enemy?.health === undefined
      ? (range.max ?? range.default)
      : Math.max(enemy.health - (enemy.damage ?? 0), range.default);
  return Math.min(wanted, range.max ?? wanted);
}

/** The first open skill test the bot answers by drawing (`answersByDraw`), if any. */
export function openDrawnTest(table: PlayTable): Decision | undefined {
  return table.state.pending.find((pending) => answersByDraw(table, pending));
}

/**
 * The result of `decision` with tokens drawn as the players draw them (`drawTokens`: another
 * while the last says so), valued by `suggestSkillTest` with the players' `modifier` (committed
 * icons, a weapon) and a random one for tokens it cannot value, and its margin either way.
 */
export function drawnResult(
  table: PlayTable,
  decision: Decision,
  random: SeededRandom,
  modifier = 0,
):
  | {
      readonly investigator: InvestigatorId;
      readonly tokens: readonly ChaosToken[];
      readonly result: SkillTestResult;
      readonly margin: number;
    }
  | undefined {
  if (decision.decider.kind !== 'investigator' || decision.skillTest === undefined)
    return undefined;
  const tokens = drawTokens(
    table.board.chaosBag,
    [],
    () => random.fraction(),
    table.board.revealRules(decision.decider.investigatorId, decision.skillTest, decision.subject),
  );
  const valued = suggestSkillTest(table.ctx, table.state, decision, { tokens, modifier });
  const suggestion =
    valued && valued.unknownTokens.length > 0
      ? suggestSkillTest(table.ctx, table.state, decision, {
          tokens,
          modifier: modifier + random.below(2 * UNKNOWN_TOKEN_RANGE + 1) - UNKNOWN_TOKEN_RANGE,
        })
      : valued;
  if (!suggestion) return undefined;
  const result: SkillTestResult =
    suggestion.outcome === 'pass' ? 'pass' : { failedBy: suggestion.margin };
  return {
    investigator: decision.decider.investigatorId,
    tokens,
    result,
    margin: suggestion.margin,
  };
}
