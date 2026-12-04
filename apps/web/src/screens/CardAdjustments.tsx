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
}: {
  board: BoardView;
  card: CardFaceView;
  onDone?: () => void;
  onMoved?: (() => void) | undefined;
}) {
  const { t } = useTranslation();
  const { actions, busy } = usePlay();
  const treachery = card.type === 'treachery';
  // Roald Ellsworth blanks a treachery only during a turn, the one whose end lifts it.
  const blankable = treachery && !card.blank && board.turn !== undefined;
  return (
    <>
      <MoveToAction board={board} card={card} onDone={onMoved} />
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
      <RemindAction board={board} card={card} />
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
}
