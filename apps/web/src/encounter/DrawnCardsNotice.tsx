import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { BoardView, CardPlaceView, EncounterCardView, InvestigatorId } from '@arkham/engine';
import { assertNever } from '@arkham/util';
import { CardMoves } from './CardMoves';
import type { DrawnCard } from './drawnCards';
import { Notice } from '../screens/Notice';

/**
 * Tells the players which encounter cards the last step drew and where each went
 * (a `drawnCards` notice in `OpenGame.notices`): "Crypt Chill for Roland Banks: discard pile". Most draws resolve within
 * one step, so this is the only place the players see them; it stays until dismissed or the next
 * step. A tap on a line opens the places the players can put that card (`CardMoves`), for when
 * the engine left part of its revelation to them.
 */
export function DrawnCardsNotice({
  board,
  drawn,
  onPutIntoPlay,
  onDismiss,
}: {
  board: BoardView;
  drawn: readonly DrawnCard[];
  onPutIntoPlay: (card: EncounterCardView) => void;
  onDismiss: () => void;
}) {
  const { t } = useTranslation();
  const nameOf = (investigator: InvestigatorId) => board.investigator(investigator).name;

  const describePlace = (place: CardPlaceView): string => {
    switch (place.kind) {
      case 'encounterDeck':
      case 'encounterDiscard':
      case 'setAside':
      case 'victoryDisplay':
      case 'resolving':
      case 'elsewhere':
        return t(`encounter.place.${place.kind}`);
      case 'threatArea':
      case 'engaged':
      case 'playArea':
        return t(`encounter.place.${place.kind}`, { name: nameOf(place.investigator) });
      case 'atLocation':
        return t('encounter.place.atLocation', { location: place.location });
      case 'attachedTo':
      case 'beneath':
        return t(`encounter.place.${place.kind}`, { card: place.card });
      case 'nextToDeck':
        return t(`encounter.place.nextToDeck.${place.deck}`);
      default:
        return assertNever(place);
    }
  };

  return (
    <Notice
      kicker={t('encounter.drawnLabel')}
      actions={[{ label: t('notice.dismiss'), onClick: onDismiss }]}
    >
      <ul>
        {drawn.map(({ card, drawnFor, place }) => (
          <DrawnLine key={card.id} board={board} card={card} onPutIntoPlay={onPutIntoPlay}>
            {drawnFor === undefined
              ? t('encounter.went', { card: card.name, place: describePlace(place) })
              : t('encounter.wentFor', {
                  card: card.name,
                  name: nameOf(drawnFor),
                  place: describePlace(place),
                })}
          </DrawnLine>
        ))}
      </ul>
    </Notice>
  );
}

/** One line of the notice (`children`) that opens `card`'s moves when tapped, rendered only while open. */
function DrawnLine({
  board,
  card,
  onPutIntoPlay,
  children,
}: {
  board: BoardView;
  card: EncounterCardView;
  onPutIntoPlay: (card: EncounterCardView) => void;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <li>
      <details onToggle={(event) => setOpen(event.currentTarget.open)}>
        <summary>{children}</summary>
        {open && <CardMoves board={board} card={card} onPutIntoPlay={onPutIntoPlay} />}
      </details>
    </li>
  );
}
