import type { KeyboardEvent, MouseEvent } from 'react';
import { useTranslation } from 'react-i18next';
import type { InvestigatorView, VehicleView } from '@arkham/engine';
import { CONTENT, type Point } from './mapLayout';

/**
 * A vehicle on a tile (MC7.10b): a plate down the pawns' column from the vehicle's own token at
 * `centre` to `hullEnd`, the centre of the last pawn in it, which the tile draws on the plate, so
 * who is in the vehicle reads at a glance, as the guide moves their mini-cards onto the vehicle
 * card. The token is a square with rounded corners and the vehicle's initial, apart from the round
 * pawns and enemies. A tap on the plate opens the vehicle's details (`onOpen`), where the
 * investigators there get in and out; at once, without the tile's wait for a second tap, like the
 * details button. Its accessible name lists those in it from `investigators`.
 */
export function VehicleToken({
  vehicle,
  investigators,
  centre,
  hullEnd,
  onOpen,
}: {
  vehicle: VehicleView;
  investigators: readonly InvestigatorView[];
  centre: Point;
  hullEnd: Point;
  onOpen?: () => void;
}) {
  const { t } = useTranslation();
  const reach = CONTENT.pawnRadius + CONTENT.pawnGap;
  const names = investigators
    .filter(({ id }) => vehicle.passengers.includes(id))
    .map(({ name }) => name);
  const label =
    names.length > 0
      ? t('map.vehicleWith', { vehicle: vehicle.card.name, investigators: names.join(', ') })
      : t('map.vehicleEmpty', { vehicle: vehicle.card.name });
  const onKeyDown = (event: KeyboardEvent<SVGGElement>) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    onOpen?.();
  };
  const onClick = (event: MouseEvent<SVGGElement>) => {
    event.stopPropagation();
    onOpen?.();
  };
  // Only a column holds the plate: pawns that wrapped into the next column stand beside it.
  const bottom = hullEnd.x === centre.x ? hullEnd.y : centre.y;
  const side = CONTENT.pawnRadius;
  return (
    <g
      data-vehicle={vehicle.card.id}
      {...(onOpen ? { role: 'button', tabIndex: 0, onKeyDown, onClick } : { role: 'img' })}
      aria-label={label}
    >
      <rect
        data-part="plate"
        x={centre.x - reach}
        y={centre.y - reach}
        width={2 * reach}
        height={bottom - centre.y + 2 * reach}
        rx={reach}
      />
      <rect
        data-part="token"
        x={centre.x - side}
        y={centre.y - side}
        width={2 * side}
        height={2 * side}
        rx={side / 2}
      />
      <text x={centre.x} y={centre.y}>
        {vehicle.card.name.charAt(0)}
      </text>
    </g>
  );
}
