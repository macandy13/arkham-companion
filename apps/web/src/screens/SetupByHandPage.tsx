import { useTranslation } from 'react-i18next';
import type { DecisionView } from '@arkham/engine';
import { usePlay } from './PlayContext';
import { TaskRows } from './TaskRows';

/**
 * The page of a setup step the players carry out at the table (`isSetupByHandStep`, MF.4d), in the
 * look of every job at the table: the step's instruction as a row to tick off (`TaskRows`) under
 * the "At the table" title the dialog takes for it (`decisionHeading`), then Undo and the brass
 * Done, which answers it whatever is ticked, as the game can't check the table.
 */
export function SetupByHandPage({ decision }: { decision: DecisionView }) {
  const { t } = useTranslation();
  const { actions, busy } = usePlay();
  const [done] = decision.options;
  return (
    <>
      <TaskRows
        label={t('tableTasks.title')}
        tasks={[{ kind: 'effect', text: t(decision.prompt, { defaultValue: decision.prompt }) }]}
      />
      <footer>
        <button type="button" disabled={busy} onClick={() => void actions.undo()}>
          {t('header.undo')}
        </button>
        <button
          type="button"
          data-primary
          disabled={busy || done === undefined}
          onClick={() => done !== undefined && void actions.answer(done)}
        >
          {t('tableTasks.done')}
        </button>
      </footer>
    </>
  );
}
