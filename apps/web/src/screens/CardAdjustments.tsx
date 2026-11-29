import { useTranslation } from 'react-i18next';
import {
  blankUntilTurnEnds,
  encounterDiscard,
  move,
  shuffleIntoEncounterDeck,
  type BoardView,
  type CardFaceView,
} from '@arkham/engine';
import type { GameActions } from '../state/gameActions';
import { usePlay } from './PlayContext';

/**
 * What the players do by hand to a card on the table, as a card or a correction says, the same
 * wherever the card opens (a treachery's details, an attached card's large view): Discard it
 * (onto the encounter discard; a player card goes back to its owner); for a treachery, Blank until
 * the end of the turn during a turn, as Roald Ellsworth does (`blankUntilTurnEnds`), and, for one
 * of an encounter set, Shuffle into the encounter deck (`shuffleIntoEncounterDeck`). A player
 * weakness never goes into the encounter deck, so it gets no shuffle. `onDone` runs as a button
 * is pressed, for a view that closes then. Nothing is pressed while a step is queued
 * (`usePlay().busy`).
 */
export function CardAdjustments({
  board,
  card,
  onDone,
}: {
  board: BoardView;
  card: CardFaceView;
  onDone?: () => void;
}) {
  const { t } = useTranslation();
  const { actions, busy } = usePlay();
  const treachery = card.type === 'treachery';
  // Roald Ellsworth blanks a treachery only during a turn, the one whose end lifts it.
  const blankable = treachery && !card.blank && board.turn !== undefined;
  const shuffleable = treachery && card.encounterSet !== undefined;
  const press = (perform: (play: GameActions) => Promise<void>) => {
    onDone?.();
    void perform(actions);
  };
  return (
    <>
      <button
        type="button"
        disabled={busy}
        onClick={() => press((play) => play.perform(move(card.id, encounterDiscard, 'top')))}
      >
        {t('attached.discardCard', { card: card.name })}
      </button>
      {blankable && (
        <button
          type="button"
          disabled={busy}
          onClick={() => press((play) => play.perform(blankUntilTurnEnds(card.id)))}
        >
          {t('cardDetails.blank')}
        </button>
      )}
      {shuffleable && (
        <button
          type="button"
          disabled={busy}
          onClick={() => press((play) => play.perform(...shuffleIntoEncounterDeck(card.id)))}
        >
          {t('cardDetails.shuffle')}
        </button>
      )}
    </>
  );
}
