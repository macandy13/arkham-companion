import { describe, expect, it } from 'vitest';
import { withLinkedCards } from './linked_cards';

describe('withLinkedCards', () => {
  const spectralSide = { code: '05166b', name: "Hangman's Brook", traits: 'Spectral.' };
  const brook = { code: '05166', name: "Hangman's Brook", linked_card: spectralSide };
  const plainCard = { code: '05181', name: 'Punishment' };

  it('lists the card on a front’s back right after the front', () => {
    expect(withLinkedCards([brook, plainCard])).toEqual([brook, spectralSide, plainCard]);
  });

  it.each([
    { what: 'null', linked: null },
    { what: 'a string', linked: '05166b' },
  ])('adds nothing for a linked card that is $what', ({ linked }) => {
    const odd = { code: '05166', linked_card: linked };

    expect(withLinkedCards([odd])).toEqual([odd]);
  });

  it('refuses a list that is not an array', () => {
    expect(() => withLinkedCards({ code: '05166' })).toThrow('Expected an array of cards');
  });
});
