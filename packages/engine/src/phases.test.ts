import { describe, expect, it } from 'vitest';
import {
  atEndOfRound,
  atLocation,
  blankAct,
  blankAsset,
  gainResources,
  blankAgenda,
  blankEnemy,
  cardCode,
  nextToDeck,
  blankLocation,
  blankTreachery,
  checkInvariants,
  decisionId,
  discardSelf,
  engagedWith,
  exhaustCard,
  execute,
  blankPlayerAsset,
  fixed,
  instanceId,
  investigatorId,
  newGame,
  playAreaOf,
  putAssetIntoPlay,
  putIntoThreatArea,
  threatAreaOf,
  whenRevealed,
  type Command,
  type EngineContext,
  type GameState,
  type Zone,
  placeDoomOnAgenda,
  takeDamage,
  takeHorror,
} from './index';
import { answer, idsIn, rejectionFrom, runFrom, stateAfter, tokensOf } from '../test/utils';
import { heldTokens } from './tokens';

const alice = investigatorId('alice');
const bob = investigatorId('bob');
const hall = instanceId('hall');
const cellar = instanceId('cellar');
const attic = instanceId('attic');
const firstAgenda = instanceId('first_agenda');
const secondAgenda = instanceId('second_agenda');
const firstAct = instanceId('first_act');
const secondAct = instanceId('second_act');

/** The first agenda advances at 2 doom; the second one, at 9, is not reached by these tests. */
const agendaOf2 = blankAgenda('agenda_of_2', fixed(2));
const agendaOf9 = blankAgenda('agenda_of_9', fixed(9), { stage: { number: 2 } });
/** The first act needs 1 clue to advance. */
const actOf1 = blankAct('act_of_1', { advance: { kind: 'spendClues', clues: fixed(1) } });
const lastAct = blankAct('last_act', { stage: { number: 2 } });
/** A ghoul dealing 2 damage and 1 horror. */
const ghoulCard = blankEnemy('ghoul', { damage: 2, horror: 1 });
const huntingRatCard = blankEnemy('hunting_rat', { damage: 1, keywords: [{ name: 'hunter' }] });
const massiveGhoulCard = blankEnemy('massive_ghoul', {
  damage: 1,
  keywords: [{ name: 'massive' }],
});
const unreadableSpawnGhoulCard = blankEnemy('unreadable_spawn_ghoul', {
  keywords: [{ name: 'spawn', detail: 'wherever the stars are right' }],
});
const plainTreachery = blankTreachery('plain_treachery');
/** Dissonant Voices stays in the threat area until the end of the round. */
const dissonantVoices = blankTreachery('dissonant_voices', {
  abilities: [whenRevealed(putIntoThreatArea()), atEndOfRound(discardSelf())],
});

const encounterDeck: Zone = { kind: 'encounterDeck' };

/**
 * The table of these tests, without investigators: the hall - cellar - attic
 * line of locations, the two agendas and the two acts above. The encounter
 * deck is not shuffled, so the draw order is the order the cards are added
 * in. The first investigator added is the lead.
 */
const table = newGame()
  .withLocation(hall, blankLocation('hall'))
  .withLocation(cellar, blankLocation('cellar'))
  .withLocation(attic, blankLocation('attic'))
  .withConnection(hall, cellar)
  .withConnection(cellar, attic)
  .withAgenda(firstAgenda, agendaOf2)
  .withAgenda(secondAgenda, agendaOf9)
  .withAct(firstAct, actOf1)
  .withAct(secondAct, lastAct);

/** The table with alice (seat 0) in the hall. */
const aliceInHall = table.withInvestigator(alice, { locationId: hall });

/** The table with alice (seat 0) and bob (seat 1) in the hall. */
const aliceAndBobInHall = aliceInHall.withInvestigator(bob, { locationId: hall });

const next: Command = { type: 'NextPhase' };

