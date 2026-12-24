import { assertNever } from '@arkham/util';
import type { InstanceId, InvestigatorId } from './ids';
import type { SymbolToken } from './scenario';
import type { GameState } from './state';

/**
 * A key (Rules Reference, "Keys"): a token a scenario sets aside, places on a location, enemy or
 * story asset, and investigators take control of. For the Greater Good uses a skull, cultist,
 * tablet and elder thing token from the collection, which are never in the chaos bag, so its keys
 * are named by those symbols. Keys have no game effect of their own; cards ask who controls them.
 */
export type Key = SymbolToken;

/**
 * Where a key is: set aside out of play, on a card in play (a location, enemy or story asset), or
 * controlled by an investigator, on their investigator card.
 */
export type KeyPlace =
  | { kind: 'setAside' }
  | { kind: 'card'; cardId: InstanceId }
  | { kind: 'investigator'; investigatorId: InvestigatorId };

/** Whether `a` and `b` are the same place: both set aside, on one card or with one investigator. */
export function sameKeyPlace(a: KeyPlace, b: KeyPlace): boolean {
  switch (a.kind) {
    case 'setAside':
      return b.kind === 'setAside';
    case 'card':
      return b.kind === 'card' && b.cardId === a.cardId;
    case 'investigator':
      return b.kind === 'investigator' && b.investigatorId === a.investigatorId;
    default:
      return assertNever(a);
  }
}

/** The set-aside place, as the setup puts the keys there. */
export const setAsideKey: KeyPlace = { kind: 'setAside' };

/** The keys in play or set aside (`GameState.keys`), in the order they were first placed. */
export function keysOf(state: GameState): readonly Key[] {
  return Object.keys(state.keys ?? {}) as Key[];
}

/** Where `key` is, or undefined when the scenario has no such key. */
export function keyPlace(state: GameState, key: Key): KeyPlace | undefined {
  return state.keys?.[key];
}

/** The keys on the card `cardId`, in `keysOf` order. */
export function keysOnCard(state: GameState, cardId: InstanceId): Key[] {
  return keysOf(state).filter((key) => {
    const place = keyPlace(state, key);
    return place?.kind === 'card' && place.cardId === cardId;
  });
}

/** The keys `investigatorId` controls, in `keysOf` order. */
export function keysControlledBy(state: GameState, investigatorId: InvestigatorId): Key[] {
  return keysOf(state).filter((key) => {
    const place = keyPlace(state, key);
    return place?.kind === 'investigator' && place.investigatorId === investigatorId;
  });
}

/** The set-aside keys, in `keysOf` order. */
export function setAsideKeys(state: GameState): Key[] {
  return keysOf(state).filter((key) => keyPlace(state, key)?.kind === 'setAside');
}
