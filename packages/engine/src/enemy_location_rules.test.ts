import { describe, expect, it } from 'vitest';
import {
  atLocation,
  blankEnemy,
  blankLocation,
  CommandRejected,
  fixed,
  instanceId,
  investigatorId,
  newGame,
  trait,
} from './index';
import { cardHasKeyword } from './card_keywords';
import { dealDamageTo } from './abilities/dsl';
import { runFrom, stateAfter } from '../test/utils';

const alice = investigatorId('alice');
const misty = instanceId('misty_glade');
const plain = instanceId('plain_glade');
const heretic = instanceId('heretic');
const spectral = trait('Spectral');

/**
 * An enemy like the Heretic: "While Heretic is at a non-[[Spectral]] location, it gains aloof and
 * cannot be engaged or damaged."
 */
const hereticCard = blankEnemy('heretic', {
  health: fixed(4),
  keywordGrants: [{ gains: 'aloof', of: 'self', whileAt: { withoutTrait: spectral } }],
  restrictions: [
    { cannot: 'engaged', of: 'self', whileAt: { withoutTrait: spectral } },
    { cannot: 'damaged', of: 'self', whileAt: { withoutTrait: spectral } },
  ],
});

describe('an enemy whose rules hold only at a location without the Spectral trait', () => {
  /** The Spectral misty glade and the plain glade, alice and the heretic both at `at`. */
  const bothAt = (at: typeof misty) =>
    newGame()
      .withLocation(misty, blankLocation('misty_glade', { traits: [spectral] }), {
        revealed: true,
      })
      .withLocation(plain, blankLocation('plain_glade'), { revealed: true })
      .withInvestigator(alice, { locationId: at })
      .withCard(heretic, hereticCard, atLocation(at))
      .start();

  it.each([
    { where: 'the plain glade', at: plain, aloof: true },
    { where: 'the Spectral misty glade', at: misty, aloof: false },
  ])('makes the heretic aloof at $where: $aloof', ({ at, aloof }) => {
    const { context, state } = bothAt(at);

    expect(cardHasKeyword(context, state, state.cards[heretic]!, 'aloof')).toBe(aloof);
  });

  it('refuses alice engaging the heretic at the plain glade', () => {
    const { context, state } = bothAt(plain);

    expect(() =>
      runFrom(context, state, [{ type: 'EngageEnemy', investigatorId: alice, enemyId: heretic }]),
    ).toThrow(CommandRejected);
  });

  it.each([
    { where: 'the plain glade', from: misty, to: plain, engages: false },
    { where: 'the Spectral misty glade', from: plain, to: misty, engages: true },
  ])('has the heretic engage alice as she moves into $where: $engages', ({ from, to, engages }) => {
    const { context, state } = newGame()
      .withLocation(misty, blankLocation('misty_glade', { traits: [spectral] }), {
        revealed: true,
      })
      .withLocation(plain, blankLocation('plain_glade'), { revealed: true })
      .withConnection(misty, plain)
      .withInvestigator(alice, { locationId: from })
      .withCard(heretic, hereticCard, atLocation(to))
      .start();

    const after = stateAfter(context, state, {
      type: 'MoveInvestigator',
      investigatorId: alice,
      to,
    });

    expect(after.cards[heretic]?.zone).toEqual(
      engages ? { kind: 'engaged', investigatorId: alice } : atLocation(to),
    );
  });

  it.each([
    { where: 'the plain glade', at: plain, damage: 0 },
    { where: 'the Spectral misty glade', at: misty, damage: 2 },
  ])('deals the heretic at $where $damage of 2 damage', ({ at, damage }) => {
    const { context, state } = bothAt(at);

    const after = stateAfter(context, state, dealDamageTo(heretic, 2));

    expect(after.cards[heretic]?.tokens.damage ?? 0).toBe(damage);
  });
});
