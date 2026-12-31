import { NightSky } from '../catalog/cardFace';
import pin from '../styles/ornaments/pin.webp';

/**
 * Where a location's tile carries its parts, in face units: the tile is an instant photograph pinned
 * to the table, the location's art in its window and its name written on the wide strip of paper at
 * its foot (`captionTop`). It is measured at twice the tile's size (`size`), the scale every card
 * face uses on the map (`TILE_PER_SCAN`). The shroud disc lies over the lower left corner and the
 * clue token over the lower right one, half off the paper like tokens laid on a photograph; the clue
 * token carries the clues left.
 */
export const LOCATION_FACE = {
  size: { width: 480, height: 300 },
  captionTop: 224,
  name: { x: 240, y: 264, width: 340 },
  /**
   * The name at the far level (ML.5, `TileLevel`): drawn `scale` times larger so it still reads on
   * a small tile, and shrunk to fit `width` at that size, the strip's room between the grown discs.
   */
  farName: { scale: 1.35, width: 320 },
  shroud: { x: 18, y: 274 },
  clues: { x: 460, y: 274 },
  disc: { radius: 34 },
  /** How much larger the shroud, clue and doom discs are drawn at the far level (ML.5). */
  farDiscScale: 1.3,
  /**
   * The tokens on it (its doom, then horror, damage and resources: `LocationView.otherTokens`), in a
   * row along the art's foot, `first` from its middle on either side in turn and a `step` apart
   * (`footTokenCentre`).
   */
  tokens: { y: 190, first: 30, step: 60, radius: 26 },
  /** The red pin through the photograph's top edge: how large its picture is and where its middle lies. */
  pin: { size: 92, y: 8 },
} as const;

const { size, captionTop } = LOCATION_FACE;

/**
 * The strip of the photograph's paper its name is written on, over the art's lower part. In the
 * Eldritch card theme the night sky (`NightSky`) fills it. At the near level it rises by
 * `captionLift` face units onto the page that then fills the tile's lower part (`NEAR_TILE`).
 * Decoration only (`aria-hidden`).
 */
export function PhotoCaption({ captionLift = 0 }: { captionLift?: number }) {
  const strip = `M 0 ${captionTop} H ${size.width} V ${size.height} H 0 Z`;
  return (
    <g
      aria-hidden="true"
      data-ornament=""
      transform={captionLift ? `translate(0 ${-captionLift})` : undefined}
    >
      <path data-part="caption" d={strip} />
      <NightSky page={strip} scan={size} />
    </g>
  );
}

/** The pin that holds a location's photograph on the table, through the middle of its top edge. */
export function Pin() {
  const { size: across, y } = LOCATION_FACE.pin;
  return (
    <image
      aria-hidden="true"
      data-part="pin"
      href={pin}
      x={size.width / 2 - across / 2}
      y={y - across / 2}
      width={across}
      height={across}
    />
  );
}
