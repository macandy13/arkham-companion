import { describe, expect, it } from 'vitest';
import { byName, instanceId, investigatorId, newGame, PlayTable } from '@arkham/engine';
import { cardIn, rejectionOf, tokensOf } from '@arkham/engine/test/utils';
import { THREADS_OF_FATE_CODES, threadsOfFateCards } from './cards';

describe("Velma's Diner", () => {
  const alice = investigatorId('alice');
  const bob = investigatorId('bob');
  const diner = instanceId('velmas_diner');
  /** Alice and bob in the revealed Velma's Diner, with no clues; alice's turn begins with 3 actions. */
  const atTheDiner = () =>
    PlayTable.start(
      newGame()
        .withLocation(diner, cardIn(threadsOfFateCards, THREADS_OF_FATE_CODES.velmasDiner), {
          revealed: true,
        })
        .withInvestigator(alice, { locationId: diner })
        .withInvestigator(bob, { locationId: diner })
        .withTurnOf(alice),
    );

  it('gives alice 2 clues from the token pool for all 3 of her actions', () => {
    const table = atTheDiner();

    table.useCardAction(alice, byName("Velma's Diner"));

    expect(tokensOf(table.state, alice).clue).toBe(2);
    expect(table.board.investigator(alice).actions).toBe(0);
  });

  it('refuses alice a second time in the game, but lets bob use it once', () => {
    const table = atTheDiner();
    table.useCardAction(alice, byName("Velma's Diner"));
    table.adjustActions(alice, 3);

    expect(rejectionOf(() => table.useCardAction(alice, byName("Velma's Diner")))).toMatchObject({
      code: 'cardActionLimitReached',
    });
    table.endTurn(alice);
    table.startTurn(bob);
    table.useCardAction(bob, byName("Velma's Diner"));
    expect(tokensOf(table.state, bob).clue).toBe(2);
  });
});
