import type { CardType } from './cards';
import type { ExhaustChanged } from './events';
import type { InstanceId } from './ids';

/**
 * Whether cards of `type` exhaust and ready (Rules Reference, "Exhaust"): an enemy after it
 * attacks or is evaded, an asset (a story asset such as Lita Chantler) to use an ability. Locations,
 * treacheries, the act and the agenda never turn sideways, so the screen offers no Exhaust for them
 * and `ExhaustCard` refuses them.
 */
export function exhausts(type: CardType): boolean {
  return type === 'enemy' || type === 'asset';
}

/** The `ExhaustChanged` that turns a card sideways or back; shared with evading and retreating. */
export function exhaustChange(cardId: InstanceId, exhausted: boolean): ExhaustChanged {
  return { type: 'ExhaustChanged', cardId, exhausted };
}
