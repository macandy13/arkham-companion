import { describe, expect, it } from 'vitest';
import { instanceId, investigatorId, newGame, PlayTable } from '@arkham/engine';
import { cardIn } from '@arkham/engine/test/utils';
import { RETURN_TO_THE_WAGES_OF_SIN_CODES, returnToTheWagesOfSinCards } from './cards';

describe("Return to The Wages of Sin's Hangman's Brook, Spectral side, without clues", () => {
  const alice = investigatorId('alice');
  const brook = instanceId('brook');

  it('gets 1 clue from the supply when alice fails to investigate it', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(
          brook,
          cardIn(
            returnToTheWagesOfSinCards,
            RETURN_TO_THE_WAGES_OF_SIN_CODES.hangmansBrookSpectral,
          ),
          { revealed: true, clues: 0 },
        )
        .withInvestigator(alice, { locationId: brook })
        .withTurnOf(alice),
    );

    table.investigate(alice, { result: 'fail' });

    expect(table.board.location(brook).clues).toBe(1);
  });
});
