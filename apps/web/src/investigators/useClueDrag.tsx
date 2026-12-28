import type { ReactNode } from 'react';
import type { BoardView, InstanceId, InvestigatorId } from '@arkham/engine';
import { locationAt } from '../map/dropTarget';
import { cardActionsOn } from '../screens/ActionRow';
import { useCluePayment } from '../screens/CluePaymentDialog';
import { headerCardAt } from '../screens/headerDropTarget';
import { TokenGhost } from '../screens/TokenGhost';
import { useTokenDrag, type TokenDragHandlers } from '../screens/useTokenDrag';
import { placeYourClues } from '@arkham/engine';
import { usePlay } from '../screens/PlayContext';

/**
 * Dragging a clue off `investigator`'s clue count (M3.11c): `handlers` for the count, and
 * `shown`, what the drag puts on the page (the clue token under the finger, `TokenGhost`, and the
 * choice of who pays an advance, `useCluePayment`). A drop
 * - on the investigator's own location places the clue there (`placeYourClues`, performed), as a card
 *   or a failed test tells them to; another location takes nothing;
 * - on an act does what its own button does, for the deck of the act it hit: an act the investigators advance by spending clues
 *   advances once they hold enough, after the players choose who pays (`advanceAct`); on an act
 *   that takes clues on it, the investigator whose turn it is takes its action that costs a clue
 *   (`OfferedCardAction.clues`, Disrupting the Ritual), whose test decides whether one lands there.
 */
export function useClueDrag(
  board: BoardView,
  investigator: InvestigatorId,
): { handlers: TokenDragHandlers; shown: ReactNode } {
  const { actions } = usePlay();
  const { dialog, pay } = useCluePayment(board);
  const dropOnAct = (actId: InstanceId) => {
    const act = board.acts.find(({ id }) => id === actId);
    const advance = act?.advance;
    if (!act || !advance) return;
    // The act asks for the clues itself when the round ends.
    if (advance.kind === 'spendCluesAtRoundEnd') return;
    if (advance.kind === 'spendClues') {
      // Between turns the advance is refused with a reason rather than ignored.
      if (!advance.unmet && advance.held >= advance.threshold)
        pay(advance.threshold, act.id, (spend) => void actions.advanceAct(spend, act.id));
      return;
    }
    // Only the investigator whose turn it is takes an action, so only their clue starts it.
    if (board.turn !== investigator) return;
    const placing = cardActionsOn(board, act.id).find(({ clues }) => clues !== undefined);
    if (placing) void actions.useCardAction(act.id, placing.action);
  };
  const drag = useTokenDrag((client) => {
    const actId = headerCardAt('act', client);
    if (actId) {
      dropOnAct(actId);
      return;
    }
    const location = locationAt(client);
    if (location && board.investigatorsAt(location).some(({ id }) => id === investigator))
      void actions.perform(placeYourClues(1, investigator));
  });
  return {
    handlers: drag.handlers,
    shown: (
      <>
        {drag.at && <TokenGhost kind="clue" at={drag.at} />}
        {dialog}
      </>
    ),
  };
}
