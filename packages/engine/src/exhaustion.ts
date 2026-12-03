import type { CardType } from './cards';
import type { ExhaustChanged } from './events';
import type { InstanceId } from './ids';

/**
 * Whether cards of `type` usually exhaust and ready: an enemy after it attacks or is evaded, an
 * asset (a story asset) to use an ability. The screen offers Exhaust and Ready only for these, so a
 * location or treachery doesn't carry a pill nobody needs; `ExhaustCard` itself takes any card in
 * play, as the Rules Reference names no type that can't exhaust.
 */
export function exhausts(type: CardType): boolean {
  return type === 'enemy' || type === 'asset';
}

/** The `ExhaustChanged` that turns a card sideways or back; shared with evading and retreating. */
export function exhaustChange(cardId: InstanceId, exhausted: boolean): ExhaustChanged {
  return { type: 'ExhaustChanged', cardId, exhausted };
}
