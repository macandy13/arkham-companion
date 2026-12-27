import { describe, expect, it } from 'vitest';
import { instanceId, investigatorId, newGame, type UseCardAction } from '@arkham/engine';
import { cardIn, rejectionFrom, stateAfter, tokensOf } from '@arkham/engine/test/utils';
import { THREADS_OF_FATE_CODES, threadsOfFateCards } from './cards';

describe("Velma's Diner", () => {
  const alice = investigatorId('alice');
  const diner = instanceId('velmas_diner');
  /** Alice spends three actions in the Diner on her turn. */
  const listen: UseCardAction = {
    type: 'UseCardAction',
    investigatorId: alice,
    cardId: diner,
    action: 0,
  };
  /** Alice in the revealed Velma's Diner on her turn, with no clues. */
  const aliceAtTheDiner = () =>
    newGame()
      .withLocation(diner, cardIn(threadsOfFateCards, THREADS_OF_FATE_CODES.velmasDiner), {
        revealed: true,
      })
      .withInvestigator(alice, { locationId: diner })
      .withTurnOf(alice)
      .start();

  it('gives alice 2 clues from the token pool for all three of her actions', () => {
    const { context, state } = aliceAtTheDiner();

    const after = stateAfter(context, state, listen);

    expect(tokensOf(after, alice).clue).toBe(2);
    expect(after.investigators.find(({ id }) => id === alice)?.actionsRemaining).toBe(0);
  });

  it('refuses it a second time in the game', () => {
    const { context, state } = aliceAtTheDiner();
    const listened = stateAfter(context, state, listen, {
      type: 'AdjustActions',
      investigatorId: alice,
      delta: 3,
    });

    expect(rejectionFrom(context, listened, listen)).toMatchObject({
      code: 'cardActionLimitReached',
    });
  });
});
