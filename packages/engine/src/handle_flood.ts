import { requireLocationInPlay } from './board';
import { cardStats, type EngineContext } from './cards';
import type { ChangeFloodLevel } from './commands';
import type { FloodLevelChanged } from './events';
import { changedFloodLevel, drierFloodLevel, floodLevelOf } from './flood';
import type { GameState } from './state';

/**
 * `ChangeFloodLevel`: the location's level moves as the change says, capped at fully flooded and
 * unflooded (Rules Reference, "Flood Tokens": "A fully flooded location cannot have its flood
 * level increased"), and at the location's own highest level (`CardStats.floodsAtMost`: "cannot be
 * fully flooded" sets "becomes fully flooded" to the nearest level it can have, partially flooded,
 * as the FAQ on Underground River rules; "cannot be flooded" keeps it unflooded), so a change that
 * leaves it where it is produces nothing.
 */
export function handleChangeFloodLevel(
  ctx: EngineContext,
  state: GameState,
  cmd: ChangeFloodLevel,
): FloodLevelChanged[] {
  const location = requireLocationInPlay(state, cmd.locationId);
  const from = floodLevelOf(location);
  const highest = cardStats(ctx.cards, location.code).floodsAtMost ?? 'full';
  const to = drierFloodLevel(changedFloodLevel(from, cmd.change), highest);
  return from === to ? [] : [{ type: 'FloodLevelChanged', locationId: location.id, from, to }];
}