/** A whole turn without actions for each investigator, in the given order. */
function turnsOf(...investigators: (typeof alice)[]): Command[] {
  return investigators.flatMap((investigator): Command[] => [
    { type: 'StartTurn', investigatorId: investigator },
    { type: 'EndTurn', investigatorId: investigator },
  ]);
}

/** The investigator and card of each encounter draw `command` makes from `state`. */
function drawsOf(context: EngineContext, state: GameState, command: Command): string[] {
  return execute(context, state, command).events.flatMap((event) =>
    event.type === 'EncounterCardDrawn' ? [`${event.investigatorId} draws ${event.cardId}`] : [],
  );
}

describe('NextPhase', () => {
  it('starts round 1 with the investigation phase, skipping its mythos phase', () => {
    const { context, state } = aliceInHall
      .withCard(instanceId('waiting_treachery'), plainTreachery, encounterDeck)
      .start();

    const after = stateAfter(context, state, next);

    expect(after.meta).toMatchObject({ round: 1, phase: 'investigation', steps: [] });
    expect(after.cards[firstAgenda]!.tokens.doom).toBeUndefined();
    expect(after.cards[instanceId('waiting_treachery')]!.zone).toEqual({ kind: 'encounterDeck' });
  });

  it('walks investigation, enemy and upkeep within a round, then starts the next with mythos', () => {
    const { context, state } = aliceInHall.start();

    const investigation = stateAfter(context, state, next);
    const enemy = stateAfter(context, investigation, ...turnsOf(alice), next);
    const upkeep = stateAfter(context, enemy, next);
    const mythos = stateAfter(context, upkeep, next);

    expect([investigation, enemy, upkeep, mythos].map((s) => [s.meta.round, s.meta.phase])).toEqual(
      [
        [1, 'investigation'],
        [1, 'enemy'],
        [1, 'upkeep'],
        [2, 'mythos'],
      ],
    );
  });

  it('is rejected while a decision is pending', () => {
    const { context, state } = aliceInHall.start();
    const investigation = stateAfter(
      context,
      state,
      next,
      { type: 'StartTurn', investigatorId: alice },
      { type: 'Investigate', investigatorId: alice },
    );

    expect(rejectionFrom(context, investigation, next)).toEqual({
      code: 'decisionPending',
      decisionId: decisionId('investigate:alice'),
    });
  });

  it('does not leave the investigation phase before every active investigator had a turn', () => {
    const { context, state } = aliceAndBobInHall.start();
    const investigation = stateAfter(context, state, next, ...turnsOf(alice));

    expect(rejectionFrom(context, investigation, next)).toEqual({
      code: 'turnsNotTaken',
      investigatorIds: [bob],
    });
  });

  it('does not leave the investigation phase during a turn', () => {
    const { context, state } = aliceInHall.start();
    const investigation = stateAfter(context, state, next, {
      type: 'StartTurn',
      investigatorId: alice,
    });

    expect(rejectionFrom(context, investigation, next)).toEqual({
      code: 'turnInProgress',
      investigatorId: alice,
    });
  });

  it('lets a defeated investigator`s turn go untaken', () => {
    const { context, state } = aliceInHall
      .withInvestigator(bob, { locationId: hall, health: 1 })
      .start();
    const investigation = stateAfter(context, state, next, takeDamage(1, bob), ...turnsOf(alice));

    const enemy = stateAfter(context, investigation, next);

    expect(enemy.meta.phase).toBe('enemy');
  });
});

