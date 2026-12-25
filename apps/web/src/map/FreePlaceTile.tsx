import type { KeyboardEvent } from 'react';
import type { GridCell } from '@arkham/engine';
import { useTranslation } from 'react-i18next';
import { TILE, tileOrigin } from './mapLayout';

/**
 * Where an answer's slot prints "Connect here" and its chip, in tile units: the words this far
 * above the middle, the chip's box from the middle down, tall enough for two lines.
 */
const CHIP = { lift: 14, height: 56 } as const;

/**
 * A free place on the map while the players put a location into play by hand: the dashed outline
 * of a tile in `cell`, named `label` (beside a tile, `freePlaces`: "Free place right of Hallway";
 * at the end of a lane, `MapLane`: "In front of Roland Banks"), which a tap or Enter picks
 * (`onPick`). It is an SVG group rather than an HTML button, since it sits in the drawing, so it
 * takes the keyboard itself, like the tile's details button. A cell a decision's option puts a
 * card in (`MapBoard.answerPlaces`) shows what it does as a `chip` on the slot, under "Connect
 * here", plain instead of brass when it takes the card's priced alternative (`priced`), as a cost
 * the players pay at the table.
 */
export function FreePlaceTile({
  cell,
  label,
  chip,
  priced = false,
  onPick,
}: {
  cell: GridCell;
  label: string;
  chip?: string;
  priced?: boolean;
  onPick: () => void;
}) {
  const { t } = useTranslation();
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
      {...(chip === undefined ? {} : { 'data-answer': '' })}
      {...(priced ? { 'data-priced': '' } : {})}
      aria-label={label}
      transform={`translate(${x} ${y})`}
      onClick={onPick}
      onKeyDown={onKeyDown}
    >
      <rect width={TILE.width} height={TILE.height} />
      {chip !== undefined && (
        <g aria-hidden="true">
          <text x={TILE.width / 2} y={TILE.height / 2 - CHIP.lift}>
            {t('map.connectHere')}
          </text>
          <foreignObject x={0} y={TILE.height / 2} width={TILE.width} height={CHIP.height}>
            <p>{chip}</p>
          </foreignObject>
        </g>
      )}
    </g>
  );
}
