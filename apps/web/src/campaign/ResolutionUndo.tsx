import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { WrittenKind } from '../state/app_state';
import { Notice } from '../screens/Notice';

/**
 * The toast under the campaign log after a resolution or an interlude (`kind`) was written into it
 * (`AppState.writtenResolution`): the entries are in ink now, and "Undo" takes them back out
 * (`AppState.undoResolution`), so the game proposes its resolution, or the campaign its
 * interlude, again. "OK" keeps them. A `Notice`.
 */
export function ResolutionUndo({
  kind,
  onUndo,
  onDismiss,
}: {
  readonly kind: WrittenKind;
  readonly onUndo: () => Promise<void>;
  readonly onDismiss: () => void;
}) {
  const { t } = useTranslation();
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  return (
    <Notice
      id="resolution-written"
      kicker={t('resolution.written.label')}
      actions={[
        {
          label: t('resolution.written.undo'),
          disabled: busy || failed,
          onClick: () => {
            setBusy(true);
            onUndo()
              .catch((error: unknown) => {
                console.warn(`The ${kind} could not be taken back out of the log.`, error);
                setFailed(true);
              })
              .finally(() => setBusy(false));
          },
        },
        { label: t('resolution.written.dismiss'), onClick: onDismiss },
      ]}
    >
      <p>
        {t(failed ? `resolution.written.undoFailed.${kind}` : `resolution.written.text.${kind}`)}
      </p>
    </Notice>
  );
}
