import { cardStats, type EngineContext } from './cards';
import { cardMark } from './ids';
import type { CardInstance } from './state';

/**
 * A location's flood level (Rules Reference, "Flood Tokens", The Innsmouth Conspiracy and The
 * Drowned City): unflooded, partially flooded or fully flooded. A level "has no inherent game
 * effect"; cards read it ("while you are at a fully flooded location") and change it.
 */
export type FloodLevel = 'unflooded' | 'partial' | 'full';

/**
 * How a card or the players change a location's flood level (`ChangeFloodLevel`): one step up
 * ("increase its flood level") or down ("decrease"), or straight to a level ("becomes fully
 * flooded", "becomes unflooded").
 */
export type FloodChange = 'increase' | 'decrease' | FloodLevel;

/** The levels from dry to full, the order "increase" and "decrease" step through and the screen lists them in. */
export const FLOOD_LEVELS: readonly FloodLevel[] = ['unflooded', 'partial', 'full'];

/**
 * Which locations a card condition asks for by their flood level (`EachInPlayRef.flooded`): `any`
 * is "flooded", partially or fully ("both partially flooded locations and fully flooded locations
 * are considered to be 'flooded'"), the others one level.
 */
export type FloodedFilter = 'any' | FloodLevel;

/** The flood level of `card`: a location without a flood token (`CardInstance.flood`) is unflooded. */
export function floodLevelOf(card: CardInstance): FloodLevel {
  return card.flood ?? 'unflooded';
}

/**
 * The level `change` brings a location at `from` to: a fully flooded location's level cannot be
 * increased and an unflooded one's cannot be decreased, so those stay where they are.
 */
function changedFloodLevel(from: FloodLevel, change: FloodChange): FloodLevel {
  if (change !== 'increase' && change !== 'decrease') return change;
  const index = FLOOD_LEVELS.indexOf(from) + (change === 'increase' ? 1 : -1);
  return FLOOD_LEVELS[Math.min(Math.max(index, 0), FLOOD_LEVELS.length - 1)]!;
}

/** The drier of the flood levels `a` and `b`: a level held within a location's highest (`CardStats.floodsAtMost`). */
function drierFloodLevel(a: FloodLevel, b: FloodLevel): FloodLevel {
  return FLOOD_LEVELS.indexOf(a) <= FLOOD_LEVELS.indexOf(b) ? a : b;
}

/** Whether `card`'s flood level is what `filter` asks for. */
export function matchesFlooded(card: CardInstance, filter: FloodedFilter): boolean {
  const level = floodLevelOf(card);
  return filter === 'any' ? level !== 'unflooded' : level === filter;
}

/**
 * The mark a location keeps once "for the remainder of the game, this location cannot be flooded"
 * (Into the Maelstrom's Sanctums, `cannotBeFloodedForTheRestOfTheGame`): from then on it stays
 * unflooded, as a printed "cannot be flooded" keeps it (`CardStats.floodsAtMost`).
 */
export const NEVER_FLOODED = cardMark('cannotBeFlooded');

/** The highest flood level `location` can have: its printed one, or unflooded once marked `NEVER_FLOODED`. */
function highestFloodLevel(ctx: EngineContext, location: CardInstance): FloodLevel {
  if (location.flags[NEVER_FLOODED] === true) return 'unflooded';
  return cardStats(ctx.cards, location.code).floodsAtMost ?? 'full';
}

/**
 * The flood level `change` brings `location` to, held within its own highest level
 * (`CardStats.floodsAtMost`: "cannot be fully flooded", "cannot be flooded"; `NEVER_FLOODED`).
 */
export function floodLevelAfter(
  ctx: EngineContext,
  location: CardInstance,
  change: FloodChange,
): FloodLevel {
  const highest = highestFloodLevel(ctx, location);
  return drierFloodLevel(changedFloodLevel(floodLevelOf(location), change), highest);
}

/** Whether `location`'s flood level "can be increased": it is neither fully flooded nor at its own highest. */
export function canFloodHigher(ctx: EngineContext, location: CardInstance): boolean {
  return floodLevelAfter(ctx, location, 'increase') !== floodLevelOf(location);
}
