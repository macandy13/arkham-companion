import type { GridCell } from '@arkham/engine';
import { TILE, tileOrigin } from './mapLayout';

/**
 * A cell of empty space on the map (`MapView.emptySpace`, Before the Black Throne's Cosmos): a
 * facedown card in the tile's place, as the table lays a facedown player card there, so the grid reads
 * as it does on the table. No location stands there, so it takes no tap; `label` names it for
 * assistive technology, and the caption on it is the same words for the eye.
 */
export function EmptySpaceTile({ cell, label }: { cell: GridCell; label: string }) {
  const { x, y } = tileOrigin(cell);
  return (
    <g role="img" aria-label={label} data-empty-space transform={`translate(${x} ${y})`}>
      <rect width={TILE.width} height={TILE.height} />
      <rect width={TILE.width} height={TILE.height} />
      <text x={TILE.width / 2} y={TILE.height / 2} aria-hidden="true">
        {label}
      </text>
    </g>
  );
}
