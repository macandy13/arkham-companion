import { describe, expect, it } from 'vitest';
import {
  blankLocation,
  byName,
  encounterDeck,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
} from '@arkham/engine';
import { cardIn } from '@arkham/engine/test/utils';
import { BLOOD_ON_THE_ALTAR_CODES, bloodOnTheAltarCards } from './cards';

describe('Strange Signs', () => {
  const alice = investigatorId('alice');
  const bob = investigatorId('bob');
  const carol = investigatorId('carol');
  const dan = investigatorId('dan');
  const schoolhouse = instanceId('schoolhouse');
  /**
   * Alice at the clueless schoolhouse with the first `others` of bob, carol and dan there, the
   * last `defeated` of them already defeated, Strange Signs drawn
   * by her and her intellect (3) test answered with `result`.
   */
  const resolved = ({
    others,
    result,
    defeated = 0,
  }: {
    others: number;
    result: 'pass' | 'fail';
    defeated?: number;
  }): PlayTable => {
    const seated = [bob, carol, dan].slice(0, others);
    const game = seated.reduce(
      (built, friend, seat) =>
        built.withInvestigator(friend, {
          locationId: schoolhouse,
          ...(seat >= others - defeated ? { status: 'defeated' as const } : {}),
        }),
      newGame()
        .withLocation(schoolhouse, blankLocation('schoolhouse'), { revealed: true, clues: 0 })
        .withInvestigator(alice, { locationId: schoolhouse })
        .withCard(
          instanceId('strange_signs'),
          cardIn(bloodOnTheAltarCards, BLOOD_ON_THE_ALTAR_CODES.strangeSigns),
          encounterDeck,
        )
        .withTurnOf(alice),
    );
    const table = PlayTable.start(game);
    table.drawEncounterCard(alice);
    table.resolveRevelation(byName('Strange Signs'));
    table.resolveTest(result, { for: alice });
    return table;
  };

  it('adds 1 clue on a fail with 4 investigators seated, 2 of them defeated', () => {
    const table = resolved({ others: 3, defeated: 2, result: 'fail' });

    expect(table.board.location(byName('schoolhouse')).clues).toBe(1);
  });

  it.each<{ investigators: number; result: 'pass' | 'fail'; clues: number }>([
    { investigators: 1, result: 'fail', clues: 1 },
    { investigators: 2, result: 'fail', clues: 1 },
    { investigators: 3, result: 'fail', clues: 2 },
    { investigators: 4, result: 'fail', clues: 2 },
    { investigators: 2, result: 'pass', clues: 0 },
  ])(
    'adds $clues clues to alice’s location when she gets a $result with $investigators investigators',
    ({ investigators, result, clues }) => {
      const table = resolved({ others: investigators - 1, result });

      expect(table.board.location(byName('schoolhouse')).clues).toBe(clues);
    },
  );
});

describe("Osborn's General Store", () => {
  it('keeps alice, there, from gaining resources', () => {
    const alice = investigatorId('alice');
    const store = instanceId('store');
    const table = PlayTable.start(
      newGame()
        .withLocation(
          store,
          cardIn(bloodOnTheAltarCards, BLOOD_ON_THE_ALTAR_CODES.osbornsGeneralStore),
          {
            revealed: true,
          },
        )
        .withInvestigator(alice, { locationId: store }),
    );

    expect(table.board.investigator(alice).forbidden).toEqual({ resources: ['gain'] });
  });
});
