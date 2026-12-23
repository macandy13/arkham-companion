import { describe, expect, it } from 'vitest';
import {
  afterEntering,
  blankAct,
  blankLocation,
  discoverClues,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
  takeOneClue,
  trait,
  type CardStats,
} from './index';
import { answer, rejectionFrom, stateAfter } from '../test/utils';

const alice = investigatorId('alice');
const misty = instanceId('misty_glade');
const plain = instanceId('plain_glade');
const spectral = trait('Spectral');

/** An act like In Pursuit of the Living: "Clues cannot be discovered at non-[[Spectral]] locations." */
const pursuitAct = blankAct('pursuit_act', {
  restrictions: [
    { cannot: 'discoverClues', of: 'eachLocation', matching: { withoutTrait: spectral } },
  ],
});

describe('an act that bans discovering clues at locations without the Spectral trait', () => {
  /** The pursuit act current, the Spectral misty glade and `plainCard` as the plain glade, 2 clues on each, alice at `at`. */
  const aliceAt = (at: typeof misty, plainCard: CardStats = blankLocation('plain_glade')) =>
    newGame()
      .withAct(instanceId('act'), pursuitAct)
      .withLocation(misty, blankLocation('misty_glade', { traits: [spectral] }), {
        revealed: true,
        clues: 2,
      })
      .withLocation(plain, plainCard, { revealed: true, clues: 2 })
      .withConnection(misty, plain)
      .withInvestigator(alice, { locationId: at });

  it('refuses alice taking a clue at the plain glade', () => {
    const { context, state } = aliceAt(plain).start();

    expect(rejectionFrom(context, state, takeOneClue(plain, alice))).toEqual({
      code: 'restricted',
      cannot: 'discoverClues',
      locationId: plain,
    });
  });

  it('lets alice take a clue at the Spectral misty glade', () => {
    const { context, state } = aliceAt(misty).start();

    const after = stateAfter(context, state, takeOneClue(misty, alice));

    expect(after.cards[misty]?.tokens.clue).toBe(1);
  });

  it.each([
    { where: 'the plain glade', at: plain, left: 2 },
    { where: 'the Spectral misty glade', at: misty, left: 1 },
  ])('leaves $left clues at $where after alice passes an investigation there', ({ at, left }) => {
    const { context, state } = aliceAt(at).start();

    const passed = stateAfter(
      context,
      state,
      { type: 'Investigate', investigatorId: alice },
      answer(`investigate:${alice}`, 'pass', 1),
    );

    expect(passed.cards[at]?.tokens.clue).toBe(left);
  });

  it('leaves the clues on the plain glade when entering it says alice discovers one', () => {
    /** "After you enter the plain glade: discover 1 clue here." */
    const rewardingGlade = blankLocation('plain_glade', {
      abilities: [afterEntering(discoverClues(1))],
    });
    const { context, state } = aliceAt(misty, rewardingGlade).start();

    const after = stateAfter(context, state, {
      type: 'MoveInvestigator',
      investigatorId: alice,
      to: plain,
    });

    expect(after.cards[plain]?.tokens.clue).toBe(2);
  });

  it.each([
    { where: 'the plain glade', at: plain, forbidden: ['discoverClues'] },
    { where: 'the Spectral misty glade', at: misty, forbidden: undefined },
  ])('lists $forbidden as forbidden at $where', ({ at, forbidden }) => {
    const table = PlayTable.start(aliceAt(at));

    expect(table.board.location(at).forbidden).toEqual(forbidden);
  });
});
