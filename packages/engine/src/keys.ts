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

/**
 * Whether `investigatorId` may take the keys on their location now (`TakeKeys`): it holds at least
 * one key and no clues.
 */
export function canTakeKeys(state: GameState, investigatorId: InvestigatorId): boolean {
  const locationId = state.investigators.find(({ id }) => id === investigatorId)?.locationId;
  const location = locationId === undefined ? undefined : state.cards[locationId];
  return (
    location !== undefined &&
    keysOnCard(state, location.id).length > 0 &&
    (location.tokens.clue ?? 0) === 0
  );
}

/** The set-aside keys, in `keysOf` order. */
export function setAsideKeys(state: GameState): Key[] {
  return keysOf(state).filter((key) => keyPlace(state, key)?.kind === 'setAside');
}
