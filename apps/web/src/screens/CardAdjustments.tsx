import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  blankUntilTurnEnds,
  exhaustCard,
  exhausts,
  readyCard,
  type BoardView,
  type CardFaceView,
} from '@arkham/engine';
import { usePlay } from './PlayContext';
import { ActionButton } from './ActionRow';
import { MoveToAction } from './MoveToAction';
import { CardSideActions } from './CardSideActions';
import { RemindAction } from './RemindAction';
import { MoreActions } from './MoreActions';
import { usePhone } from './usePhone';

/**
 * What the players do by hand to a card on the table, as a card or a correction says, the same
 * wherever the card opens (a treachery's details, an attached card's large view), as action-row
 * pills with an icon and a one-word caption, their full names for screen readers: Move it
 * (`MoveToAction`: a tap discards it, its menu puts it anywhere else, MH.2), turn it over or swap
 * it for a set-aside version where it can be (`CardSideActions`, MH.5), and for a treachery
 * Blank until the end of the turn during a turn, as Roald Ellsworth does (`blankUntilTurnEnds`),
 * and for a card that exhausts (`exhausts`: a story asset) Exhaust or Ready, whichever changes it
 * (MH.7a); the card stays open on it, as using its ability doesn't end looking at it. Remind
 * puts a reminder on it (`RemindAction`, MH.4c), which its page then lists (`CardReminders`).
 * The same Adjust group on every card's details (MU.8): a card type's own corrections come first
 * (`children`: an enemy's damage, disengage and defeat, a location's reveal and removal), then the
 * shared pills; a location has no Move to (`movable`), as its removal is its own pill.
 * A card type's `rare` corrections (an enemy's, MI.10) follow its own on a tablet or computer;
 * on a phone (`usePhone`) only its own everyday corrections (`children`) stay in the row, and
 * `rare`, the shared pills and Remind go behind one ⋮ More pill (`MoreActions`), as the row would
 * otherwise grow wider than the narrow screen.
 * `onDone` runs as a pill is pressed, for a view that closes then; `onMoved` instead as a place is
 * picked, for a view that stays open on a blank card but must make way for the map, where the
 * players tap the location a treachery is attached to. Nothing is pressed while a step
 * is queued (`usePlay().busy`).
 */
export function CardAdjustments({
  board,
  card,
  onDone,
  onMoved = onDone,
  movable = true,
  rare,
  children,
}: {
  board: BoardView;
  card: CardFaceView;
  onDone?: (() => void) | undefined;
  onMoved?: (() => void) | undefined;
  /** Whether it offers Move to: a location leaves the table its own way. */
  movable?: boolean;
  /** The card type's own corrections, before the shared ones. */
  children?: ReactNode;
  /** The card type's rarer corrections, which take the shared ones behind ⋮ More with them on a phone. */
  rare?: ReactNode;
}) {
  const { t } = useTranslation();
  const { actions, busy } = usePlay();
  const phone = usePhone();
  const treachery = card.type === 'treachery';
  // Roald Ellsworth blanks a treachery only during a turn, the one whose end lifts it.
  const blankable = treachery && !card.blank && board.turn !== undefined;
  const shared = (
    <>
      {movable && <MoveToAction board={board} card={card} onDone={onMoved} />}
      <CardSideActions board={board} card={card} onDone={onDone} />
      {blankable && (
        <ActionButton
          icon="blank"
          caption={t('cardDetails.blankCaption')}
          name={t('cardDetails.blank')}
          disabled={busy}
          onClick={() => {
            onDone?.();
            void actions.perform(blankUntilTurnEnds(card.id));
          }}
        />
      )}
    </>
  );
  const exhaust = (
    <>
      {exhausts(card.type) && (
        <ActionButton
          icon={card.exhausted ? 'ready' : 'exhaust'}
          caption={t(card.exhausted ? 'cardDetails.readyCaption' : 'cardDetails.exhaustCaption')}
          name={t(card.exhausted ? 'cardDetails.ready' : 'cardDetails.exhaust')}
          disabled={busy}
          onClick={() => void actions.perform((card.exhausted ? readyCard : exhaustCard)(card.id))}
        />
      )}
    </>
  );
  const remind = <RemindAction board={board} card={card} />;
  if (rare !== undefined && phone)
    return (
      <>
        {children}
        <MoreActions title={t('cardActions.moreFor', { card: card.name })} disabled={busy}>
          {rare}
          {shared}
          {remind}
          {exhaust}
        </MoreActions>
      </>
    );
  return (
    <>
      {children}
      {rare}
      {shared}
      {remind}
      {exhaust}
    </>
  );
}