describe('mythos phase', () => {
  /** Alice (seat 0) in the hall and bob (seat 1) in the cellar. */
  const aliceAndBob = aliceInHall.withInvestigator(bob, { locationId: cellar });
  /** Alice and bob with two plain treacheries in the encounter deck, `first_treachery` on top. */
  const aliceAndBobWithTwoTreacheries = aliceAndBob
    .withCard(instanceId('first_treachery'), plainTreachery, encounterDeck)
    .withCard(instanceId('second_treachery'), plainTreachery, encounterDeck);
  /** The state at the end of round 1, so the next `NextPhase` runs the mythos phase of round 2. */
  const upkeepOf = (context: EngineContext, state: GameState): GameState =>
    stateAfter(context, state, next, ...turnsOf(alice, bob), next, next);

  it('places 1 doom on the agenda (1.2) and lets each investigator draw in player order (1.4)', () => {
    const { context, state } = aliceAndBobWithTwoTreacheries.start();
    const upkeep = upkeepOf(context, state);

    const mythos = stateAfter(context, upkeep, next);

    expect(drawsOf(context, upkeep, next)).toEqual([
      'alice draws first_treachery',
      'bob draws second_treachery',
    ]);
    expect(mythos.cards[firstAgenda]!.tokens.doom).toBe(1);
    expect(mythos.meta).toMatchObject({ round: 2, phase: 'mythos', steps: [] });
  });

  it('places its doom on Azathoth once The Final Countdown has advanced and left no agenda', () => {
    const azathoth = instanceId('azathoth');
    const { context, state } = newGame()
      .withLocation(hall, blankLocation('hall'))
      .withAgenda(
        firstAgenda,
        blankAgenda('final_countdown', fixed(8), {
          goesOnWithoutAgenda: { doomOn: cardCode('azathoth') },
        }),
      )
      .withCard(azathoth, blankEnemy('azathoth'), nextToDeck('agenda'), { faceUp: true })
      .withInvestigator(alice, { locationId: hall })
      .start();
    const upkeep = stateAfter(
      context,
      state,
      { type: 'Advance', deck: 'agenda' },
      next,
      ...turnsOf(alice),
      next,
      next,
    );

    const mythos = stateAfter(context, upkeep, next);

    expect(mythos.cards[azathoth]!.tokens.doom).toBe(1);
  });

  it('starts the draws with the lead investigator, then follows the seats', () => {
    const { context, state } = table
      .withInvestigator(bob, { seat: 1, locationId: cellar })
      .withInvestigator(alice, { seat: 0, locationId: hall })
      .withCard(instanceId('first_treachery'), plainTreachery, encounterDeck)
      .withCard(instanceId('second_treachery'), plainTreachery, encounterDeck)
      .start();
    const upkeep = stateAfter(context, state, next, ...turnsOf(alice, bob), next, next);

    expect(drawsOf(context, upkeep, next)).toEqual([
      'bob draws first_treachery',
      'alice draws second_treachery',
    ]);
  });

  it('asks which of two agendas takes the mythos doom, then checks the threshold of the one picked as play goes on', () => {
    const secondDeckAgenda = instanceId('second_deck_agenda');
    const { context, state } = aliceAndBobWithTwoTreacheries
      .withAgenda(secondDeckAgenda, blankAgenda('second_deck_agenda', fixed(1)), 2)
      .start();

    const asked = stateAfter(context, upkeepOf(context, state), next);
    const placed = stateAfter(
      context,
      asked,
      answer('whichAgenda:1', 'agenda:second_deck_agenda'),
      next,
    );

    expect(asked.pending.map((decision) => decision.id)).toEqual(['whichAgenda:1']);
    expect(placed.cards[secondDeckAgenda]!.tokens.doom).toBe(1);
    expect(placed.pending.map((decision) => decision.id)).toEqual([
      'advanceAgenda:second_deck_agenda',
    ]);
  });

  it('asks to advance the agenda at the threshold check (1.3) and draws only after the answer', () => {
    const { context, state } = aliceAndBobWithTwoTreacheries.start();
    const upkeep = stateAfter(context, upkeepOf(context, state), placeDoomOnAgenda(1));

    const asked = stateAfter(context, upkeep, next);
    const answered = stateAfter(context, asked, answer('advanceAgenda:first_agenda', 'yes'));

    expect(asked.pending.map((decision) => decision.id)).toEqual(['advanceAgenda:first_agenda']);
    expect(asked.meta.steps).toEqual([
      { id: 'drawEncounterCard', investigatorId: alice },
      { id: 'drawEncounterCard', investigatorId: bob },
    ]);
    expect(answered.agenda.current).toBe(secondAgenda);
    expect(drawsOf(context, answered, next)).toEqual([
      'alice draws first_treachery',
      'bob draws second_treachery',
    ]);
  });

  it('does not ask when doom reached the threshold earlier but was corrected before the check', () => {
    const { context, state } = aliceAndBob.start();
    const corrected = stateAfter(context, upkeepOf(context, state), placeDoomOnAgenda(2), {
      type: 'ManualAdjust',
      adjustment: { kind: 'tokens', cardId: firstAgenda, token: 'doom', delta: -2 },
    });

    const mythos = stateAfter(context, corrected, next);

    expect(mythos.pending).toEqual([]);
    expect(mythos.cards[firstAgenda]!.tokens.doom).toBe(1);
  });

  it('keeps the later draws when a draw raises a decision', () => {
    const { context, state } = aliceAndBob
      .withCard(instanceId('unreadable_spawner'), unreadableSpawnGhoulCard, encounterDeck)
      .withCard(instanceId('bobs_treachery'), plainTreachery, encounterDeck)
      .start();
    const upkeep = upkeepOf(context, state);

    const asked = stateAfter(context, upkeep, next);
    const answered = stateAfter(context, asked, answer('spawn:unreadable_spawner', 'attic'));

    expect(asked.pending.map((decision) => decision.id)).toEqual(['spawn:unreadable_spawner']);
    expect(answered.cards[instanceId('unreadable_spawner')]!.zone).toEqual(atLocation(attic));
    expect(drawsOf(context, answered, next)).toEqual(['bob draws bobs_treachery']);
  });

  it('skips the draws when there is no encounter card left', () => {
    const { context, state } = aliceAndBob.start();

    const mythos = stateAfter(context, upkeepOf(context, state), next);

    expect(mythos.meta).toMatchObject({ round: 2, phase: 'mythos', steps: [] });
  });

  it('skips the draw of an investigator defeated before their turn to draw', () => {
    const { context, state } = aliceAndBob
      .withCard(instanceId('first_treachery'), plainTreachery, encounterDeck)
      .start();
    const upkeep = stateAfter(context, upkeepOf(context, state), takeDamage(8, alice));

    expect(drawsOf(context, upkeep, next)).toEqual(['bob draws first_treachery']);
  });
});

