import type { FloodLevel } from '@arkham/engine';
import { useTranslation } from 'react-i18next';
import floodWater from './flood_water.webp';
import { ART_WINDOW } from './mapLayout';

/** The art a fully flooded location still shows above the water, at its top. */
const DRY_TOP = 24;

/** How far down the art the water stands: at its middle when partially flooded, nearly at the top when full. */
const WATERLINE: Record<Exclude<FloodLevel, 'unflooded'>, number> = {
  partial: ART_WINDOW.height / 2,
  full: DRY_TOP,
};

/**
 * The painted water (`flood_water.webp`), as wide as the art: its height, and how far down the
 * picture the waterline runs, since the lit surface recedes into the room above that line.
 */
const PICTURE_HEIGHT = (ART_WINDOW.width * 434) / 720;
const SURFACE_HEIGHT = PICTURE_HEIGHT * 0.19;

/**
 * A location's flood level on its tile (Rules Reference, "Flood Tokens"): water over the art, up
 * to its middle on a partially flooded location and nearly to its top on a fully flooded one, the
 * place showing through it, so the level reads at a glance and from any zoom. It lies under the
 * frame and the tokens at the foot, so nothing else on the tile moves as it comes or goes. Named
 * by its level (`map.flood.<level>`).
 */
export function FloodWater({ level }: { level: Exclude<FloodLevel, 'unflooded'> }) {
  const { t } = useTranslation();
  const { x, y, width, height } = ART_WINDOW;
  return (
    <svg
      data-flood={level}
      role="img"
      aria-label={t(`map.flood.${level}`)}
      x={x}
      y={y}
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
    >
      <image
        href={floodWater}
        y={WATERLINE[level] - SURFACE_HEIGHT}
        width={width}
        height={PICTURE_HEIGHT}
      />
    </svg>
  );
}
