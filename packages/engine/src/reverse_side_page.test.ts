import { describe, expect, it } from 'vitest';
import {
  blankAct,
  blankAgenda,
  blankLocation,
  cardCode,
  endScenario,
  fixed,
  flipBackOver,
  instanceId,
  newGame,
  onlyCopy,
  resolutionId,
  revealLocation,
  whenAdvanced,
} from './index';
import { answer, pendingIds, rejectionFrom, stateAfter } from '../test/utils';

const lockedDoors = instanceId('locked_doors');
const theyAreComing = instanceId('they_are_coming');
const trapped = instanceId('trapped');
const hall = instanceId('hall');
const cellar = instanceId('cellar');

describe("an advancing agenda's reverse side, read by the players", () => {
  /** Two agendas, the first's back revealing the Cellar, at a table that reads each back. */
  const game = newGame()
    .withReverseSidesRead()
    .withLocation(hall, blankLocation('hall'), { revealed: true })
    .withLocation(cellar, blankLocation('cellar'))
    .withAgenda(
      lockedDoors,
      blankAgenda('locked_doors', fixed(3), {
        abilities: [whenAdvanced(revealLocation(onlyCopy(cardCode('cellar'))))],
      }),
    )
    .withAgenda(theyAreComing, blankAgenda('they_are_coming', fixed(5)))
    .withAct(trapped, blankAct('trapped'));
  const page = 'reverseSide:locked_doors';

  it('keeps Locked Doors current, face down and without doom, once its reverse side has resolved', () => {
    const { context, state } = game.start();

    const after = stateAfter(context, state, { type: 'Advance', deck: 'agenda' });

    expect(pendingIds(after)).toEqual([page]);
    expect(after.agenda.current).toBe(lockedDoors);
    expect(after.cards[lockedDoors]?.faceUp).toBe(false);
    expect(after.cards[cellar]?.faceUp).toBe(true);
  });

  it('offers Done and Keep this card on the page', () => {
    const { context, state } = game.start();

    const after = stateAfter(context, state, { type: 'Advance', deck: 'agenda' });

    expect(after.pending[0]?.kind).toBe('reverseSide');
    expect(after.pending[0]?.options.map((option) => option.id)).toEqual(['done', 'keep']);
  });

  it('makes They Are Coming current once the players are done', () => {
    const { context, state } = game.start();

    const after = stateAfter(
      context,
      state,
      { type: 'Advance', deck: 'agenda' },
      answer(page, 'done'),
    );

    expect(after.pending).toEqual([]);
    expect(after.agenda.current).toBe(theyAreComing);
    expect(after.cards[lockedDoors]?.zone).toEqual({ kind: 'outOfGame' });
  });

  it('keeps Locked Doors current, face up, when the players keep the card', () => {
    const { context, state } = game.start();

    const after = stateAfter(
      context,
      state,
      { type: 'Advance', deck: 'agenda' },
      answer(page, 'keep'),
    );

    expect(after.agenda.current).toBe(lockedDoors);
    expect(after.cards[lockedDoors]?.faceUp).toBe(true);
    expect(after.cards[theyAreComing]?.zone).toEqual({ kind: 'agendaDeck' });
  });

  it('takes a by-hand step on the board while the page waits', () => {
    const { context, state } = game.start();

    const after = stateAfter(
      context,
      state,
      { type: 'Advance', deck: 'agenda' },
      { type: 'MoveTokens', token: 'clue', amount: 2, from: 'pool', to: { card: hall } },
    );

    expect(after.cards[hall]?.tokens.clue).toBe(2);
    expect(pendingIds(after)).toEqual([page]);
  });

  it('refuses advancing the act while the page waits', () => {
    const { context, state } = game.start();
    const waiting = stateAfter(context, state, { type: 'Advance', deck: 'agenda' });

    const rejection = rejectionFrom(context, waiting, { type: 'Advance', deck: 'act' });

    expect(rejection).toEqual({ code: 'decisionPending', decisionId: page });
  });

  it('runs through without a page at a table that does not read the backs', () => {
    const { context, state } = newGame()
      .withAgenda(lockedDoors, blankAgenda('locked_doors', fixed(3)))
      .withAgenda(theyAreComing, blankAgenda('they_are_coming', fixed(5)))
      .start();

    const after = stateAfter(context, state, { type: 'Advance', deck: 'agenda' });

    expect(after.pending).toEqual([]);
    expect(after.agenda.current).toBe(theyAreComing);
  });
});

describe('a reverse side that decides the outcome itself', () => {
  it('shows no page when the reverse side ended the scenario', () => {
    const { context, state } = newGame()
      .withReverseSidesRead()
      .withAgenda(lockedDoors, blankAgenda('locked_doors', fixed(3)))
      .withAct(
        trapped,
        blankAct('trapped', { abilities: [whenAdvanced(endScenario(resolutionId('R1')))] }),
      )
      .start();

    const after = stateAfter(context, state, { type: 'Advance', deck: 'act' });

    expect(after.pending).toEqual([]);
    expect(after.meta.resolution).toBe('R1');
  });

  it('offers only Done when the reverse side flipped the act back over, which stays current', () => {
    const { context, state } = newGame()
      .withReverseSidesRead()
      .withAgenda(lockedDoors, blankAgenda('locked_doors', fixed(3)))
      .withAct(trapped, blankAct('trapped', { abilities: [whenAdvanced(flipBackOver())] }))
      .start();
    const waiting = stateAfter(context, state, { type: 'Advance', deck: 'act' });

    const after = stateAfter(context, waiting, answer('reverseSide:trapped', 'done'));

    expect(waiting.pending[0]?.options.map((option) => option.id)).toEqual(['done']);
    expect(after.act.current).toBe(trapped);
    expect(after.cards[trapped]?.faceUp).toBe(true);
    expect(after.meta.ended).toBeUndefined();
  });

  it('ends the scenario with the fallback resolution once the players are done with the last act', () => {
    const { context, state } = newGame()
      .withReverseSidesRead()
      .withAgenda(lockedDoors, blankAgenda('locked_doors', fixed(3)))
      .withAct(trapped, blankAct('trapped'))
      .start();

    const after = stateAfter(
      context,
      state,
      { type: 'Advance', deck: 'act', resolution: resolutionId('R2') },
      answer('reverseSide:trapped', 'done'),
    );

    expect(after.meta.resolution).toBe('R2');
  });
});
