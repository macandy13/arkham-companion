import { useTranslation } from 'react-i18next';
import type { BoardView } from '@arkham/engine';
import type { DraggedMove } from '../map/MapBoard';
import { Notice } from './Notice';

/**
 * The notice after a pawn's drag played a move action (`MapBoard.onDragMove`): who moved where and
 * the actions it cost, with Undo, Make free and OK. A drag reads as a move made at the table, so
 * the notice says what the app counted off, and Make free takes it back and moves again as a free
 * move a card grants (`GameActions.move` with `'free'`), which costs no action and provokes no
 * attack of opportunity. The screen shows it until the next step.
 */
export function MoveNotice({
  board,
  move,
  busy,
  onUndo,
  onMakeFree,
  onDismiss,
}: {
  board: BoardView;
  move: DraggedMove;
  busy: boolean;
  onUndo: () => void;
  onMakeFree: () => void;
  onDismiss: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Notice
      kicker={t('moveNotice.label')}
      data-part="move"
      actions={[
        { label: t('header.undo'), onClick: onUndo, disabled: busy },
        { label: t('moveNotice.makeFree'), onClick: onMakeFree, disabled: busy },
        { label: t('notice.dismiss'), onClick: onDismiss },
      ]}
    >
      <p>
        {t('moveNotice.moved', {
          name: board.investigator(move.investigator).name,
          location: board.location(move.to).name,
          count: move.actions,
        })}
      </p>
    </Notice>
  );
}
