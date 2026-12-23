import { createContext, useLayoutEffect, useState, type RefObject } from 'react';
import { TILE } from './mapLayout';

/**
 * How much a location tile on the map shows, by the size it is drawn at on the screen (ML.5): at
 * `middle` the whole landscape face (name plate, art, pills, discs, pieces with their faces,
 * attached cards' strips with their names); at `far`, when the map is zoomed out or the screen is
 * small, only what still reads at that size: a larger name, shroud, clues and doom, the pieces as
 * coloured dots and the attached cards as bare strips in their type's colour. The level is set on
 * the map's drawing (`data-level`), and the stylesheet draws each level from the same markup, so
 * taps, drags and drops work alike on both.
 */
export type TileLevel = 'far' | 'middle';

/**
 * The level of the tiles drawn inside it, for the parts the stylesheet can't redraw alone: the
 * name, which shrinks to fit its plate by its measured length (`NameBand`). The middle level
 * outside a map drawing, as in the location's details.
 */
export const TileLevelContext = createContext<TileLevel>('middle');

/**
 * The drawn tile widths, in CSS pixels, where the level changes: a tile drawn narrower than
 * `farBelow` drops to the far level, and only one drawn at least `middleFrom` wide returns to the
 * middle one. The band between them keeps the level the tile had, so a zoom that stops near the
 * edge doesn't flicker between the two.
 */
const TILE_LEVEL_WIDTH = { farBelow: 130, middleFrom: 150 } as const;

/**
 * The level of a tile drawn `drawnWidth` CSS pixels wide that had the level `previous`, with the
 * band of `TILE_LEVEL_WIDTH` between the levels. A tile that isn't drawn yet (width 0: hidden, or
 * in a test without layout) keeps its level.
 */
export function tileLevel(drawnWidth: number, previous: TileLevel): TileLevel {
  if (drawnWidth <= 0) return previous;
  if (drawnWidth < TILE_LEVEL_WIDTH.farBelow) return 'far';
  if (drawnWidth >= TILE_LEVEL_WIDTH.middleFrom) return 'middle';
  return previous;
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

/** How wide a tile of the drawing `svg`, `drawingWidth` units wide, is drawn on the screen. */
function drawnTileWidth(svg: SVGSVGElement | null, drawingWidth: number): number {
  if (!svg || drawingWidth <= 0) return 0;
  return (svg.getBoundingClientRect().width / drawingWidth) * TILE.width;
}
