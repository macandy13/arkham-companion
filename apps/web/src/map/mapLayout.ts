import {
  GRID_CELLS_PER_CARD,
  type CardFaceView,
  type CardName,
  type Edge,
  type GridCell,
  type InstanceId,
  type InvestigatorId,
  type InvestigatorView,
  type MapEnemyView,
  type VehicleView,
  type MapView,
} from '@arkham/engine';
import { unique } from '@arkham/util';
import { TILE_PER_SCAN } from '../catalog/cardFace';
import { LOCATION_FACE } from './cardOrnament';

/** A point in the map drawing's coordinates (SVG user units, y downwards). */
export interface Point {
  x: number;
  y: number;
}

/** A rectangle in the map drawing's coordinates (or a tile's), as an SVG `viewBox` takes it. */
export interface Box extends Point {
  width: number;
  height: number;
}

/**
 * Size of a location tile and the gap between tiles, in SVG user units. A tile is landscape
 * (ML.1): a photograph of the location, rather than the portrait card, whose lower half is a page of text the map does not
 * need. It is as tall as a card is wide (150, half an ArkhamDB scan's 300) and 8 : 5 wide, about
 * the art band's proportions on the printed card (`LOCATION_ART`). The drawing fits its box, growing
 * up to 1.5 times these sizes (`MapBoard`'s `MAX_FIT`, the near level's first width). Rows
 * lie `rowGap` apart, wider than the `gap` between columns, since the cards attached to a location
 * hang below it in that gap (`stripsBox`), as players lay them under the location on the table. A
 * tile and either gap divide by `GRID_CELLS_PER_CARD`, so every cell starts on a whole unit.
 */
export const TILE = { width: 240, height: 150, gap: 36, rowGap: 60 } as const;

/**
 * Where the pieces on a tile sit, in SVG user units from its top left corner (the printed card's
 * own parts are on its face, `LOCATION_FACE`, in face units, a tile being half its face):
 * attached cards lie in strips tucked under the foot (`stripsBox`), and pawns and
 * enemies stand down the photograph's left and right edges, their centres `edge` in from them,
 * from `band` below its top, clear of the connection symbol in the corner, to `inset` above the
 * bottom edge (`piecesOnTile`), at least `discGap` from the printed discs. Pawns and enemies share
 * one radius. At the near level a piece just fits above a raised disc and another one under it.
 */
export const CONTENT = {
  inset: 4,
  band: 28,
  edge: 8,
  pawnRadius: 20,
  pawnGap: 6,
  discGap: 2,
} as const;

/**
 * The corners of the lead investigator's marker on a pawn centred on `pawn`: a pentagon, point up,
 * like the game's lead investigator token, on the pawn's upper right edge, so the initial stays
 * readable.
 */
export function leadMarkerPoints(pawn: Point): Point[] {
  const centre = {
    x: pawn.x + CONTENT.pawnRadius * Math.SQRT1_2,
    y: pawn.y - CONTENT.pawnRadius * Math.SQRT1_2,
  };
  return Array.from({ length: 5 }, (_, corner) => {
    const angle = -Math.PI / 2 + (corner * 2 * Math.PI) / 5;
    return {
      x: centre.x + LEAD_MARKER_RADIUS * Math.cos(angle),
      y: centre.y + LEAD_MARKER_RADIUS * Math.sin(angle),
    };
  });
}

/** How far the lead marker's corners reach from its centre: half a pawn, so it reads as a badge. */
const LEAD_MARKER_RADIUS = CONTENT.pawnRadius / 2;

/** A badge's radius: a little under half a pawn, so three fit round its rim. */
export const BADGE_RADIUS = 9;

/**
 * The corners of the bookmark on an enemy token with reminders (MH.4d3), centred on `badge` (an
 * `otherBadgeCentre`): a strip as tall as a badge and half as wide, notched at its foot like the
 * Remind icon, so it reads as the same bookmark as on the small cards and in the header.
 */
export function bookmarkPoints(badge: Point): Point[] {
  const half = BADGE_RADIUS / 2;
  const top = badge.y - BADGE_RADIUS;
  const foot = badge.y + BADGE_RADIUS;
  return [
    { x: badge.x - half, y: top },
    { x: badge.x + half, y: top },
    { x: badge.x + half, y: foot },
    { x: badge.x, y: foot - half },
    { x: badge.x - half, y: foot },
  ];
}

/**
 * The unseen grip around a badge a token is dragged off (an enemy's doom): larger than the badge,
 * so a finger catches it, yet smaller than the pawn, so most of the enemy token stays its own.
 */
export const BADGE_GRIP_RADIUS = BADGE_RADIUS * 1.5;

/** A badge's count disc (`SvgGameToken`): most of the badge, since the badge itself is small. */
export const BADGE_COUNT_RADIUS = BADGE_RADIUS * 0.7;

