import { PORTRAIT_SCAN, type ScanArea } from '../catalog/cardArt';
import { LOCATION_FACE } from './cardOrnament';

/**
 * Where a location's portrait card prints its parts, in scan units (`PORTRAIT_SCAN`), as the
 * location details draw it beside their page (`LocationCard`), measured on the ArkhamDB scans of
 * The Gathering's locations (the card themes design, M3.10): the name plate along the top over the
 * frame's band, the pendant hanging from the band, the art from under the plate down to the page
 * that arches up into it, the set medallion with its type plate on the page's edge, the shroud and
 * clue discs at the ends of that edge (as large as the map tile's, `LOCATION_FACE.disc`), the
 * traits, game text and Victory on the page, and the footer strip. The tokens on the location lie
 * in a row on the art over the page's edge, as on a card on the table.
 */
export const LOCATION_CARD_FACE = {
  plateBottom: 28,
  bandBottom: 40,
  name: { x: 150, y: 15, width: 196 },
  pendant: { half: 38, depth: 24, inlayHalf: 22, inlayDepth: 14 },
  art: { y: 24, height: 214 },
  pageEdge: { y: 238, lift: 22 },
  medallion: { x: 150, y: 203, radius: 14, plateWidth: 82 },
  shroud: { x: 30, y: 226 },
  clues: { x: 270, y: 226 },
  disc: LOCATION_FACE.disc,
  traits: { x: 30, y: 240, width: 240, height: 18 },
  text: { x: 22, y: 260, width: 256, height: 120 },
  victory: { x: 22, y: 382, width: 256, height: 18 },
  /** The tokens on it (its doom, then the kinds in `otherTokens`), centred `step` apart. */
  tokens: { y: 168, step: 46 },
  footer: 16,
} as const;

/** The part of the location's scan its card's art window shows: the art between plate and page. */
export const LOCATION_CARD_ART: ScanArea = {
  x: 0,
  y: LOCATION_CARD_FACE.art.y / PORTRAIT_SCAN.height,
  width: 1,
  height: LOCATION_CARD_FACE.art.height / PORTRAIT_SCAN.height,
};

const { width, height } = PORTRAIT_SCAN;
const middle = width / 2;

/**
 * An arch from the left edge at `y` to the right edge, its handles `lift` higher, as the printed
 * page curves (its top lies 3/4 of `lift` higher).
 */
function arch(y: number, lift: number): string {
  return `M 0 ${y} C 70 ${y - lift} 230 ${y - lift} ${width} ${y}`;
}

/** The pendant: a chevron hanging from the name plate into the band, with an inlaid one. */
function chevron(half: number, depth: number): string {
  const top = LOCATION_CARD_FACE.plateBottom;
  return `M ${middle - half} ${top} L ${middle} ${top + depth} L ${middle + half} ${top}`;
}

const { plateBottom, bandBottom, pendant, pageEdge, footer } = LOCATION_CARD_FACE;
const PAGE_EDGE = arch(pageEdge.y, pageEdge.lift);
const BELOW = `V ${height} H 0 Z`;

/**
 * The paths of the location card's frame, in scan units (`LOCATION_CARD_FACE`): our own drawing
 * of the printed layout, no FFG art. `art` is the area the art fills (the hatch until its picture
 * has loaded), `band` the frame's band under the name `plate`, `page` the paper below the arched
 * `pageEdge` with its dark `pageSetting` and the band's colour along it, `rules` the pale ornament
 * lines, `darkRules` the settings under the plate, and `footer` the dark strip at the foot.
 */
export const LOCATION_CARD_FRAME = {
  art: `M 0 0 H ${width} V ${pageEdge.y} H 0 Z`,
  band: `M 0 0 H ${width} V ${bandBottom} H 0 Z`,
  plate: `M 0 0 H ${width} V ${plateBottom} H 0 Z`,
  pendant: `${chevron(pendant.half, pendant.depth)} Z`,
  page: `${PAGE_EDGE} ${BELOW}`,
  pageEdge: PAGE_EDGE,
  rules: [
    `M 0 ${bandBottom - 2} H ${width}`,
    chevron(pendant.inlayHalf, pendant.inlayDepth),
    arch(pageEdge.y - 5, pageEdge.lift),
  ].join(' '),
  darkRules: `M 0 ${plateBottom + 0.5} H ${width}`,
  footer: `M 0 ${height - footer} H ${width} ${BELOW}`,
} as const;
