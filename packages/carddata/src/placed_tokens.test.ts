import { describe, expect, it } from 'vitest';
import { placedTokensOf, type TokenPlacement } from './placed_tokens';

describe('placedTokensOf', () => {
  it.each<{ case: string; text: string; placements: TokenPlacement[] }>([
    {
      case: 'a clue on an enemy',
      text: 'If you succeed, place 1 clue on the attacked enemy.',
      placements: [{ token: 'clue', on: 'enemy' }],
    },
    {
      case: 'doom on a trait enemy',
      text: '<b>Forced</b> - At the end of the round: Place 1 doom on the nearest [[Cultist]] enemy.',
      placements: [{ token: 'doom', on: 'enemy' }],
    },
    {
      case: 'damage tokens on each trait location',
      text: 'Place 1 damage tokens on each [[Cairo]] location.',
      placements: [{ token: 'damage', on: 'location' }],
    },
    {
      case: 'resources on a location',
      text: 'Place 3 resources on this location.',
      placements: [{ token: 'resource', on: 'location' }],
    },
    {
      case: 'clues on your location, then horror on locations',
      text: 'Place 1 clue on your location. Place 1 horror on locations in the Hall.',
      placements: [
        { token: 'clue', on: 'location' },
        { token: 'horror', on: 'location' },
      ],
    },
    {
      case: 'a card named only as "it"',
      text: 'Place 1 doom on it.',
      placements: [],
    },
  ])('reads $case', ({ text, placements }) => {
    expect(placedTokensOf(text)).toEqual(placements);
  });
});