/**
 * The centre of the damage badge on a piece centred on `piece`: on its rim at the lower right, so
 * it keeps clear of the initial, of the pieces beside it in the row and of a pawn's lead marker
 * (upper right).
 */
export function damageBadgeCentre(piece: Point): Point {
  const reach = CONTENT.pawnRadius * Math.SQRT1_2;
  return { x: piece.x + reach, y: piece.y + reach };
}

/**
 * The centre of the doom badge on an enemy token centred on `piece`: on its rim at the upper left,
 * across from the damage badge, so the two never cover each other.
 */
export function doomBadgeCentre(piece: Point): Point {
  const reach = CONTENT.pawnRadius * Math.SQRT1_2;
  return { x: piece.x - reach, y: piece.y - reach };
}

/**
 * The centre of the `index`th badge of the other tokens on an enemy token centred on `piece`
 * (`EnemyView.otherTokens`: clues, horror, resources): on the rim's free corners, the lower left
 * and the upper right, then at its foot, clear of the damage and doom badges.
 */
export function otherBadgeCentre(piece: Point, index: number): Point {
  const reach = CONTENT.pawnRadius * Math.SQRT1_2;
  const corners = [
    { x: piece.x - reach, y: piece.y + reach },
    { x: piece.x + reach, y: piece.y - reach },
    { x: piece.x, y: piece.y + CONTENT.pawnRadius },
  ];
  return corners[index % corners.length] ?? piece;
}

/** The photograph's border of white paper round its art, narrow beside the strip at its foot. */
const PHOTO_BORDER = 8;

/**
 * Where a location's art shows on its tile: inside the photograph's border, running on under the
 * strip its name is written on (`PhotoCaption`), so the window keeps the proportions of the art band
 * it shows (`LOCATION_ART`, 12 : 7).
 */
export const ART_WINDOW = {
  x: PHOTO_BORDER,
  y: PHOTO_BORDER,
  width: TILE.width - 2 * PHOTO_BORDER,
  height: ((TILE.width - 2 * PHOTO_BORDER) * 7) / 12,
} as const;

/** The most a photograph is turned either way, in degrees (`tileTurn`). */
const MOST_TURN = 2;

/**
 * How a location's photograph hangs, in degrees: each a little askew, as nobody pins a photograph
 * straight, and always the same for a location (`id`), so nothing moves as the game goes on. Worked
 * out from the id's letters rather than the location's place, since locations move.
 */
export function tileTurn(id: InstanceId): number {
  const mixed = [...id].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) % 997, 7);
  return ((mixed % 9) - 4) * (MOST_TURN / 4);
}

/**
 * Where a tile hangs its ability pills and reminder labels (`LocationPills`, ML.3): a box at the
 * top of the art on the right, in from the pieces down the right edge, so the art stays clear on
 * the left, where the pawns stand, and above the clue token in the lower right corner. Each pill is
 * as wide as its words, right-aligned in the box (map.css); three fit one under the other.
 */
export const PILLS_BOX = (() => {
  const top = 2 * PHOTO_BORDER;
  const right = TILE.width - CONTENT.edge - CONTENT.pawnRadius - CONTENT.pawnGap;
  const width = TILE.width / 2;
  return { x: right - width, y: top, width, height: TILE.height / 3 } as const;
})();

/**
 * How much a name `width` units wide at its normal size must shrink to fit `room` units: 1 when it
 * fits, so short names keep their size and only long ones get smaller.
 */
export function shrinkToFit(width: number, room: number): number {
  return width > room ? room / width : 1;
}

/**
 * Where the `index`th token on a location lies, in face units: at the art's foot, on either side of
 * its middle in turn (`LOCATION_FACE.tokens`), its doom first on the left, so no token moves when
 * another comes or goes.
 */
export function footTokenCentre(index: number): Point {
  const { first, step, y } = LOCATION_FACE.tokens;
  const side = index % 2 === 0 ? -1 : 1;
  const reach = first + Math.floor(index / 2) * step;
  return { x: LOCATION_FACE.size.width / 2 + side * reach, y };
}

/**
 * The strips that name the cards attached to a location (ML.4): each `height` high, tucked
 * `tuck` deep under the tile's foot and standing out below it, as players tuck attached cards
 * under a location on the table, in from the shroud and clue discs at the foot's ends (`inset`),
 * so the art, the discs and the pieces stay clear.
 */
const STRIP = {
  height: 20,
  tuck: 4,
  inset: (LOCATION_FACE.shroud.x + LOCATION_FACE.disc.radius) * TILE_PER_SCAN + CONTENT.pawnGap,
} as const;

/**
 * A map tile at the near level (ML.6b, `TileLevel`), laid out top to bottom like the printed card
 * while keeping its size, so the map neither grows nor moves as it zooms in: the page covers the
 * art's lower part from `page.y`, the strip with the name, the shroud and clue discs and the
 * tokens rises by `captionLift` face units to stand on the page's top edge, and the page below holds
 * the card's text (`NearPage`), in from the pawns' and enemies' columns at the edges (`text`).
 */
