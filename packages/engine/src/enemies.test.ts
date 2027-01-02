import { describe, expect, it } from 'vitest';
import {
  direct,
  afterEntering,
  apply,
  atLocation,
  cardCode,
  blankAsset,
  blankEnemy,
  blankLocation,
  checkInvariants,
  enemyAttackList,
  engagedWith,
  execute,
  explorationDeck,
  explore,
  fixed,
  instanceId,
  investigatorId,
  itsLocation,
  mapId,
  newGame,
  spawnEnemyAt,
  thatCard,
  trait,
  zoneOf,
  perInvestigator,
  pursuit,
  scenarioDeck,
  takeHorror,
  zoneKey,
  placeDoomOn,
  self,
  type CardStats,
  type Command,
  type GameBuilder,
  type InstanceId,
  type Zone,
} from './index';
import { requireInvestigator } from './investigators';
import { engageEvents } from './engagement';
import { enemiesMatching } from './enemies';
import { replay } from './reducer';
import { answer, rejectionFrom, stateAfter, tokensOf } from '../test/utils';
import { dealDamageTo, healEnemy } from './abilities/dsl';

const alice = investigatorId('alice');
const bob = investigatorId('bob');
const hall = instanceId('hall');
const cellar = instanceId('cellar');
const attic = instanceId('attic');
const ghoul = instanceId('ghoul');

const hallCard = blankLocation('hall');
const cellarCard = blankLocation('cellar');
const atticCard = blankLocation('attic');
/** The plain enemy of these tests: 2 health per investigator, 1 damage, 2 horror. */
const ghoulCard = blankEnemy('ghoul', { health: perInvestigator(2), damage: 1, horror: 2 });
const victoryGhoulCard = blankEnemy('victory_ghoul', { victory: 1 });
const aloofGhoulCard = blankEnemy('aloof_ghoul', { keywords: [{ name: 'aloof' }] });
/** A massive enemy dealing 2 damage and no horror. */
const massiveGhoulCard = blankEnemy('massive_ghoul', {
  damage: 2,
  keywords: [{ name: 'massive' }],
});
const mostCluesPreyGhoulCard = blankEnemy('most_clues_prey_ghoul', {
  keywords: [{ name: 'prey', detail: 'Most clues' }],
});
const cellarSpawnGhoulCard = blankEnemy('cellar_spawn_ghoul', {
  keywords: [{ name: 'spawn', detail: 'Cellar' }],
});
const unreadableSpawnGhoulCard = blankEnemy('unreadable_spawn_ghoul', {
  keywords: [{ name: 'spawn', detail: 'wherever the stars are right' }],
});
const relicCard = blankAsset('relic');

const setAside: Zone = { kind: 'setAside' };
const encounterDiscard: Zone = { kind: 'encounterDiscard' };

/** The map of these tests: hall - cellar - attic in a line, without investigators. */
const hallCellarAttic = newGame()
  .withLocation(hall, hallCard)
  .withLocation(cellar, cellarCard)
  .withLocation(attic, atticCard)
  .withConnection(hall, cellar)
  .withConnection(cellar, attic);

/** The map with alice (seat 0) in the hall, the table of most tests. */
const aliceInHall = hallCellarAttic.withInvestigator(alice, { locationId: hall });

/** The map with alice (seat 0) and bob (seat 1), both at `where`, with the given clues. */
function aliceAndBobAt(where: InstanceId, clues: { alice: number; bob: number }): GameBuilder {
  return hallCellarAttic
    .withInvestigator(alice, { locationId: where, tokens: { clue: clues.alice } })
    .withInvestigator(bob, { locationId: where, tokens: { clue: clues.bob } });
}

