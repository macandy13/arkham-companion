import {
  GRID_CELLS_PER_CARD,
  type Edge,
  type GridCell,
  type InstanceId,
  type InvestigatorView,
  type MapEnemyView,
  type MapView,
} from '@arkham/engine';

/** A point in the map drawing's coordinates (SVG user units, y downwards). */
export interface Point {
  x: number;
  y: number;
}

/**
 * The size of every card, in SVG user units: all Arkham cards are 63.5 × 88 mm, drawn at 5 : 7,
 * which is within 1 % of the real card and half the size of an ArkhamDB scan (about 300 × 419),
 * so card art can fill it. Portrait cards (locations) stand `short` wide; landscape cards (the
 * agenda and act) lie `long` wide.
 */
const CARD = { short: 150, long: 210 } as const;

/**
 * Size of a location tile, a portrait card, and the gap between tiles, in SVG user units. The
 * drawing shrinks to fit its box but never grows past one unit per CSS pixel, so these are also
 * the largest tile size. A tile and a gap divide by `GRID_CELLS_PER_CARD`, so every cell starts
 * on a whole unit.
 */
export const TILE = { width: CARD.short, height: CARD.long, gap: 30 } as const;

/**
 * Where the pieces on a tile sit, in SVG user units from its top left corner (the printed card's
 * own parts are on its face, `LOCATION_FACE`, in scan units, a tile being half a scan):
 * attachments peek out at the right edge as small cards under the frame's band along the top,
 * `band` deep (`attachmentOrigin`), and pawns and
 * enemies stand in rows along the bottom edge where the card prints its connection sockets
 * (`piecesOnTile`), all clear of the frame's `inset`. Pawns and enemies share one radius.
 */
export const CONTENT = { inset: 10, band: 19, pawnRadius: 14, pawnGap: 6 } as const;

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

/** A badge's radius: half a pawn, like the lead marker. */
export const BADGE_RADIUS = CONTENT.pawnRadius / 2;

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

/**
 * The height of the line the shroud and clues sit on, where the art ends: 8/15 of the tile's
 * height, as on the printed card.
 */
const TOKEN_LINE = (TILE.height * 8) / 15;

/** The top of the art window: just under the top edge, about 6 % of the card, as on the printed card. */
const ART_TOP = 12;

/**
 * Where the "frames" look shows a location's art on its tile: the printed card's art area, the
 * whole width from just under the top edge to a little below the shroud and clues. The name plate
 * and the type line (`LocationOrnament`) lie over its top and bottom edge, as they do on the card.
 */
export const ART_WINDOW = {
  x: 0,
  y: ART_TOP,
  width: TILE.width,
  height: TOKEN_LINE + CONTENT.pawnGap - ART_TOP,
} as const;

/**
 * Where a tile prints its card text (its actions): the printed text box on the page, a fifth of
 * the width in from either edge (30 of a scan's 300, as printed), from under the set medallion's
 * type plate (at about 55 % of the height) to above the row of pieces along the bottom edge.
 */
export const TEXT_BOX = (() => {
  const top = ART_WINDOW.y + ART_WINDOW.height + CONTENT.pawnGap;
  const piecesTop = TILE.height - CONTENT.inset - 2 * CONTENT.pawnRadius;
  const inset = TILE.width / 10;
  return {
    x: inset,
    y: top,
    width: TILE.width - 2 * inset,
    height: piecesTop - CONTENT.pawnGap - top,
  } as const;
})();

/**
 * How much a name `width` units wide at its normal size must shrink to fit `room` units: 1 when it
 * fits, so short names keep their size and only long ones get smaller.
 */
export function shrinkToFit(width: number, room: number): number {
  return width > room ? room / width : 1;
}

/**
 * A card attached to a location, drawn small (a fifth of a card's size, rounded to whole units)
 * and turned a little, peeking out past the tile's right edge below the name band.
 */
export const ATTACHMENT = { width: 30, height: 42, turn: 8, step: 14 } as const;

/**
 * How far past a tile's right edge the drawing reaches, so the attachments of a tile in the last
 * column are not cut off: half an attachment plus its turn, rounded up to a whole card width.
 */
const ATTACHMENT_OVERHANG = ATTACHMENT.width;

/**
 * The top left corner of the `index`th attachment on a tile: half of it past the right edge, each
 * one a `step` lower than the one before, so a few stay told apart.
 */
export function attachmentOrigin(index: number): Point {
  return {
    x: TILE.width - ATTACHMENT.width / 2,
    y: CONTENT.band + CONTENT.pawnGap + index * ATTACHMENT.step,
  };
}

/**
 * Where each location of `map` is drawn: its book layout cell, or for a location without one the
 * first free card step beside a location it connects to that already has a place (right, below,
 * left, above), so a location put into play mid-game lands next to its neighbour. One with no
 * placed neighbour starts a row one card step below the lowest tile, a card step apart in map
 * order, and its own neighbours then gather around it, so a scenario without a layout still
 * shows every location, connected ones side by side. The places are worked out again on every
 * render, not kept: a book cell that later takes a spot moves the location that sat there.
 */
