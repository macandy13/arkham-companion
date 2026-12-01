import { useTranslation } from 'react-i18next';
import type { BoardView, CardFaceView, InvestigatorView } from '@arkham/engine';
import { ActionGroup, CardActions, cardActionsOn } from '../screens/ActionRow';
import { DetailsDialog, useDecisionHost } from '../screens/DetailsDialog';
import { CardAdjustments } from '../screens/CardAdjustments';
import { useBackCloses } from '../screens/useBackCloses';
import { TreacheryCard } from '../treacheries/TreacheryCard';

/** Where a card an investigator holds lies: in their threat area or their play area. */
export type HeldIn = 'threatArea' | 'playArea';

/**
 * A card in an investigator's threat area or play area (`heldIn`), opened by a tap on its small
 * card, on the card shell (`DetailsDialog`, MD.6b1):
 * - the card beside the page, a treachery's front drawn as its card (`TreacheryCard`), any other
 *   card as its picture, tapped to read it whole (`CardZoom`);
 * - whose area it lies in as the kicker, with their portrait;
 * - the card actions it offers the investigator whose turn it is (`CardActions`);
 * - for a treachery, what the players do to it by hand in an Adjust group (`CardAdjustments`):
 *   Discard, Blank (until the end of the turn) and Shuffle pills; once blank, the
 *   page says so and the card offers no actions.
 * A card action keeps it open and shows the decision it raises in place of its page
 * (`useDecisionHost`), so a test to discard follows beside the same card. Once the card leaves
 * play the small card goes, and with it this dialog; a Move to… closes it at once, since every
 * move takes the card from this area and Attach to a location needs the map in view. Escape and its × close it; on a phone it is
 * the shell's sheet and the back gesture closes it too (`useBackCloses`).
 */
export function CardDetails({
  board,
  card,
  owner,
  heldIn,
  onClose,
}: {
  board: BoardView;
  card: CardFaceView;
  owner: InvestigatorView;
  heldIn: HeldIn;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const close = useBackCloses(onClose);
  const hosted = useDecisionHost();
  const offered = cardActionsOn(board, card.id);
  const treachery = card.type === 'treachery';
  return (
    <DetailsDialog
      board={board}
      hosted={hosted}
      name="held-card"
      card={card}
      drawn={card.type === 'treachery' ? <TreacheryCard card={card} /> : undefined}
      actor={owner}
      kicker={t(`cardDetails.${heldIn}`, { name: owner.name })}
      title={card.name}
      onClose={close}
    >
      <p>{t('cardDetails.tapToRead')}</p>
      {card.blank && <p>{t('cardDetails.blanked')}</p>}
      {(offered.length > 0 || treachery) && (
        <footer>
          {offered.length > 0 && (
            <CardActions board={board} offered={offered} onUse={hosted.host} />
          )}
          {treachery && (
            <ActionGroup title={t('cardActions.adjust')}>
              <CardAdjustments board={board} card={card} onMoved={close} />
            </ActionGroup>
          )}
        </footer>
      )}
    </DetailsDialog>
  );
}
