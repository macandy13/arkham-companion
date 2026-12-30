import { requireLocationInPlay } from './board';
import type { ChangeFloodLevel } from './commands';
import type { FloodLevelChanged } from './events';
import { changedFloodLevel, floodLevelOf } from './flood';
import type { GameState } from './state';

/**
 * `ChangeFloodLevel`: the location's level moves as the change says, capped at fully flooded and
 * unflooded (Rules Reference, "Flood Tokens": "A fully flooded location cannot have its flood
 * level increased"), so a change that leaves it where it is produces nothing.
 */
export function handleChangeFloodLevel(
  state: GameState,
  cmd: ChangeFloodLevel,
): FloodLevelChanged[] {
  const location = requireLocationInPlay(state, cmd.locationId);
  const from = floodLevelOf(location);
  const to = changedFloodLevel(from, cmd.change);
  return from === to ? [] : [{ type: 'FloodLevelChanged', locationId: location.id, from, to }];
}
