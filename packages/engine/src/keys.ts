import { assertNever } from '@arkham/util';
import type { InstanceId, InvestigatorId } from './ids';
import type { SymbolToken } from './scenario';
import type { KeyMoved } from './events';
import type { GameState } from './state';

/**
 * The seven key tokens The Innsmouth Conspiracy brought (Rules Reference, "Keys (token)"): one
 * side the same universal key symbol on all of them, the other a colour of its own.
 */
export const KEY_COLOURS = ['red', 'blue', 'green', 'yellow', 'purple', 'black', 'white'] as const;

/** One of the coloured key tokens (`KEY_COLOURS`). */
export type KeyColour = (typeof KEY_COLOURS)[number];

/**
 * A key (Rules Reference, "Keys"): a token a scenario sets aside, places on a location, enemy or
 * story asset, and investigators take control of. For the Greater Good uses a skull, cultist,
 * tablet and elder thing token from the collection, which are never in the chaos bag, so its keys
 * are named by those symbols; The Innsmouth Conspiracy and later campaigns use the coloured key
 * tokens (`KeyColour`). Keys have no game effect of their own; cards ask who controls them.
 */
export type Key = SymbolToken | KeyColour;

/** Whether `key` is one of the coloured key tokens rather than a chaos token used as a key. */
export function isKeyColour(key: Key): key is KeyColour {
  return (KEY_COLOURS as readonly Key[]).includes(key);
}

/**
 * Where a key is: set aside out of play, on a card in play (a location, enemy or story asset),
 * controlled by an investigator, on their investigator card, or spent: "Spent keys are placed on
 * the scenario reference card" (The Lair of Dagon), out of every investigator's control, where the
 * reference card counts them (`keysSpent`).
 */
export type KeyPlace =
  | { kind: 'setAside' }
  | { kind: 'card'; cardId: InstanceId }
  | { kind: 'investigator'; investigatorId: InvestigatorId }
  | { kind: 'spent' };

/** Whether `a` and `b` are the same place: both set aside, on one card or with one investigator. */
export function sameKeyPlace(a: KeyPlace, b: KeyPlace): boolean {
  switch (a.kind) {
    case 'setAside':
      return b.kind === 'setAside';
    case 'card':
      return b.kind === 'card' && b.cardId === a.cardId;
    case 'investigator':
      return b.kind === 'investigator' && b.investigatorId === a.investigatorId;
    case 'spent':
      return b.kind === 'spent';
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

/** The keys spent onto the scenario reference card, in `keysOf` order. */
export function spentKeys(state: GameState): Key[] {
  return keysOf(state).filter((key) => keyPlace(state, key)?.kind === 'spent');
}

/** The set-aside keys, in `keysOf` order. */
export function setAsideKeys(state: GameState): Key[] {
  return keysOf(state).filter((key) => keyPlace(state, key)?.kind === 'setAside');
}

/**
 * Whether `key` lies face down (`GameState.faceDownKeys`): set aside face down at setup so nobody
 * knows which colour it is, and still face down wherever a card placed it "without looking at it".
 */
export function isKeyFaceDown(state: GameState, key: Key): boolean {
  return state.faceDownKeys?.includes(key) ?? false;
}

/** The keys on `cardId` that lie face down (`GameState.faceDownKeys`), in `keysOf` order. */
export function faceDownKeysOnCard(state: GameState, cardId: InstanceId): Key[] {
  return keysOnCard(state, cardId).filter((key) => isKeyFaceDown(state, key));
}

/** The set-aside keys that lie face down, in `keysOf` order: what "1 of the set-aside facedown keys" picks from. */
export function setAsideFaceDownKeys(state: GameState): Key[] {
  return setAsideKeys(state).filter((key) => isKeyFaceDown(state, key));
}

/**
 * `key` going to `to` as a `KeyMoved`, face down only while it stays out of an investigator's
 * hands. Rules Reference, "Keys (token)": "When an investigator takes control of a key, they flip
 * it faceup (if it is facedown)"; a card placing one keeps it as it was ("without looking at it").
 */
export function keyMoved(state: GameState, key: Key, to: KeyPlace): KeyMoved {
  return {
    type: 'KeyMoved',
    key,
    to,
    ...(to.kind !== 'investigator' && isKeyFaceDown(state, key) && { faceDown: true }),
  };
}
