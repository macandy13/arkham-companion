import type { FloodLevel } from '@arkham/engine';
import { useTranslation } from 'react-i18next';
import type { Point } from './mapLayout';

/**
 * A location's flood token on its tile (Rules Reference, "Flood Tokens"): the box's double-sided
 * token, a pale disc with water filling its lower half on the partially flooded side and all of it
 * on the fully flooded side, waves drawn across, so the level reads at a glance and in grey too.
 * Named by its level (`map.flood.<level>`); `map.css` colours it.
 */
export function FloodToken({
  level,
  centre: { x, y },
  radius,
}: {
  level: Exclude<FloodLevel, 'unflooded'>;
  centre: Point;
  radius: number;
}) {
  const { t } = useTranslation();
  const wave = radius / 2;
  // The waves ride on the water: below the middle where only the lower half is flooded.
  const waterline = level === 'full' ? y : y + radius / 3;
  return (
    <g data-flood={level} role="img" aria-label={t(`map.flood.${level}`)}>
      <circle cx={x} cy={y} r={radius} />
      {level === 'full' ? (
        <circle data-part="water" cx={x} cy={y} r={radius} />
      ) : (
        <path
          data-part="water"
          d={`M ${x - radius} ${y} A ${radius} ${radius} 0 0 0 ${x + radius} ${y} Z`}
        />
      )}
      <path
        data-part="waves"
        d={`M ${x - wave} ${waterline} q ${wave / 2} ${-wave / 3} ${wave} 0 t ${wave} 0`}
      />
      <circle data-part="rim" cx={x} cy={y} r={radius} />
    </g>
  );
}
