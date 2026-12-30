import type { Key } from '@arkham/engine';
import type { Point } from '../map/mapLayout';
import { KeyFace } from './KeyFace';

/**
 * A key inside a drawing: the map's keys on a location or beside an enemy (MC8.12b). The
 * `KeyFace` in a `foreignObject` the size of its circle, as the set medallions draw their icon
 * (`SetIcon`), so a chaos token used as a key is the same drawing in either token set as in the
 * chaos bag, and a coloured key the same disc as on the investigator's card; `chaos_tokens.css`
 * and `keys.css` fill the object with it. Carries no name: the group it is drawn in says what it
 * is.
 */
export function SvgKey({
  token,
  faceDown = false,
  centre: { x, y },
  radius,
}: {
  token: Key;
  faceDown?: boolean;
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
      <KeyFace token={token} faceDown={faceDown} />
    </foreignObject>
  );
}
