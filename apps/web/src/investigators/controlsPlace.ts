import { type BoardView, GRID_CELLS_PER_CARD } from '@arkham/engine';
import { tileCells } from '../map/mapLayout';
import type { InvestigatorPlace } from '../settings/settings';
import { useMediaQuery } from '../screens/usePhone';

/**
 * Where the investigators and the turn dock stand on a tablet or computer (`data-controls` on the
 * board): along the `foot` of the table, which leaves a map its whole width, or in a column at its
 * `side`, which leaves it the height. The phone has a layout of its own (`usePhone`).
 */
export type ControlsPlace = 'foot' | 'side';

/**
 * The room the screen gives the controls: `upright`, higher than wide; `low`, a phone held
 * sideways; `wide` otherwise, where an investigator and the turn dock fit in one row along its foot.
 */
export type TableRoom = 'upright' | 'low' | 'wide';

/** The most rows of locations a map can have and still be drawn at a good size over the controls. */
const MOST_ROWS_OVER_FOOT = 3;

/**
 * Where the controls stand: always at the foot of an upright screen, which has the height but not
 * the width, and at the side of a low one, which has no height to spare. On a wide screen the
 * players' `chosen` place (`Settings.investigatorPlace`), or with `fit` the one that costs the map
 * least: the side for a map too tall to stand over the controls, the foot otherwise. The size of
 * the team doesn't matter, as only one investigator shows at a time (`InvestigatorBar`).
 */
export function controlsPlace(
  board: BoardView,
  room: TableRoom,
  chosen: InvestigatorPlace,
): ControlsPlace {
  if (room === 'upright') return 'foot';
  if (room === 'low') return 'side';
  if (chosen !== 'fit') return chosen;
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
  if (upright) return 'upright';
  if (low) return 'low';
  return 'wide';
}
