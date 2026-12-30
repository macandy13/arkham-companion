import { optionId } from './ids';
import { describe, expect, it } from 'vitest';
import {
  blankEnemy,
  blankLocation,
  decisionId,
  engagedWith,
  blankPlayerAsset,
  fixed,
  instanceId,
  outOfGame,
  playAreaOf,
  putAssetIntoPlay,
  investigatorId,
  isEnemyAttackDecision,
  newGame,
  type Command,
  type Decision,
  type GameState,
} from './index';
import { attackDecision, type AttackKind } from './forced_attacks';
import { answer, idsIn, investigatorOf, runFrom, stateAfter } from '../test/utils';
import { heldTokens } from './tokens';

const alice = investigatorId('alice');
const bob = investigatorId('bob');
const study = instanceId('study');
const enemy = instanceId('enemy');

/**
 * Enemies that each deal 1 damage and 2 horror: a retaliate ghoul (3
 * health, so a hit for 1 does not defeat it), an alert ghoul, a tireless ghoul with both that
 * retaliates even while exhausted, and a plain ghoul without either keyword.
 */
const retaliateGhoul = blankEnemy('retaliate_ghoul', {
  fight: 4,
  health: fixed(3),
  damage: 1,
  horror: 2,
  keywords: [{ name: 'retaliate' }],
});
const alertGhoul = blankEnemy('alert_ghoul', {
  evade: 4,
  damage: 1,
  horror: 2,
  keywords: [{ name: 'alert' }],
});
/** Like the Harbinger of Valusia: alert and retaliate, and "can retaliate while exhausted". */
const tirelessGhoul = blankEnemy('tireless_ghoul', {
  fight: 4,
  evade: 4,
  health: fixed(3),
  damage: 1,
  horror: 2,
  keywords: [{ name: 'alert' }, { name: 'retaliate' }],
  retaliatesWhileExhausted: true,
});
const plainGhoul = blankEnemy('plain_ghoul', { fight: 4, evade: 4, damage: 1, horror: 2 });

const aliceAndBobInStudy = newGame()
  .withLocation(study, blankLocation('study'))
  .withInvestigator(alice, { locationId: study })
  .withInvestigator(bob, { locationId: study });

function wounds(state: GameState, investigator: typeof alice) {
  const wounded = investigatorOf(state, investigator);
  return { damage: heldTokens(wounded, 'damage'), horror: heldTokens(wounded, 'horror') };
}

const aliceFights: Command = { type: 'Fight', investigatorId: alice, enemyId: enemy };
const aliceEvades: Command = { type: 'Evade', investigatorId: alice, enemyId: enemy };
const fightTest = `fight:${alice}:${enemy}`;
const evadeTest = `evade:${alice}:${enemy}`;

/** The attack decision `kind` of the enemy on alice, at its printed 1 damage and 2 horror. */
function attackOnAlice(kind: 'retaliate' | 'alert', skipLabel: string) {
  return {
    id: decisionId(`${kind}:${enemy}`),
    kind: 'confirm',
    subject: enemy,
    prompt: `decision.${kind}`,
    decider: { kind: 'investigator', investigatorId: alice },
    options: [
      {
        id: 'attack',
        label: 'decision.attack',
        commands: [
          {
            type: 'DealEnemyAttack',
            kind,
            enemyId: enemy,
            investigatorId: alice,
            damage: { answer: 'damage' },
            horror: { answer: 'horror' },
          },
        ],
        amounts: { damage: { default: 1, min: 0 }, horror: { default: 2, min: 0 } },
        assignsWounds: true,
      },
      { id: 'skip', label: skipLabel, commands: [] },
    ],
  };
}

const exhaustCard: Command = { type: 'ExhaustCard', cardId: enemy };

