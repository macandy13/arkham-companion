import { describe, expect, it } from 'vitest';
import {
  atLocation,
  blankAct,
  blankAgenda,
  blankEnemy,
  blankLocation,
  blankTreachery,
  cardCode,
  CommandRejected,
  engagedWith,
  fixed,
  type GameBuilder,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
  type CardStats,
  type Command,
  type Zone,
} from './index';
import { answer, rejectionOf, stateAfter } from '../test/utils';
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
  /**
   * Like Corpse-Ridden Clearing: "Each enemy at this location cannot take more than 1 damage from
   * each attack performed against it."
   */
  const clearingCard = blankLocation('clearing', {
    restrictions: [{ cannot: 'moreThan1DamagePerAttack', of: 'enemiesHere' }],
  });
  /** Alice and a 3-health ghoul engaged with her at `location`, on her turn. */
  const ghoulEngagedAt = (location: CardStats) =>
    newGame()
      .withLocation(hall, location, { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withCard(ghoul, blankEnemy('ghoul', { health: fixed(3) }), engagedWith(alice))
      .withTurnOf(alice);

  // A weapon's damage is set on the command, which `PlayTable.fight` doesn't take.
  it.each([
    { where: 'in the clearing', location: clearingCard, damage: 1 },
    { where: 'in a plain hall', location: blankLocation('hall'), damage: 2 },
  ])('deals the ghoul $where $damage damage from a 2-damage attack', ({ location, damage }) => {
    const { context, state } = ghoulEngagedAt(location).start();
    const weaponFight: Command = {
      type: 'Fight',
      investigatorId: alice,
      enemyId: ghoul,
      damage: 2,
    };

    const after = stateAfter(context, state, weaponFight, answer('fight:alice:ghoul', 'pass'));

    expect(after.cards[ghoul]?.tokens.damage).toBe(damage);
  });

  it('rejects the players adding damage to the attack in the clearing', () => {
    const table = PlayTable.start(ghoulEngagedAt(clearingCard));

    expect(() => table.fight(alice, ghoul, { damage: 2 })).toThrow(CommandRejected);
  });

  it('deals the ghoul in the clearing all 2 damage of a card effect, which is no attack', () => {
    const { context, state } = ghoulEngagedAt(clearingCard).start();

    const after = stateAfter(context, state, dealDamageTo(ghoul, 2));

    expect(after.cards[ghoul]?.tokens.damage).toBe(2);
  });
});

describe('an enemy that cannot be attacked', () => {
  const guardian = instanceId('guardian');
  const rat = instanceId('rat');
  /**
   * An act like Search for the Ruins ("Each Eztli Guardian enemy cannot … be attacked") on alice's
   * turn, the 2-health guardian and a rat engaged with her in the hall.
   */
  const aliceEngagedWithGuardianAndRat = () =>
    PlayTable.start(
      newGame()
        .withAct(
          instanceId('act'),
          blankAct('act', {
            restrictions: [
              {
                cannot: 'beAttacked',
                of: 'eachEnemy',
                matching: { code: cardCode('guardian') },
              },
            ],
          }),
        )
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withInvestigator(alice, { locationId: hall })
        .withCard(guardian, blankEnemy('guardian', { health: fixed(2) }), engagedWith(alice))
        .withCard(rat, blankEnemy('rat'), engagedWith(alice))
        .withTurnOf(alice),
    );

  it('refuses alice a fight against the guardian, also with a weapon', () => {
    const table = aliceEngagedWithGuardianAndRat();
    const weaponFight: Command = {
      type: 'Fight',
      investigatorId: alice,
      enemyId: guardian,
      damage: 2,
    };

    expect(rejectionOf(() => table.fight(alice, guardian))).toEqual({
      code: 'enemyCannotBeAttacked',
      cardId: guardian,
    });
    expect(rejectionOf(() => table.play(weaponFight))).toEqual({
      code: 'enemyCannotBeAttacked',
      cardId: guardian,
    });
  });

  it('offers alice only to evade the guardian, but to fight and evade the rat', () => {
    const { board } = aliceEngagedWithGuardianAndRat();

    expect(board.enemyActions(alice, guardian)).toEqual(['evade']);
    expect(board.enemyActions(alice, rat)).toEqual(['fight', 'evade']);
  });

  it('offers alice to engage a guardian that is in the hall with her unengaged', () => {
    const table = aliceEngagedWithGuardianAndRat();
    table.play({ type: 'MoveCard', cardId: guardian, to: atLocation(hall) });

    expect(table.board.enemyActions(alice, guardian)).toEqual(['engage']);
  });

  it('deals the guardian the 1 damage of a card effect, which is no attack', () => {
    const table = aliceEngagedWithGuardianAndRat();

    table.play(dealDamageTo(guardian, 1));

    expect(table.state.cards[guardian]?.tokens.damage).toBe(1);
  });
});

describe('an enemy that is dealt no damage at its location', () => {
  /** "When an enemy at the grove would be dealt any amount of damage: Cancel that damage." */
  const grove = instanceId('grove');
  const rat = instanceId('rat');
  /** A 3-health ghoul at the grove and a rat with 1 damage in the cellar. */
  const ghoulAtTheGrove = () =>
    newGame()
      .withLocation(
        grove,
        blankLocation('grove', {
          restrictions: [{ cannot: 'dealtDamage', of: 'enemiesHere' }],
        }),
        { revealed: true },
      )
      .withLocation(cellar, blankLocation('cellar'), { revealed: true })
      .withInvestigator(alice, { locationId: grove })
      .withCard(ghoul, blankEnemy('ghoul', { health: fixed(3) }), atLocation(grove))
      .withCard(rat, blankEnemy('rat', { health: fixed(2) }), atLocation(cellar), {
        tokens: { damage: 1 },
      })
      .start();

  it('takes none of 1 dealt damage', () => {
    const { context, state } = ghoulAtTheGrove();

    const after = stateAfter(context, state, dealDamageTo(ghoul, 1));

    expect(after.cards[ghoul]?.tokens.damage ?? 0).toBe(0);
  });

  it('takes the 1 damage moved off the rat', () => {
    const { context, state } = ghoulAtTheGrove();

    const after = stateAfter(context, state, {
      type: 'MoveTokens',
      token: 'damage',
      amount: 1,
      from: { card: rat },
      to: { card: ghoul },
    });

    expect(after.cards[ghoul]?.tokens.damage).toBe(1);
    expect(after.cards[rat]?.tokens.damage ?? 0).toBe(0);
  });
});
