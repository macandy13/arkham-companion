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

/**
 * The locations a round-end objective names, one per card a location is printed as
 * (`ActAdvanceRule`): `[undefined]` when it names none, so every investigator counts.
 */
export function objectiveLocations(
  location: CardCode | readonly CardCode[] | undefined,
): readonly (CardCode | undefined)[] {
  if (location === undefined) return [undefined];
  return typeof location === 'string' ? [location] : location;
}
