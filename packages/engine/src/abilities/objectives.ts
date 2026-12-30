import type { EngineContext } from '../cards';
import type { CardCode, InstanceId } from '../ids';
import { cluesHeldAt, cluesHeldByGroup } from '../investigators';
import { theOnlyCopy, type CardFilter } from '../lookup';
import type { GameState } from '../state';

/**
 * The clues an objective can count on: those of the investigators at the only copy of `location`
 * (none while it is out of play), or of every investigator who may spend clues when the objective
 * names no location. A location printed as several cards names them all, and counts the one in
 * play (`objectiveLocationId`). With `locationWith`, those at any location it matches count instead.
 */
export function cluesHeldForObjective(
  ctx: EngineContext,
  state: GameState,
  location: CardCode | readonly CardCode[] | undefined,
  locationWith?: CardFilter,
): number {
  if (locationWith !== undefined) return cluesHeldAt(ctx, state, locationWith);
  if (location === undefined) return cluesHeldByGroup(ctx, state);
  const locationId = objectiveLocationId(state, location);
  return locationId === undefined ? 0 : cluesHeldAt(ctx, state, locationId);
}

/**
 * The only copy of the location an objective names, or, of the cards it is printed as, the one on
 * the map (else the first in the game): "investigators in Templo Mayor", of which The Boundary
 * Beyond's exploration deck holds two versions, one of them put into play.
 */
export function objectiveLocationId(
  state: GameState,
  location: CardCode | readonly CardCode[],
): InstanceId | undefined {
  const codes: readonly CardCode[] = typeof location === 'string' ? [location] : location;
  const copies = codes
    .map((code) => theOnlyCopy(state, code))
    .filter((id): id is InstanceId => id !== undefined);
  return copies.find((id) => state.cards[id]?.zone.kind === 'location') ?? copies[0];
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
