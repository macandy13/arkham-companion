import type { InstanceId, InvestigatorId, KeyPlace } from '../../src/index';

/** The place of a key `investigatorId` controls, on their investigator card. */
export function heldBy(investigatorId: InvestigatorId): KeyPlace {
  return { kind: 'investigator', investigatorId };
}

/** The place of a key lying on the card `cardId`, such as a location. */
export function onCard(cardId: InstanceId): KeyPlace {
  return { kind: 'card', cardId };
}
