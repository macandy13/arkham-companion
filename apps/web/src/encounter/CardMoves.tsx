import { useTranslation } from 'react-i18next';
import type { BoardView, CardPlaceView, EncounterCardView } from '@arkham/engine';
import { usePlay } from '../screens/PlayContext';
import { cardDestinations } from '../screens/cardDestinations';
import { useDestinationName, useMoveTo } from '../screens/MoveToAction';

/** Where an enemy already is on the map, so it spawns no more. */
const ON_MAP: ReadonlySet<CardPlaceView['kind']> = new Set(['atLocation', 'engaged']);

/**
 * A button per place an encounter card in a pile or the drawn-cards notice can go, for the
 * players to put it where a revelation the engine left to them says: the same places as a card's
 * Move to… menu (`cardDestinations`, MH.2), each a card effect (`useMoveTo`). An enemy not on the
 * map comes first with Spawn, and a location not on the map with Put into play; these and a
 * treachery's Attach to a location hand the card to `onPutIntoPlay`, for the players to tap the
 * location where the engine spawns and engages the enemy by the rules, the free place where the
 * location goes, or the location the treachery is attached to. A pile shows the list open rather
 * than as a split pill, since there it is the content.
 * Nothing is tapped while a step is queued (`usePlay().busy`).
 */
export function CardMoves({
  board,
  card,
  onPutIntoPlay,
}: {
  board: BoardView;
  card: EncounterCardView;
  onPutIntoPlay: (card: EncounterCardView) => void;
}) {
  const { busy } = usePlay();
  const { t } = useTranslation();
  const face = board.cardFace(card.id);
  const nameOf = useDestinationName(board, face);
  const moveTo = useMoveTo(face);
  const spawns = card.type === 'enemy' && !ON_MAP.has(board.placeOf(card.id).kind);
  const offMap = card.type === 'location' && !board.locations.some(({ id }) => id === card.id);
  return (
    <menu aria-label={t('encounter.move.label', { card: card.name })}>
      {(spawns || offMap) && (
        <li>
          <button type="button" disabled={busy} onClick={() => onPutIntoPlay(card)}>
            {t(spawns ? 'encounter.move.spawn' : 'encounter.move.putIntoPlay')}
          </button>
        </li>
      )}
      {cardDestinations(board, face).map((destination) => (
        <li key={JSON.stringify(destination)}>
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              destination.to === 'location' ? onPutIntoPlay(card) : moveTo(destination)
            }
          >
            {nameOf(destination)}
          </button>
        </li>
      ))}
    </menu>
  );
}
