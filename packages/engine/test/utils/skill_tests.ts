import {
  type ChaosToken,
  type GameBuilder,
  type GameState,
  type InstanceId,
  type InvestigatorId,
  type SkillTestOutcome,
} from '../../src/index';
import { answer, takeWounds } from './decisions';
import { stateAfter } from './scenario';

/** A willpower test of `investigator` against `card`, answered with the tokens the app drew. */
export interface AnsweredTest {
  readonly investigator: InvestigatorId;
  readonly card: InstanceId;
  readonly outcome: SkillTestOutcome;
  /** The tokens the app drew for the test (`ResolveDecision.revealed`). */
  readonly revealed: readonly ChaosToken[];
  /** The same tokens as they resolve, when one is treated as another (`ResolveDecision.resolved`). */
  readonly resolved?: readonly ChaosToken[];
}

/**
 * The state after `investigator` tests their willpower against `card` (difficulty 3, nothing on
 * pass or fail) in the game `table` starts, answers it with `outcome` for the drawn `revealed`
 * tokens, and takes in full each wound the card then deals them: for tests of what the tokens do
 * beyond their value (`tokenEffectCommands`).
 */
export function afterAnsweredTest(
  table: GameBuilder,
  { investigator, card, outcome, revealed, resolved }: AnsweredTest,
): GameState {
  const { context, state } = table.start();
  let after = stateAfter(
    context,
    state,
    {
      type: 'TestSkill',
      investigatorId: investigator,
      cardId: card,
      test: { skill: 'willpower', difficulty: 3 },
      onPass: [],
      onFail: [],
    },
    {
      ...answer(`test:${card}`, outcome),
      revealed,
      ...(resolved === undefined ? {} : { resolved }),
    },
  );
  while (after.pending.some(({ id }) => id === `wounds:${card}:${investigator}`))
    after = stateAfter(context, after, takeWounds(card, investigator));
  return after;
}