describe('enemy phase', () => {
  /** Alice in the hall, engaged with the ghoul (2 damage, 1 horror). */
  const engagedWithGhoul = aliceInHall.withCard(instanceId('ghoul'), ghoulCard, engagedWith(alice));
  /** From setup to the enemy phase of round 1, the given investigators having taken their turns. */
  const toEnemyPhase = (
    context: EngineContext,
    state: GameState,
    ...investigators: (typeof alice)[]
  ): GameState => stateAfter(context, state, next, ...turnsOf(...investigators), next);

  it('moves the hunters (3.2), then lists the attacks of the ready engaged enemies (3.3)', () => {
    const { context, state } = aliceInHall
      .withCard(instanceId('rat'), huntingRatCard, atLocation(cellar))
      .start();

    const enemy = toEnemyPhase(context, state, alice);

    expect(enemy.cards[instanceId('rat')]!.zone).toEqual(engagedWith(alice));
    expect(enemy.meta.steps).toEqual([
      { id: 'enemiesAttack', attacks: [{ enemyId: instanceId('rat'), investigatorId: alice }] },
    ]);
  });

  it('stops at a hunter decision and lists the attacks once it is answered', () => {
    const { context, state } = aliceInHall
      .withInvestigator(bob, { locationId: attic })
      .withCard(instanceId('rat'), huntingRatCard, atLocation(cellar))
      .start();

    const asked = toEnemyPhase(context, state, alice, bob);
    const answered = stateAfter(context, asked, answer('move:rat:investigator', 'bob'));
    const resumed = stateAfter(context, answered, next);

    expect(asked.pending.map((decision) => decision.id)).toEqual(['move:rat:investigator']);
    expect(asked.meta.steps).toEqual([{ id: 'enemiesAttack' }]);
    expect(resumed.meta.steps).toEqual([
      { id: 'enemiesAttack', attacks: [{ enemyId: instanceId('rat'), investigatorId: bob }] },
    ]);
  });

  it("asks alice about the ghoul's attack, at its printed damage and horror (3.3)", () => {
    const { context, state } = engagedWithGhoul.start();

    const enemy = toEnemyPhase(context, state, alice);

    expect(enemy.pending).toMatchObject([
      {
        id: 'enemyAttack:ghoul:alice',
        prompt: 'decision.enemyAttack',
        decider: { kind: 'investigator', investigatorId: alice },
        options: [
          { id: 'attack', amounts: { damage: { default: 2 }, horror: { default: 1 } } },
          { id: 'skip', label: 'decision.attackCancelled' },
        ],
      },
    ]);
  });

  it('rejects moving on while the attack is asked', () => {
    const { context, state } = engagedWithGhoul.start();
    const enemy = toEnemyPhase(context, state, alice);

    expect(rejectionFrom(context, enemy, next)).toEqual({
      code: 'decisionPending',
      decisionId: 'enemyAttack:ghoul:alice',
    });
  });

  it('deals the printed damage and horror of an attack, exhausts the enemy and ends the step', () => {
    const { context, state } = engagedWithGhoul.start();
    const enemy = toEnemyPhase(context, state, alice);

    const after = stateAfter(context, enemy, answer('enemyAttack:ghoul:alice', 'attack'));

    expect(tokensOf(after, alice)).toMatchObject({ damage: 2, horror: 1 });
    expect(after.cards[instanceId('ghoul')]!.exhausted).toBe(true);
    expect(after.meta.steps).toEqual([]);
  });

  it('deals the reduced amounts the players enter when assets soak part of an attack', () => {
    const { context, state } = engagedWithGhoul.start();
    const enemy = toEnemyPhase(context, state, alice);

    const after = stateAfter(context, enemy, {
      type: 'ResolveDecision',
      decisionId: decisionId('enemyAttack:ghoul:alice'),
      optionId: 'attack',
      amounts: { damage: 1, horror: 0 },
    });

    expect(tokensOf(after, alice)).toMatchObject({ damage: 1, horror: 0 });
    expect(after.cards[instanceId('ghoul')]!.exhausted).toBe(true);
  });

  it('puts the damage the players give alice’s Guard Dog on it and the rest of the attack on her', () => {
    /** Guard Dog: an ally with 3 health and 1 sanity. */
    const guardDog = blankPlayerAsset('guard_dog', { health: fixed(3), sanity: 1 });
    const { context, state } = engagedWithGhoul.withCardData(guardDog).start();
    const withDog = stateAfter(context, state, putAssetIntoPlay(alice, guardDog.code));
    const [dog] = idsIn(withDog, playAreaOf(alice));
    const enemy = toEnemyPhase(context, withDog, alice);

    const after = stateAfter(context, enemy, {
      ...answer('enemyAttack:ghoul:alice', 'attack'),
      amounts: { damage: 0, horror: 1 },
      assets: [{ cardId: instanceId(dog!), damage: 2, horror: 0 }],
    });

    expect(after.cards[instanceId(dog!)]?.tokens.damage).toBe(2);
    expect(tokensOf(after, alice)).toMatchObject({ horror: 1 });
    expect(tokensOf(after, alice).damage ?? 0).toBe(0);
  });

  it('deals nothing for a cancelled attack, but the ghoul still exhausts', () => {
    const { context, state } = engagedWithGhoul.start();
    const enemy = toEnemyPhase(context, state, alice);

    const { state: after, events } = runFrom(context, enemy, [
      answer('enemyAttack:ghoul:alice', 'skip'),
    ]);

    expect(tokensOf(after, alice)).toMatchObject({ damage: 0, horror: 0 });
    expect(events.map((event) => event.type)).not.toContain('EnemyAttacked');
    expect(after.cards[instanceId('ghoul')]!.exhausted).toBe(true);
    expect(after.meta.steps).toEqual([]);
  });

  it('defeats an investigator once from damage and horror dealt together', () => {
    const { context, state } = table
      .withInvestigator(alice, {
        locationId: hall,
        health: 3,
        sanity: 3,
        tokens: { damage: 1, horror: 2 },
      })
      .withCard(instanceId('ghoul'), ghoulCard, engagedWith(alice))
      .start();
    const enemy = toEnemyPhase(context, state, alice);

    const { events } = execute(context, enemy, answer('enemyAttack:ghoul:alice', 'attack'));

    expect(events.map((event) => event.type)).toEqual([
      'DecisionResolved',
      'PhaseStepsChanged',
      'TokensChanged',
      'TokensChanged',
      'EnemyAttacked',
      'InvestigatorDefeated',
      'EnemyDisengaged',
      'ScenarioEnded',
      'ExhaustChanged',
    ]);
  });

  it('rejects an attack outside step 3.3', () => {
    const { context, state } = engagedWithGhoul.start();
    const investigation = stateAfter(context, state, next);

    expect(
      rejectionFrom(context, investigation, {
        type: 'DealEnemyAttack',
        kind: 'enemyPhase',
        enemyId: instanceId('ghoul'),
        investigatorId: alice,
      }),
    ).toEqual({ code: 'attackNotDue', enemyId: instanceId('ghoul'), investigatorId: alice });
  });

  it('rejects a negative amount for the attack', () => {
    const { context, state } = engagedWithGhoul.start();
    const enemy = toEnemyPhase(context, state, alice);

    expect(
      rejectionFrom(context, enemy, {
        type: 'ResolveDecision',
        decisionId: decisionId('enemyAttack:ghoul:alice'),
        optionId: 'attack',
        amounts: { damage: -1 },
      }),
    ).toMatchObject({ code: 'amountOutOfRange', name: 'damage', amount: -1, min: 0 });
  });

  it('exhausts a massive enemy only after it attacked everyone at its location', () => {
    const { context, state } = aliceAndBobInHall
      .withCard(instanceId('giant'), massiveGhoulCard, atLocation(hall))
      .start();
    const enemy = toEnemyPhase(context, state, alice, bob);

    const first = stateAfter(context, enemy, answer('enemyAttack:giant:alice', 'attack'));
    const second = stateAfter(context, first, answer('enemyAttack:giant:bob', 'attack'));

    expect(first.cards[instanceId('giant')]!.exhausted).toBe(false);
    expect(second.cards[instanceId('giant')]!.exhausted).toBe(true);
  });

  it('drops an attack whose enemy left play before its question was answered', () => {
    const { context, state } = engagedWithGhoul.start();
    const enemy = toEnemyPhase(context, state, alice);
    const discarded = stateAfter(context, enemy, {
      type: 'ManualAdjust',
      adjustment: {
        kind: 'moveCard',
        cardId: instanceId('ghoul'),
        to: { kind: 'encounterDiscard' },
      },
    });

    const after = stateAfter(context, discarded, answer('enemyAttack:ghoul:alice', 'attack'));

    expect(tokensOf(after, alice)).toMatchObject({ damage: 0 });
    expect(after.meta).toMatchObject({ phase: 'enemy', steps: [] });
  });

  it('neither deals nor exhausts for a ghoul moved away before its question was answered', () => {
    const { context, state } = engagedWithGhoul.start();
    const enemy = toEnemyPhase(context, state, alice);
    const moved = stateAfter(context, enemy, {
      type: 'ManualAdjust',
      adjustment: { kind: 'moveCard', cardId: instanceId('ghoul'), to: atLocation(cellar) },
    });

    const after = stateAfter(context, moved, answer('enemyAttack:ghoul:alice', 'attack'));

    expect(tokensOf(after, alice)).toMatchObject({ damage: 0 });
    expect(after.cards[instanceId('ghoul')]!.exhausted).toBe(false);
    expect(after.meta.steps).toEqual([]);
  });
});

