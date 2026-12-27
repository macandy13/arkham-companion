import { useTranslation } from 'react-i18next';
import type { ScenarioId } from '@arkham/engine';
import { findScenario } from '../scenarios/scenarioCatalog';
import { ModalDialog } from '../screens/ModalDialog';

/**
 * "The scenario is over" for an ended game whose resolution the campaign log holds already
 * (`OpenGame.inLog`): the players wrote it, then took the end back on the board and played on. The
 * log takes a scenario once, so there is nothing left to write; the dialog says so and opens the
 * log, where the campaign goes on, instead of leaving the players at a board that leads nowhere.
 * "Not yet" keeps them at the board, as in the resolution dialog.
 */
export function ResolutionInLogDialog({
  scenarioId,
  busy,
  onOpenLog,
  onLater,
}: {
  readonly scenarioId: ScenarioId;
  /** Steps are still being stored, so the log may not show the board's last change yet. */
  readonly busy: boolean;
  readonly onOpenLog: () => void;
  readonly onLater: () => void;
}) {
  const { t } = useTranslation();
  const scenario = findScenario(scenarioId);
  return (
    <ModalDialog id="resolution" aria-labelledby="resolution-title" onCancel={onLater}>
      <hgroup>
        {scenario && <p>{t(scenario.nameKey)}</p>}
        <h2 id="resolution-title">{t('resolution.over')}</h2>
      </hgroup>
      <p>{t('resolution.inLog.text')}</p>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          onOpenLog();
        }}
      >
        <footer>
          <button type="button" onClick={onLater}>
            {t('resolution.later')}
          </button>
          <button type="submit" disabled={busy}>
            {t('resolution.inLog.open')}
          </button>
        </footer>
      </form>
    </ModalDialog>
  );
}