export const NEAR_TILE = (() => {
  // The page takes the lower 50 of the tile: room for about four lines of a location's text at
  // the sheet's type size (a longer text is set smaller), while the art keeps the upper half.
  // The page lies over the art rather than ending the art's window, so moving between the levels
  // only moves and fades parts, which the stylesheet can animate (a nested svg's size it can't).
  const pageTop = 100;
  const side = CONTENT.pawnRadius;
  const below = TILE.height - pageTop;
  return {
    captionLift: below / TILE_PER_SCAN,
    page: { x: 0, y: pageTop, width: TILE.width, height: below },
    text: { x: side, y: pageTop, width: TILE.width - 2 * side, height: below },
  } as const;
})();

/**
 * How many strips a tile shows on the map: two, so they fit the row gap (`TILE.rowGap`) above the
 * next row of tiles with room to spare; more attached cards fold into the second (`+n`,
 * `AttachedStrips`).
 */
export const MAP_STRIPS = 2;

/**
 * Where `count` strips lie on a tile: one under the other from under its foot, the first on top,
 * `tuck` taller, as its top lies under the tile (`--card-strip-tuck` in map.css keeps its name
 * below the foot).
 */
export function stripsBox(count: number): Box {
  return {
    x: STRIP.inset,
    y: TILE.height - STRIP.tuck,
    width: TILE.width - 2 * STRIP.inset,
    height: STRIP.tuck + count * STRIP.height,
  };
}

/** How far `count` strips reach below a tile's bottom edge. */
export function stripsReach(count: number): number {
  return count * STRIP.height;
}

/**
 * How far past a tile's left and right edges the drawing reaches, so the pieces of a tile in the
 * first or last column are not cut off: a piece beside the edge and a badge on its rim.
 */
const PIECE_OVERHANG = CONTENT.pawnRadius + BADGE_RADIUS - CONTENT.edge;

/** How far a tile's pin and its turned corners reach above its top edge (`LOCATION_FACE.pin`). */
const PIN_OVERHANG = 20;

/**
 * Where each location of `map` is drawn: its book layout cell, or for a location without one the
 * first free card step beside a location it connects to that already has a place (right, below,
 * left, above), so a location put into play mid-game lands next to its neighbour. One with no
 * placed neighbour starts a row one card step below the lowest tile, a card step apart in map
 * order, and its own neighbours then gather around it, so a scenario without a layout still
 * shows every location, connected ones side by side. The places are worked out again on every
 * render, not kept: a book cell that later takes a spot moves the location that sat there.
 */
export function tileCells(map: MapView, spec: LaneSpec): Record<InstanceId, GridCell> {
  return laneLayout(map, spec).cells;
}

/**
 * How the lanes of the locations in front of each investigator run (The Witching Hour, "Lost and
 * Separated"): one row each on a tablet or a desktop, one column each on a phone, where a row of
 * cards would not fit across.
 */
type LaneDirection = 'rows' | 'columns';

/**
 * Which lanes a map draws and which way (`laneLayout`): `owners` in player order, each getting a
 * lane even with no location in front of them yet (while the players put one into play); without
 * it, a lane for each investigator a location lies in front of, in map order.
 */
export interface LaneSpec {
  direction: LaneDirection;
  owners?: readonly InvestigatorId[];
}

/**
 * The lane of the locations in front of one investigator (`LocationView.inFrontOf`): a head, a
 * tile-sized place before its first location for the investigator's portrait and name, the cells
 * of its locations in map order, the free place after the last (`slot`), where the players put a
 * location in front of them, and the frame round all of them.
 */
export interface Lane {
  investigator: InvestigatorId;
  head: GridCell;
  locations: readonly InstanceId[];
  slot: GridCell;
  /** The frame round the head and the locations, in the drawing's coordinates; `withSlot` reaches the slot too. */
  frame: Box;
  withSlot: Box;
  /** The frame round its locations alone, which a lane out of reach greys; absent with none. */
  tiles?: Box;
}

/** The lanes' cells and frames, with the cells of every location on the map (`tileCells`). */
export interface LaneLayout {
  cells: Record<InstanceId, GridCell>;
  lanes: Lane[];
}

/** Cells between two lanes, besides a card step: room for their frames and the lane's note. */
const LANE_SPACING = 1;

/** How far a lane's frame reaches round its tiles, in SVG user units: within the gap between tiles. */
export const LANE_PADDING = TILE.gap / 3;

/**
 * Where each location of `map` is drawn (`tileCells`) and its lanes: the locations in front of no
 * investigator as the book lays them out, and below them a lane per investigator (`LaneSpec`), a
 * card step apart plus `LANE_SPACING`, each starting with its head. The lanes leave the book
 * layout alone, so a scenario's own map keeps its places.
 */
