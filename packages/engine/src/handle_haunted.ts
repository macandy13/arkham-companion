import { cardStats, printsAbilityOn, type EngineContext } from './cards';
import type { ResolveHauntedAbilities } from './commands';
import type { HauntedResolved } from './events';
import { requireInvestigator } from './investigators';
import { requireCard } from './lookup';
import type { GameState } from './state';

/** `ResolveHauntedAbilities`: opens the location's `haunted` window, unless nothing would hear it. */
export function handleResolveHauntedAbilities(
  ctx: EngineContext,
  state: GameState,
  cmd: ResolveHauntedAbilities,
): HauntedResolved[] {
  const location = requireCard(state.cards, cmd.locationId);
  const investigator = requireInvestigator(state, cmd.investigatorId);
  if (investigator.status !== 'active') return [];
  if (!printsAbilityOn(cardStats(ctx.cards, location.code), 'haunted')) return [];
  return [
    { type: 'HauntedResolved', locationId: cmd.locationId, investigatorId: cmd.investigatorId },
  ];
}
