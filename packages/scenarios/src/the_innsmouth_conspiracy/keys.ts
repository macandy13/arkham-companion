import {
  eachInvestigator,
  keysControlled,
  self,
  you,
  type AbilityCondition,
  type Key,
} from '@arkham/engine';

/** "Investigators at this location", on a location. */
export const investigatorsHere = eachInvestigator({ at: self() });

/** "If you control the [colour] key." */
export function youControl(key: Key): AbilityCondition {
  return { kind: 'valueOf', value: keysControlled(you(), { key }), min: 1 };
}
