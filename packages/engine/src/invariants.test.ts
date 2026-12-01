import { describe, expect, it } from 'vitest';
import {
  blankLocation,
  checkInvariants,
  instanceId,
  investigatorId,
  newGame,
  type InstanceId,
} from './index';

const alice = investigatorId('alice');
const hall = instanceId('hall');
const vault = instanceId('vault');

describe('the invariants of an investigator', () => {
  /** Alice in the hall; the vault is set aside, off the map. */
  const { state } = newGame()
    .withLocation(hall, blankLocation('hall'), { revealed: true })
    .withCard(vault, blankLocation('vault'), { kind: 'setAside' })
    .withInvestigator(alice, { locationId: hall })
    .start();
  const standingIn = (locationId: InstanceId, status: 'active' | 'defeated') => ({
    ...state,
    investigators: state.investigators.map((investigator) => ({
      ...investigator,
      locationId,
      status,
    })),
  });

  it('hold for an investigator at a location on the map', () => {
    expect(checkInvariants(state)).toEqual([]);
  });

  it('break for an active investigator at a location no longer in play', () => {
    expect(checkInvariants(standingIn(vault, 'active'))).toEqual([
      'investigator alice is at vault, which is no location in play',
    ]);
  });

  it('hold for a defeated investigator, who stands nowhere in the game any more', () => {
    expect(checkInvariants(standingIn(vault, 'defeated'))).toEqual([]);
  });
});
