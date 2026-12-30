import { isLocationInPlay, locationsInPlay, neighbours } from './board';
import { resolveAmount, type EngineContext, type TokenAmount } from './cards';
import type { ResolveIncursion } from './commands';
import type { Event } from './events';
import type { InstanceId } from './ids';
import { requireCard } from './lookup';
import { pickDistinct } from './rng';
import type { GameState } from './state';
import { heldTokens } from './tokens';

/**
 * The breaches a location holds at most: "When a breach would be placed on a location with 3
 * breaches: Instead, resolve an incursion at that location" (In the Clutches of Chaos, agenda 1a).
 * The scenario's only agenda prints it, so the engine applies it to every breach placed on a
 * location rather than reading it off the agenda.
 */
const INCURSION_AT = 3;

/**
 * Breaches being placed one at a time: the counts as they change and the events so far, so a
 * breach placed after an incursion sees the location it emptied.
 */
interface Placing {
  readonly ctx: EngineContext;
  readonly state: GameState;
  readonly breaches: Map<InstanceId, number>;
  /** Where incursions resolved this phase, those of this placement included (`GameMeta.incursions`). */
  readonly incursions: Set<InstanceId>;
  readonly events: Event[];
}

function startPlacing(ctx: EngineContext, state: GameState): Placing {
  return {
    ctx,
    state,
    breaches: new Map(),
    incursions: new Set(state.meta.incursions ?? []),
    events: [],
  };
}

function breachesOn(placing: Placing, locationId: InstanceId): number {
  return (
    placing.breaches.get(locationId) ??
    heldTokens(requireCard(placing.state.cards, locationId), 'breach')
  );
}

/**
 * `count` breaches onto the location `locationId`, one at a time, each one on a location that
 * already has 3 an incursion instead (the scenario's "Breaches and Incursions" rules). Called by
 * `MoveTokens` for breaches placed on a location.
 */
export function placeBreachEvents(
  ctx: EngineContext,
  state: GameState,
  locationId: InstanceId,
  count: number,
): Event[] {
  const placing = startPlacing(ctx, state);
  for (let placed = 0; placed < count; placed++) placeBreach(placing, locationId, false);
  return placing.events;
}

/**
 * 1 breach on each of `count` different locations in play picked at random, all of them when
 * fewer are in play, each pick's `PickedAtRandom` before its breach, so an incursion one of them
 * causes resolves before the next breach: an agenda's doom turned into breaches
 * (`TokenReplacement` `breachesInstead`, The Chariot · VII). A card effect picks them through its selector instead
 * (`placeBreachesAtRandom`, `ResolveAtRandom`), as it runs a command per location.
 */
export function randomBreachEvents(
  ctx: EngineContext,
  state: GameState,
  count: TokenAmount,
): Event[] {
  const candidates = locationsInPlay(ctx, state).map((card) => card.id);
  const wanted = resolveAmount(count, state.meta.playerCount);
  const placing = startPlacing(ctx, state);
  for (const [locationId, rngState] of pickDistinct(candidates, wanted, state.meta.rngState)) {
    placing.events.push({ type: 'PickedAtRandom', picked: { card: locationId }, rngState });
    placeBreach(placing, locationId, false);
  }
  return placing.events;
}

/** `ResolveIncursion`: see the command. */
export function handleResolveIncursion(
  ctx: EngineContext,
  state: GameState,
  cmd: ResolveIncursion,
): Event[] {
  if (!isLocationInPlay(state, cmd.locationId)) return [];
  const placing = startPlacing(ctx, state);
  resolveIncursion(placing, cmd.locationId);
  return placing.events;
}

/**
 * One breach onto `locationId`, or an incursion there once it has 3. A breach an incursion places
 * skips a location where an incursion resolved this phase: "breaches from other incursions cannot
 * be placed on that location for the remainder of that phase".
 */
function placeBreach(placing: Placing, locationId: InstanceId, fromIncursion: boolean): void {
  if (fromIncursion && placing.incursions.has(locationId)) return;
  const held = breachesOn(placing, locationId);
  if (held >= INCURSION_AT) {
    resolveIncursion(placing, locationId);
    return;
  }
  placing.breaches.set(locationId, held + 1);
  placing.events.push({ type: 'TokensChanged', cardId: locationId, token: 'breach', delta: 1 });
}

/**
 * The incursion's steps in order: remove all breaches, place 1 doom, then 1 breach on each
 * connecting location, which can chain-react. Each chained incursion finishes before the next
 * connecting location gets its breach, as the breaches are placed one at a time.
 */
function resolveIncursion(placing: Placing, locationId: InstanceId): void {
  placing.events.push({ type: 'IncursionResolved', locationId });
  const held = breachesOn(placing, locationId);
  if (held > 0)
    placing.events.push({
      type: 'TokensChanged',
      cardId: locationId,
      token: 'breach',
      delta: -held,
    });
  placing.breaches.set(locationId, 0);
  placing.events.push({ type: 'TokensChanged', cardId: locationId, token: 'doom', delta: 1 });
  placing.incursions.add(locationId);
  for (const connected of neighbours(placing.ctx, placing.state, locationId))
    placeBreach(placing, connected, true);
}