describe('SpawnEnemy', () => {
  it.each([
    {
      name: 'engages the drawer at the drawer`s location',
      card: ghoulCard,
      target: { investigatorId: alice },
      zone: engagedWith(alice),
    },
    {
      name: 'stays unengaged when nobody is at the spawn location',
      card: ghoulCard,
      target: { at: attic },
      zone: atLocation(attic),
    },
    {
      name: 'follows the spawn keyword',
      card: cellarSpawnGhoulCard,
      target: { investigatorId: alice },
      zone: atLocation(cellar),
    },
    {
      name: 'lets an explicit location override the spawn keyword',
      card: cellarSpawnGhoulCard,
      target: { at: attic },
      zone: atLocation(attic),
    },
    {
      name: 'does not engage an aloof enemy',
      card: aloofGhoulCard,
      target: { investigatorId: alice },
      zone: atLocation(hall),
    },
    {
      name: 'keeps a massive enemy at the location',
      card: massiveGhoulCard,
      target: { investigatorId: alice },
      zone: atLocation(hall),
    },
  ])('$name', ({ card, target, zone }) => {
    const { context, state } = aliceInHall.withCard(ghoul, card, setAside).start();

    const after = stateAfter(context, state, { type: 'SpawnEnemy', enemyId: ghoul, ...target });

    expect(zoneOf(after, ghoul)).toEqual(zone);
    expect(checkInvariants(after)).toEqual([]);
  });

  it('produces a move and an engagement', () => {
    const { context, state } = aliceInHall.withCard(ghoul, ghoulCard, setAside).start();

    const { events } = execute(context, state, {
      type: 'SpawnEnemy',
      enemyId: ghoul,
      investigatorId: alice,
    });

    expect(events.map((e) => e.type)).toEqual(['CardMoved', 'EnemyEngaged']);
  });

  it('asks the players when the spawn keyword matches several locations', () => {
    const second = instanceId('second_cellar');
    const { context, state } = aliceInHall
      .withLocation(second, cellarCard)
      .withCard(ghoul, cellarSpawnGhoulCard, setAside)
      .start();

    const after = stateAfter(context, state, {
      type: 'SpawnEnemy',
      enemyId: ghoul,
      investigatorId: alice,
    });

    expect(zoneOf(after, ghoul)).toEqual(setAside);
    expect(after.pending).toMatchObject([
      {
        kind: 'chooseLocation',
        subject: ghoul,
        options: [{ target: cellar }, { target: second }],
      },
    ]);
  });

  it('asks the players, among all locations in play, when the spawn text is unreadable', () => {
    const { context, state } = aliceInHall
      .withCard(ghoul, unreadableSpawnGhoulCard, setAside)
      .start();

    const after = stateAfter(context, state, {
      type: 'SpawnEnemy',
      enemyId: ghoul,
      investigatorId: alice,
    });

    expect(zoneOf(after, ghoul)).toEqual(setAside);
    expect(after.pending).toMatchObject([
      {
        kind: 'chooseLocation',
        options: [
          { target: hall },
          { target: cellar },
          { target: attic },
          { id: 'byHand', label: 'decision.spawnByHand' },
        ],
      },
    ]);
  });

  it('sets the drawn enemy aside when the players do its unreadable spawn text by hand', () => {
    const { context, state } = aliceInHall
      .withCard(ghoul, unreadableSpawnGhoulCard, { kind: 'encounterDeck' })
      .start();

    const after = stateAfter(
      context,
      state,
      { type: 'DrawCard', from: { kind: 'encounterDeck' }, investigatorId: alice },
      answer(`spawn:${ghoul}`, 'byHand'),
    );

    expect(zoneOf(after, ghoul)).toEqual(setAside);
    expect(after.pending).toEqual([]);
  });

  it('discards the enemy when the named location is not in play', () => {
    const { context, state } = aliceInHall.withCard(ghoul, cellarSpawnGhoulCard, setAside).start();
    const withoutCellar = stateAfter(context, state, {
      type: 'ManualAdjust',
      adjustment: { kind: 'moveCard', cardId: cellar, to: setAside },
    });

    const after = stateAfter(context, withoutCellar, {
      type: 'SpawnEnemy',
      enemyId: ghoul,
      investigatorId: alice,
    });

    expect(zoneOf(after, ghoul)).toEqual(encounterDiscard);
    expect(after.pending).toEqual([]);
  });

  it('names the set-aside cellar the spawn keyword was blocked by, right before the discard', () => {
    const { context, state } = aliceInHall.withCard(ghoul, cellarSpawnGhoulCard, setAside).start();
    const withoutCellar = stateAfter(context, state, {
      type: 'ManualAdjust',
      adjustment: { kind: 'moveCard', cardId: cellar, to: setAside },
    });

    const { events } = execute(context, withoutCellar, {
      type: 'SpawnEnemy',
      enemyId: ghoul,
      investigatorId: alice,
    });

    expect(events).toMatchObject([
      { type: 'EnemySpawnBlocked', enemyId: ghoul, locationId: cellar, investigatorId: alice },
      { type: 'CardMoved', cardId: ghoul, to: encounterDiscard },
    ]);
  });

  it('lets a card in play put the set-aside cellar into play and spawn the enemy there', () => {
    const study = instanceId('study');
    /** "When an enemy attempts to spawn at a location that is not in play: put that location into play and spawn that enemy there." */
    const studyCard = blankLocation('study', {
      abilities: [
        {
          window: { on: 'spawnBlocked', filter: { name: 'cellar' } },
          effects: [
            { type: 'PutLocationIntoPlay', locationId: itsLocation(), mapId: mapId('main') },
            spawnEnemyAt(thatCard(), itsLocation()),
          ],
        },
      ],
    });
    const { context, state } = newGame()
      .withLocation(study, studyCard, { revealed: true })
      .withCard(cellar, cellarCard, setAside)
      .withInvestigator(alice, { locationId: study })
      .withCard(ghoul, cellarSpawnGhoulCard, setAside)
      .start();

    const after = stateAfter(context, state, {
      type: 'SpawnEnemy',
      enemyId: ghoul,
      investigatorId: alice,
    });

    expect(zoneOf(after, cellar)).toEqual({ kind: 'location', mapId: mapId('main') });
    expect(zoneOf(after, ghoul)).toEqual(atLocation(cellar));
  });

  it('opens no blocked spawn for a named location in play that the instruction leaves out', () => {
    /** "Spawn – the cellar, if it is empty". */
    const emptyCellarGhoulCard = blankEnemy('empty_cellar_ghoul', {
      spawnAt: [
        {
          kind: 'location',
          select: {
            ref: 'pick',
            among: { ref: 'eachInPlay', typeCode: 'location', name: 'cellar', empty: true },
            chooser: 'you',
          },
        },
      ],
    });
    const { context, state } = hallCellarAttic
      .withInvestigator(alice, { locationId: cellar })
      .withCard(ghoul, emptyCellarGhoulCard, setAside)
      .start();

    const { events } = execute(context, state, {
      type: 'SpawnEnemy',
      enemyId: ghoul,
      investigatorId: alice,
    });

    expect(events.map((e) => e.type)).toEqual(['CardMoved']);
  });

  it('spawns an exhausted enemy next to alice without engaging her', () => {
    const { context, state } = aliceInHall.withCard(ghoul, ghoulCard, setAside).start();

    const after = stateAfter(context, state, {
      type: 'SpawnEnemy',
      enemyId: ghoul,
      at: hall,
      exhausted: true,
    });

    expect(zoneOf(after, ghoul)).toEqual(atLocation(hall));
    expect(after.cards[ghoul]?.exhausted).toBe(true);
  });

  it('spawns an exhausted enemy exhausted at the location the players choose', () => {
    const { context, state } = aliceInHall
      .withCard(ghoul, unreadableSpawnGhoulCard, setAside)
      .start();

    const after = stateAfter(
      context,
      state,
      { type: 'SpawnEnemy', enemyId: ghoul, exhausted: true },
      answer(`spawn:${ghoul}`, hall),
    );

    expect(zoneOf(after, ghoul)).toEqual(atLocation(hall));
    expect(after.cards[ghoul]?.exhausted).toBe(true);
  });

  it('never engages an exhausted enemy', () => {
    const { context, state } = aliceInHall.withCard(ghoul, ghoulCard, atLocation(attic)).start();
    const exhausted = stateAfter(context, state, { type: 'ExhaustCard', cardId: ghoul });
    const arrivedInHall = replay(
      [{ type: 'CardMoved', cardId: ghoul, from: atLocation(attic), to: atLocation(hall) }],
      exhausted,
    );

    expect(engageEvents(context, arrivedInHall, ghoul)).toEqual([]);
    expect(engageEvents(context, arrivedInHall, ghoul, alice)).toEqual([]);
  });

  describe('with alice (1 clue) and bob (3 clues) at the hall', () => {
    const aliceAndBob = aliceAndBobAt(hall, { alice: 1, bob: 3 });

    it('engages the investigator its prey picks, when spawned by an effect', () => {
      const { context, state } = aliceAndBob
        .withCard(ghoul, mostCluesPreyGhoulCard, setAside)
        .start();

      const after = stateAfter(context, state, { type: 'SpawnEnemy', enemyId: ghoul, at: hall });

      expect(zoneOf(after, ghoul)).toEqual(engagedWith(bob));
      expect(after.pending).toEqual([]);
    });

    it('engages the drawer whatever the prey, without a spawn instruction', () => {
      const { context, state } = aliceAndBob
        .withCard(ghoul, mostCluesPreyGhoulCard, setAside)
        .start();

      const after = stateAfter(context, state, {
        type: 'SpawnEnemy',
        enemyId: ghoul,
        investigatorId: alice,
      });

      expect(zoneOf(after, ghoul)).toEqual(engagedWith(alice));
      expect(after.pending).toEqual([]);
    });

    it('engages neither the drawer nor anyone else its "only" prey leaves out', () => {
      const onlyBobGhoulCard = blankEnemy('only_bob_ghoul', {
        keywords: [{ name: 'prey', detail: 'Bob only' }],
      });
      const { context, state } = aliceAndBob.withCard(ghoul, onlyBobGhoulCard, setAside).start();

      const after = stateAfter(context, state, {
        type: 'SpawnEnemy',
        enemyId: ghoul,
        investigatorId: alice,
      });

      expect(zoneOf(after, ghoul)).toEqual(engagedWith(bob));
    });

    it('engages whom an effect names, whatever its "only" prey', () => {
      const onlyBobGhoulCard = blankEnemy('only_bob_ghoul', {
        keywords: [{ name: 'prey', detail: 'Bob only' }],
      });
      const { context, state } = aliceAndBob.withCard(ghoul, onlyBobGhoulCard, setAside).start();

      const after = stateAfter(context, state, {
        type: 'SpawnEnemy',
        enemyId: ghoul,
        engagedWith: alice,
      });

      expect(zoneOf(after, ghoul)).toEqual(engagedWith(alice));
    });

    it('leaves a ready "only" enemy unengaged next to alice, whom it ignores', () => {
      const onlyBobGhoulCard = blankEnemy('only_bob_ghoul', {
        keywords: [{ name: 'prey', detail: 'Bob only' }],
      });
      const { context, state } = aliceInHall
        .withInvestigator(bob, { locationId: cellar })
        .withCard(ghoul, onlyBobGhoulCard, atLocation(hall))
        .start();

      expect(engageEvents(context, state, ghoul)).toEqual([]);
    });

    it('stays unengaged when its "only" prey is nobody at the location', () => {
      const onlyCarolGhoulCard = blankEnemy('only_carol_ghoul', {
        keywords: [{ name: 'prey', detail: 'Carol only' }],
      });
      const { context, state } = aliceAndBob
        .withInvestigator(investigatorId('carol'), { locationId: cellar })
        .withCard(ghoul, onlyCarolGhoulCard, setAside)
        .start();

      const after = stateAfter(context, state, {
        type: 'SpawnEnemy',
        enemyId: ghoul,
        investigatorId: alice,
      });

      expect(zoneOf(after, ghoul)).toEqual(atLocation(hall));
      expect(after.pending).toEqual([]);
    });

    it('asks the players when there is no prey and no drawer', () => {
      const { context, state } = aliceAndBob.withCard(ghoul, ghoulCard, setAside).start();

      const after = stateAfter(context, state, { type: 'SpawnEnemy', enemyId: ghoul, at: hall });

      expect(zoneOf(after, ghoul)).toEqual(atLocation(hall));
      expect(after.pending).toMatchObject([
        {
          kind: 'chooseInvestigator',
          subject: ghoul,
          options: [{ target: alice }, { target: bob }],
        },
      ]);
    });
  });

  it.each([
    { prey: 'Highest [combat]', engaged: bob },
    { prey: 'Lowest [combat]', engaged: alice },
  ])('engages by its prey "$prey" read from the card', ({ prey, engaged }) => {
    const skillPreyGhoulCard = blankEnemy('skill_prey_ghoul', {
      keywords: [{ name: 'prey', detail: prey }],
    });
    const { context, state } = hallCellarAttic
      .withInvestigator(alice, {
        locationId: hall,
        skills: { willpower: 3, intellect: 3, combat: 2, agility: 3 },
      })
      .withInvestigator(bob, {
        locationId: hall,
        skills: { willpower: 3, intellect: 3, combat: 5, agility: 3 },
      })
      .withCard(ghoul, skillPreyGhoulCard, setAside)
      .start();

    const after = stateAfter(context, state, { type: 'SpawnEnemy', enemyId: ghoul, at: hall });

    expect(zoneOf(after, ghoul)).toEqual(engagedWith(engaged));
  });

  it('asks the players when its prey is text the engine cannot read', () => {
    const unreadablePreyGhoulCard = blankEnemy('unreadable_prey_ghoul', {
      keywords: [{ name: 'prey', detail: 'Fewest cards in hand' }],
    });
    const { context, state } = aliceAndBobAt(hall, { alice: 1, bob: 3 })
      .withCard(ghoul, unreadablePreyGhoulCard, setAside)
      .start();

    const after = stateAfter(context, state, { type: 'SpawnEnemy', enemyId: ghoul, at: hall });

    expect(zoneOf(after, ghoul)).toEqual(atLocation(hall));
    expect(after.pending).toMatchObject([
      {
        kind: 'chooseInvestigator',
        subject: ghoul,
        prompt: 'decision.choosePrey',
        options: [{ target: alice }, { target: bob }],
      },
    ]);
  });

  it('asks the players when prey is tied, and engaging answers the question', () => {
    const { context, state } = aliceAndBobAt(hall, { alice: 2, bob: 2 })
      .withCard(ghoul, mostCluesPreyGhoulCard, setAside)
      .start();
    const asked = stateAfter(context, state, { type: 'SpawnEnemy', enemyId: ghoul, at: hall });

    const after = stateAfter(context, asked, answer('engage:ghoul', bob));

    expect(asked.pending).toHaveLength(1);
    expect(after.pending).toEqual([]);
    expect(zoneOf(after, ghoul)).toEqual(engagedWith(bob));
  });

  it.each([
    {
      name: 'an enemy that is already in play',
      card: ghoulCard,
      zone: atLocation(hall),
      command: { type: 'SpawnEnemy', enemyId: ghoul, at: hall },
      rejection: { code: 'enemyAlreadyInPlay', cardId: ghoul },
    },
    {
      name: 'a card that is not an enemy',
      card: relicCard,
      zone: setAside,
      command: { type: 'SpawnEnemy', enemyId: ghoul, at: hall },
      rejection: { code: 'notAnEnemy', cardId: ghoul },
    },
    {
      name: 'a spawn without any location',
      card: ghoulCard,
      zone: setAside,
      command: { type: 'SpawnEnemy', enemyId: ghoul },
      rejection: { code: 'noSpawnLocation', cardId: ghoul },
    },
    {
      name: 'an explicit location that is not on a map',
      card: ghoulCard,
      zone: setAside,
      command: { type: 'SpawnEnemy', enemyId: ghoul, at: instanceId('relic_card') },
      rejection: { code: 'notALocation', cardId: instanceId('relic_card') },
    },
  ] as const)('rejects $name', ({ card, zone, command, rejection }) => {
    const { context, state } = aliceInHall
      .withCard(ghoul, card, zone)
      .withCard(instanceId('relic_card'), relicCard, setAside)
      .start();

    expect(rejectionFrom(context, state, command)).toEqual(rejection);
  });
});

describe('setup', () => {
  it('engages an enemy that starts at the investigators` location', () => {
    const { state } = aliceInHall.withCard(ghoul, ghoulCard, atLocation(hall)).start();

    expect(zoneOf(state, ghoul)).toEqual(engagedWith(alice));
  });

  it('leaves an enemy that starts elsewhere unengaged', () => {
    const { state } = aliceInHall.withCard(ghoul, ghoulCard, atLocation(attic)).start();

    expect(zoneOf(state, ghoul)).toEqual(atLocation(attic));
  });
});

describe('moving into an enemy`s location', () => {
  const aliceMovesToCellar = {
    type: 'MoveInvestigator',
    investigatorId: alice,
    to: cellar,
  } as const;

  it.each([
    { card: ghoulCard, name: 'engages a ready enemy', zone: engagedWith(alice) },
    { card: aloofGhoulCard, name: 'leaves an aloof enemy unengaged', zone: atLocation(cellar) },
    {
      card: massiveGhoulCard,
      name: 'leaves a massive enemy at the location, out of any threat area',
      zone: atLocation(cellar),
    },
  ])('$name', ({ card, zone }) => {
    const { context, state } = aliceInHall.withCard(ghoul, card, atLocation(cellar)).start();

    const after = stateAfter(context, state, aliceMovesToCellar);

    expect(zoneOf(after, ghoul)).toEqual(zone);
  });

  it('leaves an exhausted enemy unengaged', () => {
    const { context, state } = aliceInHall.withCard(ghoul, ghoulCard, atLocation(cellar)).start();
    const exhausted = stateAfter(context, state, { type: 'ExhaustCard', cardId: ghoul });

    const after = stateAfter(context, exhausted, aliceMovesToCellar);

    expect(zoneOf(after, ghoul)).toEqual(atLocation(cellar));
  });

  it('engages every ready enemy there', () => {
    const secondGhoul = instanceId('second_ghoul');
    const { context, state } = aliceInHall
      .withCard(ghoul, ghoulCard, atLocation(cellar))
      .withCard(secondGhoul, ghoulCard, atLocation(cellar))
      .start();

    const after = stateAfter(context, state, aliceMovesToCellar);

    expect(zoneOf(after, ghoul)).toEqual(engagedWith(alice));
    expect(zoneOf(after, secondGhoul)).toEqual(engagedWith(alice));
  });

  it('engages after a move that ignores connections, which only card effects make', () => {
    const { context, state } = aliceInHall.withCard(ghoul, ghoulCard, atLocation(attic)).start();

    const after = stateAfter(context, state, {
      type: 'MoveInvestigator',
      investigatorId: alice,
      to: attic,
      ignoreConnections: true,
    });

    expect(zoneOf(after, ghoul)).toEqual(engagedWith(alice));
  });

  it('leaves the enemy unengaged after a move that avoids engagement, which only card effects make', () => {
    const { context, state } = aliceInHall.withCard(ghoul, ghoulCard, atLocation(cellar)).start();

    const after = stateAfter(context, state, { ...aliceMovesToCellar, avoidEngagement: true });

    expect(zoneOf(after, ghoul)).toEqual(atLocation(cellar));
    expect(requireInvestigator(after, alice).locationId).toBe(cellar);
  });

  it('leaves an enemy at another location alone', () => {
    const { context, state } = aliceInHall.withCard(ghoul, ghoulCard, atLocation(attic)).start();

    const after = stateAfter(context, state, aliceMovesToCellar);

    expect(zoneOf(after, ghoul)).toEqual(atLocation(attic));
  });
});

