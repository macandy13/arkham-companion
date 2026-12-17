import { describe, expect, it } from 'vitest';
import { blankLocation, instanceId, investigatorId, newGame, PlayTable } from '@arkham/engine';
import { turnIsTheStep } from './turnSteps';

const study = instanceId('study');
const alder = investigatorId('alder');
const brook = investigatorId('brook');

/** Alder and Brook in the study, as the game starts. */
const alderAndBrook = () =>
  PlayTable.start(
    newGame()
      .withLocation(study, blankLocation('study'))
      .withInvestigator(alder, { locationId: study })
      .withInvestigator(brook, { locationId: study }),
  );

describe('turnIsTheStep', () => {
  it.each([
    { moment: 'as the game starts, before the investigation phase', play: () => {}, turn: false },
    {
      moment: 'in the investigation phase before any turn',
      play: (table: PlayTable) => table.nextPhase(),
      turn: true,
    },
    {
      moment: "during alder's turn",
      play: (table: PlayTable) => {
        table.nextPhase();
        table.startTurn(alder);
      },
      turn: true,
    },
    {
      moment: "after alder's turn, brook's still to take",
      play: (table: PlayTable) => {
        table.nextPhase();
        table.startTurn(alder);
        table.endTurn(alder);
      },
      turn: true,
    },
    {
      moment: 'once both turns are over',
      play: (table: PlayTable) => {
        table.nextPhase();
        table.startTurn(alder);
        table.endTurn(alder);
        table.startTurn(brook);
        table.endTurn(brook);
      },
      turn: false,
    },
  ])('says a turn is the step at hand $moment: $turn', ({ play, turn }) => {
    const table = alderAndBrook();

    play(table);

    expect(turnIsTheStep(table.board)).toBe(turn);
  });
});
