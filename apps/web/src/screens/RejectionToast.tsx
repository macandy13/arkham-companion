import { useTranslation } from 'react-i18next';
import type { BoardView, Rejection } from '@arkham/engine';
import { Notice } from './Notice';
import { rejectionText } from './rejectionText';

/**
 * Says why the last action was refused (`OpenGame.rejection`) in the players' words, naming the
 * cards and investigators it is about, read from `board` (`rejectionText`). A `Notice` with OK.
 */
export function RejectionToast({
  rejection,
  board,
  onDismiss,
}: {
  rejection: Rejection;
  board: BoardView;
  onDismiss: () => void;
}) {
  const { t, i18n } = useTranslation();

  return (
    <Notice
      role="alert"
      kicker={t('toast.label')}
      actions={[{ label: t('toast.dismiss'), onClick: onDismiss }]}
    >
      <p>{rejectionText(t, i18n.language, board, rejection)}</p>
    </Notice>
  );
}
