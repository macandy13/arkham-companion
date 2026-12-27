import { useTranslation } from 'react-i18next';
import type { ActView, BoardView, InvestigatorView } from '@arkham/engine';
import { CardDialog } from '../screens/CardDialog';
import { usePlay } from '../screens/PlayContext';
import { useCluePayment } from '../screens/CluePaymentDialog';

/**
 * The act the group could still advance before the round's last turn ends, if this turn is that
 * last one: the first current act the investigators advance by spending clues whose clues they
 * hold. The rules let them spend those clues only during an investigator's turn (RR "Clues"), so
 * once the last turn of the investigation phase ends they would have to wait for the next round.
 * Undefined while another active investigator still has a turn to take this round.
 */
export function actToAdvanceBeforeRoundEnds(
  board: BoardView,
  ending: InvestigatorView,
): ActView | undefined {
  const turnsLeft = board.investigators.some(
    (other) => other.id !== ending.id && other.status === 'active' && other.turnTaken === undefined,
  );
  if (turnsLeft) return undefined;
  return board.acts.find(
    ({ advance }) => advance?.kind === 'spendClues' && advance.held >= advance.threshold,
  );
}

/**
 * Asked as the round's last turn ends (`TurnControls`' End) while the group holds the clues to
 * advance the act (`actToAdvanceBeforeRoundEnds`): Advance spends them now, asking who pays where
 * the players can split it (`useCluePayment`), and keeps the turn running, so the players read the
 * act's back and then end the turn; End turn ends it without advancing, since the players may
 * keep their clues on purpose. The × and Escape go back to the turn.
 */
export function AdvanceBeforeRoundEnds({
  board,
  act,
  onClose,
}: {
  board: BoardView;
  act: ActView;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { actions, busy } = usePlay();
  const { dialog, pay } = useCluePayment(board);
  const threshold = act.advance?.threshold;
  return (
    <>
      <CardDialog
        name="advance-before-round-ends"
        card={board.cardFace(act.id)}
        kicker={t('advanceBeforeRoundEnds.kicker', { card: act.name })}
        title={t('advanceBeforeRoundEnds.title', { card: act.name })}
        onCancel={onClose}
        onClose={onClose}
      >
        <p>{t('advanceBeforeRoundEnds.why', { count: threshold })}</p>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            pay(threshold, act.id, (spend) => {
              onClose();
              void actions.advanceAct(spend, act.id);
            });
          }}
        >
          <footer>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                onClose();
                void actions.endTurn();
              }}
            >
              {t('investigators.endTurn')}
            </button>
            <button type="submit" disabled={busy}>
              {t('header.advanceAct')}
            </button>
          </footer>
        </form>
      </CardDialog>
      {dialog}
    </>
  );
}
