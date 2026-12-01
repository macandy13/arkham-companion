import { useTranslation } from 'react-i18next';
import type { BoardView, CardPlaceView, EncounterCardView } from '@arkham/engine';
import { usePlay } from '../screens/PlayContext';
import { cardDestinations, destinationEffects } from '../screens/cardDestinations';
import { useDestinationName } from '../screens/MoveToAction';

/** Where an enemy already is on the map, so it spawns no more. */
const ON_MAP: ReadonlySet<CardPlaceView['kind']> = new Set(['atLocation', 'engaged']);

/**
 * A button per place an encounter card in a pile or the drawn-cards notice can go, for the
 * players to put it where a revelation the engine left to them says: the same places as a card's
 * Move to… menu (`cardDestinations`, MH.2), each a card effect (`destinationEffects`, performed,
 * one undo group). An enemy not on the map comes first with Spawn, which hands it to `onSpawn`,
 * so the players tap the location on the map, where the engine spawns and engages it by the
 * rules. A pile shows the list open rather than as a split pill, since there it is the content.
 * Nothing is tapped while a step is queued (`usePlay().busy`).
 */
export function CardMoves({
  board,
  card,
  onSpawn,
}: {
  board: BoardView;
  card: EncounterCardView;
  onSpawn: (card: EncounterCardView) => void;
}) {
  const { actions, busy } = usePlay();
  const { t } = useTranslation();
  const face = board.cardFace(card.id);
  const nameOf = useDestinationName(board, face);
  const spawns = card.type === 'enemy' && !ON_MAP.has(board.placeOf(card.id).kind);
  return (
    <menu aria-label={t('encounter.move.label', { card: card.name })}>
      {spawns && (
        <li>
          <button type="button" disabled={busy} onClick={() => onSpawn(card)}>
            {t('encounter.move.spawn')}
          </button>
        </li>
      )}
      {cardDestinations(board, face).map((destination) => (
        <li key={JSON.stringify(destination)}>
          <button
            type="button"
            disabled={busy}
            onClick={() => void actions.perform(...destinationEffects(card.id, destination))}
          >
            {nameOf(destination)}
          </button>
        </li>
      ))}
    </menu>
  );
}
