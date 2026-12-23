import {
  scenario,
  type ChooseStep,
  type Difficulty,
  type LogFacts,
  type ScenarioDefinition,
  type SetupStep,
} from '@arkham/engine';

/** The players' answer to each setup question, by the question's key (`SetupOptions.choices`). */
export type SetupAnswers = Readonly<Record<string, string>>;

/**
 * The setup questions `setup` asks before the game starts (`ChooseStep`) with the log's `facts`
 * (`scenario.setupFacts`), each answered with the players' pick in `picked` or, until they pick,
 * its first option, as the difficulty starts on Standard: the screen always shows an answer, and
 * the setup always gets one. A question the log or an earlier answer rules out is left out
 * (`setupChoicesOf`), so the screen asks only what the setup will read.
 */
export function setupQuestions(
  setup: readonly SetupStep[],
  facts: LogFacts,
  picked: SetupAnswers = {},
): readonly { readonly question: ChooseStep; readonly answer: string }[] {
  return scenario.setupChoicesOf(setup, { facts, choices: picked }).map((question) => {
    const pick = picked[question.key];
    const offered = question.options.some(({ key }) => key === pick);
    return {
      question,
      answer: offered && pick !== undefined ? pick : (question.options[0]?.key ?? ''),
    };
  });
}

/** `setupQuestions`' answers as the setup takes them (`SetupOptions.choices`). */
export function setupAnswers(
  setup: readonly SetupStep[],
  facts: LogFacts,
  picked: SetupAnswers = {},
): SetupAnswers {
  return Object.fromEntries(
    setupQuestions(setup, facts, picked).map(({ question, answer }) => [question.key, answer]),
  );
}

/**
 * The facts a new game's setup reads: no campaign log yet (a campaign's first scenario starts from
 * an empty one too), the picked difficulty and the seats, at least one while none is picked.
 */
export function newGameFacts(
  definition: ScenarioDefinition,
  difficulty: Difficulty,
  seats: number,
): LogFacts {
  return scenario.setupFacts(definition, { difficulty, playerCount: Math.max(seats, 1) });
}
