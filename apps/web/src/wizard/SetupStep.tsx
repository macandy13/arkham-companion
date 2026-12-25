import type { Difficulty } from '@arkham/engine';
import { useTranslation } from 'react-i18next';
import { SetupQuestions } from './SetupQuestions';
import { newGameFacts } from './setupQuestions';
import { DIFFICULTIES, setupAskedFor, type WizardChoices } from './wizardState';

interface SetupStepProps {
  readonly choices: WizardChoices;
  readonly onChange: (changes: Partial<WizardChoices>) => void;
}

/**
 * Second wizard step, after the scenario or campaign (`TargetCovers`): the difficulty, and the
 * setup questions the scenario to start asks (`SetupQuestions`; none for a campaign that opens
 * with a prologue, `setupAskedFor`). How much
 * the players rely on the helpers is a setting (`Settings.reliance`), not part of the setup.
 */
export function SetupStep({ choices, onChange }: SetupStepProps) {
  const { t } = useTranslation();
  const scenario = setupAskedFor(choices);

  return (
    <>
      <fieldset data-segmented>
        <legend>{t('wizard.difficulty')}</legend>
        {DIFFICULTIES.map((difficulty: Difficulty) => (
          <label key={difficulty}>
            <input
              type="radio"
              name="difficulty"
              checked={choices.difficulty === difficulty}
              onChange={() => onChange({ difficulty })}
            />
            {t(`wizard.difficulties.${difficulty}`)}
          </label>
        ))}
      </fieldset>
      {scenario && (
        <SetupQuestions
          setup={scenario.definition.setup}
          facts={newGameFacts(scenario.definition, choices.difficulty, choices.seats.length)}
          picked={choices.setupChoices}
          onChange={(setupChoices) => onChange({ setupChoices })}
        />
      )}
    </>
  );
}