export function laneLayout(map: MapView, spec: LaneSpec): LaneLayout {
  const table = tableCells({
    ...map,
    locations: map.locations.filter(({ inFrontOf }) => inFrontOf === undefined),
  });
  const owners =
    spec.owners ?? unique(map.locations.flatMap(({ inFrontOf }) => (inFrontOf ? [inFrontOf] : [])));
  const laidOut = Object.values(table);
  const first =
    laidOut.length === 0
      ? 0
      : Math.max(...laidOut.map(({ row }) => row)) + GRID_CELLS_PER_CARD + LANE_SPACING;
  const across = GRID_CELLS_PER_CARD + LANE_SPACING;
  // The k-th place of lane `lane`, the head being place 0.
  const place = (lane: number, k: number): GridCell =>
    spec.direction === 'rows'
      ? { column: k * GRID_CELLS_PER_CARD, row: first + lane * across }
      : { column: lane * across, row: first + k * GRID_CELLS_PER_CARD };
  const cells: Record<InstanceId, GridCell> = { ...table };
  const lanes = owners.map((investigator, lane): Lane => {
    const locations = map.locations
      .filter(({ inFrontOf }) => inFrontOf === investigator)
      .map(({ id }) => id);
    locations.forEach((id, k) => (cells[id] = place(lane, k + 1)));
    const head = place(lane, 0);
    const slot = place(lane, locations.length + 1);
    const last = locations.length === 0 ? head : place(lane, locations.length);
    return {
      investigator,
      head,
      locations,
      slot,
      frame: frameRound(head, last),
      withSlot: frameRound(head, slot),
      ...(locations.length > 0 && { tiles: frameRound(place(lane, 1), last) }),
    };
  });
  return { cells: Object.fromEntries(map.locations.map(({ id }) => [id, cells[id]!])), lanes };
}

/** The frame round the tiles from cell `first` to cell `last`, `LANE_PADDING` outside them. */
function frameRound(first: GridCell, last: GridCell): Box {
  const start = tileOrigin(first);
  const end = tileOrigin(last);
  return {
    x: start.x - LANE_PADDING,
    y: start.y - LANE_PADDING,
    width: end.x + TILE.width - start.x + 2 * LANE_PADDING,
    height: end.y + TILE.height - start.y + 2 * LANE_PADDING,
  };
}

/** Where `tileCells` draws each location in front of no one: see there. */
function tableCells(map: MapView): Record<InstanceId, GridCell> {
  const placed = new Map<InstanceId, GridCell>();
  for (const { id } of map.locations) {
    const cell = map.cells[id];
    if (cell) placed.set(id, cell);
  }
  const laidOut = [...placed.values()];
  const spareRow =
    laidOut.length === 0 ? 0 : Math.max(...laidOut.map(({ row }) => row)) + GRID_CELLS_PER_CARD;
  let spare = 0;
  const unplaced = map.locations.map(({ id }) => id).filter((id) => !placed.has(id));
  while (unplaced.length > 0) {
    let cell: GridCell | undefined;
    const next = unplaced.findIndex(
      (id) => (cell = besideNeighbour(map, placed, id)) !== undefined,
    );
    // No location left has a placed neighbour: the first in map order starts the spare row.
    const [id] = unplaced.splice(next === -1 ? 0 : next, 1);
    placed.set(id!, cell ?? spareCell());
  }
  return Object.fromEntries(map.locations.map(({ id }) => [id, placed.get(id)!]));

  function spareCell(): GridCell {
    let cell: GridCell;
    do cell = { column: GRID_CELLS_PER_CARD * spare++, row: spareRow };
    while (!isFree(placed, cell));
    return cell;
  }
}

/** The card steps beside a tile, in the order a neighbour is put there, each with its side. */
const SIDES: readonly { side: Side; step: GridCell }[] = [
  { side: 'right', step: { column: GRID_CELLS_PER_CARD, row: 0 } },
  { side: 'below', step: { column: 0, row: GRID_CELLS_PER_CARD } },
  { side: 'left', step: { column: -GRID_CELLS_PER_CARD, row: 0 } },
  { side: 'above', step: { column: 0, row: -GRID_CELLS_PER_CARD } },
];

/**
 * A free place on a map where the players can put a location (`freePlaces`): its cell, and the
 * tile it lies beside and on which side, by which the players find it.
 */
export interface FreePlace {
  cell: GridCell;
  beside: CardName;
  side: Side;
}

/**
 * The free places a card step beside the tiles in `cells`, each once and named after the first
 * tile in map order it lies beside, where a location put into play by hand can go
 * (`PutLocationIntoPlay` with its cell). Cells left of or above the grid's origin are left out,
 * as `tileCells` leaves them out. A location in front of an investigator goes into their lane
 * instead (`Lane.slot`), so the places lie beside the other tiles only and keep clear of the
 * lanes' heads and slots (`taken`).
 */
