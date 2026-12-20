import { describe, expect, it } from 'vitest';
import {
  atLocation,
  blankEnemy,
  blankLocation,
  engagedWith,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
} from './index';
import { rejectionOf } from '../test/utils';

const alice = investigatorId('alice');
const woods = instanceId('woods');
const path = instanceId('path');
const ghoul = instanceId('ghoul');

/** A location like Arkham Woods (Twisting Paths): moving out of it takes an intellect (3) test. */
const twistingWoods = blankLocation('woods', {
  leaveTest: { skill: 'intellect', difficulty: 3 },
});

describe('a test to move out of a location', () => {
  /** Alice in the twisting woods next to the path, on her turn with 3 actions. */
  const inTheWoods = () =>
    PlayTable.start(
      newGame()
        .withLocation(woods, twistingWoods, { revealed: true })
        .withLocation(path, blankLocation('path'), { revealed: true })
        .withConnection(woods, path)
        .withInvestigator(alice, { locationId: woods })
        .withTurnOf(alice),
    );

  it('asks alice for an intellect (3) test about the woods as she moves to the path', () => {
    const table = inTheWoods();

    table.moveTo(alice, path);

    expect(table.board.decisions).toEqual([
      expect.objectContaining({
        about: 'woods',
        for: 'alice',
        test: { skill: 'intellect', difficulty: 3 },
      }),
    ]);
    expect(table.board.investigator(alice).at).toBe('woods');
  });

  it.each([
    { result: 'pass' as const, at: 'path' },
    { result: 'fail' as const, at: 'woods' },
  ])(
    'leaves alice at the $at after a $result, her move action spent either way',
    ({ result, at }) => {
      const table = inTheWoods();
      table.moveTo(alice, path);

      table.resolveTest(result);

      expect(table.board.investigator(alice)).toMatchObject({ at, actions: 2 });
      expect(table.board.decisions).toEqual([]);
    },
  );

  it('asks for the test when a card effect moves her out too (FAQ 01151)', () => {
    const table = inTheWoods();

    table.play({ type: 'MoveInvestigator', investigatorId: alice, to: path });
    table.resolveTest('fail');

    expect(table.board.investigator(alice)).toMatchObject({ at: 'woods', actions: 3 });
  });

  it('asks nothing of alice moving into the woods', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(woods, twistingWoods, { revealed: true })
        .withLocation(path, blankLocation('path'), { revealed: true })
        .withConnection(woods, path)
        .withInvestigator(alice, { locationId: path })
        .withTurnOf(alice),
    );

    table.moveTo(alice, woods);

    expect(table.board.investigator(alice).at).toBe('woods');
    expect(table.board.decisions).toEqual([]);
  });

  it('asks the test only after the ghoul engaged with alice makes its attack of opportunity', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(woods, twistingWoods, { revealed: true })
        .withLocation(path, blankLocation('path'), { revealed: true })
        .withConnection(woods, path)
        .withInvestigator(alice, { locationId: woods, health: 5 })
        .withCard(ghoul, blankEnemy('ghoul', { damage: 1 }), engagedWith(alice))
        .withTurnOf(alice),
    );

    table.moveTo(alice, path);
    const first = table.board.decisions.map(({ about }) => about);
    table.takeAttackOfOpportunity(ghoul);

    expect(first).toEqual(['ghoul']);
    expect(table.board.decisions).toEqual([expect.objectContaining({ about: 'woods' })]);
  });

  it('asks nothing as alice swaps places with the ghoul on the path, a swap being no move', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(woods, twistingWoods, { revealed: true })
        .withLocation(path, blankLocation('path'), { revealed: true })
        .withConnection(woods, path)
        .withInvestigator(alice, { locationId: woods })
        .withCard(ghoul, blankEnemy('ghoul'), atLocation(path))
        .withTurnOf(alice),
    );

    table.play({ type: 'SwapPlaces', investigatorId: alice, enemyId: ghoul });

    expect(table.board.investigator(alice).at).toBe('path');
    expect(table.board.decisions).toEqual([]);
  });

  it('asks nothing as alice moves out of the woods while their text box is blank', () => {
    const table = inTheWoods();
    table.play({ type: 'BlankCard', cardId: woods, until: 'turn' });

    table.moveTo(alice, path);

    expect(table.board.investigator(alice).at).toBe('path');
    expect(table.board.decisions).toEqual([]);
  });

  it('refuses alice’s move into a barred parlor before asking the test', () => {
    const parlor = instanceId('parlor');
    const table = PlayTable.start(
      newGame()
        .withLocation(woods, twistingWoods, { revealed: true })
        .withLocation(
          parlor,
          blankLocation('parlor', { restrictions: [{ cannot: 'moveInto', of: 'self' }] }),
          { revealed: true },
        )
        .withConnection(woods, parlor)
        .withInvestigator(alice, { locationId: woods })
        .withTurnOf(alice),
    );

    expect(rejectionOf(() => table.moveTo(alice, parlor))).toMatchObject({ code: 'restricted' });
    expect(table.board.decisions).toEqual([]);
  });
});
