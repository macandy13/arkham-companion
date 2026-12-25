import { describe, expect, it } from 'vitest';
import {
  blankLocation,
  instanceId,
  investigatorId,
  newGame,
  type CardStats,
  type UseCardAction,
} from '@arkham/engine';
import { cardIn, rejectionFrom, stateAfter } from '@arkham/engine/test/utils';
import { EXTRACURRICULAR_ACTIVITY_CODES, extracurricularActivityCards } from './cards';

/** The card with `code` in the scenario's card data. */
const cardOf = (code: string): CardStats => cardIn(extracurricularActivityCards, code);

describe('Extracurricular Activity card data', () => {
  it.each([
    {
      code: '02048',
      name: 'Miskatonic Quad',
      symbol: 'plus',
      connectsTo: ['triangle', 'hourglass', 'square', 'diamond', 'circle'],
    },
    {
      code: '02049',
      name: 'Humanities Building',
      symbol: 'square',
      connectsTo: ['plus', 'triangle'],
    },
    { code: '02050', name: 'Orne Library', symbol: 'triangle', connectsTo: ['plus', 'square'] },
    {
      code: '02051',
      name: 'Student Union',
      symbol: 'diamond',
      connectsTo: ['plus', 'double_slash'],
    },
    { code: '02052', name: 'Dormitories', symbol: 'double_slash', connectsTo: ['diamond'] },
    { code: '02053', name: 'Administration Building', symbol: 'circle', connectsTo: ['plus', 't'] },
    {
      code: '02054',
      name: 'Faculty Offices (The Night is Still Young)',
      symbol: 't',
      connectsTo: ['circle'],
    },
    {
      code: '02055',
      name: 'Faculty Offices (The Hour is Late)',
      symbol: 't',
      connectsTo: ['circle'],
    },
    { code: '02056', name: 'Science Building', symbol: 'hourglass', connectsTo: ['plus', 'tilde'] },
    { code: '02057', name: 'Alchemy Labs', symbol: 'tilde', connectsTo: ['hourglass'] },
  ])(
    'gives the $name its symbol $symbol and connections to $connectsTo, as its picture prints them',
    ({ code, symbol, connectsTo }) => {
      const card = cardIn(extracurricularActivityCards, code);

      expect(card.symbol).toBe(symbol);
      expect(card.connectsTo).toEqual(connectsTo);
    },
  );
});

describe('Extracurricular Activity objectives', () => {
  const alice = investigatorId('alice');
  const bob = investigatorId('bob');
  const objective = instanceId('objective');
  const quad = instanceId('quad');
  /** Alice takes the objective's free action on her turn. */
  const takeIt: UseCardAction = {
    type: 'UseCardAction',
    investigatorId: alice,
    cardId: objective,
    action: 0,
  };
  /** The `code` location, with alice in it holding `aliceClues` and bob at `bobAt` holding `bobClues`. */
  const objectiveWith = (
    code: string,
    aliceClues: number,
    bobClues: number,
    bobAt: 'objective' | 'quad',
  ) =>
    newGame()
      .withLocation(objective, cardOf(code), { revealed: true })
      .withLocation(quad, blankLocation('quad'), { revealed: true })
      .withInvestigator(alice, { locationId: objective, tokens: { clue: aliceClues } })
      .withInvestigator(bob, {
        locationId: bobAt === 'objective' ? objective : quad,
        tokens: { clue: bobClues },
      })
      .withTurnOf(alice)
      .start();

  it.each([
    {
      location: 'Dormitories',
      code: EXTRACURRICULAR_ACTIVITY_CODES.dormitories,
      each: 3,
      resolution: 'R2',
    },
    {
      location: 'Faculty Offices (The Night is Still Young)',
      code: EXTRACURRICULAR_ACTIVITY_CODES.facultyOfficesNightIsYoung,
      each: 2,
      resolution: 'R1',
    },
  ])(
    'ends the game with $resolution as alice and bob spend $each clues each in the $location',
    ({ code, each, resolution }) => {
      const { context, state } = objectiveWith(code, each, each, 'objective');

      const after = stateAfter(context, state, takeIt);

      expect(after.meta).toMatchObject({ ended: true, resolution });
    },
  );

  it('refuses the Dormitories objective while bob holds 3 clues in another building', () => {
    const { context, state } = objectiveWith(
      EXTRACURRICULAR_ACTIVITY_CODES.dormitories,
      3,
      3,
      'quad',
    );

    expect(rejectionFrom(context, state, takeIt)).toMatchObject({ code: 'cardActionCostUnpaid' });
  });

  it('refuses the Faculty Offices objective while alice and bob there hold 3 of the 4 clues', () => {
    const { context, state } = objectiveWith(
      EXTRACURRICULAR_ACTIVITY_CODES.facultyOfficesNightIsYoung,
      2,
      1,
      'objective',
    );

    expect(rejectionFrom(context, state, takeIt)).toMatchObject({ code: 'cardActionCostUnpaid' });
  });
});

describe('Extracurricular Activity story assets', () => {
  it('marks "Jazz" Mulligan by hand, so drawn from the encounter deck he waits for the players', () => {
    expect(cardOf(EXTRACURRICULAR_ACTIVITY_CODES.jazzMulligan).byHand).toBe(true);
  });
});
