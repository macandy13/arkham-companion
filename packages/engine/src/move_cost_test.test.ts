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
    { direction: 'out of the hall', barrierOn: hall },
    { direction: 'into the study', barrierOn: study },
  ])(
    'asks alice for a willpower (4) test about the barrier as she moves $direction',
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

  it('asks the test of a move alice makes without an action too', () => {
    const table = aliceInTheHallWithTheBarrierOn(hall);

    table.play({ type: 'MoveInvestigator', investigatorId: alice, to: study });

    expect(table.board.decisions).toEqual([expect.objectContaining({ about: 'barrier' })]);
  });

  it('asks nothing as a card’s revelation moves alice out, a mandatory instruction paying no cost', () => {
    const table = aliceInTheHallWithTheBarrierOn(hall);

    table.play({
      type: 'MoveInvestigator',
      investigatorId: alice,
      to: study,
      source: { cardId: instanceId('wormhole'), window: 'revealed' },
    });

    expect(table.board.investigator(alice).at).toBe('study');
    expect(table.board.decisions).toEqual([]);
  });

  it('asks the test as alice moves out by a location’s [action] ability, a move she chose', () => {
    const table = aliceInTheHallWithTheBarrierOn(hall);

    table.play({
      type: 'MoveInvestigator',
      investigatorId: alice,
      to: study,
      source: { cardId: hall, window: 'action' },
    });

    expect(table.board.decisions).toEqual([expect.objectContaining({ about: 'barrier' })]);
  });

  describe('with a barrier on the hall and another on the study', () => {
    const studyBarrier = instanceId('study_barrier');
    const otherArcaneBarrier = blankTreachery('study barrier', {
      moveCostTest: { skill: 'willpower', difficulty: 4, orDiscardTopOfDeck: 5 },
    });
    /** Alice in the hall next to the study, on her turn, a barrier attached to each. */
    const betweenTwoBarriers = () =>
      PlayTable.start(
        newGame()
          .withLocation(hall, blankLocation('hall'), { revealed: true })
          .withLocation(study, blankLocation('study'), { revealed: true })
          .withConnection(hall, study)
          .withInvestigator(alice, { locationId: hall })
          .withCard(barrier, arcaneBarrier, attachedTo(hall))
          .withCard(studyBarrier, otherArcaneBarrier, attachedTo(study))
          .withTurnOf(alice),
      );

    it('asks the study’s test after alice passes the hall’s, and moves her once she passes both', () => {
      const table = betweenTwoBarriers();
      table.moveTo(alice, study);

      table.resolveTest('pass');
      const second = table.board.decisions.map(({ about }) => about);
      table.resolveTest('pass');

      expect(second).toEqual(['study barrier']);
      expect(table.state.cards[studyBarrier]?.zone).toEqual(encounterDiscard);
      expect(table.board.investigator(alice)).toMatchObject({ at: 'study', actions: 2 });
    });

    it('asks no second test once alice fails the hall’s and cancels the move (ArkhamDB FAQ)', () => {
      const table = betweenTwoBarriers();
      table.moveTo(alice, study);
      table.resolveTest('fail');

      table.answerOnly('cancel move');

      expect(table.board.investigator(alice).at).toBe('hall');
      expect(table.board.decisions).toEqual([]);
    });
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
