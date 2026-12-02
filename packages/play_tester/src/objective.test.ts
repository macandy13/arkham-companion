import { describe, expect, it } from 'vitest';
import {
  advanceAct,
  atLocation,
  blankAct,
  blankEnemy,
  blankLocation,
  cardCode,
  fixed,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
  trait,
  whenAnInvestigatorEnters,
  whenEnemyDefeated,
  whenVictoryDisplayHolds,
  type CardStats,
} from '@arkham/engine';
import { actObjective, objectivePoints } from './objective';

const alice = investigatorId('alice');
const hall = instanceId('hall');
const crypt = instanceId('crypt');
const ghoul = instanceId('ghoul');

describe("the act's objective", () => {
  /** Alice in the hall, next to the crypt, where a ghoul with 3 health waits; `act` is current. */
  const tableWithAct = (act: CardStats) =>
    PlayTable.start(
      newGame()
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withLocation(crypt, blankLocation('crypt'), { revealed: true })
        .withConnection(hall, crypt)
        .withCard(ghoul, blankEnemy('ghoul', { health: fixed(3) }), atLocation(crypt))
        .withAct(instanceId('act'), act)
        .withAct(instanceId('next_act'), blankAct('next_act'))
        .withInvestigator(alice, { locationId: hall })
        .withTurnOf(alice),
    );
  const defeatTheGhoul = blankAct('defeat_the_ghoul', {
    abilities: [whenEnemyDefeated(cardCode('ghoul'), advanceAct())],
  });
  const reachTheCrypt = blankAct('reach_the_crypt', {
    abilities: [whenAnInvestigatorEnters(cardCode('crypt'), advanceAct())],
  });

  it.each([
    { act: defeatTheGhoul, objective: { locations: [], enemies: [{ code: 'ghoul' }] } },
    { act: reachTheCrypt, objective: { locations: [{ code: 'crypt' }], enemies: [] } },
    {
      act: blankAct('gather_ghouls', {
        abilities: [
          whenVictoryDisplayHolds(
            { ref: 'eachInZone', zone: { kind: 'victoryDisplay' }, trait: trait('Ghoul') },
            3,
            advanceAct(),
          ),
        ],
      }),
      objective: { locations: [], enemies: [{ trait: trait('Ghoul') }] },
    },
    {
      act: blankAct('search', { advance: { kind: 'spendClues', clues: fixed(2) } }),
      objective: undefined,
    },
  ])('of $act.name is $objective', ({ act, objective }) => {
    expect(actObjective(tableWithAct(act))).toEqual(objective);
  });

  it.each([
    { act: defeatTheGhoul, name: 'the ghoul' },
    { act: reachTheCrypt, name: 'the crypt' },
  ])('scores a move towards $name', ({ act }) => {
    const table = tableWithAct(act);
    const moved = table.fork();
    moved.moveTo(alice, crypt);

    // One move closer, at 6 points each.
    expect(objectivePoints(table, moved, [])).toBe(6);
  });

  it('scores each hit on the objective enemy, and its defeat on top of them', () => {
    const table = tableWithAct(defeatTheGhoul);
    const hit = table.fork();
    hit.play({ type: 'DamageEnemy', enemyId: ghoul, amount: 2 });
    const defeated = table.fork();
    const logged = defeated.events.length;
    defeated.play({ type: 'DamageEnemy', enemyId: ghoul, amount: 3 });

    // 2 hits at 10 points each.
    expect(objectivePoints(table, hit, [])).toBe(20);
    // 5 hits for the defeat (50), and with the ghoul gone Alice has no move left to make (6).
    expect(objectivePoints(table, defeated, defeated.events.slice(logged))).toBe(56);
  });

  it('scores nothing for an act its clues advance', () => {
    const table = tableWithAct(
      blankAct('search', { advance: { kind: 'spendClues', clues: fixed(2) } }),
    );
    const moved = table.fork();
    moved.moveTo(alice, crypt);

    expect(objectivePoints(table, moved, [])).toBe(0);
  });
});