export function tileCells(map: MapView): Record<InstanceId, GridCell> {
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

/** The card steps beside a tile, in the order a neighbour is put there. */
const SIDE_STEPS: readonly GridCell[] = [
  { column: GRID_CELLS_PER_CARD, row: 0 },
  { column: 0, row: GRID_CELLS_PER_CARD },
  { column: -GRID_CELLS_PER_CARD, row: 0 },
  { column: 0, row: -GRID_CELLS_PER_CARD },
];

/**
 * The first free cell a card step beside a placed location `id` connects to, in connection order,
 * or `undefined` when none of its neighbours has a place or every side is taken. Cells left of
 * or above the drawing's origin are not used, since the drawing starts there.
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
    for (const step of SIDE_STEPS) {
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
function isFree(placed: ReadonlyMap<InstanceId, GridCell>, cell: GridCell): boolean {
  return [...placed.values()].every(
    ({ column, row }) =>
      Math.abs(column - cell.column) >= GRID_CELLS_PER_CARD ||
      Math.abs(row - cell.row) >= GRID_CELLS_PER_CARD,
  );
}

/**
 * The top left corner of the tile in `cell`. A card step (`GRID_CELLS_PER_CARD` cells) is a
 * tile and a gap, so tiles one card step apart sit side by side with a gap between them.
 */
export function tileOrigin({ column, row }: GridCell): Point {
  return {
    x: (column * (TILE.width + TILE.gap)) / GRID_CELLS_PER_CARD,
    y: (row * (TILE.height + TILE.gap)) / GRID_CELLS_PER_CARD,
  };
}

/** The size of a drawing that holds every tile in `cells`, from the origin. */
export function drawingSize(cells: readonly GridCell[]): { width: number; height: number } {
  const origins = cells.map(tileOrigin);
  if (origins.length === 0) return { width: 0, height: 0 };
  return {
    width: Math.max(...origins.map(({ x }) => x)) + TILE.width + ATTACHMENT_OVERHANG,
    height: Math.max(...origins.map(({ y }) => y)) + TILE.height,
  };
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
 * (`piecesOnTile`). An `engaged` enemy stands right after the investigator it is engaged with.
 */
type PlacedPiece = UnplacedPiece & { centre: Point };

/** A piece on a tile before it is placed: an investigator's pawn, or an enemy and whether it is engaged. */
type UnplacedPiece = { investigator: InvestigatorView } | { enemy: MapEnemyView; engaged: boolean };

/**
 * The pieces on a tile (`piecesOnTile`), and where a line sets the enemies engaged with no one
 * apart from the investigators and their engaged enemies before them, if they share a row.
 */
export interface TilePieces {
  pieces: PlacedPiece[];
  separator?: { from: Point; to: Point };
}

/**
 * Where `investigators` and `enemies` at a location stand on its tile, in rows along the bottom
 * edge, each further row above the one before: each investigator followed by the enemies engaged
 * with them, then, after a gap with a line in it, the enemies engaged with no one. The map shows
 * an engagement by order alone, as the threat area shows it in full. An enemy whose investigator
 * is not among `investigators` counts as engaged with no one.
 */
export function piecesOnTile(
  investigators: readonly InvestigatorView[],
  enemies: readonly MapEnemyView[],
): TilePieces {
  const loose = enemies.filter(
    ({ engagedWith }) => !investigators.some(({ id }) => id === engagedWith),
  );
  const line: ('separator' | UnplacedPiece)[] = [
    ...investigators.flatMap((investigator) => [
      { investigator },
      ...enemies
        .filter(({ engagedWith }) => engagedWith === investigator.id)
        .map((enemy) => ({ enemy, engaged: true })),
    ]),
    ...(investigators.length > 0 && loose.length > 0 ? ['separator' as const] : []),
    ...loose.map((enemy) => ({ enemy, engaged: false })),
  ];
  const diameter = 2 * CONTENT.pawnRadius;
  const rowY = (row: number) =>
    TILE.height - CONTENT.inset - CONTENT.pawnRadius - row * (diameter + CONTENT.pawnGap);
  const pieces: PlacedPiece[] = [];
  let separator: TilePieces['separator'];
  let separatorX: number | undefined;
  let left = CONTENT.inset;
  let row = 0;
  for (const slot of line) {
    if (slot === 'separator') {
      separatorX = left + CONTENT.pawnGap / 2;
      left += 2 * CONTENT.pawnGap;
      continue;
    }
    // A piece that starts a new row is set apart by the row already, so it needs no line.
    if (left + diameter > TILE.width - CONTENT.inset) {
      left = CONTENT.inset;
      row++;
    } else if (separatorX !== undefined) {
      const y = rowY(row);
      separator = {
        from: { x: separatorX, y: y - CONTENT.pawnRadius },
        to: { x: separatorX, y: y + CONTENT.pawnRadius },
      };
    }
    separatorX = undefined;
    pieces.push({ ...slot, centre: { x: left + CONTENT.pawnRadius, y: rowY(row) } });
    left += diameter + CONTENT.pawnGap;
  }
  return separator ? { pieces, separator } : { pieces };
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
  const cells = tileCells(map);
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
