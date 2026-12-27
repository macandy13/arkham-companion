import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { BoardView, CardPlaceView, EncounterCardView } from '@arkham/engine';
import { usePlay } from '../screens/PlayContext';
import { useTableProfile } from '../catalog/table_profile';
import { cardDestinations, splitByProfile } from '../screens/cardDestinations';
import { useDestinationName, useMoveTo } from '../screens/MoveToAction';

/** Where an enemy already is on the map, so it spawns no more. */
const ON_MAP: ReadonlySet<CardPlaceView['kind']> = new Set(['atLocation', 'engaged']);

/**
 * A button per place a card in the drawn-cards notice can go, for the players to put it where a
 * revelation the engine left to them says: the same places as a card's Move to… menu
 * (`cardDestinations`, MH.2), each a card effect (`useMoveTo`). An enemy off the map comes first
 * with Spawn, and a location off the map with Put into play (`putsIntoPlay`); these and a
 * treachery's Attach to a location hand the card to `onPutIntoPlay`, for the players to tap the
 * location where the engine spawns and engages the enemy by the rules, the free place where the
 * location goes, or the location the treachery is attached to. The notice lists them open under
 * the card's line; a pile's chosen card shows them as an action row instead (`PileCardActions`).
 * Nothing is tapped while a step is queued (`usePlay().busy`). Beneath and next to the act or agenda
 * wait behind a last More places button unless the scenario's cards use them (`splitByProfile`).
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
  const putting = putsIntoPlay(board, card);
  const [showsMore, setShowsMore] = useState(false);
  const { listed, more } = splitByProfile(cardDestinations(board, face), useTableProfile().moves);
  return (
    <menu aria-label={t('encounter.move.label', { card: card.name })}>
      {putting && (
        <li>
          <button type="button" disabled={busy} onClick={() => onPutIntoPlay(card)}>
            {t(`encounter.move.${putting}`)}
          </button>
        </li>
      )}
      {(showsMore ? [...listed, ...more] : listed).map((destination) => (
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
      {more.length > 0 && !showsMore && (
        <li>
          <button type="button" data-more disabled={busy} onClick={() => setShowsMore(true)}>
            {t('moveTo.more')}
          </button>
        </li>
      )}
    </menu>
  );
}

/**
 * How `card` comes onto the map, if it is off it: an enemy spawns, a location is put into play;
 * undefined for a card on the map or of another type, which moves like any card.
 */
export function putsIntoPlay(
  board: BoardView,
  card: EncounterCardView,
): 'spawn' | 'putIntoPlay' | undefined {
  if (card.type === 'enemy' && !ON_MAP.has(board.placeOf(card.id).kind)) return 'spawn';
  if (card.type === 'location' && !board.locations.some(({ id }) => id === card.id))
    return 'putIntoPlay';
  return undefined;
}
