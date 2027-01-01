import { describe, expect, it } from 'vitest';
import {
  blankEnemy,
  blankLocation,
  cardName,
  engagedWith,
  fixed,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
} from '@arkham/engine';
import { SeededRandom } from './run';
import { playStep } from './steps';
import { answersByDraw, drawnTestAnswer, supermanAnswer } from './test_answers';

const alice = investigatorId('alice');
const study = instanceId('study');

describe('answering a skill test by drawing chaos tokens', () => {
  const game = newGame()
    .withLocation(study, blankLocation('study', { shroud: 2 }), { revealed: true, clues: 2 })
    .withInvestigator(alice, {
      locationId: study,
      skills: { willpower: 2, intellect: 2, combat: 2, agility: 2 },
    })
    .withTurnOf(alice);

  it.each([
    { token: '+1' as const, result: 'pass' },
    { token: '0' as const, result: 'pass' },
    { token: '-1' as const, result: { failedBy: 1 } },
    { token: 'autoFail' as const, result: { failedBy: 2 } },
  ])(
    'answers intellect 2 against shroud 2 with the $token drawn as $result',
    ({ token, result }) => {
      const table = PlayTable.start(game.withChaosBag([token]));
      table.investigate(alice, { result: 'open' });

      expect(drawnTestAnswer(table, new SeededRandom(1))).toEqual({
        verb: 'resolveTest',
        investigator: cardName('alice'),
        tokens: [token],
        result,
      });
    },
  );

  it('picks a modifier for a token the engine cannot value', () => {
    const table = PlayTable.start(game.withChaosBag(['elderSign']));
    table.investigate(alice, { result: 'open' });

    expect(drawnTestAnswer(table, new SeededRandom(1))).toMatchObject({
      verb: 'resolveTest',
      tokens: ['elderSign'],
    });
  });

  it('draws another token after a bless and counts both', () => {
    const table = PlayTable.start(game.withChaosBag(['bless', '-3']));
    table.investigate(alice, { result: 'open' });

    // Seed 2 draws the bless first; bless +2 and −3 leave intellect 2 at 1 against shroud 2.
    expect(drawnTestAnswer(table, new SeededRandom(2))).toMatchObject({
      tokens: ['bless', '-3'],
      result: { failedBy: 1 },
    });
  });

  it('draws nothing from an empty bag, so the test is answered like any decision', () => {
    const table = PlayTable.start(game.withChaosBag([]));
    table.investigate(alice, { result: 'open' });

    expect(drawnTestAnswer(table, new SeededRandom(1))).toBeUndefined();
    expect(answersByDraw(table, table.state.pending[0]!)).toBe(false);
  });

  it('draws nothing while no test is open', () => {
    const table = PlayTable.start(game.withChaosBag(['+1']));

    expect(drawnTestAnswer(table, new SeededRandom(1))).toBeUndefined();
  });
});

describe('answering a skill test as a superman', () => {
  const ghoul = instanceId('ghoul');
  /** Alice, intellect and combat 1, on her turn in the study with 3 clues; only an auto-fail in the bag. */
  const game = newGame()
    .withLocation(study, blankLocation('study', { shroud: 4 }), { revealed: true, clues: 3 })
    .withInvestigator(alice, {
      locationId: study,
      skills: { willpower: 1, intellect: 1, combat: 1, agility: 1 },
    })
    .withChaosBag(['autoFail'])
    .withTurnOf(alice);
  const openTest = (table: PlayTable) => table.state.pending[0]!;

  it('passes an investigation despite the auto-fail and takes all 3 clues of the study', () => {
    const table = PlayTable.start(game);
    table.investigate(alice, { result: 'open' });

    expect(supermanAnswer(table, openTest(table), new SeededRandom(1))).toEqual({
      verb: 'resolveTest',
      investigator: cardName('alice'),
      tokens: ['autoFail'],
      result: 'pass',
      amount: 3,
    });
  });

  it.each([
    { health: 5, damage: 0, amount: 5 },
    { health: 5, damage: 3, amount: 2 },
    { health: 1, damage: 0, amount: 1 },
  ])(
    'deals $amount damage to a ghoul of health $health with $damage damage on it, defeating it in one hit',
    ({ health, damage, amount }) => {
      const table = PlayTable.start(
        game.withCard(
          ghoul,
          blankEnemy('ghoul', { fight: 5, health: fixed(health) }),
          engagedWith(alice),
          {
            tokens: { damage },
          },
        ),
      );
      table.fight(alice, ghoul, { result: 'open' });

      expect(supermanAnswer(table, openTest(table), new SeededRandom(1))).toMatchObject({
        result: 'pass',
        amount,
      });
    },
  );

  it('defeats the ghoul when its answer is played', () => {
    const table = PlayTable.start(
      game.withCard(ghoul, blankEnemy('ghoul', { fight: 5, health: fixed(4) }), engagedWith(alice)),
    );
    table.fight(alice, ghoul, { result: 'open' });
    playStep(table, supermanAnswer(table, openTest(table), new SeededRandom(1))!);

    expect(table.board.enemies).toEqual([]);
  });
});