export function freePlaces(
  map: MapView,
  cells: Record<InstanceId, GridCell>,
  taken: readonly GridCell[] = [],
): FreePlace[] {
  const placed = [...Object.values(cells), ...taken];
  const places: FreePlace[] = [];
  for (const { id, name, inFrontOf } of map.locations) {
    if (inFrontOf !== undefined) continue;
    const anchor = cells[id];
    if (!anchor) continue;
    for (const { side, step } of SIDES) {
      const cell = { column: anchor.column + step.column, row: anchor.row + step.row };
      if (cell.column < 0 || cell.row < 0 || !isFree(placed, cell)) continue;
      // Book layouts may offset tiles by less than a card step, so two places can overlap.
      if (places.some((place) => overlaps(place.cell, cell))) continue;
      places.push({ cell, beside: name, side });
    }
  }
  return places;
}

/**
 * The first free cell a card step beside a placed location `id` connects to, in connection order,
 * or `undefined` when none of its neighbours has a place or every side is taken. Cells left of
 * or above the grid's origin are not used, as `freePlaces` offers none there.
 */
function besideNeighbour(
  map: MapView,
  placed: ReadonlyMap<InstanceId, GridCell>,
  id: InstanceId,
): GridCell | undefined {
  for (const connection of map.connections) {
    const other = otherEnd(connection, id);
    const anchor = other && placed.get(other);
    if (!anchor) continue;
    for (const { step } of SIDES) {
      const cell = { column: anchor.column + step.column, row: anchor.row + step.row };
      if (cell.column >= 0 && cell.row >= 0 && isFree(placed, cell)) return cell;
    }
  }
  return undefined;
}

/** The location at the other end of `connection` from `id`, or `undefined` when `id` is at neither end. */
function otherEnd({ from, to }: Edge, id: InstanceId): InstanceId | undefined {
  return from === id ? to : to === id ? from : undefined;
}

/** Whether a tile in `cell` would overlap none of the tiles already `placed`. */
function isFree(
  placed: ReadonlyMap<InstanceId, GridCell> | readonly GridCell[],
  cell: GridCell,
): boolean {
  return [...placed.values()].every((other) => !overlaps(other, cell));
}

/** Whether tiles in cells `a` and `b` would overlap. */
function overlaps(a: GridCell, b: GridCell): boolean {
  return (
    Math.abs(a.column - b.column) < GRID_CELLS_PER_CARD &&
    Math.abs(a.row - b.row) < GRID_CELLS_PER_CARD
  );
}

/**
 * The cell a tile dropped with its top left corner at `corner` lands in (a location the players
 * reposition by dragging it, `MapBoard.moving`): the nearest cell of the fine grid, drawn to an
 * axis of a tile in `cells` less than a cell away, so a tile dropped beside a row lines up with
 * it, then the nearest cell from there that overlaps neither a tile in `cells` nor one of `taken`
 * (empty space a moved location can't enter), none left of or above the drawing's origin.
 * `undefined` when no such cell lies within a card step either way.
 */
export function dropCell(
  corner: Point,
  cells: readonly GridCell[],
  taken: readonly GridCell[] = [],
): GridCell | undefined {
  const exact = {
    column: (corner.x * GRID_CELLS_PER_CARD) / (TILE.width + TILE.gap),
    row: (corner.y * GRID_CELLS_PER_CARD) / (TILE.height + TILE.rowGap),
  };
  // A tile's own axis within a cell of the drop wins over plain rounding, so a line stays a line.
  const snap = (value: number, axes: readonly number[]) =>
    axes
      .filter((axis) => Math.abs(axis - value) < 1)
      .sort((a, b) => Math.abs(a - value) - Math.abs(b - value))[0] ?? Math.round(value);
  const target = {
    column: Math.max(
      0,
      snap(
        exact.column,
        cells.map(({ column }) => column),
      ),
    ),
    row: Math.max(
      0,
      snap(
        exact.row,
        cells.map(({ row }) => row),
      ),
    ),
  };
  const placed = [...cells, ...taken];
  const reach = GRID_CELLS_PER_CARD;
  const candidates: GridCell[] = [];
  for (let column = target.column - reach; column <= target.column + reach; column++)
    for (let row = target.row - reach; row <= target.row + reach; row++)
      if (column >= 0 && row >= 0 && isFree(placed, { column, row }))
        candidates.push({ column, row });
  const away =
    (to: { column: number; row: number }) =>
    ({ column, row }: GridCell) =>
      Math.hypot(column - to.column, row - to.row);
  // Of two cells as far from the target, the one on the side the tile was dropped wins.
  return candidates.sort(
    (a, b) => away(target)(a) - away(target)(b) || away(exact)(a) - away(exact)(b),
  )[0];
}

/**
 * The top left corner of the tile in `cell`. A card step (`GRID_CELLS_PER_CARD` cells) is a
 * tile and a gap, so tiles one card step apart sit side by side with a gap between them.
 */
