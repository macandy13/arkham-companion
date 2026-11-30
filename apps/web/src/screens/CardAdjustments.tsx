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
import { ActionButton } from './ActionRow';

/**
 * What the players do by hand to a card on the table, as a card or a correction says, the same
 * wherever the card opens (a treachery's details, an attached card's large view), as action-row
 * pills with an icon and a one-word caption, their full names for screen readers: Discard it
 * (onto the encounter discard; a player card goes back to its owner); for a treachery, Blank until
 * the end of the turn during a turn, as Roald Ellsworth does (`blankUntilTurnEnds`), and Shuffle
 * back: one of an encounter set into the encounter deck (`shuffleIntoEncounterDeck`), a player
 * weakness (`CardFaceView.owner`) into its owner's deck, which leaves the table as on Discard.
 * `onDone` runs as a pill is pressed, for a view that closes then. Nothing is pressed while a step is queued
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
  // A player weakness goes back to its owner's deck, which the players keep at the table: the
  // app takes it off the table as it does on Discard (`discardPileOf`).
  const weakness = treachery && card.owner !== undefined;
  const shuffleable = treachery && (weakness || card.encounterSet !== undefined);
  const press = (perform: (play: GameActions) => Promise<void>) => {
    onDone?.();
    void perform(actions);
  };
  return (
    <>
      <ActionButton
        icon="discard"
        caption={t('attached.discard')}
        name={t('attached.discardCard', { card: card.name })}
        disabled={busy}
        onClick={() => press((play) => play.perform(move(card.id, encounterDiscard, 'top')))}
      />
      {blankable && (
        <ActionButton
          icon="blank"
          caption={t('cardDetails.blankCaption')}
          name={t('cardDetails.blank')}
          disabled={busy}
          onClick={() => press((play) => play.perform(blankUntilTurnEnds(card.id)))}
        />
      )}
      {shuffleable && (
        <ActionButton
          icon="shuffle"
          caption={t('cardDetails.shuffleCaption')}
          name={t(weakness ? 'cardDetails.shuffleIntoPlayerDeck' : 'cardDetails.shuffle')}
          disabled={busy}
          onClick={() =>
            press((play) =>
              weakness
                ? play.perform(move(card.id, encounterDiscard, 'top'))
                : play.perform(...shuffleIntoEncounterDeck(card.id)),
            )
          }
        />
      )}
    </>
  );
}
