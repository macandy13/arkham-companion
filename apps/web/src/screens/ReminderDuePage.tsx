import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { DecisionView } from '@arkham/engine';
import { cardText } from '../catalog/cardText';
import { usePlay } from './PlayContext';
import { TaskRows } from './TaskRows';

/**
 * The page of a reminder that came back (MF.20, a decision with a `moment`), in the look of every
 * job at the table: the reminder's words as a row to do at the table (`TaskRows`), under the
 * moment as the kicker and "At the table" as the title (`decisionHeading`), and what happens to it
 * then as pills (`DecisionView.options`): ask again next time, picked first, as most come back
 * again and again until the players get rid of them, remove the reminder, or discard its card.
 * Undo and the brass Done answer it with the picked one. On its last time it only offers Done.
 */
export function ReminderDuePage({ decision }: { decision: DecisionView }) {
  const { t } = useTranslation();
  const { actions, busy } = usePlay();
  const [first] = decision.options;
  const [picked, setPicked] = useState(first);
  const label = (option: string) => {
    const key = decision.labels?.[option] ?? option;
    return t(key, { defaultValue: key });
  };
  return (
    <>
      <TaskRows
        label={t('tableTasks.title')}
        tasks={[
          {
            kind: 'effect',
            text: cardText(decision.prompt),
            ...(decision.about === undefined ? {} : { from: decision.about }),
          },
        ]}
      />
      {decision.options.length > 1 && (
        <fieldset data-segmented>
          <legend>{t('reminders.then')}</legend>
          {decision.options.map((option) => (
            <label key={option}>
              <input
                type="radio"
                name="reminder-then"
                checked={option === picked}
                onChange={() => setPicked(option)}
              />
              {label(option)}
            </label>
          ))}
        </fieldset>
      )}
      <footer>
        <button type="button" disabled={busy} onClick={() => void actions.undo()}>
          {t('header.undo')}
        </button>
        <button
          type="button"
          data-primary
          disabled={busy || picked === undefined}
          onClick={() => picked !== undefined && void actions.answer(picked)}
        >
          {t('tableTasks.done')}
        </button>
      </footer>
    </>
  );
}
