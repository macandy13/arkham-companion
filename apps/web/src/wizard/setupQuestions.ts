import { scenario, type ChooseStep, type SetupStep } from '@arkham/engine';

/** The players' answer to each setup question, by the question's key (`SetupOptions.choices`). */
export type SetupAnswers = Readonly<Record<string, string>>;

/**
 * The setup questions `setup` asks before the game starts (`ChooseStep`), each answered with the
 * players' pick in `picked` or, until they pick, its first option, as the difficulty starts on
 * Standard: the screen always shows an answer, and the setup always gets one.
 */
export function setupQuestions(
  setup: readonly SetupStep[],
  picked: SetupAnswers = {},
): readonly { readonly question: ChooseStep; readonly answer: string }[] {
  return scenario.setupChoicesOf(setup).map((question) => {
    const pick = picked[question.key];
    const offered = question.options.some(({ key }) => key === pick);
    return {
      question,
      answer: offered && pick !== undefined ? pick : (question.options[0]?.key ?? ''),
    };
  });
}

/** `setupQuestions`' answers as the setup takes them (`SetupOptions.choices`). */
export function setupAnswers(setup: readonly SetupStep[], picked: SetupAnswers = {}): SetupAnswers {
  return Object.fromEntries(
    setupQuestions(setup, picked).map(({ question, answer }) => [question.key, answer]),
  );
}
