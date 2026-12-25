import { describe, expect, it } from 'vitest';
import {
  afterEntering,
  atLocation,
  blankAct,
  blankAgenda,
  blankAsset,
  blankEnemy,
  blankLocation,
  cardCode,
  engagesYou,
  fixed,
  instanceId,
  investigatorId,
  newGame,
  onlyCopy,
  trait,
} from './index';
import { cardHasKeyword } from './card_keywords';
import { dealDamageTo } from './abilities/dsl';
import { rejectionFrom, stateAfter } from '../test/utils';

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

    expect(
      rejectionFrom(context, state, {
        type: 'EngageEnemy',
        investigatorId: alice,
        enemyId: heretic,
      }),
    ).toEqual({ code: 'enemyCannotBeEngaged', cardId: heretic });
  });

  it('leaves the heretic at the plain glade when entering it says the heretic engages alice', () => {
    /** "After you enter the plain glade: the heretic engages you." */
    const luringGlade = blankLocation('plain_glade', {
      abilities: [afterEntering(engagesYou(onlyCopy(cardCode('heretic'))))],
    });
    const { context, state } = newGame()
      .withLocation(misty, blankLocation('misty_glade', { traits: [spectral] }), {
        revealed: true,
      })
      .withLocation(plain, luringGlade, { revealed: true })
      .withConnection(misty, plain)
      .withInvestigator(alice, { locationId: misty })
      .withCard(heretic, hereticCard, atLocation(plain))
      .start();

    const after = stateAfter(context, state, {
      type: 'MoveInvestigator',
      investigatorId: alice,
      to: plain,
    });

    expect(after.cards[heretic]?.zone).toEqual(atLocation(plain));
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

describe('an enemy that cannot be engaged but is not aloof', () => {
  const hall = instanceId('hall');
  const cellar = instanceId('cellar');
  const wardedGhoul = instanceId('warded_ghoul');

  it('leaves the warded ghoul at the hall as alice moves in', () => {
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withLocation(cellar, blankLocation('cellar'), { revealed: true })
      .withConnection(cellar, hall)
      .withInvestigator(alice, { locationId: cellar })
      .withCard(
        wardedGhoul,
        blankEnemy('warded_ghoul', { restrictions: [{ cannot: 'engaged', of: 'self' }] }),
        atLocation(hall),
      )
      .start();

    const after = stateAfter(context, state, {
      type: 'MoveInvestigator',
      investigatorId: alice,
      to: hall,
    });

    expect(after.cards[wardedGhoul]?.zone).toEqual(atLocation(hall));
  });
});

describe('an agenda that takes aloof from Cultist enemies in a Sanctum (loses)', () => {
  const sanctum = instanceId('sanctum');
  const hall = instanceId('hall');
  const agenda = instanceId('ends_and_means');
  const enemy = instanceId('enemy');
  const cultist = trait('Cultist');
  /** Like Ends and Means: "Each Silver Twilight enemy in a Sanctum location loses aloof." */
  const endsAndMeansCard = blankAgenda('ends_and_means', fixed(10), {
    keywordGrants: [
      { loses: 'aloof', of: 'eachEnemy', traits: [cultist], whileAt: { trait: trait('Sanctum') } },
    ],
  });
  const aloofCultistCard = blankEnemy('aloof_cultist', {
    traits: [cultist],
    keywords: [{ name: 'aloof' }],
  });
  const aloofBeastCard = blankEnemy('aloof_beast', { keywords: [{ name: 'aloof' }] });
  const lodge = newGame()
    .withLocation(sanctum, blankLocation('sanctum', { traits: [trait('Sanctum')] }), {
      revealed: true,
    })
    .withLocation(hall, blankLocation('hall'), { revealed: true })
    .withConnection(hall, sanctum)
    .withAgenda(agenda, endsAndMeansCard);

  it.each([
    {
      enemy: 'the aloof cultist in the sanctum',
      card: aloofCultistCard,
      at: sanctum,
      aloof: false,
    },
    { enemy: 'the aloof cultist in the hall', card: aloofCultistCard, at: hall, aloof: true },
    { enemy: 'the aloof beast in the sanctum', card: aloofBeastCard, at: sanctum, aloof: true },
  ])('leaves $enemy aloof: $aloof', ({ card, at, aloof }) => {
    const { context, state } = lodge
      .withInvestigator(alice, { locationId: hall })
      .withCard(enemy, card, atLocation(at))
      .start();

    expect(cardHasKeyword(context, state, state.cards[enemy]!, 'aloof')).toBe(aloof);
  });

  it('has the cultist in the sanctum engage alice as the agenda advances to it', () => {
    const { context, state } = newGame()
      .withLocation(sanctum, blankLocation('sanctum', { traits: [trait('Sanctum')] }), {
        revealed: true,
      })
      .withAgenda(instanceId('the_hierophant'), blankAgenda('the_hierophant', fixed(8)))
      .withCard(agenda, endsAndMeansCard, { kind: 'agendaDeck' })
      .withInvestigator(alice, { locationId: sanctum })
      .withCard(enemy, aloofCultistCard, atLocation(sanctum))
      .start();

    const after = stateAfter(context, state, { type: 'Advance', deck: 'agenda' });

    expect(after.agenda.current).toBe(agenda);
    expect(after.cards[enemy]?.zone).toEqual({ kind: 'engaged', investigatorId: alice });
  });

  it('takes aloof from the cultist in the sanctum although a card attached there gives it aloof', () => {
    /** Like Hiding Spot: "Each non-Elite enemy at attached location gains aloof." */
    const hidingSpotCard = blankAsset('hiding_spot', {
      keywordGrants: [{ gains: 'aloof', of: 'enemiesAtHost' }],
    });
    const { context, state } = lodge
      .withInvestigator(alice, { locationId: hall })
      .withCard(enemy, aloofCultistCard, atLocation(sanctum))
      .withCard(instanceId('hiding_spot'), hidingSpotCard, { kind: 'attachedTo', hostId: sanctum })
      .start();

    expect(cardHasKeyword(context, state, state.cards[enemy]!, 'aloof')).toBe(false);
  });

  it('has the cultist in the sanctum engage alice as she moves in', () => {
    const { context, state } = lodge
      .withInvestigator(alice, { locationId: hall })
      .withCard(enemy, aloofCultistCard, atLocation(sanctum))
      .start();

    const after = stateAfter(context, state, {
      type: 'MoveInvestigator',
      investigatorId: alice,
      to: sanctum,
    });

    expect(after.cards[enemy]?.zone).toEqual({ kind: 'engaged', investigatorId: alice });
  });
});

describe('a card whose keyword grant stops being current', () => {
  const hall = instanceId('hall');
  const enemy = instanceId('enemy');

  it('has the beast at the hall engage alice as the act that gave it aloof advances', () => {
    /** "Each enemy gains aloof", on the act alice advances. */
    const shelteringActCard = blankAct('sheltering_act', {
      keywordGrants: [{ gains: 'aloof', of: 'eachEnemy' }],
    });
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withAct(instanceId('sheltering_act'), shelteringActCard)
      .withCard(instanceId('next_act'), blankAct('next_act'), {
        kind: 'actDeck',
      })
      .withInvestigator(alice, { locationId: hall })
      .withCard(enemy, blankEnemy('beast'), atLocation(hall))
      .start();

    const after = stateAfter(context, state, { type: 'Advance', deck: 'act' });

    expect(state.cards[enemy]?.zone).toEqual(atLocation(hall));
    expect(after.cards[enemy]?.zone).toEqual({ kind: 'engaged', investigatorId: alice });
  });
});
