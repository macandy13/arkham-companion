import { useRef, useState, type ReactNode } from 'react';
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
        return place.deck === undefined
          ? t('encounter.place.encounterDeck')
          : t(`encounterDecks.${place.deck}.back`);
      case 'encounterDiscard':
        return place.deck === undefined
          ? t('encounter.place.encounterDiscard')
          : t(`encounterDecks.${place.deck}.discard`);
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

  const lineText = ({ card, drawnFor, exploredBy, place }: DrawnCard): string => {
    if (exploredBy !== undefined)
      return t('encounter.explored', { card: card.name, name: nameOf(exploredBy) });
    if (drawnFor === undefined)
      return t('encounter.went', { card: card.name, place: describePlace(place) });
    return t('encounter.wentFor', {
      card: card.name,
      name: nameOf(drawnFor),
      place: describePlace(place),
    });
  };

  return (
    <ul data-part="drawn">
      {drawn.map((line) => (
        <DrawnLine key={line.card.id} board={board} card={line.card} onPutIntoPlay={onPutIntoPlay}>
          {lineText(line)}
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
  const details = useRef<HTMLDetailsElement>(null);
  // Put into play goes on with a pick on the map, which the open list of places would cover.
  const putIntoPlay = (picked: EncounterCardView) => {
    if (details.current) details.current.open = false;
    onPutIntoPlay(picked);
  };
  return (
    <li>
      <details ref={details} onToggle={(event) => setOpen(event.currentTarget.open)}>
        <summary>{children}</summary>
        {open && <CardMoves board={board} card={card} onPutIntoPlay={putIntoPlay} />}
      </details>
    </li>
  );
}
