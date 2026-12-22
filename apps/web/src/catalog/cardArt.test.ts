import { describe, expect, it } from 'vitest';
import { ART_WINDOW, TILE } from '../map/mapLayout';
import {
  ENEMY_AVATAR,
  INVESTIGATOR_AVATAR,
  LANDSCAPE_SCAN,
  LOCATION_ART,
  PORTRAIT_SCAN,
  artViewBox,
} from './cardArt';
import { LOCATION_FACE } from '../map/cardOrnament';
import { TILE_PER_SCAN } from './cardFace';

describe('artViewBox', () => {
  it.each([
    { area: { x: 0, y: 0, width: 1, height: 1 }, viewBox: '0 0 300 419' },
    { area: { x: 0.5, y: 0.5, width: 0.5, height: 0.5 }, viewBox: '150 210 150 210' },
    { area: { x: 0, y: 0.1, width: 1, height: 0.4 }, viewBox: '0 42 300 168' },
  ])('shows $viewBox of a portrait scan', ({ area, viewBox }) => {
    expect(artViewBox(area)).toBe(viewBox);
  });
});

describe('LOCATION_ART', () => {
  it('is the band under the printed name plate, the whole width from 34 to 209 of the scan', () => {
    expect(artViewBox(LOCATION_ART)).toBe('0 34 300 175');
  });

  it("has the tile's art window's proportions, so the window shows all of it", () => {
    const artProportions = PORTRAIT_SCAN.width / (LOCATION_ART.height * PORTRAIT_SCAN.height);

    expect(artProportions).toBeCloseTo(ART_WINDOW.width / ART_WINDOW.height);
  });
});

describe('TILE_PER_SCAN', () => {
  it("draws a location's face at the size of its map tile", () => {
    expect(LOCATION_FACE.size.width * TILE_PER_SCAN).toBe(TILE.width);
    expect(LOCATION_FACE.size.height * TILE_PER_SCAN).toBe(TILE.height);
  });
});

describe('avatars', () => {
  it.each([
    {
      avatar: 'investigator',
      area: INVESTIGATOR_AVATAR,
      scan: LANDSCAPE_SCAN,
      viewBox: '45 56 110 110',
    },
    { avatar: 'enemy', area: ENEMY_AVATAR, scan: PORTRAIT_SCAN, viewBox: '75 256 150 150' },
  ])('cuts the $avatar avatar as a square of its scan: $viewBox', ({ area, scan, viewBox }) => {
    expect(artViewBox(area, scan)).toBe(viewBox);
  });
});