describe('retaliate', () => {
  it('asks alice to resolve the attack of the ready retaliate enemy she failed to hit', () => {
    const { context, state } = aliceAndBobInStudy
      .withCard(enemy, retaliateGhoul, engagedWith(alice))
      .start();

    const after = stateAfter(context, state, aliceFights, answer(fightTest, 'fail'));

    expect(after.pending).toEqual([attackOnAlice('retaliate', 'decision.attackCancelled')]);
  });

  it('deals the attack and leaves the enemy ready', () => {
    const { context, state } = aliceAndBobInStudy
      .withCard(enemy, retaliateGhoul, engagedWith(alice))
      .start();

    const after = stateAfter(
      context,
      state,
      aliceFights,
      answer(fightTest, 'fail'),
      answer(`retaliate:${enemy}`, 'attack'),
    );

    expect(wounds(after, alice)).toEqual({ damage: 1, horror: 2 });
    expect(after.cards[enemy]?.exhausted).toBe(false);
  });

  it('puts the horror the players give alice’s Guard Dog on it and the rest of the attack on her', () => {
    /** Guard Dog: an ally with 3 health and 1 sanity. */
    const guardDog = blankPlayerAsset('guard_dog', { health: fixed(3), sanity: 1 });
    const { context, state } = aliceAndBobInStudy
      .withCard(enemy, retaliateGhoul, engagedWith(alice))
      .withCardData(guardDog)
      .start();
    const withDog = stateAfter(context, state, putAssetIntoPlay(alice, guardDog.code));
    const [dog] = idsIn(withDog, playAreaOf(alice));

    const after = stateAfter(context, withDog, aliceFights, answer(fightTest, 'fail'), {
      ...answer(`retaliate:${enemy}`, 'attack'),
      amounts: { damage: 1, horror: 1 },
      assets: [{ cardId: instanceId(dog!), damage: 0, horror: 1 }],
    });

    expect(after.cards[instanceId(dog!)]?.zone).toEqual(outOfGame);
    expect(wounds(after, alice)).toEqual({ damage: 1, horror: 1 });
  });

  it('deals nothing when the players cancel the attack', () => {
    const { context, state } = aliceAndBobInStudy
      .withCard(enemy, retaliateGhoul, engagedWith(alice))
      .start();

    const after = stateAfter(
      context,
      state,
      aliceFights,
      answer(fightTest, 'fail'),
      answer(`retaliate:${enemy}`, 'skip'),
    );

    expect(wounds(after, alice)).toEqual({ damage: 0, horror: 0 });
  });

  it('first deals the failed attack to bob, who is engaged with the enemy, then attacks alice', () => {
    const { context, state } = aliceAndBobInStudy
      .withCard(enemy, retaliateGhoul, engagedWith(bob))
      .start();

    const after = stateAfter(
      context,
      state,
      aliceFights,
      answer(fightTest, 'fail'),
      answer(`retaliate:${enemy}`, 'attack'),
    );

    expect(wounds(after, bob)).toEqual({ damage: 1, horror: 0 });
    expect(wounds(after, alice)).toEqual({ damage: 1, horror: 2 });
  });

  it.each([
    { name: 'a passed attack', card: retaliateGhoul, before: [], result: 'pass' },
    {
      name: 'an exhausted retaliate enemy',
      card: retaliateGhoul,
      before: [exhaustCard],
      result: 'fail',
    },
    { name: 'an enemy without retaliate', card: plainGhoul, before: [], result: 'fail' },
  ])('does not attack after $name', ({ card, before, result }) => {
    const { context, state } = aliceAndBobInStudy.withCard(enemy, card, engagedWith(alice)).start();

    const after = stateAfter(context, state, ...before, aliceFights, answer(fightTest, result));

    expect(after.pending).toEqual([]);
  });

  it('asks alice to resolve the attack of an exhausted enemy that can retaliate while exhausted', () => {
    const { context, state } = aliceAndBobInStudy
      .withCard(enemy, tirelessGhoul, engagedWith(alice))
      .start();

    const after = stateAfter(context, state, exhaustCard, aliceFights, answer(fightTest, 'fail'));

    expect(after.pending).toEqual([attackOnAlice('retaliate', 'decision.attackCancelled')]);
  });
});

describe('alert', () => {
  it('asks alice to resolve the attack of the alert enemy she failed to evade', () => {
    const { context, state } = aliceAndBobInStudy
      .withCard(enemy, alertGhoul, engagedWith(alice))
      .start();

    const after = stateAfter(context, state, aliceEvades, answer(evadeTest, 'fail'));

    expect(after.pending).toEqual([attackOnAlice('alert', 'decision.attackCancelled')]);
  });

  it('deals the attack, and the enemy stays ready and engaged with alice', () => {
    const { context, state } = aliceAndBobInStudy
      .withCard(enemy, alertGhoul, engagedWith(alice))
      .start();

    const after = stateAfter(
      context,
      state,
      aliceEvades,
      answer(evadeTest, 'fail'),
      answer(`alert:${enemy}`, 'attack'),
    );

    expect(wounds(after, alice)).toEqual({ damage: 1, horror: 2 });
    expect(after.cards[enemy]?.exhausted).toBe(false);
    expect(after.cards[enemy]?.zone).toEqual(engagedWith(alice));
  });

  it.each([
    { name: 'a passed evasion', card: alertGhoul, before: [], result: 'pass' },
    { name: 'an exhausted alert enemy', card: alertGhoul, before: [exhaustCard], result: 'fail' },
    {
      name: 'an exhausted enemy that can only retaliate while exhausted',
      card: tirelessGhoul,
      before: [exhaustCard],
      result: 'fail',
    },
    { name: 'an enemy without alert', card: plainGhoul, before: [], result: 'fail' },
  ])('does not attack after $name', ({ card, before, result }) => {
    const { context, state } = aliceAndBobInStudy.withCard(enemy, card, engagedWith(alice)).start();

    const after = stateAfter(context, state, ...before, aliceEvades, answer(evadeTest, result));

    expect(after.pending).toEqual([]);
  });
});

