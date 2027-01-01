import type { GridCell } from '@arkham/engine';
import playerCardBack from '../styles/ornaments/deck_back_player.webp';
import { TILE, tileOrigin } from './mapLayout';

/** A card's width for its height, as our picture of its back has it. */
const CARD_SHAPE = 288 / 403;

/**
 * A cell of empty space on the map (`MapView.emptySpace`, Before the Black Throne's Cosmos): a
 * facedown player card upright in the tile's place, as the table lays one there, so the grid reads
 * as it does on the table. No location stands there, so it takes no tap; `label` names it for
 * assistive technology, and the caption at the card's foot is the same words for the eye.
 */
export function EmptySpaceTile({ cell, label }: { cell: GridCell; label: string }) {
  const { x, y } = tileOrigin(cell);
  const width = TILE.height * CARD_SHAPE;
  return (
    <g role="img" aria-label={label} data-empty-space transform={`translate(${x} ${y})`}>
      <image
        href={playerCardBack}
        x={(TILE.width - width) / 2}
        width={width}
        height={TILE.height}
      />
      <text x={TILE.width / 2} y={TILE.height * CAPTION_AT} aria-hidden="true">
        {label}
      </text>
    </g>
  );
}

/** How far down the card its caption stands: under the back's round medallion. */
const CAPTION_AT = 0.86;
