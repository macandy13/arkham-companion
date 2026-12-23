import type { KeyboardEvent } from 'react';
import type { GridCell } from '@arkham/engine';
import { TILE, tileOrigin } from './mapLayout';

/**
 * A free place on the map while the players put a location into play by hand: the dashed outline
 * of a tile in `cell`, named `label` (beside a tile, `freePlaces`: "Free place right of Hallway";
 * at the end of a lane, `MapLane`: "In front of Roland Banks"), which a tap or Enter picks
 * (`onPick`). It is an SVG group rather than an HTML button, since it sits in the drawing, so it
 * takes the keyboard itself, like the tile's details button.
 */
export function FreePlaceTile({
  cell,
  label,
  onPick,
}: {
  cell: GridCell;
  label: string;
  onPick: () => void;
}) {
  const { x, y } = tileOrigin(cell);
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
      aria-label={label}
      transform={`translate(${x} ${y})`}
      onClick={onPick}
      onKeyDown={onKeyDown}
    >
      <rect width={TILE.width} height={TILE.height} />
    </g>
  );
}