describe('an enemy attack decision', () => {
  const { context, state } = aliceAndBobInStudy
    .withCard(enemy, plainGhoul, engagedWith(alice))
    .start();

  it.each(['enemyPhase', 'attackOfOpportunity', 'retaliate', 'alert', 'cardAttack'] as const)(
    'is told by the attack it deals: %s',
    (kind) => {
      expect(isEnemyAttackDecision(attackDecision(context, state, kind, enemy, alice))).toBe(true);
    },
  );

  it('is not a decision whose options deal no attack', () => {
    const investigate: Decision = {
      id: decisionId('investigate:alice'),
      kind: 'confirm',
      prompt: 'decision.investigate',
      decider: { kind: 'investigator', investigatorId: alice },
      options: [
        {
          id: optionId('pass'),
          label: 'decision.pass',
          commands: [{ type: 'EndTurn', investigatorId: alice }],
        },
      ],
    };

    expect(isEnemyAttackDecision(investigate)).toBe(false);
  });
});

describe('an enemy whose attack makes you discard at random, or hits harder if you cannot', () => {
  /** Deals 1 damage and 1 horror; its attack discards 1 card at random, else +1 damage and +1 horror. */
  const observer = blankEnemy('observer', {
    damage: 1,
    horror: 1,
    attackDiscard: { atRandom: 1, damage: 1, horror: 1 },
  });
  const { context, state } = aliceAndBobInStudy
    .withCard(enemy, observer, engagedWith(alice))
    .start();
  const cardAttack: Command = { type: 'EnemyAttacks', enemyId: enemy, investigatorId: alice };
  const attackId = `cardAttack:${enemy}:${alice}`;

  it('asks alice whether she discards a card at random or takes the stronger attack', () => {
    const [asked] = stateAfter(context, state, cardAttack).pending;

    expect(asked?.options.map(({ id, label, amounts }) => ({ id, label, amounts }))).toEqual([
      {
        id: 'attack',
        label: 'decision.attackDiscarding',
        amounts: { damage: { default: 1, min: 0 }, horror: { default: 1, min: 0 } },
      },
      {
        id: 'attackHandEmpty',
        label: 'decision.attackHandEmpty',
        amounts: { damage: { default: 2, min: 0 }, horror: { default: 2, min: 0 } },
      },
      { id: 'skip', label: 'decision.attackCancelled', amounts: undefined },
    ]);
  });

  it('leaves the random discard to the players, then deals 1 damage and 1 horror', () => {
    const before = stateAfter(context, state, cardAttack);
    const { state: after, events } = runFrom(context, before, [answer(attackId, 'attack')]);

    expect(wounds(after, alice)).toEqual({ damage: 1, horror: 1 });
    expect(events).toContainEqual(
      expect.objectContaining({
        type: 'CommandDeferred',
        command: { type: 'DiscardFromHand', investigatorId: alice, amount: 1, atRandom: true },
      }),
    );
  });

  it('deals 2 damage and 2 horror to alice with an empty hand, with no discard', () => {
    const before = stateAfter(context, state, cardAttack);
    const { state: after, events } = runFrom(context, before, [
      answer(attackId, 'attackHandEmpty'),
    ]);

    expect(wounds(after, alice)).toEqual({ damage: 2, horror: 2 });
    expect(events).not.toContainEqual(expect.objectContaining({ type: 'CommandDeferred' }));
  });

  it.each<{ kind: AttackKind }>([
    { kind: 'enemyPhase' },
    { kind: 'attackOfOpportunity' },
    { kind: 'retaliate' },
    { kind: 'alert' },
    { kind: 'cardAttack' },
  ])(
    'offers the attack with 2 damage and 2 horror for an empty hand on every kind of attack: $kind',
    ({ kind }) => {
      const { options } = attackDecision(context, state, kind, enemy, alice);

      expect(options.find(({ id }) => id === 'attackHandEmpty')?.amounts).toEqual({
        damage: { default: 2, min: 0 },
        horror: { default: 2, min: 0 },
      });
    },
  );

  it('deals nothing and asks no discard when the attack is cancelled (Dodge)', () => {
    const before = stateAfter(context, state, cardAttack);
    const { state: after, events } = runFrom(context, before, [answer(attackId, 'skip')]);

    expect(wounds(after, alice)).toEqual({ damage: 0, horror: 0 });
    expect(events).not.toContainEqual(expect.objectContaining({ type: 'CommandDeferred' }));
  });
});