describe('engagement commands', () => {
  it('engages an enemy at the investigator`s location', () => {
    const { context, state } = aliceInHall
      .withCard(ghoul, aloofGhoulCard, atLocation(hall))
      .start();

    const after = stateAfter(context, state, {
      type: 'EngageEnemy',
      enemyId: ghoul,
      investigatorId: alice,
    });

    expect(zoneOf(after, ghoul)).toEqual(engagedWith(alice));
  });

  it.each([
    {
      name: 'an enemy at another location',
      zone: atLocation(attic),
      rejection: { code: 'investigatorNotAtLocation', investigatorId: alice, locationId: attic },
    },
    {
      name: 'the investigator it is already engaged with',
      zone: engagedWith(alice),
      rejection: { code: 'alreadyEngaged', cardId: ghoul, investigatorId: alice },
    },
  ])('rejects engaging $name', ({ zone, rejection }) => {
    const { context, state } = aliceInHall.withCard(ghoul, ghoulCard, zone).start();

    expect(
      rejectionFrom(context, state, { type: 'EngageEnemy', enemyId: ghoul, investigatorId: alice }),
    ).toEqual(rejection);
  });

  it('rejects engaging a massive enemy, which already counts as engaged with everyone at its location', () => {
    const { context, state } = aliceInHall
      .withCard(ghoul, massiveGhoulCard, atLocation(hall))
      .start();

    expect(
      rejectionFrom(context, state, { type: 'EngageEnemy', enemyId: ghoul, investigatorId: alice }),
    ).toEqual({ code: 'massiveNotEngageable', cardId: ghoul });
  });

  it('disengages an enemy, leaving it at the investigator`s location', () => {
    const { context, state } = aliceInHall.withCard(ghoul, ghoulCard, engagedWith(alice)).start();

    const after = stateAfter(context, state, { type: 'DisengageEnemy', enemyId: ghoul });

    expect(zoneOf(after, ghoul)).toEqual(atLocation(hall));
  });

  it.each([
    {
      name: 'exhausts and disengages an enemy engaged with alice',
      zone: engagedWith(alice),
      after: atLocation(hall),
    },
    {
      name: 'only exhausts an enemy engaged with bob',
      zone: engagedWith(bob),
      after: engagedWith(bob),
    },
  ])('evading by a card effect $name', ({ zone, after: zoneAfter }) => {
    const { context, state } = aliceAndBobAt(hall, { alice: 0, bob: 0 })
      .withCard(ghoul, ghoulCard, zone)
      .start();

    const after = stateAfter(context, state, {
      type: 'EvadeEnemy',
      enemyId: ghoul,
      investigatorId: alice,
    });

    expect(after.cards[ghoul]).toMatchObject({ exhausted: true, zone: zoneAfter });
  });

  it('rejects disengaging an unengaged enemy', () => {
    const { context, state } = aliceInHall
      .withCard(ghoul, aloofGhoulCard, atLocation(hall))
      .start();

    expect(rejectionFrom(context, state, { type: 'DisengageEnemy', enemyId: ghoul })).toEqual({
      code: 'notEngaged',
      cardId: ghoul,
    });
  });
});

// Moves by card effects (and by hand on the map): the hall, cellar and attic lie in a line, and
// the hall and attic are not connected.
describe('MoveEnemy', () => {
  const moveGhoulTo = (to: InstanceId) => ({ type: 'MoveEnemy', enemyId: ghoul, to }) as const;

  it('moves an enemy to a location it has no connection to, without revealing it', () => {
    const { context, state } = aliceInHall
      .withCard(ghoul, aloofGhoulCard, atLocation(hall))
      .start();

    const after = stateAfter(context, state, moveGhoulTo(attic));

    expect(zoneOf(after, ghoul)).toEqual(atLocation(attic));
    expect(after.cards[attic]?.faceUp).toBe(false);
  });

  it('disengages an engaged enemy and moves it by a forced instruction', () => {
    const { context, state } = aliceInHall.withCard(ghoul, ghoulCard, engagedWith(alice)).start();

    const after = stateAfter(context, state, { ...moveGhoulTo(cellar), forced: true });

    expect(zoneOf(after, ghoul)).toEqual(atLocation(cellar));
  });

  it.each([
    { card: ghoulCard, name: 'engages a ready enemy', zone: engagedWith(alice) },
    { card: aloofGhoulCard, name: 'leaves an aloof enemy unengaged', zone: atLocation(hall) },
  ])('$name at the investigator`s location', ({ card, zone }) => {
    const { context, state } = aliceInHall.withCard(ghoul, card, atLocation(cellar)).start();

    const after = stateAfter(context, state, moveGhoulTo(hall));

    expect(zoneOf(after, ghoul)).toEqual(zone);
  });

  it.each([
    { name: 'an unengaged enemy', zone: atLocation(cellar), to: cellar, forced: false },
    { name: 'an enemy engaged there', zone: engagedWith(alice), to: hall, forced: false },
    {
      name: 'an enemy engaged there, by a forced instruction',
      zone: engagedWith(alice),
      to: hall,
      forced: true,
    },
  ])('leaves $name where it is when moved to its own location', ({ zone, to, forced }) => {
    const { context, state } = aliceInHall.withCard(ghoul, ghoulCard, zone).start();

    const after = stateAfter(context, state, { ...moveGhoulTo(to), forced });

    expect(zoneOf(after, ghoul)).toEqual(zone);
  });

  it('asks the players whom it engages when two investigators are there', () => {
    const { context, state } = aliceAndBobAt(hall, { alice: 0, bob: 0 })
      .withCard(ghoul, ghoulCard, atLocation(cellar))
      .start();

    const after = stateAfter(context, state, moveGhoulTo(hall));

    expect(zoneOf(after, ghoul)).toEqual(atLocation(hall));
    expect(after.pending.map((decision) => decision.options.map((option) => option.id))).toEqual([
      [alice, bob],
    ]);
  });

  it('leaves an exhausted enemy unengaged at the investigator`s location', () => {
    const { context, state } = aliceInHall.withCard(ghoul, ghoulCard, atLocation(cellar)).start();
    const exhausted = stateAfter(context, state, { type: 'ExhaustCard', cardId: ghoul });

    const after = stateAfter(context, exhausted, moveGhoulTo(hall));

    expect(zoneOf(after, ghoul)).toEqual(atLocation(hall));
  });

  it.each([
    {
      name: 'an engaged enemy, which moves only with its investigator',
      zone: engagedWith(alice),
      to: cellar,
      rejection: { code: 'enemyEngaged', cardId: ghoul, investigatorId: alice },
    },
    {
      name: 'an enemy that is not in play',
      zone: setAside,
      to: cellar,
      rejection: { code: 'enemyNotInPlay', cardId: ghoul },
    },
  ])('rejects moving $name', ({ zone, to, rejection }) => {
    const { context, state } = aliceInHall.withCard(ghoul, ghoulCard, zone).start();

    expect(rejectionFrom(context, state, moveGhoulTo(to))).toEqual(rejection);
  });

  it('rejects moving an enemy onto a card that is not a location', () => {
    const relic = instanceId('relic');
    const { context, state } = aliceInHall
      .withCard(ghoul, ghoulCard, atLocation(cellar))
      .withCard(relic, relicCard, atLocation(hall))
      .start();

    expect(rejectionFrom(context, state, moveGhoulTo(relic))).toEqual({
      code: 'notALocation',
      cardId: relic,
    });
  });
});

describe('MoveEnemy toward a location', () => {
  const moveGhoulToward = (toward: InstanceId) =>
    ({ type: 'MoveEnemy', enemyId: ghoul, toward }) as const;

  it('moves an enemy in the attic one location towards the hall, into the cellar', () => {
    const { context, state } = aliceInHall.withCard(ghoul, ghoulCard, atLocation(attic)).start();

    const after = stateAfter(context, state, moveGhoulToward(hall));

    expect(zoneOf(after, ghoul)).toEqual(atLocation(cellar));
  });

  it('engages alice when the enemy arrives at her location', () => {
    const { context, state } = aliceInHall.withCard(ghoul, ghoulCard, atLocation(cellar)).start();

    const after = stateAfter(context, state, moveGhoulToward(hall));

    expect(zoneOf(after, ghoul)).toEqual(engagedWith(alice));
  });

  it('moves an exhausted enemy too', () => {
    const { context, state } = aliceInHall.withCard(ghoul, ghoulCard, atLocation(attic)).start();
    const exhausted = stateAfter(context, state, { type: 'ExhaustCard', cardId: ghoul });

    const after = stateAfter(context, exhausted, moveGhoulToward(hall));

    expect(zoneOf(after, ghoul)).toEqual(atLocation(cellar));
  });

  it.each([
    { name: 'it is already there', toward: cellar },
    { name: 'there is no path there', toward: instanceId('shed') },
    { name: 'the target is set aside, not in play', toward: instanceId('set_aside_parlor') },
  ])('leaves the enemy in the cellar when $name', ({ toward }) => {
    const { context, state } = aliceInHall
      .withLocation(instanceId('shed'), blankLocation('shed'))
      .withCard(instanceId('set_aside_parlor'), blankLocation('parlor'), setAside)
      .withCard(ghoul, ghoulCard, atLocation(cellar))
      .start();

    const after = stateAfter(context, state, moveGhoulToward(toward));

    expect(zoneOf(after, ghoul)).toEqual(atLocation(cellar));
  });

  it('lets the lead investigator pick between two equally short ways', () => {
    const garden = instanceId('garden');
    const { context, state } = aliceInHall
      .withLocation(garden, blankLocation('garden'))
      .withConnection(hall, garden)
      .withConnection(garden, attic)
      .withCard(ghoul, aloofGhoulCard, atLocation(hall))
      .start();
    const asked = stateAfter(context, state, moveGhoulToward(attic));

    const after = stateAfter(context, asked, answer(`move:${ghoul}`, garden));

    expect(asked.pending).toMatchObject([
      {
        kind: 'chooseLocation',
        subject: ghoul,
        prompt: 'decision.chooseEnemyDestination',
        options: [{ id: cellar }, { id: garden }],
      },
    ]);
    expect(zoneOf(after, ghoul)).toEqual(atLocation(garden));
  });

  it('rejects a chosen step that is not the first of its shortest ways', () => {
    const { context, state } = aliceInHall.withCard(ghoul, ghoulCard, atLocation(attic)).start();

    expect(rejectionFrom(context, state, { ...moveGhoulToward(hall), to: hall })).toEqual({
      code: 'enemyCannotMove',
      cardId: ghoul,
      to: hall,
    });
  });

  it('rejects moving an engaged enemy, which moves only with its investigator', () => {
    const { context, state } = aliceInHall.withCard(ghoul, ghoulCard, engagedWith(alice)).start();

    expect(rejectionFrom(context, state, moveGhoulToward(attic))).toEqual({
      code: 'enemyEngaged',
      cardId: ghoul,
      investigatorId: alice,
    });
  });

  it('disengages an enemy engaged with alice in the hall and moves it into the cellar when the move is forced', () => {
    const { context, state } = aliceInHall.withCard(ghoul, ghoulCard, engagedWith(alice)).start();

    const after = stateAfter(context, state, { ...moveGhoulToward(attic), forced: true });

    expect(zoneOf(after, ghoul)).toEqual(atLocation(cellar));
  });

  it('leaves an enemy engaged with alice as it is when forced towards her own location', () => {
    const { context, state } = aliceInHall.withCard(ghoul, ghoulCard, engagedWith(alice)).start();

    const after = stateAfter(context, state, { ...moveGhoulToward(hall), forced: true });

    expect(zoneOf(after, ghoul)).toEqual(engagedWith(alice));
    expect(after.pending).toEqual([]);
  });

  describe('when the enemy attacks if it engages (Aerial Pursuit)', () => {
    const attackingMove = { ...moveGhoulToward(hall), attacksIfItEngages: true } as const;

    it('engages alice in the hall and attacks her', () => {
      const { context, state } = aliceInHall.withCard(ghoul, ghoulCard, atLocation(cellar)).start();

      const after = stateAfter(context, state, attackingMove);

      expect(zoneOf(after, ghoul)).toEqual(engagedWith(alice));
      expect(after.pending).toMatchObject([
        {
          id: `cardAttack:${ghoul}:${alice}`,
          decider: { kind: 'investigator', investigatorId: alice },
        },
      ]);
    });

    it('attacks whichever of alice and bob the players pick for it to engage', () => {
      const { context, state } = aliceAndBobAt(hall, { alice: 0, bob: 0 })
        .withCard(ghoul, ghoulCard, atLocation(cellar))
        .start();
      const asked = stateAfter(context, state, attackingMove);

      const after = stateAfter(context, asked, answer(`engage:${ghoul}`, bob));

      expect(zoneOf(after, ghoul)).toEqual(engagedWith(bob));
      expect(after.pending).toMatchObject([{ id: `cardAttack:${ghoul}:${bob}` }]);
    });

    it('attacks nobody when it arrives exhausted and engages nobody', () => {
      const { context, state } = aliceInHall.withCard(ghoul, ghoulCard, atLocation(cellar)).start();
      const exhausted = stateAfter(context, state, { type: 'ExhaustCard', cardId: ghoul });

      const after = stateAfter(context, exhausted, attackingMove);

      expect(zoneOf(after, ghoul)).toEqual(atLocation(hall));
      expect(after.pending).toEqual([]);
    });
  });
  describe('when the enemy attacks only if it engages alice (Hunted Down)', () => {
    const attackingAliceOnly = { ...moveGhoulToward(hall), attacksIfItEngages: alice } as const;

    it('engages alice in the hall and attacks her', () => {
      const { context, state } = aliceInHall.withCard(ghoul, ghoulCard, atLocation(cellar)).start();

      const after = stateAfter(context, state, attackingAliceOnly);

      expect(after.pending).toMatchObject([{ id: `cardAttack:${ghoul}:${alice}` }]);
    });

    it.each([
      { picked: alice, attacks: [{ id: `cardAttack:${ghoul}:${alice}` }] },
      { picked: bob, attacks: [] },
    ])(
      'attacks $attacks.length time(s) once the players pick $picked for it to engage',
      ({ picked, attacks }) => {
        const { context, state } = aliceAndBobAt(hall, { alice: 0, bob: 0 })
          .withCard(ghoul, ghoulCard, atLocation(cellar))
          .start();
        const asked = stateAfter(context, state, attackingAliceOnly);

        const after = stateAfter(context, asked, answer(`engage:${ghoul}`, picked));

        expect(zoneOf(after, ghoul)).toEqual(engagedWith(picked));
        expect(after.pending).toMatchObject(attacks);
        expect(after.pending).toHaveLength(attacks.length);
      },
    );
  });
});

