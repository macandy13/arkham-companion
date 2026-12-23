import { describe, expect, it } from 'vitest';
import { withLinkedCards } from './linked_cards';

describe('withLinkedCards', () => {
  const hauntedBack = { code: 'haunted_back', name: 'Haunted Brook', traits: 'Spectral.' };
  const brook = { code: 'haunted_front', name: 'Haunted Brook', linked_card: hauntedBack };
  const plainCard = { code: 'plain_card', name: 'Plain Card' };

  it('lists the card on a front’s back right after the front', () => {
    expect(withLinkedCards([brook, plainCard])).toEqual([brook, hauntedBack, plainCard]);
  });

  it.each([
    { what: 'null', linked: null },
    { what: 'a string', linked: 'haunted_back' },
  ])('adds nothing for a linked card that is $what', ({ linked }) => {
    const odd = { code: 'haunted_front', linked_card: linked };

    expect(withLinkedCards([odd])).toEqual([odd]);
  });

  it('refuses a list that is not an array', () => {
    expect(() => withLinkedCards({ code: 'haunted_front' })).toThrow('Expected an array of cards');
  });
});
