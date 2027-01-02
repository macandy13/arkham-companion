import {
  eachInvestigator,
  keysControlled,
  self,
  you,
  type AbilityCondition,
  type AbilityEffect,
  type Key,
} from '@arkham/engine';

/** "Investigators at this location", on a location. */
export const investigatorsHere = eachInvestigator({ at: self() });

/** "If you control the [colour] key." */
export function youControl(key: Key): AbilityCondition {
  return { kind: 'valueOf', value: keysControlled(you(), { key }), min: 1 };
}

/**
 * "Place the set-aside [colour] key on [this card]", as a location's "Forced – After [it] is
 * revealed" or an enemy's "as it enters play" does.
 */
export function keyOnSelf(key: Key): AbilityEffect {
  return { type: 'MoveKey', key, to: { kind: 'card', cardId: self() } };
}