// Ethereal Slip: "swap places with that enemy". The hall, cellar and attic lie in a line.
describe('SwapPlaces', () => {
  const swapAliceWithGhoul = { type: 'SwapPlaces', investigatorId: alice, enemyId: ghoul } as const;

  it('moves alice to the ghoul in the attic and the ghoul to the hall, neither engaging the other', () => {
    const { context, state } = aliceInHall.withCard(ghoul, ghoulCard, atLocation(attic)).start();

    const after = stateAfter(context, state, swapAliceWithGhoul);

    expect(requireInvestigator(after, alice).locationId).toBe(attic);
    expect(zoneOf(after, ghoul)).toEqual(atLocation(hall));
  });

  it('lets the ghoul engage bob, who stays behind in the hall', () => {
    const { context, state } = aliceAndBobAt(hall, { alice: 0, bob: 0 })
      .withCard(ghoul, ghoulCard, atLocation(attic))
      .start();

    const after = stateAfter(context, state, swapAliceWithGhoul);

    expect(zoneOf(after, ghoul)).toEqual(engagedWith(bob));
  });

  it('takes the rat engaged with alice along and disengages the ghoul from bob in the cellar', () => {
    const rat = instanceId('rat');
    const { context, state } = hallCellarAttic
      .withInvestigator(alice, { locationId: hall })
      .withInvestigator(bob, { locationId: cellar })
      .withCard(rat, blankEnemy('rat'), engagedWith(alice))
      .withCard(ghoul, ghoulCard, engagedWith(bob))
      .start();

    const after = stateAfter(context, state, swapAliceWithGhoul);

    expect(requireInvestigator(after, alice).locationId).toBe(cellar);
    expect(zoneOf(after, rat)).toEqual(engagedWith(alice));
    expect(zoneOf(after, ghoul)).toEqual(atLocation(hall));
  });

  it('engages alice with a ready rat waiting where the ghoul was', () => {
    const rat = instanceId('rat');
    const { context, state } = aliceInHall
      .withCard(ghoul, ghoulCard, atLocation(attic))
      .withCard(rat, blankEnemy('rat'), atLocation(attic))
      .start();

    const after = stateAfter(context, state, swapAliceWithGhoul);

    expect(zoneOf(after, rat)).toEqual(engagedWith(alice));
  });

  it('lets alice take 1 horror from the attic, which she enters by the swap', () => {
    const horrorAttic = blankLocation('horror_attic', {
      abilities: [afterEntering(direct(takeHorror(1)))],
    });
    const { context, state } = newGame()
      .withLocation(hall, hallCard, { revealed: true })
      .withLocation(attic, horrorAttic, { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withCard(ghoul, ghoulCard, atLocation(attic))
      .start();

    const after = stateAfter(context, state, swapAliceWithGhoul);

    expect(tokensOf(after, alice).horror).toBe(1);
  });

  it('rejects the swap when a card keeps the ghoul out of the hall, as Barricade does', () => {
    const barricadedHall = blankLocation('barricaded_hall', {
      restrictions: [{ cannot: 'enemiesMoveInto', of: 'self' }],
    });
    const { context, state } = newGame()
      .withLocation(hall, barricadedHall, { revealed: true })
      .withLocation(attic, atticCard, { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withCard(ghoul, ghoulCard, atLocation(attic))
      .start();

    expect(rejectionFrom(context, state, swapAliceWithGhoul)).toEqual({
      code: 'enemyCannotMove',
      cardId: ghoul,
      to: hall,
    });
  });

  it('rejects a swap with a ghoul in the encounter discard pile', () => {
    const { context, state } = aliceInHall.withCard(ghoul, ghoulCard, encounterDiscard).start();

    expect(rejectionFrom(context, state, swapAliceWithGhoul)).toEqual({
      code: 'enemyNotInPlay',
      cardId: ghoul,
    });
  });

  it('changes nothing when alice and the ghoul share the hall', () => {
    const { context, state } = aliceInHall.withCard(ghoul, ghoulCard, engagedWith(alice)).start();

    const after = stateAfter(context, state, swapAliceWithGhoul);

    expect(after).toEqual(state);
  });
});

describe('damage and defeat', () => {
  it('puts damage on an enemy without defeating it below its health', () => {
    const { context, state } = aliceInHall.withCard(ghoul, ghoulCard, engagedWith(alice)).start();

    const after = stateAfter(context, state, dealDamageTo(ghoul, 1));

    expect(after.cards[ghoul]?.tokens).toEqual({ damage: 1 });
    expect(zoneOf(after, ghoul)).toEqual(engagedWith(alice));
  });

  it('defeats an enemy whose damage reaches its health, scaled by the starting player count', () => {
    const { context, state } = hallCellarAttic
      .withInvestigator(alice, { locationId: hall })
      .withInvestigator(bob, { locationId: attic })
      .withCard(ghoul, ghoulCard, engagedWith(alice))
      .start();
    const threeOfFourDamage = stateAfter(context, state, dealDamageTo(ghoul, 3));

    const fourthDamage = execute(context, threeOfFourDamage, dealDamageTo(ghoul, 1));

    expect(zoneOf(threeOfFourDamage, ghoul)).toEqual(engagedWith(alice));
    expect(fourthDamage.events.map((e) => e.type)).toEqual(['TokensChanged', 'EnemyDefeated']);
    expect(zoneOf(fourthDamage.state, ghoul)).toEqual(encounterDiscard);
    expect(fourthDamage.state.cards[ghoul]?.tokens).toEqual({});
  });

  it.each([
    { what: 'victory 1', card: victoryGhoulCard },
    { what: 'victory 0, like a Suspect', card: blankEnemy('suspect', { victory: 0 }) },
    { what: 'vengeance 1 and no victory', card: blankEnemy('pit_viper', { vengeance: 1 }) },
    {
      what: 'vengeance 0, like Vengeful Serpent',
      card: blankEnemy('vengeful_serpent', { vengeance: 0 }),
    },
  ])('sends a defeated enemy with $what to the victory display', ({ card }) => {
    const { context, state } = aliceInHall.withCard(ghoul, card, engagedWith(alice)).start();

    const after = stateAfter(context, state, { type: 'DefeatEnemy', enemyId: ghoul });

    expect(zoneOf(after, ghoul)).toEqual({ kind: 'victoryDisplay' });
    expect(checkInvariants(after)).toEqual([]);
  });

  it('puts a defeated enemy on top of the encounter discard and readies it', () => {
    const old = instanceId('old_discard');
    const { context, state } = aliceInHall
      .withCard(old, relicCard, encounterDiscard)
      .withCard(ghoul, ghoulCard, engagedWith(alice))
      .start();
    const exhausted = stateAfter(context, state, { type: 'ExhaustCard', cardId: ghoul });

    const after = stateAfter(context, exhausted, { type: 'DefeatEnemy', enemyId: ghoul });

    expect(after.order[zoneKey(encounterDiscard)]).toEqual([ghoul, old]);
    expect(after.cards[ghoul]?.exhausted).toBe(false);
  });

  it('drops an open engagement question when the enemy leaves play', () => {
    const { context, state } = aliceAndBobAt(hall, { alice: 0, bob: 0 })
      .withCard(ghoul, ghoulCard, setAside)
      .start();
    const asked = stateAfter(context, state, { type: 'SpawnEnemy', enemyId: ghoul, at: hall });

    const after = apply(asked, {
      type: 'EnemyDefeated',
      enemyId: ghoul,
      to: { kind: 'encounterDiscard' },
      locationId: hall,
    });

    expect(asked.pending).toHaveLength(1);
    expect(after.pending).toEqual([]);
  });

  it.each([
    {
      name: 'damage that is not a positive integer',
      zone: engagedWith(alice),
      amount: 0,
      rejection: { code: 'invalidTokenDelta', delta: 0 },
    },
  ])('rejects $name', ({ zone, amount, rejection }) => {
    const { context, state } = aliceInHall.withCard(ghoul, ghoulCard, zone).start();

    expect(rejectionFrom(context, state, dealDamageTo(ghoul, amount))).toEqual(rejection);
  });

  it('deals no damage to an enemy set aside, as an effect does what it can', () => {
    const { context, state } = aliceInHall.withCard(ghoul, ghoulCard, setAside).start();

    expect(execute(context, state, dealDamageTo(ghoul, 1)).events).toEqual([]);
  });
});

describe('healing', () => {
  it.each<{ damage: number; heal: number | 'all'; left: object }>([
    { damage: 2, heal: 1, left: { damage: 1 } },
    { damage: 1, heal: 2, left: {} },
    { damage: 3, heal: 'all', left: {} },
  ])('heals $heal of $damage damage from an enemy', ({ damage, heal, left }) => {
    const { context, state } = aliceInHall
      .withCard(ghoul, ghoulCard, engagedWith(alice), { tokens: { damage } })
      .start();

    const after = stateAfter(context, state, healEnemy(ghoul, heal));

    expect(after.cards[ghoul]?.tokens).toEqual(left);
  });

  it('heals nothing from an undamaged enemy', () => {
    const { context, state } = aliceInHall.withCard(ghoul, ghoulCard, engagedWith(alice)).start();

    const { events } = execute(context, state, healEnemy(ghoul, 1));

    expect(events).toEqual([]);
  });

  it.each([
    {
      name: 'healing that is not a positive integer',
      zone: engagedWith(alice),
      amount: 0,
      rejection: { code: 'invalidTokenDelta', delta: 0 },
    },
  ])('rejects $name', ({ zone, amount, rejection }) => {
    const { context, state } = aliceInHall.withCard(ghoul, ghoulCard, zone).start();

    expect(rejectionFrom(context, state, healEnemy(ghoul, amount))).toEqual(rejection);
  });

  it('heals nothing on an enemy set aside, as an effect does what it can', () => {
    const { context, state } = aliceInHall.withCard(ghoul, ghoulCard, setAside).start();

    expect(execute(context, state, healEnemy(ghoul, 1)).events).toEqual([]);
  });
});

describe('exhaust and ready', () => {
  it('exhausts and readies an enemy', () => {
    const { context, state } = aliceInHall.withCard(ghoul, ghoulCard, engagedWith(alice)).start();

    const exhausted = stateAfter(context, state, { type: 'ExhaustCard', cardId: ghoul });
    const readied = stateAfter(context, exhausted, { type: 'ReadyCard', cardId: ghoul });

    expect(exhausted.cards[ghoul]?.exhausted).toBe(true);
    expect(readied.cards[ghoul]?.exhausted).toBe(false);
  });

  it('readies nothing on a ready enemy', () => {
    const { context, state } = aliceInHall.withCard(ghoul, ghoulCard, engagedWith(alice)).start();

    const { events } = execute(context, state, { type: 'ReadyCard', cardId: ghoul });

    expect(events).toEqual([]);
  });

  it('exhausts nothing on an exhausted enemy', () => {
    const { context, state } = aliceInHall.withCard(ghoul, ghoulCard, engagedWith(alice)).start();
    const exhausted = stateAfter(context, state, { type: 'ExhaustCard', cardId: ghoul });

    const { events } = execute(context, exhausted, { type: 'ExhaustCard', cardId: ghoul });

    expect(events).toEqual([]);
  });

  it('engages when a readied unengaged enemy shares a location with an investigator', () => {
    const { context, state } = aliceInHall.withCard(ghoul, ghoulCard, atLocation(attic)).start();
    const exhausted = stateAfter(context, state, { type: 'ExhaustCard', cardId: ghoul });
    const aliceInAttic = stateAfter(context, exhausted, {
      type: 'MoveInvestigator',
      investigatorId: alice,
      to: attic,
      ignoreConnections: true,
    });

    const readied = stateAfter(context, aliceInAttic, { type: 'ReadyCard', cardId: ghoul });

    expect(zoneOf(aliceInAttic, ghoul)).toEqual(atLocation(attic));
    expect(zoneOf(readied, ghoul)).toEqual(engagedWith(alice));
  });
});

describe('enemyAttackList', () => {
  const forAlice = instanceId('ghoul_for_alice');
  const forBob = instanceId('ghoul_for_bob');
  const tired = instanceId('tired_ghoul');

  it('lists ready engaged enemies per investigator in seat order, with their damage and horror', () => {
    const { context, state } = hallCellarAttic
      .withInvestigator(alice, { locationId: hall })
      .withInvestigator(bob, { locationId: cellar })
      .withCard(forBob, ghoulCard, engagedWith(bob))
      .withCard(forAlice, ghoulCard, engagedWith(alice))
      .withCard(tired, ghoulCard, engagedWith(alice))
      .start();
    const withTired = stateAfter(context, state, { type: 'ExhaustCard', cardId: tired });

    expect(enemyAttackList(context, withTired)).toEqual([
      { enemyId: forAlice, investigatorId: alice, damage: 1, horror: 2 },
      { enemyId: forBob, investigatorId: bob, damage: 1, horror: 2 },
    ]);
  });

  it('starts with the lead investigator, then follows the seats clockwise', () => {
    const carol = investigatorId('carol');
    const forCarol = instanceId('ghoul_for_carol');
    const { context, state } = hallCellarAttic
      .withInvestigator(bob, { seat: 1, locationId: hall })
      .withInvestigator(alice, { seat: 0, locationId: cellar })
      .withInvestigator(carol, { seat: 2, locationId: attic })
      .withCard(forAlice, ghoulCard, engagedWith(alice))
      .withCard(forBob, ghoulCard, engagedWith(bob))
      .withCard(forCarol, ghoulCard, engagedWith(carol))
      .start();

    expect(state.meta.leadInvestigator).toBe(bob);
    expect(enemyAttackList(context, state).map((attack) => attack.investigatorId)).toEqual([
      bob,
      carol,
      alice,
    ]);
  });

  it('includes a ready massive enemy for every investigator at its location', () => {
    const massive = instanceId('massive_ghoul');
    const { context, state } = aliceAndBobAt(hall, { alice: 0, bob: 0 })
      .withCard(massive, massiveGhoulCard, atLocation(hall))
      .withCard(instanceId('aloof_ghoul'), aloofGhoulCard, atLocation(hall))
      .start();

    expect(enemyAttackList(context, state)).toEqual([
      { enemyId: massive, investigatorId: alice, damage: 2, horror: 0 },
      { enemyId: massive, investigatorId: bob, damage: 2, horror: 0 },
    ]);
  });

  it('ignores defeated investigators and unengaged enemies', () => {
    const { context, state } = hallCellarAttic
      .withInvestigator(alice, { locationId: hall, status: 'defeated' })
      .withCard(ghoul, ghoulCard, engagedWith(alice))
      .withCard(instanceId('far'), ghoulCard, atLocation(attic))
      .start();

    expect(enemyAttackList(context, state)).toEqual([]);
  });
});

describe('SpawnEnemy with "Spawn - Any empty location"', () => {
  const emptySpawnAcolyteCard = blankEnemy('empty_spawn_acolyte', {
    keywords: [{ name: 'spawn', detail: 'Any empty location' }],
  });
  const acolyte = instanceId('acolyte');

  it('spawns at the only location without investigators and enemies', () => {
    const { context, state } = aliceInHall
      .withCard(ghoul, ghoulCard, atLocation(cellar))
      .withCard(acolyte, emptySpawnAcolyteCard, setAside)
      .start();

    const after = stateAfter(context, state, {
      type: 'SpawnEnemy',
      enemyId: acolyte,
      investigatorId: alice,
    });

    expect(zoneOf(after, acolyte)).toEqual(atLocation(attic));
  });

  it('counts a location with only a story asset as empty', () => {
    const relic = instanceId('relic');
    const { context, state } = aliceInHall
      .withCard(ghoul, ghoulCard, atLocation(cellar))
      .withCard(relic, relicCard, atLocation(attic))
      .withCard(acolyte, emptySpawnAcolyteCard, setAside)
      .start();

    const after = stateAfter(context, state, {
      type: 'SpawnEnemy',
      enemyId: acolyte,
      investigatorId: alice,
    });

    expect(zoneOf(after, acolyte)).toEqual(atLocation(attic));
  });

  it('asks the players when several locations are empty', () => {
    const { context, state } = aliceInHall
      .withCard(acolyte, emptySpawnAcolyteCard, setAside)
      .start();

    const after = stateAfter(context, state, {
      type: 'SpawnEnemy',
      enemyId: acolyte,
      investigatorId: alice,
    });

    expect(zoneOf(after, acolyte)).toEqual(setAside);
    expect(after.pending).toMatchObject([
      {
        kind: 'chooseLocation',
        subject: acolyte,
        options: [{ target: cellar }, { target: attic }],
      },
    ]);
  });

  it.each([
    {
      spawnedBy: 'bob drawing it',
      investigatorId: bob,
      decider: { kind: 'investigator', investigatorId: bob },
    },
    { spawnedBy: 'a card effect', investigatorId: undefined, decider: { kind: 'lead' } },
  ])('leaves the pick to $decider.kind after $spawnedBy', ({ investigatorId, decider }) => {
    const { context, state } = hallCellarAttic
      .withInvestigator(alice, { locationId: hall })
      .withInvestigator(bob, { locationId: hall })
      .withCard(acolyte, emptySpawnAcolyteCard, setAside)
      .start();

    const after = stateAfter(context, state, {
      type: 'SpawnEnemy',
      enemyId: acolyte,
      ...(investigatorId === undefined ? {} : { investigatorId }),
    });

    expect(state.meta.leadInvestigator).toBe(alice);
    expect(after.pending).toMatchObject([{ kind: 'chooseLocation', decider }]);
  });

  it('discards the enemy when no location is empty', () => {
    const { context, state } = aliceInHall
      .withCard(ghoul, ghoulCard, atLocation(cellar))
      .withCard(instanceId('second_ghoul'), ghoulCard, atLocation(attic))
      .withCard(acolyte, emptySpawnAcolyteCard, setAside)
      .start();

    const after = stateAfter(context, state, {
      type: 'SpawnEnemy',
      enemyId: acolyte,
      investigatorId: alice,
    });

    expect(zoneOf(after, acolyte)).toEqual(encounterDiscard);
    expect(after.pending).toEqual([]);
  });
});

describe('SpawnEnemy with "Spawn - Any empty location" while a card in play answers "when there are no empty locations in play"', () => {
  /** "Forced - When an enemy would spawn at an empty location and there are no empty locations in play": 1 doom on the hall. */
  const watchfulHallCard = blankLocation('watchful_hall', {
    abilities: [{ window: { on: 'noEmptyLocation' }, effects: [placeDoomOn(self(), 1)] }],
  });
  const closedAtticCard = blankLocation('closed_attic', {
    restrictions: [{ cannot: 'enemiesSpawn', of: 'self' }],
  });
  const emptySpawnAcolyteCard = blankEnemy('empty_spawn_acolyte', {
    keywords: [{ name: 'spawn', detail: 'Any empty location' }],
  });
  const emptyIfAbleRatCard = blankEnemy('empty_if_able_rat', {
    keywords: [{ name: 'spawn', detail: 'Any location (empty, if able)' }],
  });
  const acolyte = instanceId('acolyte');
  const rat = instanceId('rat');
  /** Alice in the hall, which counts the blocked spawns with doom, and `atticStats` the only other location. */
  const aliceInWatchfulHall = (atticStats: CardStats) =>
    newGame()
      .withLocation(hall, watchfulHallCard, { revealed: true })
      .withLocation(attic, atticStats, { revealed: true })
      .withInvestigator(alice, { locationId: hall });

  it('opens the window for the acolyte with a ghoul in the attic, right before the discard, and names alice who drew it', () => {
    const { context, state } = aliceInWatchfulHall(atticCard)
      .withCard(ghoul, ghoulCard, atLocation(attic))
      .withCard(acolyte, emptySpawnAcolyteCard, setAside)
      .start();

    const { events, state: after } = execute(context, state, {
      type: 'SpawnEnemy',
      enemyId: acolyte,
      investigatorId: alice,
    });

    expect(events.slice(0, 2)).toMatchObject([
      { type: 'EnemySpawnBlocked', enemyId: acolyte, investigatorId: alice },
      { type: 'CardMoved', cardId: acolyte, to: encounterDiscard },
    ]);
    expect(after.cards[hall]?.tokens.doom).toBe(1);
  });

  it('opens no window while the attic is empty but closed to spawns, and discards the acolyte', () => {
    const { context, state } = aliceInWatchfulHall(closedAtticCard)
      .withCard(acolyte, emptySpawnAcolyteCard, setAside)
      .start();

    const after = stateAfter(context, state, {
      type: 'SpawnEnemy',
      enemyId: acolyte,
      investigatorId: alice,
    });

    expect(zoneOf(after, acolyte)).toEqual(encounterDiscard);
    expect(after.cards[hall]?.tokens.doom).toBeUndefined();
  });

  it('opens no window for a rat with "Spawn - Any location (empty, if able)", which asks where it spawns', () => {
    const { context, state } = aliceInWatchfulHall(atticCard)
      .withCard(ghoul, ghoulCard, atLocation(attic))
      .withCard(rat, emptyIfAbleRatCard, setAside)
      .start();

    const after = stateAfter(context, state, {
      type: 'SpawnEnemy',
      enemyId: rat,
      investigatorId: alice,
    });

    expect(after.pending).toMatchObject([{ kind: 'chooseLocation', subject: rat }]);
    expect(after.cards[hall]?.tokens.doom).toBeUndefined();
  });
});

describe('SpawnEnemy with "Spawn - Engaged with prey" and prey "Most clues"', () => {
  const preySpawnHunterCard = blankEnemy('prey_spawn_hunter', {
    keywords: [
      { name: 'spawn', detail: 'Engaged with prey' },
      { name: 'prey', detail: 'Most clues' },
    ],
  });
  const hunter = instanceId('hunter');

  /** Alice in the hall and bob in the attic, with the given clues. */
  function aliceInHallBobInAttic(clues: { alice: number; bob: number }): GameBuilder {
    return hallCellarAttic
      .withInvestigator(alice, { locationId: hall, tokens: { clue: clues.alice } })
      .withInvestigator(bob, { locationId: attic, tokens: { clue: clues.bob } });
  }

  it('spawns engaged with the investigator its prey picks, wherever they are, not the drawer', () => {
    const { context, state } = aliceInHallBobInAttic({ alice: 1, bob: 3 })
      .withCard(hunter, preySpawnHunterCard, setAside)
      .start();

    const after = stateAfter(context, state, {
      type: 'SpawnEnemy',
      enemyId: hunter,
      investigatorId: alice,
    });

    expect(zoneOf(after, hunter)).toEqual(engagedWith(bob));
    expect(checkInvariants(after)).toEqual([]);
  });

  it('asks the lead investigator on a tie, and the answer spawns it engaged with the chosen one', () => {
    const { context, state } = aliceInHallBobInAttic({ alice: 2, bob: 2 })
      .withCard(hunter, preySpawnHunterCard, setAside)
      .start();
    const asked = stateAfter(context, state, {
      type: 'SpawnEnemy',
      enemyId: hunter,
      investigatorId: alice,
    });

    const after = stateAfter(context, asked, answer('spawn:hunter', bob));

    expect(asked.pending).toMatchObject([
      {
        kind: 'chooseInvestigator',
        subject: hunter,
        decider: { kind: 'lead' },
        options: [{ target: alice }, { target: bob }],
      },
    ]);
    expect(zoneOf(asked, hunter)).toEqual(setAside);
    expect(zoneOf(after, hunter)).toEqual(engagedWith(bob));
  });

  it('spawns an exhausted hunter exhausted and unengaged at the chosen investigator’s location on a tie', () => {
    const { context, state } = aliceInHallBobInAttic({ alice: 2, bob: 2 })
      .withCard(hunter, preySpawnHunterCard, setAside)
      .start();

    const after = stateAfter(
      context,
      state,
      { type: 'SpawnEnemy', enemyId: hunter, exhausted: true },
      answer('spawn:hunter', bob),
    );

    expect(zoneOf(after, hunter)).toEqual(atLocation(attic));
    expect(after.cards[hunter]?.exhausted).toBe(true);
  });
});

describe('SpawnEnemy at the location with the most or fewest breaches', () => {
  const lodge = instanceId('lodge');
  const spawner = instanceId('spawner');
  const lodgeUnlessBreaches =
    'Most breaches (or Lodge if there are no locations in play with breaches on them)';
  /** Alice draws in the hall; the lodge is in play too, each with the breaches given. */
  const withBreaches = (
    detail: string,
    breaches: { hall: number; cellar: number; attic: number },
  ) =>
    newGame()
      .withLocation(hall, hallCard, { breaches: breaches.hall })
      .withLocation(cellar, cellarCard, { breaches: breaches.cellar })
      .withLocation(attic, blankLocation('attic'), { breaches: breaches.attic })
      .withLocation(lodge, blankLocation('lodge'))
      .withInvestigator(alice, { locationId: hall })
      .withCard(spawner, blankEnemy('spawner', { keywords: [{ name: 'spawn', detail }] }), setAside)
      .start();

  it.each([
    { spawn: 'Most breaches', breaches: { hall: 0, cellar: 1, attic: 2 }, spawnsIn: attic },
    { spawn: 'Fewest breaches', breaches: { hall: 1, cellar: 2, attic: 2 }, spawnsIn: lodge },
    { spawn: lodgeUnlessBreaches, breaches: { hall: 0, cellar: 1, attic: 0 }, spawnsIn: cellar },
    { spawn: lodgeUnlessBreaches, breaches: { hall: 0, cellar: 0, attic: 0 }, spawnsIn: lodge },
  ])(
    'spawns "$spawn" in the $spawnsIn with $breaches.hall, $breaches.cellar and $breaches.attic breaches on the hall, cellar and attic and none on the lodge',
    ({ spawn, breaches, spawnsIn }) => {
      const { context, state } = withBreaches(spawn, breaches);

      const after = stateAfter(context, state, {
        type: 'SpawnEnemy',
        enemyId: spawner,
        investigatorId: alice,
      });

      expect(zoneOf(after, spawner)).toEqual(atLocation(spawnsIn));
    },
  );
});

describe('SpawnEnemy with a filtered spawn instruction', () => {
  const library = instanceId('library');
  const den = instanceId('den');
  const spawner = instanceId('spawner');
  /** An enemy whose spawn instruction is `detail`. */
  const spawnerCard = (detail: string) =>
    blankEnemy('spawner', { keywords: [{ name: 'spawn', detail }] });
  /**
   * Alice draws in the hall; hall - cellar - attic in a line. The cellar has 1 clue, the attic
   * is a Woods location with 2; the library is set aside.
   */
  const hallToWoodsAttic = newGame()
    .withLocation(hall, hallCard)
    .withLocation(cellar, cellarCard, { clues: 1 })
    .withLocation(attic, blankLocation('attic', { traits: [trait('Woods')] }), { clues: 2 })
    .withConnection(hall, cellar)
    .withConnection(cellar, attic)
    .withCard(library, blankLocation('library'), setAside)
    .withInvestigator(alice, { locationId: hall });
  const aliceSpawns = { type: 'SpawnEnemy', enemyId: spawner, investigatorId: alice } as const;

  it.each([
    { spawn: 'Farthest empty location', spawnsIn: attic },
    { spawn: 'Nearest empty location', spawnsIn: cellar },
    { spawn: 'Location farthest from you', spawnsIn: attic },
    { spawn: 'Any location connected to yours', spawnsIn: cellar },
    { spawn: 'Location with the most clues', spawnsIn: attic },
    { spawn: 'Nearest location with at least 1 clue', spawnsIn: cellar },
    { spawn: 'Nearest location with at least 2 clues', spawnsIn: attic },
    { spawn: 'Any Woods location', spawnsIn: attic },
    { spawn: 'Farthest [[Woods]] or [[Swamp]] location', spawnsIn: attic },
    { spawn: 'Attic or Cellar (whichever is nearest to you)', spawnsIn: cellar },
    { spawn: 'Attic or Library (whichever is nearest to you)', spawnsIn: attic },
    { spawn: 'Cellar. Otherwise, Attic', spawnsIn: cellar },
    { spawn: 'Library. Otherwise, Attic', spawnsIn: attic },
  ])('spawns "$spawn" in the $spawnsIn', ({ spawn, spawnsIn }) => {
    const { context, state } = hallToWoodsAttic
      .withCard(spawner, spawnerCard(spawn), setAside)
      .start();

    const after = stateAfter(context, state, aliceSpawns);

    expect(zoneOf(after, spawner)).toEqual(atLocation(spawnsIn));
  });

  describe('on a road that runs left (the rear) to right (the front)', () => {
    const road = mapId('road');
    const forkAbove = instanceId('fork_above');
    const forkBelow = instanceId('fork_below');
    const middleRoad = instanceId('middle_road');
    const frontRoad = instanceId('front_road');
    /** The road's `rear` locations in its leftmost column, then the middle and the front, with alice at the front. */
    const roadWithRear = (rear: readonly InstanceId[]) =>
      [
        ...rear.map((id, index) => ({ id, at: { column: 0, row: index * 3 } })),
        { id: middleRoad, at: { column: 3, row: 0 } },
        { id: frontRoad, at: { column: 6, row: 0 } },
      ]
        .reduce(
          (game, { id, at }) =>
            game.withLocation(id, blankLocation(id), { revealed: true, map: road, at }),
          newGame().withMap(road, { name: 'Road' }),
        )
        .withInvestigator(alice, { locationId: frontRoad })
        .withCard(spawner, spawnerCard('Rearmost location.'), setAside);

    it('spawns "Rearmost location" in the one location of the leftmost column', () => {
      const { context, state } = roadWithRear([forkAbove]).start();

      const after = stateAfter(context, state, aliceSpawns);

      expect(zoneOf(after, spawner)).toEqual(atLocation(forkAbove));
    });

    it('asks alice, who spawns it, between the two locations of the leftmost column', () => {
      const { context, state } = roadWithRear([forkAbove, forkBelow]).start();

      const after = stateAfter(context, state, aliceSpawns);

      expect(after.pending).toMatchObject([
        {
          decider: { kind: 'investigator', investigatorId: alice },
          options: [{ target: forkAbove }, { target: forkBelow }],
        },
      ]);
    });
  });

  it('spawns "Any empty Woods location" in the Woods location without an enemy', () => {
    const woods = { traits: [trait('Woods')] };
    const ghoulWoods = instanceId('ghoul_woods');
    const emptyWoods = instanceId('empty_woods');
    const { context, state } = newGame()
      .withLocation(hall, hallCard)
      .withLocation(ghoulWoods, blankLocation('ghoul_woods', woods))
      .withLocation(emptyWoods, blankLocation('empty_woods', woods))
      .withCard(instanceId('ghoul'), blankEnemy('ghoul'), atLocation(ghoulWoods))
      .withInvestigator(alice, { locationId: hall })
      .withCard(spawner, spawnerCard('Any empty Woods location'), setAside)
      .start();

    const after = stateAfter(context, state, aliceSpawns);

    expect(zoneOf(after, spawner)).toEqual(atLocation(emptyWoods));
  });

  it('spawns "Location with the most Cultist enemies" in the attic with 2 Cultists, one engaged with bob, not in the cellar with 1 and 2 rats', () => {
    const cultist = blankEnemy('cultist', { traits: [trait('Cultist')] });
    const rat = blankEnemy('rat');
    const { context, state } = hallToWoodsAttic
      .withInvestigator(bob, { locationId: attic })
      .withCard(instanceId('engaged_cultist'), cultist, engagedWith(bob))
      .withCard(instanceId('attic_cultist'), cultist, atLocation(attic))
      .withCard(instanceId('cellar_cultist'), cultist, atLocation(cellar))
      .withCard(instanceId('rat'), rat, atLocation(cellar))
      .withCard(instanceId('other_rat'), rat, atLocation(cellar))
      .withCard(spawner, spawnerCard('Location with the most [[Cultist]] enemies'), setAside)
      .start();

    const after = stateAfter(context, state, aliceSpawns);

    expect(zoneOf(after, spawner)).toEqual(engagedWith(bob));
  });

  it('asks alice among the hall, cellar and attic for "Location with the most Cultist enemies" when no Cultist is in play', () => {
    const { context, state } = hallToWoodsAttic
      .withCard(spawner, spawnerCard('Location with the most Cultist enemies'), setAside)
      .start();

    const after = stateAfter(context, state, aliceSpawns);

    expect(after.pending).toMatchObject([
      {
        decider: { kind: 'investigator', investigatorId: alice },
        options: [{ target: hall }, { target: cellar }, { target: attic }],
      },
    ]);
  });

  it('spawns "Location nearest to you" in your location, engaged with you', () => {
    const { context, state } = hallToWoodsAttic
      .withCard(spawner, spawnerCard('Location nearest to you'), setAside)
      .start();

    const after = stateAfter(context, state, aliceSpawns);

    expect(zoneOf(after, spawner)).toEqual(engagedWith(alice));
  });

  it.each([
    { spawn: 'Location farthest from you', spawnsIn: attic, why: 'the attic has a path' },
    { spawn: 'Farthest [[Swamp]] location', spawnsIn: den, why: 'no other Swamp is in play' },
    { spawn: 'Nearest [[Swamp]] location', spawnsIn: den, why: 'no other Swamp is in play' },
    {
      spawn: 'Nearest [[Swamp]] or [[Woods]] location',
      spawnsIn: attic,
      why: 'the attic has a path',
    },
  ])(
    'spawns "$spawn" in the $spawnsIn when the Swamp den has no path there: $why',
    ({ spawn, spawnsIn }) => {
      const { context, state } = hallToWoodsAttic
        .withLocation(den, blankLocation('den', { traits: [trait('Swamp')] }))
        .withCard(spawner, spawnerCard(spawn), setAside)
        .start();

      const after = stateAfter(context, state, aliceSpawns);

      expect(zoneOf(after, spawner)).toEqual(atLocation(spawnsIn));
    },
  );

  it('asks alice, in a hall without exits, between it and the den with no path there for "Location farthest from you"', () => {
    const { context, state } = newGame()
      .withLocation(hall, hallCard)
      .withLocation(den, blankLocation('den'))
      .withInvestigator(alice, { locationId: hall })
      .withCard(spawner, spawnerCard('Location farthest from you'), setAside)
      .start();

    const after = stateAfter(context, state, aliceSpawns);

    expect(after.pending).toMatchObject([
      {
        kind: 'chooseLocation',
        decider: { kind: 'investigator', investigatorId: alice },
        options: [{ target: hall }, { target: den }],
      },
    ]);
  });

  it('asks between the locations tied for the most clues', () => {
    const { context, state } = hallToWoodsAttic
      .withLocation(den, blankLocation('den'), { clues: 2 })
      .withCard(spawner, spawnerCard('Location with the most clues'), setAside)
      .start();

    const after = stateAfter(context, state, aliceSpawns);

    expect(after.pending).toMatchObject([
      { kind: 'chooseLocation', options: [{ target: attic }, { target: den }] },
    ]);
  });

  it('spawns "Any location (empty, if able)" in the only empty location', () => {
    const { context, state } = hallToWoodsAttic
      .withCard(ghoul, ghoulCard, atLocation(cellar))
      .withCard(spawner, spawnerCard('Any location (empty, if able)'), setAside)
      .start();

    const after = stateAfter(context, state, aliceSpawns);

    expect(zoneOf(after, spawner)).toEqual(atLocation(attic));
  });

  it('asks among every location for "Any location (empty, if able)" when none is empty', () => {
    const { context, state } = hallToWoodsAttic
      .withCard(ghoul, ghoulCard, atLocation(cellar))
      .withCard(instanceId('second_ghoul'), ghoulCard, atLocation(attic))
      .withCard(spawner, spawnerCard('Any location (empty, if able)'), setAside)
      .start();

    const after = stateAfter(context, state, aliceSpawns);

    expect(after.pending).toMatchObject([
      {
        kind: 'chooseLocation',
        options: [{ target: hall }, { target: cellar }, { target: attic }],
      },
    ]);
  });

  it.each([
    { ghoulAt: cellar, spawnsIn: attic },
    { ghoulAt: attic, spawnsIn: cellar },
  ])(
    'spawns "Any empty location ([[Woods]], if able)" in $spawnsIn while the ghoul stands in $ghoulAt',
    ({ ghoulAt, spawnsIn }) => {
      const { context, state } = hallToWoodsAttic
        .withCard(ghoul, ghoulCard, atLocation(ghoulAt))
        .withCard(spawner, spawnerCard('Any empty location ([[Woods]], if able)'), setAside)
        .start();

      const after = stateAfter(context, state, aliceSpawns);

      expect(zoneOf(after, spawner)).toEqual(atLocation(spawnsIn));
    },
  );

  it('discards "Any empty location ([[Woods]], if able)" when no location is empty', () => {
    const { context, state } = hallToWoodsAttic
      .withCard(ghoul, ghoulCard, atLocation(cellar))
      .withCard(instanceId('second_ghoul'), ghoulCard, atLocation(attic))
      .withCard(spawner, spawnerCard('Any empty location ([[Woods]], if able)'), setAside)
      .start();

    const after = stateAfter(context, state, aliceSpawns);

    expect(zoneOf(after, spawner)).toEqual({ kind: 'encounterDiscard' });
  });

  it('discards a "Farthest empty location" enemy when no location is empty', () => {
    const { context, state } = hallToWoodsAttic
      .withCard(ghoul, ghoulCard, atLocation(cellar))
      .withCard(instanceId('second_ghoul'), ghoulCard, atLocation(attic))
      .withCard(spawner, spawnerCard('Farthest empty location'), setAside)
      .start();

    const after = stateAfter(context, state, aliceSpawns);

    expect(zoneOf(after, spawner)).toEqual(encounterDiscard);
  });

  it('lets the players choose among all locations when nobody spawns a "connected to yours" enemy', () => {
    const { context, state } = hallToWoodsAttic
      .withCard(spawner, spawnerCard('Any location connected to yours'), setAside)
      .start();

    const after = stateAfter(context, state, { type: 'SpawnEnemy', enemyId: spawner });

    expect(after.pending).toMatchObject([
      {
        kind: 'chooseLocation',
        options: [{ target: hall }, { target: cellar }, { target: attic }],
      },
    ]);
  });

  it('lets the players choose among the empty locations when nobody spawns a "Farthest" enemy', () => {
    const { context, state } = hallToWoodsAttic
      .withCard(spawner, spawnerCard('Farthest empty location'), setAside)
      .start();

    const after = stateAfter(context, state, { type: 'SpawnEnemy', enemyId: spawner });

    expect(after.pending).toMatchObject([
      { kind: 'chooseLocation', options: [{ target: cellar }, { target: attic }] },
    ]);
  });
});

describe('SpawnEnemy with a location that takes the enemy instead', () => {
  /** Like Your House: "When the ghoul spawns: Spawn it here instead of at its normal location." */
  const houseCard = blankLocation('house', { spawnsHere: { code: cardCode('ghoul') } });
  const house = instanceId('house');
  /** Alice draws in the hall; the house is revealed unless `revealed` says otherwise. */
  const withHouse = (revealed: boolean) =>
    aliceInHall.withLocation(house, houseCard, { revealed }).withConnection(hall, house);

  it.each([
    {
      enemy: 'ghoul',
      card: ghoulCard,
      revealed: true,
      where: 'in the house',
      zone: atLocation(house),
    },
    {
      enemy: 'ghoul',
      card: ghoulCard,
      revealed: false,
      where: 'engaged with alice',
      zone: engagedWith(alice),
    },
    {
      enemy: 'victory_ghoul',
      card: victoryGhoulCard,
      revealed: true,
      where: 'engaged with alice',
      zone: engagedWith(alice),
    },
  ])(
    'spawns the $enemy alice draws $where while the house is revealed: $revealed',
    ({ card, revealed, zone }) => {
      const { context, state } = withHouse(revealed).withCard(ghoul, card, setAside).start();

      const after = stateAfter(context, state, {
        type: 'SpawnEnemy',
        enemyId: ghoul,
        investigatorId: alice,
      });

      expect(zoneOf(after, ghoul)).toEqual(zone);
    },
  );

  it('wins over a card effect that spawns the ghoul in the cellar', () => {
    const { context, state } = withHouse(true).withCard(ghoul, ghoulCard, setAside).start();

    const after = stateAfter(context, state, { type: 'SpawnEnemy', enemyId: ghoul, at: cellar });

    expect(zoneOf(after, ghoul)).toEqual(atLocation(house));
  });
});

describe('enemiesMatching with withoutToken', () => {
  it.each([
    { doom: 0, matched: ['ghoul'] },
    { doom: 1, matched: [] },
  ])('matches the ghoul with $doom doom for "no doom on it": $matched', ({ doom, matched }) => {
    const { context, state } = aliceInHall
      .withCard(ghoul, ghoulCard, atLocation(cellar), { tokens: { doom } })
      .start();

    const enemies = enemiesMatching(context, state, { withoutToken: 'doom' });

    expect(enemies.map((card) => card.id)).toEqual(matched);
  });
});

describe('enemiesMatching with keyword', () => {
  it('matches the aloof ghoul, not the plain one, for "each enemy with the aloof keyword"', () => {
    const aloofGhoul = instanceId('aloof_ghoul');
    const { context, state } = aliceInHall
      .withCard(ghoul, ghoulCard, atLocation(cellar))
      .withCard(aloofGhoul, aloofGhoulCard, atLocation(cellar))
      .start();

    const enemies = enemiesMatching(context, state, { keyword: 'aloof' });

    expect(enemies.map((card) => card.id)).toEqual([aloofGhoul]);
  });
});

describe('enemiesMatching with ready', () => {
  it.each([
    { exhausted: false, matched: ['ghoul'] },
    { exhausted: true, matched: [] },
  ])(
    'matches the ghoul for "each ready enemy" when exhausted is $exhausted: $matched',
    ({ exhausted, matched }) => {
      const { context, state: started } = aliceInHall
        .withCard(ghoul, ghoulCard, atLocation(cellar))
        .start();
      const state = exhausted
        ? stateAfter(context, started, { type: 'ExhaustCard', cardId: ghoul })
        : started;

      const enemies = enemiesMatching(context, state, { ready: true });

      expect(enemies.map((card) => card.id)).toEqual(matched);
    },
  );
});

describe('enemiesMatching with exhausted', () => {
  it.each([
    { exhausted: false, matched: [] },
    { exhausted: true, matched: ['ghoul'] },
  ])(
    'matches the ghoul for "an exhausted enemy" when exhausted is $exhausted: $matched',
    ({ exhausted, matched }) => {
      const { context, state: started } = aliceInHall
        .withCard(ghoul, ghoulCard, atLocation(cellar))
        .start();
      const state = exhausted
        ? stateAfter(context, started, { type: 'ExhaustCard', cardId: ghoul })
        : started;

      const enemies = enemiesMatching(context, state, { exhausted: true });

      expect(enemies.map((card) => card.id)).toEqual(matched);
    },
  );
});

describe('SpawnEnemy with a location enemies cannot spawn at', () => {
  /** Like the Lodge Gates: "Enemies cannot spawn at the Lodge Gates." */
  const gatesCard = blankLocation('gates', {
    restrictions: [{ cannot: 'enemiesSpawn', of: 'self' }],
  });
  const gates = instanceId('gates');
  /** The hall, the revealed gates and the attic, all without enemies; alice at `where`. */
  const aliceAt = (where: InstanceId) =>
    newGame()
      .withLocation(hall, hallCard)
      .withLocation(gates, gatesCard, { revealed: true })
      .withLocation(attic, atticCard)
      .withInvestigator(alice, { locationId: where });

  it('discards the ghoul alice draws at the gates, where it would spawn', () => {
    const { context, state } = aliceAt(gates).withCard(ghoul, ghoulCard, setAside).start();

    const after = stateAfter(context, state, {
      type: 'SpawnEnemy',
      enemyId: ghoul,
      investigatorId: alice,
    });

    expect(zoneOf(after, ghoul)).toEqual(encounterDiscard);
  });

  it('discards the ghoul a card effect spawns at the gates', () => {
    const { context, state } = aliceAt(gates).withCard(ghoul, ghoulCard, setAside).start();

    const after = stateAfter(context, state, { type: 'SpawnEnemy', enemyId: ghoul, at: gates });

    expect(zoneOf(after, ghoul)).toEqual(encounterDiscard);
  });

  it('spawns an acolyte with "Spawn - Any empty location" in the attic, passing over the empty gates', () => {
    const emptySpawnAcolyteCard = blankEnemy('empty_spawn_acolyte', {
      keywords: [{ name: 'spawn', detail: 'Any empty location' }],
    });
    const acolyte = instanceId('acolyte');
    const { context, state } = aliceAt(hall)
      .withCard(acolyte, emptySpawnAcolyteCard, setAside)
      .start();

    const after = stateAfter(context, state, {
      type: 'SpawnEnemy',
      enemyId: acolyte,
      investigatorId: alice,
    });

    expect(after.pending).toEqual([]);
    expect(zoneOf(after, acolyte)).toEqual(atLocation(attic));
  });

  it('spawns a hunter engaged with prey "Most clues" with bob in the hall, as alice with more clues stands at the gates', () => {
    const preySpawnHunterCard = blankEnemy('prey_spawn_hunter', {
      keywords: [
        { name: 'spawn', detail: 'Engaged with prey' },
        { name: 'prey', detail: 'Most clues' },
      ],
    });
    const hunter = instanceId('hunter');
    const { context, state } = newGame()
      .withLocation(hall, hallCard)
      .withLocation(gates, gatesCard, { revealed: true })
      .withInvestigator(alice, { locationId: gates, tokens: { clue: 3 } })
      .withInvestigator(bob, { locationId: hall, tokens: { clue: 1 } })
      .withCard(hunter, preySpawnHunterCard, setAside)
      .start();

    const after = stateAfter(context, state, {
      type: 'SpawnEnemy',
      enemyId: hunter,
      investigatorId: alice,
    });

    expect(zoneOf(after, hunter)).toEqual(engagedWith(bob));
  });

  it.each([
    { spawn: 'Nearest empty location', first: gates, second: attic },
    { spawn: 'Farthest empty location', first: attic, second: gates },
  ])(
    'spawns "$spawn" in the attic, passing over the gates, with alice in the hall, then the $first, then the $second',
    ({ spawn, first, second }) => {
      const { context, state } = aliceAt(hall)
        .withConnection(hall, first)
        .withConnection(first, second)
        .withCard(
          ghoul,
          blankEnemy('ghoul', { keywords: [{ name: 'spawn', detail: spawn }] }),
          setAside,
        )
        .start();

      const after = stateAfter(context, state, {
        type: 'SpawnEnemy',
        enemyId: ghoul,
        investigatorId: alice,
      });

      expect(zoneOf(after, ghoul)).toEqual(atLocation(attic));
    },
  );

  it('spawns a ghoul with "Spawn - Gates. Otherwise, Attic" in the attic', () => {
    const gatesSpawnGhoulCard = blankEnemy('gates_spawn_ghoul', {
      keywords: [{ name: 'spawn', detail: 'Gates. Otherwise, Attic' }],
    });
    const { context, state } = aliceAt(hall).withCard(ghoul, gatesSpawnGhoulCard, setAside).start();

    const after = stateAfter(context, state, {
      type: 'SpawnEnemy',
      enemyId: ghoul,
      investigatorId: alice,
    });

    expect(zoneOf(after, ghoul)).toEqual(atLocation(attic));
  });

  it('offers the hall and the attic, not the gates, for a spawn text the engine cannot read', () => {
    const { context, state } = aliceAt(hall)
      .withCard(ghoul, unreadableSpawnGhoulCard, setAside)
      .start();

    const after = stateAfter(context, state, {
      type: 'SpawnEnemy',
      enemyId: ghoul,
      investigatorId: alice,
    });

    expect(after.pending[0]?.options.map((option) => option.id)).toEqual([
      'hall',
      'attic',
      'byHand',
    ]);
  });

  it('spawns a ghoul alice draws in the hall as usual, engaged with her', () => {
    const { context, state } = aliceAt(hall).withCard(ghoul, ghoulCard, setAside).start();

    const after = stateAfter(context, state, {
      type: 'SpawnEnemy',
      enemyId: ghoul,
      investigatorId: alice,
    });

    expect(zoneOf(after, ghoul)).toEqual(engagedWith(alice));
  });
});

describe('SpawnEnemy with "Put a random set-aside location into play and spawn Eater there"', () => {
  const eater = instanceId('eater');
  const chasm = instanceId('chasm');
  const lake = instanceId('lake');
  /** Like Eater of the Depths (The Depths of Yoth). */
  const eaterCard = blankEnemy('eater', {
    keywords: [
      { name: 'spawn', detail: 'Put a random set-aside location into play and spawn Eater there' },
      { name: 'massive' },
    ],
  });
  const chasmCard = blankLocation('chasm');
  const lakeCard = blankLocation('lake');
  const exploration = scenarioDeck(explorationDeck);
  const aliceDrawsTheEater: Command = {
    type: 'SpawnEnemy',
    enemyId: eater,
    investigatorId: alice,
  };

  it('puts the chasm, the only set-aside location, into play unrevealed on the map and the eater there', () => {
    const { context, state } = aliceInHall
      .withCard(eater, eaterCard, encounterDiscard)
      .withCard(chasm, chasmCard, setAside)
      .withCard(instanceId('relic'), relicCard, setAside)
      .start();

    const after = stateAfter(context, state, aliceDrawsTheEater);

    expect(after.cards[chasm]).toMatchObject({
      zone: { kind: 'location', mapId: mapId('main') },
      faceUp: false,
    });
    expect(zoneOf(after, eater)).toEqual(atLocation(chasm));
    expect(after.pending).toEqual([]);
    expect(checkInvariants(after)).toEqual([]);
  });

  it('puts a single-sided pit into play revealed with its 2 clues', () => {
    const pit = instanceId('pit');
    const pitCard = blankLocation('pit', { singleSided: true, clues: fixed(2) });
    const { context, state } = aliceInHall
      .withCard(eater, eaterCard, encounterDiscard)
      .withCard(pit, pitCard, setAside)
      .start();

    const after = stateAfter(context, state, aliceDrawsTheEater);

    expect(after.cards[pit]).toMatchObject({ faceUp: true, tokens: { clue: 2 } });
    expect(zoneOf(after, eater)).toEqual(atLocation(pit));
  });

  it.each<{ seed: number; arrives: InstanceId; staysAside: InstanceId }>([
    { seed: 1, arrives: chasm, staysAside: lake },
    { seed: 2, arrives: lake, staysAside: chasm },
  ])(
    'picks $arrives at random with seed $seed and leaves $staysAside set aside',
    ({ seed, arrives, staysAside }) => {
      const { context, state } = aliceInHall
        .withSeed(seed)
        .withCard(eater, eaterCard, encounterDiscard)
        .withCard(chasm, chasmCard, setAside)
        .withCard(lake, lakeCard, setAside)
        .start();

      const after = stateAfter(context, state, aliceDrawsTheEater);

      expect(zoneOf(after, eater)).toEqual(atLocation(arrives));
      expect(zoneOf(after, staysAside)).toEqual(setAside);
      expect(after.meta.lastRandomPick?.pick).toEqual({ card: arrives });
    },
  );

  it.each([
    { lakeIs: 'set aside', lakeZone: setAside, goes: 'to the lake', eaterZone: atLocation(lake) },
    {
      lakeIs: 'in the exploration deck',
      lakeZone: exploration,
      goes: 'to the discard pile',
      eaterZone: encounterDiscard,
    },
  ])(
    'passes over the chasm alice found by exploring, which waits to be placed: the eater goes $goes with the lake $lakeIs',
    ({ lakeZone, eaterZone }) => {
      const { context, state } = aliceInHall
        .withScenarioDecks([explorationDeck])
        .withCard(eater, eaterCard, encounterDiscard)
        .withCard(chasm, chasmCard, exploration)
        .withCard(lake, lakeCard, lakeZone)
        .start();
      const found = stateAfter(
        context,
        state,
        explore(alice, explorationDeck, { code: chasmCard.code }),
      );

      const after = stateAfter(context, found, aliceDrawsTheEater);

      expect(found.cards[chasm]).toMatchObject({ zone: setAside, exploredBy: alice });
      expect(zoneOf(after, eater)).toEqual(eaterZone);
      expect(after.cards[chasm]).toMatchObject({ zone: setAside, exploredBy: alice });
    },
  );

  it('discards the eater when no location is set aside, only the relic', () => {
    const { context, state } = aliceInHall
      .withCard(eater, eaterCard, setAside)
      .withCard(instanceId('relic'), relicCard, setAside)
      .start();

    const after = stateAfter(context, state, aliceDrawsTheEater);

    expect(zoneOf(after, eater)).toEqual(encounterDiscard);
  });
});

describe('SpawnEnemy with "If Yig is in play, spawn at Yig’s location. Otherwise, place in the pursuit area"', () => {
  const warden = instanceId('warden');
  const yig = instanceId('yig');
  /** Like Pit Warden (The Depths of Yoth). */
  const wardenCard = blankEnemy('warden', {
    keywords: [
      {
        name: 'spawn',
        detail:
          "If Yig is in play, spawn Warden at Yig's location. Otherwise, place Warden in the pursuit area",
      },
    ],
  });
  const yigCard = blankEnemy('yig', { name: 'Yig' });

  it.each<{ yig: string; yigZone: Zone; warden: string; wardenZone: Zone }>([
    {
      yig: 'in the cellar',
      yigZone: atLocation(cellar),
      warden: 'in the cellar',
      wardenZone: atLocation(cellar),
    },
    {
      yig: 'engaged with alice',
      yigZone: engagedWith(alice),
      warden: 'engaged with alice too',
      wardenZone: engagedWith(alice),
    },
    { yig: 'set aside', yigZone: setAside, warden: 'into the pursuit area', wardenZone: pursuit },
  ])('puts the warden alice draws $warden when Yig is $yig', ({ yigZone, wardenZone }) => {
    const { context, state } = aliceInHall
      .withCard(yig, yigCard, yigZone)
      .withCard(warden, wardenCard, setAside)
      .start();

    const after = stateAfter(context, state, {
      type: 'SpawnEnemy',
      enemyId: warden,
      investigatorId: alice,
    });

    expect(zoneOf(after, warden)).toEqual(wardenZone);
  });
  it('discards the warden alice draws when Yig is at gates enemies cannot spawn at, not putting it into pursuit', () => {
    const gates = instanceId('gates');
    const gatesCard = blankLocation('gates', {
      restrictions: [{ cannot: 'enemiesSpawn', of: 'self' }],
    });
    const { context, state } = aliceInHall
      .withLocation(gates, gatesCard, { revealed: true })
      .withCard(yig, yigCard, atLocation(gates))
      .withCard(warden, wardenCard, setAside)
      .start();

    const after = stateAfter(context, state, {
      type: 'SpawnEnemy',
      enemyId: warden,
      investigatorId: alice,
    });

    expect(zoneOf(after, warden)).toEqual(encounterDiscard);
  });
});
