import type { FloodLevel } from '@arkham/engine';
import { useTranslation } from 'react-i18next';
import { ART_WINDOW, TILE } from './mapLayout';

/** How far the water rises over the art: to its middle when partially flooded, nearly to the top when full. */
const WATERLINE: Record<Exclude<FloodLevel, 'unflooded'>, number> = {
  partial: ART_WINDOW.y + ART_WINDOW.height / 2,
  full: ART_WINDOW.y + 22,
};

/** A wavy line across the tile at `y` from `left` to `right`, one crest every `step`. */
function waves(y: number, left: number, right: number, height: number, step: number): string {
  let path = `M ${left} ${y}`;
  for (let x = left; x < right; x += step)
    path += ` q ${step / 4} ${-height} ${step / 2} 0 t ${step / 2} 0`;
  return path;
}

/**
 * A location's flood level on its tile (Rules Reference, "Flood Tokens"): water over the art, up
 * to its middle on a partially flooded location and nearly to its top on a fully flooded one, with
 * a wave line on its surface, so the level reads at a glance and from any zoom. It lies under the
 * frame and the tokens at the foot, so nothing else on the tile moves as it comes or goes. Named
 * by its level (`map.flood.<level>`); `map.css` colours it.
 */
export function FloodWater({ level }: { level: Exclude<FloodLevel, 'unflooded'> }) {
  const { t } = useTranslation();
  const bottom = ART_WINDOW.y + ART_WINDOW.height;
  const top = WATERLINE[level];
  const surface = waves(top, 0, TILE.width, 3, 24);
  return (
    <g data-flood={level} role="img" aria-label={t(`map.flood.${level}`)}>
      <path data-part="water" d={`${surface} V ${bottom} H 0 Z`} />
      <path data-part="surface" d={surface} />
      <path data-part="surface" d={waves(top + 10, 15, TILE.width - 30, 2, 30)} />
    </g>
  );
}
