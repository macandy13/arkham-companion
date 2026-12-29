import { describe, expect, it } from 'vitest';
import {
  atLocation,
  blankAct,
  blankEnemy,
  blankLocation,
  blankTreachery,
  engagedWith,
  enemyAttackList,
  engagesYou,
  instanceId,
  investigatorId,
  newGame,
  onlyCopy,
  setAside,
  threatAreaOf,
  trait,
  zoneOf,
  type Command,
  type InstanceId,
  type Zone,
} from './index';
import { answer, pendingIds, stateAfter } from '../test/utils';

const alice = investigatorId('alice');
const hall = instanceId('hall');
const cellar = instanceId('cellar');
const snake = instanceId('snake');
const rat = instanceId('rat');

/** An act like Paradise Lost: "[[Serpent]] enemies do not engage or attack you." */
const peaceWithSerpents = blankAct('peace_with_serpents', {
  restrictions: [
    { cannot: 'engage', of: 'eachEnemy', matching: { trait: trait('Serpent') } },
    { cannot: 'attack', of: 'eachEnemy', matching: { trait: trait('Serpent') } },
  ],
});
/** An enemy the act names, and one it doesn't. */
const snakeCard = blankEnemy('snake', { traits: [trait('Serpent')] });
const ratCard = blankEnemy('rat', { traits: [trait('Creature')] });

/** The peaceful act current, the hall and the cellar, connected, and alice in the hall. */
const aliceInTheHall = () =>
  newGame()
    .withAct(instanceId('act'), peaceWithSerpents)
    .withLocation(hall, blankLocation('hall'), { revealed: true })
    .withLocation(cellar, blankLocation('cellar'), { revealed: true })
    .withConnection(hall, cellar)
    .withInvestigator(alice, { locationId: hall })
    .withTurnOf(alice);

describe('Serpents that do not engage, a rat that does', () => {
  type Meeting = {
    name: string;
    from: Zone;
    meets: (enemy: InstanceId) => Command;
  };
  it.each<Meeting>([
    {
      name: 'it spawns in the hall with alice',
      from: setAside,
      meets: (enemy) => ({ type: 'SpawnEnemy', enemyId: enemy, at: hall }),
    },
    {
      name: 'a card spawns it engaged with alice',
      from: setAside,
      meets: (enemy) => ({ type: 'SpawnEnemy', enemyId: enemy, engagedWith: alice }),
    },
    {
      name: 'it moves from the cellar into the hall with alice',
      from: atLocation(cellar),
      meets: (enemy) => ({ type: 'MoveEnemy', enemyId: enemy, to: hall }),
    },
  ])('leaves the snake unengaged and has the rat engage alice when $name', (meeting) => {
    const { from, meets } = meeting;
    const { context, state } = aliceInTheHall()
      .withCard(snake, snakeCard, from)
      .withCard(rat, ratCard, from)
      .start();

    const after = stateAfter(context, state, meets(snake), meets(rat));

    expect({ snake: zoneOf(after, snake), rat: zoneOf(after, rat) }).toEqual({
      snake: atLocation(hall),
      rat: engagedWith(alice),
    });
  });

  it('leaves the snake unengaged and has the rat engage alice as she moves into the cellar with both', () => {
    const { context, state } = aliceInTheHall()
      .withCard(snake, snakeCard, atLocation(cellar))
      .withCard(rat, ratCard, atLocation(cellar))
      .start();

    const after = stateAfter(context, state, {
      type: 'MoveInvestigator',
      investigatorId: alice,
      to: cellar,
    });

    expect({ snake: zoneOf(after, snake), rat: zoneOf(after, rat) }).toEqual({
      snake: atLocation(cellar),
      rat: engagedWith(alice),
    });
  });

  it('leaves the snake unengaged and has the rat engage alice when both ready in the hall with her', () => {
    const { context, state } = aliceInTheHall()
      .withCard(snake, snakeCard, atLocation(hall))
      .withCard(rat, ratCard, atLocation(hall))
      .start();

    const after = stateAfter(
      context,
      state,
      { type: 'ExhaustCard', cardId: snake },
      { type: 'ExhaustCard', cardId: rat },
      { type: 'ReadyCard', cardId: snake },
      { type: 'ReadyCard', cardId: rat },
    );

    expect({ snake: zoneOf(after, snake), rat: zoneOf(after, rat) }).toEqual({
      snake: atLocation(hall),
      rat: engagedWith(alice),
    });
  });

  it('leaves the snake in the cellar and has the rat engage alice in the hall when a card says that both engage her', () => {
    const bell = instanceId('bell');
    const { context, state } = aliceInTheHall()
      .withCard(snake, snakeCard, atLocation(cellar))
      .withCard(rat, ratCard, atLocation(cellar))
      .withCard(
        bell,
        blankTreachery('bell', {
          actions: [
            { effects: [engagesYou(onlyCopy(snakeCard.code)), engagesYou(onlyCopy(ratCard.code))] },
          ],
        }),
        threatAreaOf(alice),
      )
      .start();

    const after = stateAfter(context, state, {
      type: 'UseCardAction',
      investigatorId: alice,
      cardId: bell,
      action: 0,
    });

    expect({ snake: zoneOf(after, snake), rat: zoneOf(after, rat) }).toEqual({
      snake: atLocation(cellar),
      rat: engagedWith(alice),
    });
  });

  it('lets alice take the engage action against the snake', () => {
    const { context, state } = aliceInTheHall()
      .withCard(snake, snakeCard, atLocation(hall))
      .start();

    const after = stateAfter(context, state, {
      type: 'EngageEnemy',
      enemyId: snake,
      investigatorId: alice,
      asAction: true,
    });

    expect(zoneOf(after, snake)).toEqual(engagedWith(alice));
  });
});

