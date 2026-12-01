import type { KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { TILE, tileOrigin, type FreePlace } from './mapLayout';

/**
 * A free place on the map while the players put a location into play by hand (`freePlaces`): the
 * dashed outline of a tile, named after the tile it lies beside ("Free place right of Hallway"), which a
 * tap or Enter picks (`onPick`). It is an SVG group rather than an HTML button, since it sits in
 * the drawing, so it takes the keyboard itself, like the tile's details button.
 */
export function FreePlaceTile({ place, onPick }: { place: FreePlace; onPick: () => void }) {
  const { t } = useTranslation();
  const { x, y } = tileOrigin(place.cell);
  const onKeyDown = (event: KeyboardEvent<SVGGElement>) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    onPick();
  };
  return (
    <g
      role="button"
      tabIndex={0}
      data-free-place
      aria-label={t(`map.freePlace.${place.side}`, { location: place.beside })}
      transform={`translate(${x} ${y})`}
      onClick={onPick}
      onKeyDown={onKeyDown}
    >
      <rect width={TILE.width} height={TILE.height} />
    </g>
  );
}
