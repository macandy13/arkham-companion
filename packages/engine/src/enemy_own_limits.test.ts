import { describe, expect, it } from 'vitest';
import { dealDamageTo } from './abilities/dsl';
import {
  atLocation,
  blankEnemy,
  blankLocation,
  engagedWith,
  fixed,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
  trait,
  type GameBuilder,
} from './index';

const alice = investigatorId('alice');
const terror = instanceId('terror');
const reef = instanceId('reef');
const grotto = instanceId('grotto');
const lagoon = instanceId('lagoon');
const isle = instanceId('isle');

const ocean = (code: string) => blankLocation(code, { traits: [trait('Ocean')] });
const cave = (code: string) => blankLocation(code, { traits: [trait('Cave')] });

describe('an enemy that cannot enter some locations', () => {
  /** "Hunter. The Terror of Devil Reef cannot enter [[Cave]] locations." */
  const theTerror = blankEnemy('terror', {
    keywords: [{ name: 'hunter' }],
    cannotEnter: { trait: trait('Cave') },
  });
  /** The Terror at the Ocean reef; the Cave grotto leads on to the Ocean isle, where Alice stands. */
  const reefToIsleThroughTheGrotto = (): GameBuilder =>
    newGame()
      .withLocation(reef, ocean('reef'), { revealed: true })
      .withLocation(grotto, cave('grotto'), { revealed: true })
      .withLocation(isle, ocean('isle'), { revealed: true })
      .withConnection(reef, grotto)
      .withConnection(grotto, isle)
      .withInvestigator(alice, { locationId: isle })
      .withCard(terror, theTerror, atLocation(reef));

  it('keeps the hunting Terror at the reef when its only way to Alice leads through the Cave grotto', () => {
    const table = PlayTable.start(reefToIsleThroughTheGrotto());

    table.play({ type: 'MoveHunters' });

    expect(table.board.enemy(terror).at).toBe('reef');
  });

  it('sends the hunting Terror along the Ocean lagoon, as long a way to Alice as the one through the grotto', () => {
    const table = PlayTable.start(
      reefToIsleThroughTheGrotto()
        .withLocation(lagoon, ocean('lagoon'), { revealed: true })
        .withConnection(reef, lagoon)
        .withConnection(lagoon, isle),
    );

    table.play({ type: 'MoveHunters' });

    expect(table.board.enemy(terror).at).toBe('lagoon');
  });

  it('leaves the Terror at the reef as a card moves it into the Cave grotto', () => {
    const table = PlayTable.start(reefToIsleThroughTheGrotto());

    table.moveEnemy(terror, grotto);

    expect(table.board.enemy(terror).at).toBe('reef');
  });
});

describe('an enemy whose defeat its own text replaces', () => {
  /**
   * The Terror of Devil Reef (v. II), health 6: "When [it] would be defeated: Instead, remove all
   * damage from it and exhaust it. It cannot ready for the remainder of the round (including the
   * upkeep phase)."
   */
  const theTerror = blankEnemy('terror', { health: fixed(6), defeatAverted: 'exhaustForTheRound' });
  /** Alice at the reef, the Terror engaged with her with 4 damage on it. */
  const engagedWithAlice = () =>
    PlayTable.start(
      newGame()
        .withLocation(reef, ocean('reef'), { revealed: true })
        .withInvestigator(alice, { locationId: reef })
        .withCard(terror, theTerror, engagedWith(alice), { tokens: { damage: 4 } }),
    );

  it('removes all damage from the Terror and exhausts it, still engaged with Alice, as 2 more damage would defeat it', () => {
    const table = engagedWithAlice();

    table.play(dealDamageTo(terror, 2));

    const { damage, exhausted, engagedWith: engaged } = table.board.enemy(terror);
    expect({ damage: damage ?? 0, exhausted, engaged }).toEqual({
      damage: 0,
      exhausted: true,
      engaged: alice,
    });
  });

  it('keeps the Terror on the table as a card defeats it', () => {
    const table = engagedWithAlice();

    table.play({ type: 'DefeatEnemy', enemyId: terror });

    const { damage, exhausted, at } = table.board.enemy(terror);
    expect({ damage: damage ?? 0, exhausted, at }).toEqual({
      damage: 0,
      exhausted: true,
      at: 'reef',
    });
  });

  it('keeps the Terror exhausted as a card readies it later in the round', () => {
    const table = engagedWithAlice();
    table.play({ type: 'DefeatEnemy', enemyId: terror });

    table.play({ type: 'ReadyCard', cardId: terror });

    expect(table.board.enemy(terror).exhausted).toBe(true);
  });

  it("shows the Terror as one that does not ready in this round's upkeep", () => {
    const table = engagedWithAlice();

    table.play({ type: 'DefeatEnemy', enemyId: terror });

    expect(table.board.enemy(terror).exhaustedThroughUpkeep).toBe(true);
  });

  it('leaves the Terror exhausted through the upkeep phase of the round', () => {
    const table = engagedWithAlice();
    table.play({ type: 'DefeatEnemy', enemyId: terror });

    table.nextPhase();
    table.startTurn(alice);
    table.endTurn(alice);
    table.nextPhase();
    table.nextPhase();
    table.nextPhase();
    table.nextPhase();

    expect(table.board).toMatchObject({ round: 2, phase: 'investigation' });
    expect(table.board.enemy(terror).exhausted).toBe(true);
  });
});

describe('an enemy that cannot enter some locations, spawning', () => {
  /** "Hunter. The Terror of Devil Reef cannot enter [[Cave]] locations." */
  const theTerror = blankEnemy('terror', { cannotEnter: { trait: trait('Cave') } });

  it('spawns the Terror in the Cave grotto all the same, as spawning is not entering by a move', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(reef, ocean('reef'), { revealed: true })
        .withLocation(grotto, cave('grotto'), { revealed: true })
        .withInvestigator(alice, { locationId: reef })
        .withCard(terror, theTerror, { kind: 'setAside' }),
    );

    table.play({ type: 'SpawnEnemy', enemyId: terror, at: grotto });

    expect(table.board.enemy(terror).at).toBe('grotto');
  });
});
