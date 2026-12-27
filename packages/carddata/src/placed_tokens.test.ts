import { describe, expect, it } from 'vitest';
import { placedTokensOf, selfPlacedTokensOf, type TokenPlacement } from './placed_tokens';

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

describe('selfPlacedTokensOf', () => {
  it.each<{ case: string; text: string; tokens: string[] }>([
    {
      case: 'a resource on "it"',
      text: '<b>Forced</b> - After Plain Enemy is evaded: Place 1 resource on it.',
      tokens: ['resource'],
    },
    {
      case: 'resources on its own name, from the token pool',
      text: 'Place 1 resource <i>(from the token pool)</i> on Plain Enemy.',
      tokens: ['resource'],
    },
    {
      case: 'doom on "him", then resources on "it", each once',
      text: 'Place 1 doom on him. Place 1 resource on it. Place 1 resource on it.',
      tokens: ['doom', 'resource'],
    },
    {
      case: 'a token on another card',
      text: 'Place 1 doom on the current agenda. Place 1 clue on your location.',
      tokens: [],
    },
    {
      case: 'a token on a card of another name',
      text: 'Place 1 resource on Other Enemy.',
      tokens: [],
    },
  ])('reads $case', ({ text, tokens }) => {
    expect(selfPlacedTokensOf(text, 'Plain Enemy')).toEqual(tokens);
  });
});
