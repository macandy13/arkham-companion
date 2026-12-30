import { describe, expect, it } from 'vitest';
import {
  attachedTo,
  blankLocation,
  blankTreachery,
  encounterDiscard,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
} from './index';
import { deferredCommands } from '../test/utils';

const alice = investigatorId('alice');
const hall = instanceId('hall');
const study = instanceId('study');
const barrier = instanceId('barrier');

/**
 * A treachery like Arcane Barrier: "As an additional cost to move into or out of attached location,
 * test [willpower] (4). If successful, discard [it]. Otherwise, you must either cancel the effects
 * of the move or discard the top 5 cards of your deck."
 */
const arcaneBarrier = blankTreachery('barrier', {
  moveCostTest: { skill: 'willpower', difficulty: 4, orDiscardTopOfDeck: 5 },
});

describe('a test as an additional cost to move into or out of the attached location', () => {
  /** Alice in the hall next to the study, on her turn with 3 actions, the barrier on `barrierOn`. */
  const aliceInTheHallWithTheBarrierOn = (barrierOn: typeof hall) =>
    PlayTable.start(
      newGame()
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withLocation(study, blankLocation('study'), { revealed: true })
        .withConnection(hall, study)
        .withInvestigator(alice, { locationId: hall })
        .withCard(barrier, arcaneBarrier, attachedTo(barrierOn))
        .withTurnOf(alice),
    );

  it.each([
    { into: 'out of the hall', barrierOn: hall },
    { into: 'into the study', barrierOn: study },
  ])(
    'asks alice for a willpower (4) test about the barrier as she moves $into',
    ({ barrierOn }) => {
      const table = aliceInTheHallWithTheBarrierOn(barrierOn);

      table.moveTo(alice, study);

      expect(table.board.decisions).toEqual([
        expect.objectContaining({
          about: 'barrier',
          for: 'alice',
          test: { skill: 'willpower', difficulty: 4 },
        }),
      ]);
      expect(table.board.investigator(alice).at).toBe('hall');
    },
  );

  it('discards the barrier and moves alice to the study when she passes, her move action spent', () => {
    const table = aliceInTheHallWithTheBarrierOn(study);
    table.moveTo(alice, study);

    table.resolveTest('pass');

    expect(table.state.cards[barrier]?.zone).toEqual(encounterDiscard);
    expect(table.board.investigator(alice)).toMatchObject({ at: 'study', actions: 2 });
  });

  it('keeps alice in the hall, her action spent, when she fails and cancels the move', () => {
    const table = aliceInTheHallWithTheBarrierOn(study);
    table.moveTo(alice, study);
    table.resolveTest('fail');

    table.answerOnly('cancel move');

    expect(table.board.investigator(alice)).toMatchObject({ at: 'hall', actions: 2 });
    expect(table.state.cards[barrier]?.zone).toEqual(attachedTo(study));
  });

  it('hands alice the discard of her top 5 cards and moves her when she fails and pays it, asking no second test', () => {
    const table = aliceInTheHallWithTheBarrierOn(study);
    table.moveTo(alice, study);
    table.resolveTest('fail');

    table.answerOnly('discard to move');

    expect(deferredCommands(table.events)).toMatchObject([
      { type: 'DiscardFromDeck', investigatorId: alice, amount: 5 },
    ]);
    expect(table.board.investigator(alice)).toMatchObject({ at: 'study', actions: 2 });
    expect(table.board.decisions).toEqual([]);
    expect(table.state.cards[barrier]?.zone).toEqual(attachedTo(study));
  });

  it('asks the test when a card effect moves alice out too', () => {
    const table = aliceInTheHallWithTheBarrierOn(hall);

    table.play({ type: 'MoveInvestigator', investigatorId: alice, to: study });

    expect(table.board.decisions).toEqual([expect.objectContaining({ about: 'barrier' })]);
  });

  it('asks nothing as alice moves between two other locations', () => {
    const cellar = instanceId('cellar');
    const table = PlayTable.start(
      newGame()
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withLocation(study, blankLocation('study'), { revealed: true })
        .withLocation(cellar, blankLocation('cellar'), { revealed: true })
        .withConnection(hall, study)
        .withConnection(hall, cellar)
        .withInvestigator(alice, { locationId: hall })
        .withCard(barrier, arcaneBarrier, attachedTo(cellar))
        .withTurnOf(alice),
    );

    table.moveTo(alice, study);

    expect(table.board.investigator(alice).at).toBe('study');
    expect(table.board.decisions).toEqual([]);
  });
});
