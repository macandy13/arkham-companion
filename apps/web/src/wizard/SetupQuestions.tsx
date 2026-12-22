import type { SetupStep } from '@arkham/engine';
import { useTranslation } from 'react-i18next';
import { setupQuestions, type SetupAnswers } from './setupQuestions';

interface SetupQuestionsProps {
  /** The setup of the scenario to start (`ScenarioDefinition.setup`). */
  readonly setup: readonly SetupStep[];
  /** What the players picked so far; a question without a pick shows its first option. */
  readonly picked: SetupAnswers | undefined;
  /** All answers after the players picked another option. */
  readonly onChange: (answers: SetupAnswers) => void;
}

/**
 * The setup questions a scenario asks before the game starts (New Horizons: search during the day
 * or after dark), each a segmented row of its options like the difficulty: in the new game
 * wizard's setup step and in the campaign's next scenario dialog. Nothing when it asks none.
 */
export function SetupQuestions({ setup, picked, onChange }: SetupQuestionsProps) {
  const { t } = useTranslation();
  const questions = setupQuestions(setup, picked);

  return questions.map(({ question, answer }) => (
    <fieldset key={question.key} data-segmented>
      <legend>{t(question.key)}</legend>
      {question.options.map((option) => (
        <label key={option.key}>
          <input
            type="radio"
            name={question.key}
            checked={answer === option.key}
            onChange={() => onChange({ ...picked, [question.key]: option.key })}
          />
          {t(option.key)}
        </label>
      ))}
    </fieldset>
  ));
}
