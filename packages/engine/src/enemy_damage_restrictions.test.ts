import { describe, expect, it } from 'vitest';
import {
  atLocation,
  blankAgenda,
  blankEnemy,
  blankLocation,
  blankTreachery,
  cardCode,
  engagedWith,
  fixed,
  type GameBuilder,
  instanceId,
  investigatorId,
  newGame,
  type CardStats,
  type Command,
  type Zone,
} from './index';
import { answer, rejectionFrom, stateAfter } from '../test/utils';
import { dealDamageTo } from './abilities/dsl';

const alice = investigatorId('alice');
const hall = instanceId('hall');
const cellar = instanceId('cellar');
const ghoul = instanceId('ghoul');

/** An agenda like A Gathering: "Each enemy at a location with a copy of Fire! attached cannot be damaged." */
const burningAgenda = blankAgenda('burning_agenda', fixed(6), {
  restrictions: [
    { cannot: 'damaged', of: 'eachEnemy', atLocationWith: { code: cardCode('fire') } },
  ],
});

describe('an enemy that cannot be damaged at a location with Fire! attached', () => {
  /**
   * The burning agenda current, a Fire! attached to the hall, alice in the hall and a 3-health
   * ghoul in `zone`, plus what `more` adds.
   */
  const ghoulIn = (zone: Zone, more: (table: GameBuilder) => GameBuilder = (table) => table) =>
    more(newGame())
      .withAgenda(instanceId('agenda'), burningAgenda)
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withLocation(cellar, blankLocation('cellar'), { revealed: true })
      .withCard(instanceId('fire'), blankTreachery('fire'), { kind: 'attachedTo', hostId: hall })
      .withInvestigator(alice, { locationId: hall })
      .withCard(ghoul, blankEnemy('ghoul', { health: fixed(3) }), zone)
      .start();

  it.each([
    { zone: atLocation(hall), where: 'in the burning hall', damage: 0 },
    { zone: engagedWith(alice), where: 'engaged with alice in the burning hall', damage: 0 },
    { zone: atLocation(cellar), where: 'in the cellar, with no Fire!', damage: 1 },
  ])('deals the ghoul $where $damage damage', ({ zone, damage }) => {
    const { context, state } = ghoulIn(zone);

    const after = stateAfter(context, state, dealDamageTo(ghoul, 1));

    expect(after.cards[ghoul]?.tokens.damage ?? 0).toBe(damage);
  });

  it('keeps damage moved off a wounded rat off the ghoul in the burning hall, leaving it on the rat', () => {
    const rat = instanceId('rat');
    const { context, state } = ghoulIn(atLocation(hall), (table) =>
      table.withCard(rat, blankEnemy('rat', { health: fixed(2) }), atLocation(cellar), {
        tokens: { damage: 1 },
      }),
    );

    const after = stateAfter(context, state, {
      type: 'MoveTokens',
      token: 'damage',
      amount: 1,
      from: { card: rat },
      to: { card: ghoul },
    });

    expect(after.cards[ghoul]?.tokens.damage ?? 0).toBe(0);
    expect(after.cards[rat]?.tokens.damage).toBe(1);
  });

  it('damages the ghoul in the hall again once the agenda has left play', () => {
    const { context, state } = ghoulIn(atLocation(hall));

    const after = stateAfter(
      context,
      state,
      { type: 'MoveCard', cardId: instanceId('agenda'), to: { kind: 'outOfGame' } },
      dealDamageTo(ghoul, 1),
    );

    expect(after.cards[ghoul]?.tokens.damage).toBe(1);
  });
});

describe('an enemy that cannot take more than 1 damage from each attack', () => {
  /** Like Corpse-Ridden Clearing: "Each enemy at this location cannot take more than 1 damage from each attack." */
  const clearingCard = blankLocation('clearing', {
    restrictions: [{ cannot: 'moreThan1DamagePerAttack', of: 'enemiesHere' }],
  });
  /** Alice and a 3-health ghoul engaged with her at `location`, and her fight dealing 2 damage. */
  const fightAt = (location: CardStats) => {
    const { context, state } = newGame()
      .withLocation(hall, location, { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withCard(ghoul, blankEnemy('ghoul', { health: fixed(3) }), engagedWith(alice))
      .withTurnOf(alice)
      .start();
    const fight: Command = { type: 'Fight', investigatorId: alice, enemyId: ghoul, damage: 2 };
    return { context, state, fight };
  };

  it.each([
    { where: 'in the clearing', location: clearingCard, damage: 1 },
    { where: 'in a plain hall', location: blankLocation('hall'), damage: 2 },
  ])('deals the ghoul $where $damage damage from a 2-damage attack', ({ location, damage }) => {
    const { context, state, fight } = fightAt(location);

    const after = stateAfter(context, state, fight, answer('fight:alice:ghoul', 'pass'));

    expect(after.cards[ghoul]?.tokens.damage).toBe(damage);
  });

  it('rejects the players adding damage to the attack in the clearing', () => {
    const { context, state, fight } = fightAt(clearingCard);

    expect(
      rejectionFrom(
        context,
        stateAfter(context, state, fight),
        answer('fight:alice:ghoul', 'pass', 2),
      ),
    ).toMatchObject({ code: 'amountOutOfRange' });
  });
});
