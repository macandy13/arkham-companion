import { useTranslation } from 'react-i18next';
import type { DecisionView } from '@arkham/engine';
import { cardText } from '../catalog/cardText';
import { optionLabel } from './DecisionDialog';
import { usePlay } from './PlayContext';
import { TaskRows } from './TaskRows';

/**
 * The page of a reminder that came back (MF.20, a decision with a `moment`), in the look of every
 * job at the table: the reminder's words as a row to do at the table (`TaskRows`), under the
 * moment as the kicker and "At the table" as the title (`decisionHeading`), and what happens to it
 * then as the page's answers (`DecisionView.options`), each a button that answers and closes the
 * page, as the design language has every answer that closes a page: ask again next time, drawn
 * brass as the likely one, since most come back again and again until the players get rid of
 * them; remove the reminder; or discard its card. On its last time it only offers Done. Undo
 * stays at the foot, as on every question, since the open dialog keeps the header's Undo away;
 * the answers and Undo form the page's form, as an answer page's do, which gives them its look.
 */
export function ReminderDuePage({ decision }: { decision: DecisionView }) {
  const { t } = useTranslation();
  const { actions, busy } = usePlay();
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
      <form onSubmit={(event) => event.preventDefault()}>
        <ul aria-label={t('decision.options')}>
          {decision.options.map((option, index) => (
            <li key={option}>
              <button
                type="button"
                disabled={busy}
                data-suggested={index === 0 || undefined}
                onClick={() => void actions.answer(option)}
              >
                <span aria-hidden="true">{index + 1}</span>
                <span>{optionLabel(t, decision, option)}</span>
              </button>
            </li>
          ))}
        </ul>
        <footer>
          <button type="button" disabled={busy} onClick={() => void actions.undo()}>
            {t('header.undo')}
          </button>
        </footer>
      </form>
    </>
  );
}
