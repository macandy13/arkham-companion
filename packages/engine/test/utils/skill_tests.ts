import {
  type PlayTable,
  type ChaosToken,
  type Event,
  type GameBuilder,
  type GameState,
  type InstanceId,
  type InvestigatorId,
  type SkillTestOutcome,
} from '../../src/index';
import { answer, takeWounds } from './decisions';
import { runFrom, stateAfter } from './scenario';

/** A willpower test of `investigator` against `card`, answered with the tokens the app drew. */
export interface AnsweredTest {
  readonly investigator: InvestigatorId;
  readonly card: InstanceId;
  readonly outcome: SkillTestOutcome;
  /** The tokens the app drew for the test (`ResolveDecision.revealed`). */
  readonly revealed: readonly ChaosToken[];
  /** The same tokens as they resolve, when one is treated as another (`ResolveDecision.resolved`). */
  readonly resolved?: readonly ChaosToken[];
  /** How much the test passed or failed by, when the answer says it (`ResolveDecision.margin`). */
  readonly margin?: number;
}

/**
 * The state after `investigator` tests their willpower against `card` (difficulty 3, nothing on
 * pass or fail) in the game `table` starts, answers it with `outcome` for the drawn `revealed`
 * tokens, and takes in full each wound the card then deals them, with the events from the answer
 * on: for tests of what the tokens do beyond their value (`tokenEffectCommands`).
 */
export function answerTest(
  table: GameBuilder,
  { investigator, card, outcome, revealed, resolved, margin }: AnsweredTest,
): { state: GameState; events: Event[] } {
  const { context, state } = table.start();
  const asked = stateAfter(context, state, {
    type: 'TestSkill',
    investigatorId: investigator,
    cardId: card,
    test: { skill: 'willpower', difficulty: 3 },
    onPass: [],
    onFail: [],
  });
  let answered = runFrom(context, asked, [
    {
      ...answer(`test:${card}`, outcome),
      revealed,
      ...(resolved === undefined ? {} : { resolved }),
      ...(margin === undefined ? {} : { margin }),
    },
  ]);
  while (answered.state.pending.some(({ id }) => id === `wounds:${card}:${investigator}`)) {
    const taken = runFrom(context, answered.state, [takeWounds(card, investigator)]);
    answered = { state: taken.state, events: [...answered.events, ...taken.events] };
  }
  return answered;
}

/** The state after `answerTest`, for tests that check only the outcome. */
export function afterAnsweredTest(table: GameBuilder, test: AnsweredTest): GameState {
  return answerTest(table, test).state;
}

/** The difficulty of an investigate action `investigator` takes at `table`, its test left open. */
export function investigationDifficulty(
  table: PlayTable,
  investigator: InvestigatorId,
): number | undefined {
  table.investigate(investigator, { result: 'open' });
  return table.state.pending[0]?.skillTest?.difficulty;
}
