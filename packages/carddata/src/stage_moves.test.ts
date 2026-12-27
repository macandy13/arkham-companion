import { describe, expect, it } from 'vitest';
import { stageMovesOf, type StageMove } from './stage_moves';

describe('stageMovesOf', () => {
  it.each<{ case: string; text: string; moves: StageMove[] }>([
    {
      case: 'in play next to the agenda deck',
      text: '<b>Revelation</b> - Put Tough Crowd into play next to the agenda deck.',
      moves: ['nextToAgenda'],
    },
    {
      case: 'next to the act deck',
      text: 'Keep this card next to the act deck as a reminder, and advance to act 3a.',
      moves: ['nextToAct'],
    },
    {
      case: 'beneath the act deck',
      text: 'Choose 1 of the set-aside [[Monster]] enemies and place it beneath the act deck without looking at it.',
      moves: ['beneathAct'],
    },
    {
      case: 'underneath the agenda deck',
      text: '<b>Forced</b> - When Innocent Reveler would be discarded: Place it underneath the agenda deck, out of play.',
      moves: ['beneathAgenda'],
    },
    {
      case: 'underneath either deck',
      text: 'This token has an additional -1 for each Innocent Reveler underneath the act or agenda decks.',
      moves: ['beneathAct', 'beneathAgenda'],
    },
    {
      case: 'beneath the current act',
      text: 'Place 1 clue beneath the current act.',
      moves: ['beneathAct'],
    },
    {
      case: 'no place by the act or agenda',
      text: 'Advance the current act. Place 1 doom on the current agenda.',
      moves: [],
    },
  ])('reads $case', ({ text, moves }) => {
    expect(stageMovesOf(text)).toEqual(moves);
  });
});
