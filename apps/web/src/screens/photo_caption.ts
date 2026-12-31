import type { TFunction } from 'i18next';
import type { BoardView, CardFaceView } from '@arkham/engine';

/**
 * What stands by hand on the photograph of `card` beside a dialog's page (`CardDialog`'s
 * `caption`): where an enemy in play was seen, or a revealed location's shroud and clues, which a
 * skill test against it asks for. Nothing for any other card, or one that isn't in play.
 */
export function photoCaption(
  t: TFunction,
  board: BoardView,
  card: Pick<CardFaceView, 'id'>,
): string | undefined {
  const location = board.locations.find((each) => each.id === card.id);
  if (location?.revealed)
    return t('cardDialog.photo.location', { shroud: location.shroud, count: location.clues });
  const place = board.locations.find(({ id }) =>
    board.enemiesAt(id).some((enemy) => enemy.id === card.id),
  );
  return place && t('cardDialog.photo.enemy', { location: place.name });
}
