import type { FloodLevel } from '@arkham/engine';
import { useTranslation } from 'react-i18next';
import { ART_WINDOW } from './mapLayout';

/** The art a fully flooded location still shows above the water, at its top. */
const DRY_TOP = 22;

/** How far the water rises over the art: to its middle when partially flooded, nearly to the top when full. */
const WATERLINE: Record<Exclude<FloodLevel, 'unflooded'>, number> = {
  partial: ART_WINDOW.y + ART_WINDOW.height / 2,
  full: ART_WINDOW.y + DRY_TOP,
};

/** The surface's wave line across the whole art, and a fainter one below it, set in from the sides. */
const SURFACE = { crest: 3, step: 28 } as const;
const UNDERTOW = { below: 10, left: 15, right: 20, crest: 2, step: 30 } as const;

/** A wavy line at `y` from `left` to `right`, a crest of `crest` every `step`. */
function waves({
  y,
  left,
  right,
  crest,
  step,
}: {
  y: number;
  left: number;
  right: number;
  crest: number;
  step: number;
}): string {
  let path = `M ${left} ${y}`;
  for (let x = left; x < right; x += step)
    path += ` q ${step / 4} ${-crest} ${step / 2} 0 t ${step / 2} 0`;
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
  const { x: left } = ART_WINDOW;
  const right = left + ART_WINDOW.width;
  const surface = waves({ y: top, left, right, ...SURFACE });
  return (
    <g data-flood={level} role="img" aria-label={t(`map.flood.${level}`)}>
      <path data-part="water" d={`${surface} V ${bottom} H ${left} Z`} />
      <path data-part="surface" d={surface} />
      <path
        data-part="surface"
        d={waves({
          y: top + UNDERTOW.below,
          left: left + UNDERTOW.left,
          right: right - UNDERTOW.right,
          crest: UNDERTOW.crest,
          step: UNDERTOW.step,
        })}
      />
    </g>
  );
}
