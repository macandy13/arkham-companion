import { NightSky, outlineOf } from '../catalog/cardFace';

/**
 * Where a location's tile prints its parts, in face units: the tile is drawn landscape (ML.1, the
 * design "A, revised": the location's art across the whole tile under a slim frame, as the digital
 * edition shows locations), and its face is measured at twice the tile's size (`size`), the scale
 * every card face uses on the map (`TILE_PER_SCAN`), so the printed type sizes stay the same on
 * every card. Along the top lies the name plate (`plateBottom`) with the pendant hanging into the
 * art; at the foot the set medallion with its type plate stands on a plate whose edge arches as a
 * flat ellipse over the bottom edge, `inset` in from its corners (`foot`), as the printed card's
 * page does, with the shroud disc in the lower left corner and the clue disc in the lower right one
 * beside its ends;
 * the clue disc holds the clue token with the clues left.
 */
export const LOCATION_FACE = {
  size: { width: 480, height: 300 },
  plateBottom: 44,
  name: { x: 240, y: 23, width: 340 },
  /**
   * The name at the far level (ML.5, `TileLevel`): drawn `scale` times larger so it still reads on
   * a small tile, and shrunk to fit `width` at that size, the plate's room between the details
   * button and the connection symbol's place, which drops out there.
   */
  farName: { scale: 1.5, width: 380 },
  pendant: { half: 34, depth: 20, inlayHalf: 20, inlayDepth: 12 },
  foot: { y: 300, lift: 66, inset: 20 },
  medallion: { x: 240, y: 268, radius: 14, plateWidth: 82 },
  shroud: { x: 30, y: 270 },
  clues: { x: 450, y: 270 },
  disc: { radius: 22, setting: 26 },
  /** How much larger the shroud, clue and doom discs are drawn at the far level (ML.5). */
  farDiscScale: 1.6,
  /**
   * The tokens on it (its doom, then horror, damage and resources: `LocationView.otherTokens`), at
   * the medallion's height on either side of it on the foot plate, `first` from its middle and a
   * `step` apart (`footTokenCentre`).
   */
  tokens: { y: 274, first: 96, step: 46 },
} as const;

const { width } = LOCATION_FACE.size;
const middle = width / 2;

/** The outline of a location's face, its corners rounded like a printed card's. */
const LOCATION_OUTLINE = outlineOf(LOCATION_FACE.size);

/** The pendant: a chevron hanging from the name plate into the art, with an inlaid one. */
function chevron(half: number, depth: number): string {
  const top = LOCATION_FACE.plateBottom;
  return `M ${middle - half} ${top} L ${middle} ${top + depth} L ${middle + half} ${top}`;
}

/**
 * The foot plate's edge: a flat elliptic arch over the bottom edge, from `inset` in from the left
 * corner to as far in from the right one, its handles `lift` higher (its top 3/4 of `lift`
 * higher), the curve of the printed card's page edge, so the landscape tile keeps the portrait
 * card's look at its foot while the art shows in the corners beside it.
 */
function footArch(y: number, lift: number, inset: number): string {
  const left = inset;
  const right = width - inset;
  const handle = ((right - left) * 7) / 30;
  return `M ${left} ${y} C ${left + handle} ${y - lift} ${right - handle} ${y - lift} ${right} ${y}`;
}

const { foot } = LOCATION_FACE;
const FOOT = footArch(foot.y, foot.lift, foot.inset);

/**
 * The frame of a location's tile, in face units: our own drawing after the printed location
 * card's parts (`LOCATION_FACE`), no FFG art. It lies over the art, which fills the tile. In the
 * Eldritch card theme the night sky (`NightSky`) fills the name plate. Decoration only
 * (`aria-hidden`); `data-ornament` lets the stylesheet colour it for the card theme and the tile's
 * side. Each part is named by `data-part`, so the stylesheet fills the plates and the frame and
 * only strokes the rules, and shows the settings of the shroud and clue discs only on the revealed
 * side, which prints them. At the near level the foot plate rises by `footLift` face units onto
 * the page that then fills the tile's lower part (`NEAR_TILE`).
 */
export function LocationOrnament({ footLift = 0 }: { footLift?: number }) {
  const { plateBottom, pendant, disc } = LOCATION_FACE;
  const plate = `M 0 0 H ${width} V ${plateBottom} H 0 Z`;
  return (
    <g aria-hidden="true" data-ornament="">
      <path data-part="plate" d={plate} />
      <NightSky page={plate} scan={LOCATION_FACE.size} />
      <path data-part="dark-rule" d={`M 0 ${plateBottom + 0.5} H ${width}`} />
      <path data-part="rule" d={`M 0 ${plateBottom - 4} H ${width}`} />
      <path data-part="pendant" d={`${chevron(pendant.half, pendant.depth)} Z`} />
      <path data-part="rule" d={chevron(pendant.inlayHalf, pendant.inlayDepth)} />
      <g transform={footLift ? `translate(0 ${-footLift})` : undefined}>
        <path data-part="frame" d={`${FOOT} Z`} />
        <path data-part="dark-rule" d={FOOT} />
        <path data-part="rule" d={footArch(foot.y, foot.lift - 8, foot.inset + 12)} />
        {[LOCATION_FACE.shroud, LOCATION_FACE.clues].map(({ x, y }) => (
          <circle key={x} data-part="disc-setting" cx={x} cy={y} r={disc.setting} />
        ))}
      </g>
      <path data-part="edge" d={LOCATION_OUTLINE} />
    </g>
  );
}

/**
 * The clip that rounds a location face's corners like the printed card's, in face units
 * (`clipPath="url(#location-face-corners)"`). Drawn once per drawing, in its `defs`, beside the
 * other card fills (`CardPatterns`).
 */
export function LocationFaceCorners() {
  return (
    <clipPath id="location-face-corners">
      <path d={LOCATION_OUTLINE} />
    </clipPath>
  );
}
