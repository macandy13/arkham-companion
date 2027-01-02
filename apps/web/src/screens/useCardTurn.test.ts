import { describe, expect, it } from 'vitest';
import { hidesNextSide } from './useCardTurn';

describe('hidesNextSide', () => {
  it.each([
    { type: 'agenda', shown: 'front', hides: true },
    { type: 'act', shown: 'front', hides: true },
    { type: 'agenda', shown: 'back', hides: false },
    { type: 'location', shown: 'back', hides: true },
    { type: 'enemy_location', shown: 'back', hides: true },
    { type: 'location', shown: 'front', hides: false },
    { type: 'treachery', shown: 'front', hides: false },
    { type: 'investigator', shown: 'front', hides: false },
  ] as const)(
    'a $type shown on its $shown hides its other side: $hides',
    ({ type, shown, hides }) => {
      expect(hidesNextSide(type, shown)).toBe(hides);
    },
  );
});