export function tileOrigin({ column, row }: GridCell): Point {
  return {
    x: (column * (TILE.width + TILE.gap)) / GRID_CELLS_PER_CARD,
    y: (row * (TILE.height + TILE.rowGap)) / GRID_CELLS_PER_CARD,
  };
}

/**
 * The part of the drawing that holds every tile in `cells` with the pieces down the outer tiles'
 * sides and `strips` attached cards' strips under the last row (`stripsReach`; the map's
 * `MAP_STRIPS` by default). It starts at the leftmost column's tiles, less the pieces standing half
 * off them, and at the top row's tiles, not at the grid's origin: a map whose cells start further
 * in (a layout's empty rows, or locations moved into a line lower down) is fitted and centred on
 * its tiles instead of on empty space.
 */
export function drawingBox(cells: readonly GridCell[], strips: number = MAP_STRIPS): Box {
  const origins = cells.map(tileOrigin);
  if (origins.length === 0) return { x: 0, y: 0, width: 0, height: 0 };
  const left = Math.min(...origins.map(({ x }) => x));
  const top = Math.min(...origins.map(({ y }) => y));
  return {
    x: left - PIECE_OVERHANG,
    y: top - PIN_OVERHANG,
    width: Math.max(...origins.map(({ x }) => x)) - left + TILE.width + 2 * PIECE_OVERHANG,
    height:
      Math.max(...origins.map(({ y }) => y)) -
      top +
      PIN_OVERHANG +
      TILE.height +
      stripsReach(strips),
  };
}

/** `box` as the value of an SVG `viewBox` attribute. */
export function viewBoxOf({ x, y, width, height }: Box): string {
  return `${x} ${y} ${width} ${height}`;
}

/**
 * The ends of a connection line from the tile in cell `from` to the tile in cell `to`: on the
 * line between their centres where it leaves each tile, so a one-way arrowhead sits at the edge
 * of its target instead of under it.
 */
export function connectionEnds(from: GridCell, to: GridCell): [Point, Point] {
  const start = centre(from);
  const end = centre(to);
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  // The share of the centre-to-centre line that lies inside one tile; at most half, so tiles
  // that overlap (two locations given one cell) draw no line rather than a reversed one.
  const inside = Math.min(
    0.5,
    dx === 0 ? Infinity : TILE.width / 2 / Math.abs(dx),
    dy === 0 ? Infinity : TILE.height / 2 / Math.abs(dy),
  );
  return [
    { x: start.x + dx * inside, y: start.y + dy * inside },
    { x: end.x - dx * inside, y: end.y - dy * inside },
  ];
}

/** How far a string sags at its middle, as a share of its length across the map. */
const STRING_SAG = 0.05;

/**
 * The red string of a connection between the tiles in cells `from` and `to`, as an SVG path: from the
 * middle of one photograph to the middle of the other, under both, so it reaches the paper however
 * the photographs are turned, and hanging a little lower at its middle the further it runs across.
 * With `toEdge` it ends at the target's edge, where a one-way string's arrowhead shows.
 */
export function stringPath(
  from: GridCell,
  to: GridCell,
  { toEdge = false }: { toEdge?: boolean | undefined } = {},
): string {
  const start = centre(from);
  const end = toEdge ? connectionEnds(from, to)[1] : centre(to);
  const sag = Math.abs(end.x - start.x) * STRING_SAG;
  const middle = { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 + sag };
  return `M ${start.x} ${start.y} Q ${middle.x} ${middle.y} ${end.x} ${end.y}`;
}

/** The radius of the resource token that stands for the barriers on a connection (`barrierCentre`). */
export const BARRIER_RADIUS = 14;

/**
 * Where the token of a connection's barriers lies on its line (`connectionEnds`): halfway along
 * a line between tiles side by side, and just above the lower tile on a line between rows (its radius and 2 away), as the
 * strips of the cards attached to the upper tile hang into that gap (`stripsBox`).
 */
export function barrierCentre([start, end]: [Point, Point]): Point {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  if (Math.abs(dy) <= Math.abs(dx)) return { x: start.x + dx / 2, y: start.y + dy / 2 };
  const [upper, lower] = dy > 0 ? [start, end] : [end, start];
  const length = Math.hypot(dx, dy);
  const back = Math.min(length / 2, BARRIER_RADIUS + 2) / length;
  return { x: lower.x - (lower.x - upper.x) * back, y: lower.y - (lower.y - upper.y) * back };
}

function centre(cell: GridCell): Point {
  const { x, y } = tileOrigin(cell);
  return { x: x + TILE.width / 2, y: y + TILE.height / 2 };
}

/**
 * The location whose tile holds `point`, if any: where a dragged piece is let go. Where tiles
 * overlap (two locations given one cell), the one drawn last is on top, so it wins.
 */
