import type { KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import type { InvestigatorView } from '@arkham/engine';
import { INVESTIGATOR_AVATAR, LANDSCAPE_SCAN } from '../catalog/cardArt';
import { TokenPicture } from './TokenPicture';
import { TILE, tileOrigin, type Box, type Lane } from './mapLayout';

/** The radius of the portrait in a lane's head, in SVG user units: a third of a tile across. */
const PORTRAIT_RADIUS = TILE.width / 3;

/**
 * The frame of a lane of locations in front of one investigator (`Lane`, The Witching Hour's
 * "Lost and Separated"), drawn behind its tiles: a group named "In front of Roland Banks" with,
 * in the head before its first location, the investigator's portrait and name. While a card
 * forbids the investigator whose turn it is to enter it (`blockedFor`, the act's "You cannot
 * enter locations in front of other investigators"), the frame is dashed and the head says so
 * ("Daisy Walker can't enter"); `LaneShade` greys its tiles. While the players put a location
 * into play (`onPick`), the frame reaches the free place at its end, which a tap or Enter picks,
 * so the location goes in front of this investigator.
 */
export function MapLane({
  lane,
  owner,
  blockedFor,
  onPick,
}: {
  lane: Lane;
  owner: InvestigatorView;
  blockedFor?: InvestigatorView | undefined;
  onPick?: (() => void) | undefined;
}) {
  const { t } = useTranslation();
  const frame = onPick ? lane.withSlot : lane.frame;
  const head = tileOrigin(lane.head);
  const portrait = { x: head.x + TILE.width / 2, y: head.y + TILE.height / 3 };
  const line = (n: number) => portrait.y + PORTRAIT_RADIUS + n * LINE_HEIGHT;
  return (
    <g
      role="group"
      aria-label={t('map.lane.name', { investigator: owner.name })}
      data-lane={owner.id}
      data-blocked={blockedFor ? true : undefined}
    >
      <rect data-part="frame" {...frame} />
      <circle data-part="portrait" cx={portrait.x} cy={portrait.y} r={PORTRAIT_RADIUS} />
      <text data-part="initial" x={portrait.x} y={portrait.y}>
        {owner.name.charAt(0)}
      </text>
      <TokenPicture
        image={owner.image}
        area={INVESTIGATOR_AVATAR}
        scan={LANDSCAPE_SCAN}
        centre={portrait}
        radius={PORTRAIT_RADIUS}
      />
      <text data-part="caption">
        <tspan x={portrait.x} y={line(1)}>
          {t('map.lane.inFrontOf')}
        </tspan>
        <tspan x={portrait.x} y={line(2)}>
          {owner.name}
        </tspan>
        {blockedFor && (
          <tspan data-part="note" x={portrait.x} y={line(3)}>
            {t('map.lane.cannotEnter', { investigator: blockedFor.name })}
          </tspan>
        )}
      </text>
      {onPick && <LaneSlot box={slotBox(lane)} name={owner.name} onPick={onPick} />}
    </g>
  );
}

/** The distance between the lines under a lane's portrait, in SVG user units. */
const LINE_HEIGHT = 18;

/**
 * The grey laid over the tiles of a lane a card forbids the investigator whose turn it is to
 * enter (`MapLane`'s `blockedFor`), drawn over them so they read as out of reach; it lets every
 * tap through, since the players may still open the locations there.
 */
export function LaneShade({ lane }: { lane: Lane }) {
  return lane.tiles ? <rect data-lane-shade {...lane.tiles} /> : null;
}

/** The tile-sized box of the free place at the end of `lane`. */
function slotBox(lane: Lane): Box {
  return { ...tileOrigin(lane.slot), width: TILE.width, height: TILE.height };
}

/**
 * The free place at a lane's end while the players put a location into play: the dashed outline
 * of a tile like a `FreePlaceTile`, named "In front of Roland Banks", which a tap or Enter picks.
 */
function LaneSlot({ box, name, onPick }: { box: Box; name: string; onPick: () => void }) {
  const { t } = useTranslation();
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
      aria-label={t('map.lane.name', { investigator: name })}
      transform={`translate(${box.x} ${box.y})`}
      onClick={onPick}
      onKeyDown={onKeyDown}
    >
      <rect width={box.width} height={box.height} />
    </g>
  );
}
