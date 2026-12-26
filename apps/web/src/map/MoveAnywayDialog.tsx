import { useTranslation } from 'react-i18next';
import type { BoardView, InstanceId, InvestigatorId } from '@arkham/engine';
import { ConfirmDialog } from '../screens/ConfirmDialog';
import { usePlay } from '../screens/PlayContext';

/**
 * Why the move action can't take an investigator to a location (`moveAnywayReason`): it doesn't
 * connect to theirs, or they have too few actions left for what the move costs.
 */
export type MoveAnywayReason = 'notConnected' | 'noActions';

/**
 * Why `investigator` can't take the move action to `to` now, or nothing when the move action can
 * go there, they are there already, or a barrier stops every move into it. A card may still move
 * them (Shortcut moves to a connected location without an action, Astral Travel to one
 * that isn't connected), which `MoveAnywayDialog` offers after saying why.
 */
export function moveAnywayReason(
  board: BoardView,
  investigator: InvestigatorId,
  to: InstanceId,
): MoveAnywayReason | undefined {
  const from = board.locationOf(investigator);
  // A barrier (`forbidden` moveInto: Locked Door's kind) stops every move, a card's too.
  if (from === to || board.location(to).forbidden?.includes('moveInto') === true) return undefined;
  if (from === undefined || !board.connectedTo(from).includes(to)) return 'notConnected';
  if (board.investigator(investigator).actions < board.actionCost(investigator, 'move', { to }))
    return 'noActions';
  return undefined;
}

/**
 * Asks whether a card effect moves `investigator` to `to` though the move action can't (`reason`): it
 * says why the rules refuse it and which kind of card effect allows it (one that moves anywhere
 * for a location not connected, Astral Travel; one that moves without an action, Shortcut, for
 * too few actions; or one that moves as part of what it does, a successful Explore), and its
 * confirm moves them as a
 * card does (`GameActions.move` by card: no action, no connection needed, no attack of
 * opportunity). From the map's drag and the location details.
 */
export function MoveAnywayDialog({
  board,
  investigator,
  to,
  reason,
  onClose,
}: {
  board: BoardView;
  investigator: InvestigatorId;
  to: InstanceId;
  reason: MoveAnywayReason;
  onClose: () => void;
}) {
  const { actions } = usePlay();
  const { t } = useTranslation();
  const name = board.investigator(investigator).name;
  const location = board.location(to).name;
  const from = board.locationOf(investigator);
  return (
    <ConfirmDialog
      kicker={t('moveAnyway.kicker')}
      title={t('moveAnyway.title', { name, location })}
      confirmLabel={t('moveAnyway.confirm')}
      onConfirm={() => {
        onClose();
        void actions.move(to, { byCard: investigator });
      }}
      onCancel={onClose}
    >
      <p>
        {reason === 'notConnected'
          ? t('moveAnyway.notConnected', {
              location,
              from: from === undefined ? t('investigators.offMap') : board.location(from).name,
            })
          : t('moveAnyway.noActions', { name })}
      </p>
      <p>{t(`moveAnyway.byCard.${reason}`, { name })}</p>
      <p>{t('moveAnyway.moveCosts')}</p>
    </ConfirmDialog>
  );
}
