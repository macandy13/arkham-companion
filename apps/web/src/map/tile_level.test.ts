import { describe, expect, it } from 'vitest';
import { tileLevel, type TileLevel } from './tile_level';

describe('tileLevel', () => {
  it.each<{ drawnWidth: number; previous: TileLevel; level: TileLevel }>([
    { drawnWidth: 240, previous: 'middle', level: 'middle' },
    { drawnWidth: 129, previous: 'middle', level: 'far' },
    { drawnWidth: 80, previous: 'far', level: 'far' },
    { drawnWidth: 150, previous: 'far', level: 'middle' },
    // Between 130 and 150 the tile keeps its level, so a zoom stopping there doesn't flicker.
    { drawnWidth: 140, previous: 'middle', level: 'middle' },
    { drawnWidth: 140, previous: 'far', level: 'far' },
    { drawnWidth: 130, previous: 'middle', level: 'middle' },
    { drawnWidth: 149, previous: 'far', level: 'far' },
    { drawnWidth: 360, previous: 'middle', level: 'near' },
    { drawnWidth: 600, previous: 'near', level: 'near' },
    { drawnWidth: 319, previous: 'near', level: 'middle' },
    // Between 320 and 360 the tile keeps its level too.
    { drawnWidth: 340, previous: 'middle', level: 'middle' },
    { drawnWidth: 340, previous: 'near', level: 'near' },
    { drawnWidth: 120, previous: 'near', level: 'far' },
    // Not laid out yet: no width to judge by.
    { drawnWidth: 0, previous: 'middle', level: 'middle' },
    { drawnWidth: 0, previous: 'far', level: 'far' },
  ])(
    'a $previous tile drawn $drawnWidth px wide is at the $level level',
    ({ drawnWidth, previous, level }) => {
      expect(tileLevel(drawnWidth, previous)).toBe(level);
    },
  );
});
