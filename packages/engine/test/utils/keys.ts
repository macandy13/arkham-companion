import type { InvestigatorId, KeyPlace } from '../../src/index';

/** The place of a key `investigatorId` controls, on their investigator card. */
export function heldBy(investigatorId: InvestigatorId): KeyPlace {
  return { kind: 'investigator', investigatorId };
}
