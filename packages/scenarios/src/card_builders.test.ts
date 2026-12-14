import { describe, expect, it } from 'vitest';
import { encounterSetCode } from '@arkham/engine';
import { treachery } from './card_builders';

describe('treachery', () => {
  it('marks a treachery the game does not run as done by hand', () => {
    const stats = treachery({
      code: '90001',
      name: 'Plain Treachery',
      set: encounterSetCode('test_set'),
      traits: [],
      quantity: 1,
      byHand: true,
    });

    expect(stats.byHand).toBe(true);
  });
});
