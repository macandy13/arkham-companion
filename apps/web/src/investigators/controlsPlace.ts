import { type BoardView, GRID_CELLS_PER_CARD } from '@arkham/engine';
import { tileCells } from '../map/mapLayout';
import { useMediaQuery } from '../screens/usePhone';

/**
 * Where the investigators and the turn dock stand on a tablet or computer (`data-controls` on the
 * board): along the `foot` of the table, which leaves a map its whole width, or in a column at its
 * `side`, which leaves it the height. The phone has a layout of its own (`usePhone`).
 */
export type ControlsPlace = 'foot' | 'side';

/**
 * The room the screen gives the controls: `upright`, higher than wide; `low`, a phone held
 * sideways; and otherwise `wide` or `narrow`, whether two investigators and the turn dock fit in
 * one row along its foot.
 */
export type TableRoom = 'upright' | 'low' | 'narrow' | 'wide';

/** The most rows of locations a map can have and still be drawn at a good size over the controls. */
const MOST_ROWS_OVER_FOOT = 3;

/** The most investigators whose portraits stand beside the turn dock in one row. */
const MOST_AT_FOOT = { narrow: 1, wide: 2 } as const;

/**
 * The place that costs the map least: the side for a map too tall to stand over the controls, for
 * a team too large to stand in one row with the turn dock, and on a low screen; the foot
 * otherwise, and always on an upright screen, which has the height but not the width.
 */
export function controlsPlace(board: BoardView, room: TableRoom): ControlsPlace {
  if (room === 'upright') return 'foot';
  if (room === 'low' || board.investigators.length > MOST_AT_FOOT[room]) return 'side';
  const shown = board.maps.filter((map) => map.visible && map.locations.length > 0);
  return shown.some((map) => rowsOf(map) > MOST_ROWS_OVER_FOOT) ? 'side' : 'foot';
}

/** How many rows of locations a map is high; one between two rows adds half a row. */
function rowsOf(map: BoardView['maps'][number]): number {
  const rows = Object.values(tileCells(map, { direction: 'rows' })).map(({ row }) => row);
  return (Math.max(...rows) - Math.min(...rows)) / GRID_CELLS_PER_CARD + 1;
}

/** The screen's room (`TableRoom`), following the window as it changes. */
export function useTableRoom(): TableRoom {
  const upright = useMediaQuery('(orientation: portrait)');
  const low = useMediaQuery('(max-height: 30rem)');
  const wide = useMediaQuery('(min-width: 70rem)');
  if (upright) return 'upright';
  if (low) return 'low';
  return wide ? 'wide' : 'narrow';
}
