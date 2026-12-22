import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { BoardView, CardPlaceView, EncounterCardView, InvestigatorId } from '@arkham/engine';
import { assertNever } from '@arkham/util';
import { CardMoves } from './CardMoves';
import type { DrawnCard } from './drawnCards';

/**
 * The step slip's lines (`StepSlip`) telling which encounter cards the last step drew and where
 * each went (a `drawnCards` notice in `OpenGame.notices`): "Crypt Chill for Roland Banks: discard
 * pile". A card drawn without a dialog is seen nowhere else. A tap on a line opens the places the
 * players can put that card (`CardMoves`), for when the engine left part of its revelation to them.
 */
export function DrawnCardLines({
  board,
  drawn,
  onPutIntoPlay,
}: {
  board: BoardView;
  drawn: readonly DrawnCard[];
  onPutIntoPlay: (card: EncounterCardView) => void;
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
      case 'scenarioDeck':
        return t('encounter.place.scenarioDeck', { deck: t(`scenarioDecks.${place.deck}`) });
      default:
        return assertNever(place);
    }
  };

  return (
    <ul data-part="drawn">
      {drawn.map(({ card, drawnFor, exploredBy, place }) => (
        <DrawnLine key={card.id} board={board} card={card} onPutIntoPlay={onPutIntoPlay}>
          {exploredBy !== undefined
            ? t('encounter.explored', { card: card.name, name: nameOf(exploredBy) })
            : drawnFor === undefined
              ? t('encounter.went', { card: card.name, place: describePlace(place) })
              : t('encounter.wentFor', {
                  card: card.name,
                  name: nameOf(drawnFor),
                  place: describePlace(place),
                })}
        </DrawnLine>
      ))}
    </ul>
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
