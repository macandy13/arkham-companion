import type { EngineContext } from '../cards';
import type { CardCode } from '../ids';
import { cluesHeldAt, cluesHeldByGroup } from '../investigators';
import { theOnlyCopy } from '../lookup';
import type { GameState } from '../state';

/**
 * The clues a round-end objective can count on: those of the investigators at the only copy of
 * `location` (none while it is out of play), or of every investigator who may spend clues when
 * the objective names no location.
 */
export function cluesHeldForObjective(
  ctx: EngineContext,
  state: GameState,
  location: CardCode | undefined,
): number {
  if (location === undefined) return cluesHeldByGroup(ctx, state);
  const locationId = theOnlyCopy(state, location);
  return locationId === undefined ? 0 : cluesHeldAt(ctx, state, locationId);
}