export function tileAt(cells: Record<InstanceId, GridCell>, point: Point): InstanceId | undefined {
  const tiles = Object.entries(cells) as [InstanceId, GridCell][];
  return tiles.reverse().find(([, cell]) => {
    const { x, y } = tileOrigin(cell);
    return point.x >= x && point.x <= x + TILE.width && point.y >= y && point.y <= y + TILE.height;
  })?.[0];
}

/**
 * A piece standing on a tile and the centre it stands on, from the tile's top left corner
 * (`piecesOnTile`). An `engaged` enemy stands beside the investigator it is engaged with.
 */
type PlacedPiece = UnplacedPiece & { centre: Point };

/**
 * A piece on a tile before it is placed: an investigator's pawn, an enemy and whether it is
 * engaged, a story asset lying at the location (`StoryAssetToken`), or a vehicle with the centre of the last pawn in it (`hullEnd`, its own centre while it
 * is empty), down to which its plate reaches.
 */
type UnplacedPiece =
  | { investigator: InvestigatorView }
  | { enemy: MapEnemyView; engaged: boolean }
  | { vehicle: VehicleView; hullEnd: Point }
  | { card: CardFaceView };

/** A circle on a tile, in SVG user units from its top left corner. */
interface Circle extends Point {
  radius: number;
}

/**
 * The printed discs a piece must never cover, in tile units: the shroud in the lower left corner
 * and the clues in the lower right one. The tokens lie on the foot, between the columns.
 */
const FOOT_DISCS: readonly Circle[] = [
  { ...LOCATION_FACE.shroud, radius: LOCATION_FACE.disc.radius },
  { ...LOCATION_FACE.clues, radius: LOCATION_FACE.disc.radius },
].map(({ x, y, radius }) => ({
  x: x * TILE_PER_SCAN,
  y: y * TILE_PER_SCAN,
  radius: radius * TILE_PER_SCAN,
}));

/** The same discs at the near level, where they rise with the caption onto the page (`NEAR_TILE`). */
const RAISED_DISCS: readonly Circle[] = FOOT_DISCS.map((disc) => ({
  ...disc,
  y: disc.y - NEAR_TILE.captionLift * TILE_PER_SCAN,
}));

/** The distance from one piece's centre to the next one's: a piece and a gap. */
const PIECE_STEP = 2 * CONTENT.pawnRadius + CONTENT.pawnGap;

/**
 * Where the pieces stand down one side of a tile, in the order they fill: centred on the edge at
 * `edgeX` first, from `CONTENT.band` below the top down to the inset above the bottom edge,
 * each a `PIECE_STEP` below the one before, except that a piece that would come too close to a
 * printed disc (`discs`) moves down until it clears it. Two fit down an edge above its corner
 * disc, or one above and one under a raised disc (`RAISED_DISCS`). When the edge is full, the
 * next column a step further in (`inward`: +1 from the left edge, −1 from the right) fills the same
 * way, over the art. Positions are rounded up to whole units.
 */
function* sideSlots(
  edgeX: number,
  inward: 1 | -1,
  discs: readonly Circle[],
): Generator<Point, never> {
  const top = CONTENT.band + CONTENT.pawnRadius;
  const bottom = TILE.height - CONTENT.inset - CONTENT.pawnRadius;
  for (let x = edgeX; x >= 0 && x <= TILE.width; x += inward * PIECE_STEP) {
    for (let y = clearBelow(x, top, discs); y <= bottom; y = clearBelow(x, y + PIECE_STEP, discs)) {
      yield { x, y };
    }
  }
  // A side holds more pieces than any game puts on one location; past that they pile up.
  for (;;) yield { x: edgeX, y: top };
}

/** The highest centre at or below `y` on which a piece at `x` keeps a gap from each of `discs`. */
function clearBelow(x: number, y: number, discs: readonly Circle[]): number {
  for (const disc of discs) {
    const reach = CONTENT.pawnRadius + CONTENT.discGap + disc.radius;
    const across = Math.abs(x - disc.x);
    if (across >= reach) continue;
    const below = disc.y + Math.sqrt(reach ** 2 - across ** 2);
    if (Math.abs(y - disc.y) < below - disc.y) return clearBelow(x, Math.ceil(below), discs);
  }
  return y;
}

/**
 * Where `investigators`, `enemies` and `vehicles` at a location stand on its tile: the
 * investigators down the left edge, each with the enemies engaged with them in a row beside their
 * pawn, and the enemies engaged with no one down the right edge (`sideSlots`), so both sides leave
 * the shroud and clue discs free, where the tile's level puts them (`near`: raised). The story
 * assets lying there (`cards`, `BoardView.cardsLyingAt`: a Bystander) follow those enemies down
 * the right edge, as figures at the location like them. Each vehicle
 * comes first on the left edge with the pawns of those in it right under it, so its plate (`hullEnd`) carries them, as the guide moves their mini-cards
 * onto the vehicle; the investigators in no vehicle follow. The map shows an engagement by the row
 * alone, as the threat area shows it in full. An enemy whose investigator is not among
 * `investigators` counts as engaged with no one. The row beside a pawn is not checked against the
 * discs or the right side: three engaged enemies fit beside one investigator, a fourth reaches the
 * right edge, which one location rarely needs.
 */
