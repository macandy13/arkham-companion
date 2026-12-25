import type { ChaosToken } from '@arkham/engine';
import type { Point } from '../map/mapLayout';
import { ChaosTokenFace } from './ChaosTokenFace';

/**
 * A chaos token inside a drawing: the map's keys on a location or beside an enemy (MC8.12b), which
 * For the Greater Good takes from the collection's spare symbol tokens. The `ChaosTokenFace` in a
 * `foreignObject` the size of its circle, as the set medallions draw their icon (`SetIcon`), so the
 * token is the same drawing in either token set as in the chaos bag; `chaos_tokens.css` fills the
 * object with it. Carries no name: the group it is drawn in says what it is.
 */
export function SvgChaosToken({
  token,
  centre: { x, y },
  radius,
}: {
  token: ChaosToken;
  centre: Point;
  radius: number;
}) {
  return (
    <foreignObject
      data-svg-chaos-token=""
      aria-hidden="true"
      x={x - radius}
      y={y - radius}
      width={2 * radius}
      height={2 * radius}
    >
      <ChaosTokenFace token={token} />
    </foreignObject>
  );
}