describe('upkeep phase', () => {
  it('resets the remaining actions of each active investigator to 3 (4.2)', () => {
    const { context, state: started } = aliceAndBobInHall.start();
    const state = stateAfter(
      context,
      started,
      next,
      { type: 'AdjustActions', investigatorId: alice, delta: -3 },
      { type: 'AdjustActions', investigatorId: bob, delta: 1 },
      ...turnsOf(alice, bob),
    );

    const upkeep = stateAfter(context, state, next, next);

    expect(upkeep.investigators.map((inv) => [inv.id, inv.actionsRemaining])).toEqual([
      ['alice', 3],
      ['bob', 3],
    ]);
  });

  it('readies exhausted enemies (4.3), which engage investigators at their location', () => {
    const { context, state: started } = aliceInHall
      .withCard(instanceId('ghoul'), ghoulCard, atLocation(hall))
      .start();
    const state = stateAfter(
      context,
      started,
      { type: 'DisengageEnemy', enemyId: instanceId('ghoul') },
      { type: 'ExhaustCard', cardId: instanceId('ghoul') },
    );

    const upkeep = stateAfter(context, state, next, ...turnsOf(alice), next, next);

    expect(upkeep.cards[instanceId('ghoul')]).toMatchObject({
      exhausted: false,
      zone: engagedWith(alice),
    });
  });

  it('readies an exhausted story asset an investigator controls (4.3)', () => {
    const { context, state: started } = aliceInHall
      .withCard(instanceId('lita'), blankAsset('lita'), playAreaOf(alice))
      .start();
    const state = stateAfter(context, started, exhaustCard(instanceId('lita')));

    const upkeep = stateAfter(context, state, next, ...turnsOf(alice), next, next);

    expect(upkeep.cards[instanceId('lita')]!.exhausted).toBe(false);
  });

  it('gives each active investigator 1 resource (4.4)', () => {
    const { context, state: started } = table
      .withInvestigator(alice, { locationId: hall, tokens: { resource: 0 } })
      .withInvestigator(bob, { locationId: hall, sanity: 3, tokens: { resource: 0 } })
      .start();
    const state = stateAfter(context, started, next, takeHorror(3, bob), ...turnsOf(alice));

    const upkeep = stateAfter(context, state, next, next);

    expect(upkeep.investigators.map((inv) => [inv.id, heldTokens(inv, 'resource')])).toEqual([
      ['alice', 1],
      ['bob', 0],
    ]);
  });

  it('has each investigator draw 1 card at the table, then each gain 1 resource (4.4)', () => {
    const { context, state } = table
      .withInvestigator(alice, { locationId: hall })
      .withInvestigator(bob, { locationId: hall })
      .start();
    const enemy = stateAfter(context, state, next, ...turnsOf(alice, bob));

    const draws = runFrom(context, enemy, [next, next]).events.flatMap((event) => {
      if (event.type === 'CommandDeferred') return [`${event.command.investigatorId} draws`];
      if (event.type === 'TokensChanged' && 'investigatorId' in event && event.token === 'resource')
        return [`${event.investigatorId} gains`];
      return [];
    });

    expect(draws).toEqual(['alice draws', 'bob draws', 'alice gains', 'bob gains']);
  });

  describe('at a table whose players confirm the upkeep draw', () => {
    /** Alice with no resources, at a table that confirms the upkeep draw before the resource. */
    const aliceConfirmingDraws = table
      .withInvestigator(alice, { locationId: hall, tokens: { resource: 0 } })
      .withUpkeepDrawsConfirmed();

    it('asks once alice drew, and gives her no resource by itself (4.4)', () => {
      const { context, state } = aliceConfirmingDraws.start();
      const enemy = stateAfter(context, state, next, ...turnsOf(alice));

      const drawn = runFrom(context, enemy, [next, next]);
      const answered = stateAfter(context, drawn.state, answer('upkeepDraw:1', 'drawn'));

      expect(drawn.events.filter((event) => event.type === 'CommandDeferred')).toEqual([
        {
          type: 'CommandDeferred',
          command: { type: 'DrawCards', investigatorId: alice, amount: 1 },
        },
      ]);
      expect(drawn.state.pending.map((decision) => decision.id)).toEqual(['upkeepDraw:1']);
      expect(heldTokens(answered.investigators[0]!, 'resource')).toBe(0);
    });

    it('takes the resource the players give alice while it asks, before the answer (4.4)', () => {
      const { context, state } = aliceConfirmingDraws.start();
      const drawn = stateAfter(context, state, next, ...turnsOf(alice), next, next);
      const gained = stateAfter(
        context,
        drawn,
        gainResources(1, alice),
        answer('upkeepDraw:1', 'drawn'),
      );

      expect(heldTokens(gained.investigators[0]!, 'resource')).toBe(1);
      expect(gained.pending).toEqual([]);
    });

    it('ends the round with the answer (4.6), so the next Next starts round 2', () => {
      const { context, state } = aliceConfirmingDraws.start();
      const drawn = stateAfter(context, state, next, ...turnsOf(alice), next, next);

      const ended = stateAfter(context, drawn, answer('upkeepDraw:1', 'drawn'));
      const mythos = stateAfter(context, ended, next);

      expect(ended.meta).toMatchObject({ round: 1, phase: 'upkeep', steps: [], turnsTaken: [] });
      expect(mythos.meta).toMatchObject({ round: 2, phase: 'mythos' });
    });
  });

  it('leaves a defeated investigator out of the upkeep draw (4.4)', () => {
    const { context, state: started } = table
      .withInvestigator(alice, { locationId: hall })
      .withInvestigator(bob, { locationId: hall, sanity: 3 })
      .start();
    const state = stateAfter(context, started, next, takeHorror(3, bob), ...turnsOf(alice));

    const deferred = runFrom(context, state, [next, next]).events.filter(
      (event) => event.type === 'CommandDeferred',
    );

    expect(deferred).toEqual([
      { type: 'CommandDeferred', command: { type: 'DrawCards', investigatorId: alice, amount: 1 } },
    ]);
  });

  it('ends the round (4.6): clears the turns taken', () => {
    const { context, state } = aliceInHall.start();
    const enemy = runFrom(context, state, [next, ...turnsOf(alice), next]).state;

    const upkeep = runFrom(context, enemy, [next]).state;

    expect(enemy.meta.turnsTaken).toEqual([alice]);
    expect(upkeep.meta.turnsTaken).toEqual([]);
    expect(upkeep.meta).toMatchObject({ round: 1, phase: 'upkeep', steps: [] });
  });

  it('ends the round (4.6) by discarding the cards that last until the end of the round', () => {
    const { context, state } = aliceInHall
      .withCard(instanceId('dissonant_voices'), dissonantVoices, threatAreaOf(alice))
      .withCard(instanceId('plain_treachery'), plainTreachery, threatAreaOf(alice))
      .start();
    const enemy = stateAfter(context, state, next, ...turnsOf(alice), next);

    const upkeep = stateAfter(context, enemy, next);

    expect(upkeep.cards[instanceId('dissonant_voices')]!.zone).toEqual({
      kind: 'encounterDiscard',
    });
    expect(upkeep.cards[instanceId('plain_treachery')]!.zone).toEqual(threatAreaOf(alice));
  });
});

describe('investigation phase', () => {
  it('lets the investigators advance the act during a turn', () => {
    const { context, state } = table
      .withInvestigator(alice, { locationId: hall, tokens: { clue: 1 } })
      .start();
    const turn = stateAfter(context, state, next, { type: 'StartTurn', investigatorId: alice });

    const after = stateAfter(context, turn, {
      type: 'UseCardAction',
      investigatorId: alice,
      cardId: firstAct,
      action: 0,
    });

    expect(after.act.current).toBe(secondAct);
    expect(after.meta.turn).toEqual({ investigatorId: alice });
    expect(checkInvariants(after)).toEqual([]);
  });
});