export function piecesOnTile(
  investigators: readonly InvestigatorView[],
  enemies: readonly MapEnemyView[],
  vehicles: readonly VehicleView[] = [],
  { near = false, cards = [] }: { near?: boolean; cards?: readonly CardFaceView[] } = {},
): PlacedPiece[] {
  const discs = near ? RAISED_DISCS : FOOT_DISCS;
  const leftSlots = sideSlots(CONTENT.edge, 1, discs);
  const pawnRow = (investigator: InvestigatorView): PlacedPiece[] => {
    const { x, y } = leftSlots.next().value;
    const engaged = enemies.filter(({ engagedWith }) => engagedWith === investigator.id);
    return [
      { investigator, centre: { x, y } },
      ...engaged.map((enemy, index) => ({
        enemy,
        engaged: true,
        centre: { x: x + (index + 1) * PIECE_STEP, y },
      })),
    ];
  };
  const aboard = (vehicle: VehicleView) =>
    investigators.filter(({ id }) => vehicle.passengers.includes(id));
  const vehicleRows = vehicles.flatMap((vehicle) => {
    const centre = leftSlots.next().value;
    const rows = aboard(vehicle).flatMap(pawnRow);
    const pawns = rows.filter((piece) => 'investigator' in piece);
    return [{ vehicle, hullEnd: pawns.at(-1)?.centre ?? centre, centre }, ...rows];
  });
  const inNone = investigators.filter(
    ({ id }) => !vehicles.some(({ passengers }) => passengers.includes(id)),
  );
  const engagedRows = inNone.flatMap(pawnRow);
  const rightSlots = sideSlots(TILE.width - CONTENT.edge, -1, discs);
  const loose = enemies
    .filter(({ engagedWith }) => !investigators.some(({ id }) => id === engagedWith))
    .map((enemy) => ({ enemy, engaged: false, centre: rightSlots.next().value }));
  const lying = cards.map((card) => ({ card, centre: rightSlots.next().value }));
  return [...vehicleRows, ...engagedRows, ...loose, ...lying];
}

/** Whether `point` lies on the pawn centred on `centre`: where a dragged enemy is let go to engage. */
export function onPawn(centre: Point, point: Point): boolean {
  return Math.hypot(point.x - centre.x, point.y - centre.y) <= CONTENT.pawnRadius;
}

/**
 * How far, in CSS pixels, the pointer may move between pressing and letting go for a tap; further,
 * it was a pan of the map or a piece dragged. A finger on a phone wobbles a few pixels.
 */
const TAP_SLOP = 8;

/** Whether a press at screen point `pressed`, let go at `released`, is a tap rather than a pan or a drag. */
export function isTap(pressed: Point, released: Point): boolean {
  return Math.hypot(released.x - pressed.x, released.y - pressed.y) <= TAP_SLOP;
}

/** A side of a location's tile, where the location mode puts a neighbour: as it lies on the map. */
export type Side = 'above' | 'below' | 'left' | 'right';

/**
 * A location connected to the one the location mode shows (`neighboursOf`): on which side of it
 * its tile lies, and for a one-way connection which way it goes, `out` from the shown location
 * or `in` towards it.
 */
export interface Neighbour {
  id: InstanceId;
  side: Side;
  oneWay?: 'in' | 'out';
}

/**
 * The locations `location` connects to on `map`, at either end of an edge, in edge order, each on
 * the side where its tile lies (`tileCells`): above or below where the centres lie further apart
 * down than across, left or right otherwise, so the players find each one where it is on the map.
 */
export function neighboursOf(map: MapView, location: InstanceId): Neighbour[] {
  // Only the phone's location mode lists neighbours, and the phone draws lanes as columns.
  const cells = tileCells(map, { direction: 'columns' });
  const from = cells[location];
  if (!from) return [];
  return map.connections.flatMap((connection) => {
    const { from: start, oneWay } = connection;
    const id = otherEnd(connection, location);
    const cell = id && cells[id];
    if (!id || !cell) return [];
    const neighbour: Neighbour = { id, side: sideOf(from, cell) };
    if (oneWay) neighbour.oneWay = start === location ? 'out' : 'in';
    return [neighbour];
  });
}

/** On which side of the tile in `from` the tile in `to` lies. */
function sideOf(from: GridCell, to: GridCell): Side {
  const a = centre(from);
  const b = centre(to);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  if (Math.abs(dy) >= Math.abs(dx)) return dy < 0 ? 'above' : 'below';
  return dx < 0 ? 'left' : 'right';
}
