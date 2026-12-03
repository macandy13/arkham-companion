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
    {
      what: 'a set-aside location',
      among: { cards: [attic, cellar, parlor] },
      set: [{ card: attic }, { card: cellar }, { card: parlor }],
    },
    {
      what: 'an investigator',
      among: { investigators: [alice, bob] },
      set: [{ investigator: alice }, { investigator: bob }],
    },
  ])('picks $what from the set only', ({ among, set }) => {
    const { context, state } = threeSetAside.start();

    const [picked] = execute(context, state, { type: 'PickAtRandom', among }).events.filter(
      (event): event is PickedAtRandom => event.type === 'PickedAtRandom',
    );

    expect(set).toContainEqual(picked!.picked);
  });

  it('picks the same card when replayed from the same state, and moves the RNG on', () => {
    const { context, state } = threeSetAside.start();
    const pick = { type: 'PickAtRandom', among: { cards: [attic, cellar, parlor] } } as const;

    const first = execute(context, state, pick);
    const again = execute(context, state, pick);

    expect(again.events).toEqual(first.events);
    expect(first.state.meta.rngState).not.toEqual(state.meta.rngState);
  });

  it('counts a card named twice once, so it is no likelier than the others', () => {
    const { context, state } = threeSetAside.start();

    const twice = execute(context, state, {
      type: 'PickAtRandom',
      among: { cards: [attic, attic, cellar] },
    });
    const once = execute(context, state, {
      type: 'PickAtRandom',
      among: { cards: [attic, cellar] },
    });

    expect(twice.events).toEqual(once.events);
  });

  it.each([
    { what: 'nothing', among: { cards: [] }, rejection: { code: 'nothingToPick' } },
    {
      what: 'a card the game lacks',
      among: { cards: [instanceId('vault')] },
      rejection: { code: 'unknownCard', cardId: 'vault' },
    },
  ])('refuses to pick from $what', ({ among, rejection }) => {
    const { context, state } = threeSetAside.start();

    expect(rejectionFrom(context, state, { type: 'PickAtRandom', among })).toEqual(rejection);
  });
});
