import { useContext, useId, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import {
  attachPlayerCard,
  type BoardView,
  type CardFaceView,
  type CardName,
  type CardStats,
  type InstanceId,
} from '@arkham/engine';
import { attachableCards } from '@arkham/scenarios';
import { useCardPicture } from '../catalog/cardImages';
import { TuckedCardsContext } from './CardDialog';
import { ActionGroup, CardActions, cardActionsOn } from './ActionRow';
import { CardAdjustments } from './CardAdjustments';
import { CardReminders } from './CardReminders';
import { CardZoom } from './CardZoom';
import { usePlay } from './PlayContext';
import { CardPickDialog } from './CardPickDialog';
import { PileFan } from '../encounter/PileFan';

/**
 * The cards attached to a location, an enemy, the agenda or the act (`host`), and those lying at a location such as a
 * story asset an act put into play there (`BoardView.cardsOnLocation`), fanned as small cards across the bottom
 * edge of its details, half outside the page, like cards tucked under it (ME.31b): in a card
 * dialog they go to its `TuckedCardsContext` slot, since the scrolling page would cut them off;
 * in the phone's location mode they stay in place. A card opens large to read, its picture saying
 * what it does (`CardZoom`), with what the players do to it by hand under it, as a Forced ability
 * or a card says (`CardAdjustments`: Move to…; for a treachery also Blank until the end of
 * the turn, for an asset Exhaust or Ready). A dashed card at the end attaches a player card the players
 * attached at the table (`AttachCardDialog`), one of those that attach to a card of the host's
 * type (`attachableCards`). Nothing is tapped while a step is queued (`usePlay().busy`).
 */
export function AttachedCards({ board, host }: { board: BoardView; host: InstanceId }) {
  const { busy } = usePlay();
  const { t } = useTranslation();
  const titleId = useId();
  const tucked = useContext(TuckedCardsContext);
  const [zoomed, setZoomed] = useState<CardFaceView>();
  const attach = useAttachCard(board, host);
  const cards =
    board.cardFace(host).type === 'location'
      ? board.cardsOnLocation(host)
      : board.cardsIn({ kind: 'attachedTo', hostId: host });
  if (cards.length === 0 && !attach.open) return null;
  const fan = (
    <section aria-labelledby={titleId} data-part="attached">
      <h3 id={titleId}>{t('attached.title')}</h3>
      <ul>
        {cards.map((card) => (
          <li key={card.id}>
            <AttachedCard card={card} onOpen={() => setZoomed(card)} />
          </li>
        ))}
        {attach.open && (
          <li>
            <button
              type="button"
              data-icon="add"
              aria-haspopup="dialog"
              aria-label={t('attached.attach')}
              disabled={busy}
              onClick={attach.open}
            />
          </li>
        )}
      </ul>
      {zoomed && (
        <AttachedCardZoom board={board} card={zoomed} onClose={() => setZoomed(undefined)} />
      )}
      {attach.dialog}
    </section>
  );
  return tucked ? createPortal(fan, tucked) : fan;
}

/**
 * The cards attached to the agenda or act `host` (Conspiracy of Blood, Hunted by Corsairs), fanned
 * at the corner of its header card like the piles beside it (`PileFan`), so the players see they
 * are in play; nothing while there are none. A tap calls `onOpen`, which opens the card's
 * details, where the same cards lie tucked under the page to read and act on (`AttachedCards`).
 */
export function AttachedPile({
  board,
  host,
  onOpen,
}: {
  board: BoardView;
  host: InstanceId;
  onOpen: () => void;
}) {
  const { t } = useTranslation();
  const cards = board.cardsIn({ kind: 'attachedTo', hostId: host });
  if (cards.length === 0) return null;
  return (
    <PileFan
      pile="attached"
      cards={cards}
      value={cards.length}
      label={t('header.attachedToCard', { count: cards.length, card: board.cardFace(host).name })}
      onOpen={onOpen}
    />
  );
}

/**
 * An attached card opened large to read (`CardZoom`), with its reminders (`CardReminders`), the
 * actions it offers the investigator whose turn it is (`cardActionsOn`: a Bystander's Parley) and
 * what the players do to it by hand under it (`CardAdjustments`); shared by the fan and the slips on the location's card in the
 * phone's location mode (`InteractiveLocationCard`).
 */
export function AttachedCardZoom({
  board,
  card,
  onClose,
}: {
  board: BoardView;
  card: CardFaceView;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const offered = cardActionsOn(board, card.id);
  return (
    <CardZoom card={card} onClose={onClose}>
      <CardReminders board={board} cardId={card.id} />
      <footer>
        {offered.length > 0 && <CardActions board={board} offered={offered} onUse={onClose} />}
        <ActionGroup title={t('cardActions.adjust')}>
          <CardAdjustments board={board} card={card} onDone={onClose} />
        </ActionGroup>
      </footer>
    </CardZoom>
  );
}

/**
 * The player cards the players may attach to `host` at the table (`attachableCards`, by the
 * host's card type), and the dialog to pick one (`AttachCardDialog`), which attaches it (a
 * performed `AttachPlayerCard`); `open` is undefined when no card attaches to such a host.
 */
export function useAttachCard(
  board: BoardView,
  host: InstanceId,
): { open: (() => void) | undefined; dialog: ReactNode } {
  const { actions } = usePlay();
  const [attaching, setAttaching] = useState(false);
  const { name, type } = board.cardFace(host);
  const attachable = type === 'enemy' || type === 'location' ? attachableCards(type) : [];
  return {
    open: attachable.length > 0 ? () => setAttaching(true) : undefined,
    dialog: attaching && (
      <AttachCardDialog
        host={name}
        cards={attachable}
        onAttach={(card) => void actions.perform(attachPlayerCard(host, card.code))}
        onClose={() => setAttaching(false)}
      />
    ),
  };
}

/** One attached card in the fan: its picture, or its name on the card's pattern until that loads. */
function AttachedCard({ card, onOpen }: { card: CardFaceView; onOpen: () => void }) {
  const { t } = useTranslation();
  const picture = useCardPicture(card.image);
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      aria-label={t('cardZoom.open', { name: card.name })}
      data-picture={picture?.shown ? 'shown' : undefined}
      onClick={onOpen}
    >
      {picture && (
        <img src={picture.url} alt="" onLoad={picture.onLoad} onError={picture.onError} />
      )}
      <span>{card.name}</span>
    </button>
  );
}

/** The player cards that attach to `host`, by name, to pick the one the players attached at the table. */
function AttachCardDialog({
  host,
  cards,
  onAttach,
  onClose,
}: {
  host: CardName;
  cards: readonly CardStats[];
  onAttach: (card: CardStats) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  return (
    <CardPickDialog
      name="attach-card"
      title={t('attached.attachTo', { host })}
      groups={[{ key: 'cards', cards }]}
      keyOf={(card) => card.code}
      onPick={onAttach}
      onClose={onClose}
    />
  );
}
