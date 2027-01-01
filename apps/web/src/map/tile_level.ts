import { createContext, useLayoutEffect, useState, type RefObject } from 'react';
import { TILE } from './mapLayout';

/**
 * How much a location tile on the map shows, by the size it is drawn at on the screen (ML.5): at
 * `near`, zoomed in far enough to read it (ML.6b), the middle level's face laid out like the
 * printed card within the tile, the caption at its foot risen and the card's text on a page over the
 * art's lower part (`NEAR_TILE`, `NearPage`); at `middle` the whole landscape face (the photograph
 * with its written name, pills, discs, pieces with their faces, attached cards' strips with their names); at `far`, when the map is zoomed out or the screen is
 * small, only what still reads at that size: a larger name, shroud, clues and doom, the pieces as
 * coloured dots and the attached cards as bare strips in their type's colour. The level is set on
 * the map's drawing (`data-level`), and the stylesheet draws each level from the same markup, so
 * taps, drags and drops work alike on every level, and the stylesheet animates the change.
 */
export type TileLevel = 'far' | 'middle' | 'near';

/**
 * The level of the tiles drawn inside it, for the parts the stylesheet can't redraw alone: the
 * name, which shrinks to fit the photograph's foot by its measured length (`NameBand`), and the near level's
 * card layout with its text (`LocationTile`). The middle level outside a map drawing, as in the
 * phone's location mode, which shows the sheet under the art instead.
 */
export const TileLevelContext = createContext<TileLevel>('middle');

/**
 * The drawn tile widths, in CSS pixels, where the level changes: a tile drawn narrower than
 * `farBelow` drops to the far level, and only one drawn at least `middleFrom` wide returns to the
 * middle one; a tile drawn at least `nearFrom` wide rises to the near level (on a phone's small
 * map area rarely: its location mode prints the text), and only one narrower than `middleBelow`
 * returns to the middle one. Each band between two widths keeps the level the tile had, so a zoom
 * that stops near an edge doesn't flicker between two levels. The map's fit grows a tile up to
 * `nearFrom` at most (`MapBoard`'s `MAX_FIT`).
 */
export const TILE_LEVEL_WIDTH = {
  farBelow: 130,
  middleFrom: 150,
  middleBelow: 320,
  nearFrom: 360,
} as const;

/**
 * The level of a tile drawn `drawnWidth` CSS pixels wide that had the level `previous`, with the
 * bands of `TILE_LEVEL_WIDTH` between the levels. A tile that isn't drawn yet (width 0: hidden, or
 * in a test without layout) keeps its level.
 */
export function tileLevel(drawnWidth: number, previous: TileLevel): TileLevel {
  const { farBelow, middleFrom, middleBelow, nearFrom } = TILE_LEVEL_WIDTH;
  if (drawnWidth <= 0) return previous;
  if (drawnWidth < farBelow) return 'far';
  if (drawnWidth < middleFrom) return previous === 'far' ? 'far' : 'middle';
  if (drawnWidth < middleBelow) return 'middle';
  if (drawnWidth < nearFrom) return previous === 'near' ? 'near' : 'middle';
  return 'near';
}

/**
 * The level of the tiles in the map drawing `svg`, whose user space is `drawingWidth` units wide,
 * measured from the drawing's size on the screen, which takes in both its fit to the map area and
 * the players' zoom. It starts at the middle level and measures again when the drawing's box
 * changes size; `measure` measures on demand, for the zoom, which transforms the drawing without
 * changing its box.
 */
export function useTileLevel(
  svg: RefObject<SVGSVGElement | null>,
  drawingWidth: number,
): { level: TileLevel; measure: () => void } {
  const [level, setLevel] = useState<TileLevel>('middle');
  const measure = () => {
    const drawn = drawnTileWidth(svg.current, drawingWidth);
    setLevel((previous) => tileLevel(drawn, previous));
  };
  useLayoutEffect(() => {
    const element = svg.current;
    // jsdom has no ResizeObserver; it lays nothing out either, so there is nothing to measure.
    if (!element || typeof ResizeObserver === 'undefined') return;
    // The observer reports the drawing's box once when it starts, which is the first measure.
    const observer = new ResizeObserver(() =>
      setLevel((previous) => tileLevel(drawnTileWidth(element, drawingWidth), previous)),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [svg, drawingWidth]);
  return { level, measure };
}

/**
 * How wide a tile of the drawing `svg`, `drawingWidth` units wide, is drawn on the screen, to a
 * hundredth of a pixel: the fit stops a tile at exactly `nearFrom`, and a browser zoom can measure
 * that as 359.999, which would drop the fitted map to the middle level.
 */
function drawnTileWidth(svg: SVGSVGElement | null, drawingWidth: number): number {
  if (!svg || drawingWidth <= 0) return 0;
  return Math.round((svg.getBoundingClientRect().width / drawingWidth) * TILE.width * 100) / 100;
}
