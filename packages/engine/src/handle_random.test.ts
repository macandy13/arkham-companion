import { describe, expect, it } from 'vitest';
import {
  blankLocation,
  execute,
  instanceId,
  investigatorId,
  newGame,
  setAside,
  type PickedAtRandom,
} from './index';
import { rejectionFrom } from '../test/utils';

const alice = investigatorId('alice');
const bob = investigatorId('bob');
const hall = instanceId('hall');
const attic = instanceId('attic');
const cellar = instanceId('cellar');
const parlor = instanceId('parlor');

/** Alice and bob in the hall, with the attic, the cellar and the parlor set aside. */
const threeSetAside = newGame()
  .withLocation(hall, blankLocation('hall'))
  .withInvestigator(alice, { locationId: hall })
  .withInvestigator(bob, { locationId: hall })
  .withCard(attic, blankLocation('attic'), setAside)
  .withCard(cellar, blankLocation('cellar'), setAside)
  .withCard(parlor, blankLocation('parlor'), setAside);

describe('PickAtRandom', () => {
  it.each([
    ['a set-aside location', { cards: [attic, cellar, parlor] }, [attic, cellar, parlor]],
    ['an investigator', { investigators: [alice, bob] }, [alice, bob]],
  ] as const)('picks %s from the set only', (_what, among, set) => {
    const { context, state } = threeSetAside.start();

    const [picked] = execute(context, state, { type: 'PickAtRandom', among }).events.filter(
      (event): event is PickedAtRandom => event.type === 'PickedAtRandom',
    );

    expect(set).toContain(Object.values(picked!.picked)[0]);
  });

  it('picks the same card when replayed from the same state, and moves the RNG on', () => {
    const { context, state } = threeSetAside.start();
    const pick = { type: 'PickAtRandom', among: { cards: [attic, cellar, parlor] } } as const;

    const first = execute(context, state, pick);
    const again = execute(context, state, pick);

    expect(again.events).toEqual(first.events);
    expect(first.state.meta.rngState).not.toEqual(state.meta.rngState);
  });

  it.each([
    ['nothing', { cards: [] }, { code: 'nothingToPick' }],
    [
      'a card the game lacks',
      { cards: [instanceId('vault')] },
      { code: 'unknownCard', cardId: 'vault' },
    ],
  ] as const)('refuses to pick from %s', (_what, among, rejection) => {
    const { context, state } = threeSetAside.start();

    expect(rejectionFrom(context, state, { type: 'PickAtRandom', among })).toEqual(rejection);
  });
});
