import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import type { BoardView, CardPlaceView, EncounterCardView } from '@arkham/engine';
import { assertNever } from '@arkham/util';
import { TaskRows } from '../screens/TaskRows';
import { HandOverAction } from '../screens/HandOverAction';
import { PileCardActions } from './PileCardActions';
import type { DrawnCard } from './drawnCards';

/**
 * The page of the step's dialog (`StepPages`, MO.2) for one encounter card the step drew and the
 * app resolved without a question: where the card went as a ticked row "Done by the app" ("Crypt
 * Chill: discard pile"), then the card's action row as its details show it (`PileCardActions`:
 * Spawn or Put into play off the map, Move, and for an enemy on the table Hand over, which spawns
 * it again for another investigator, `HandOverAction`), for when the engine left part of its
 * revelation to the players or put it in the wrong place. A card the players answered a question about shows in
 * that question's dialog instead, so no card has two pages.
 */
export function DrawnCardPage({
  board,
  drawn: { card, place, drawnFor },
  onPutIntoPlay,
}: {
  board: BoardView;
  drawn: DrawnCard;
  onPutIntoPlay: (card: EncounterCardView) => void;
}) {
  const { t } = useTranslation();
  return (
    <>
      <TaskRows
        label={t('stepPages.doneByTheApp')}
        tasks={[
          {
            kind: 'effect',
            text: t('encounter.went', { card: card.name, place: placeName(t, board, place) }),
            done: true,
          },
        ]}
      />
      <PileCardActions
        board={board}
        card={card}
        onPutIntoPlay={onPutIntoPlay}
        cardActions={
          drawnFor && (
            <HandOverAction
              board={board}
              card={card}
              choices={board.enemyDrawerChoices(card.id, drawnFor)}
            />
          )
        }
      />
    </>
  );
}

/** Where an encounter card is now, as the drawn card's row names it: "engaged with Roland Banks". */
function placeName(t: TFunction, board: BoardView, place: CardPlaceView): string {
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
      return t(`encounter.place.${place.kind}`, {
        name: board.investigator(place.investigator).name,
      });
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
}