describe('Serpents that do not attack, a rat that does, both ready and engaged with alice', () => {
  /** The snake and the rat also attack alice when she fails to hit (retaliate) or evade (alert). */
  const keywords = [{ name: 'retaliate' }, { name: 'alert' }] as const;
  const engagedWithBoth = () =>
    aliceInTheHall()
      .withCard(snake, { ...snakeCard, fight: 4, evade: 4, keywords }, engagedWith(alice))
      .withCard(rat, { ...ratCard, fight: 4, evade: 4, keywords }, engagedWith(alice))
      .start();

  it('has only the rat attack in the enemy phase', () => {
    const { context, state } = engagedWithBoth();

    expect(enemyAttackList(context, state).map(({ enemyId }) => enemyId)).toEqual([rat]);
  });

  it('has only the rat make an attack of opportunity when alice takes the resource action', () => {
    const { context, state } = engagedWithBoth();

    const after = stateAfter(context, state, {
      type: 'GainResources',
      investigatorId: alice,
      amount: 1,
      asAction: true,
    });

    expect(pendingIds(after)).toEqual([`attackOfOpportunity:${rat}`]);
  });

  type Attack = { enemy: string; id: InstanceId; attacks: 0 | 1 };
  describe.each<Attack>([
    { enemy: 'the snake', id: snake, attacks: 0 },
    { enemy: 'the rat', id: rat, attacks: 1 },
  ])('$enemy', ({ id, attacks }) => {
    it('makes $attacks attacks when alice fails to hit it, though it retaliates', () => {
      const { context, state } = engagedWithBoth();

      const after = stateAfter(
        context,
        state,
        { type: 'Fight', investigatorId: alice, enemyId: id },
        answer(`fight:${alice}:${id}`, 'fail'),
      );

      expect(pendingIds(after)).toEqual(attacks === 1 ? [`retaliate:${id}`] : []);
    });

    it('makes $attacks attacks when alice fails to evade it, though it is alert', () => {
      const { context, state } = engagedWithBoth();

      const after = stateAfter(
        context,
        state,
        { type: 'Evade', investigatorId: alice, enemyId: id },
        answer(`evade:${alice}:${id}`, 'fail'),
      );

      expect(pendingIds(after)).toEqual(attacks === 1 ? [`alert:${id}`] : []);
    });

    it('makes $attacks attacks when a card has it attack alice', () => {
      const { context, state } = engagedWithBoth();

      const after = stateAfter(context, state, {
        type: 'EnemyAttacks',
        enemyId: id,
        investigatorId: alice,
      });

      expect(pendingIds(after)).toEqual(attacks === 1 ? [`cardAttack:${id}:${alice}`] : []);
    });
  });

  it('has a massive snake in the hall with alice make no attack in the enemy phase', () => {
    const { context, state } = aliceInTheHall()
      .withCard(snake, { ...snakeCard, keywords: [{ name: 'massive' }] }, atLocation(hall))
      .start();

    expect(enemyAttackList(context, state)).toEqual([]);
  });
});
