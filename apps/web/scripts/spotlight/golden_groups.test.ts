import { describe, expect, it } from 'vitest';
import { changedBox, groupChanges, type Picture } from './golden_groups.ts';

const [dark, light, red] = [
  [10, 10, 10, 255],
  [240, 240, 240, 255],
  [200, 20, 20, 255],
] as const;

/**
 * A 6×4 picture of `background` with a 2×1 button of `button` at `x`, `y`: enough to place the
 * same change at two spots of two screens.
 */
function screen(
  background: readonly number[],
  button?: { x: number; y: number; colour: readonly number[] },
): Picture {
  const data = new Uint8Array(6 * 4 * 4);
  for (let i = 0; i < 6 * 4; i++) {
    const [x, y] = [i % 6, Math.floor(i / 6)];
    const onButton = button && y === button.y && (x === button.x || x === button.x + 1);
    data.set(onButton ? button.colour : background, i * 4);
  }
  return { width: 6, height: 4, data };
}

describe('changedBox', () => {
  it('boxes the changed pixels and ignores noise', () => {
    const before = screen(dark, { x: 1, y: 2, colour: light });
    const after = screen(dark, { x: 1, y: 2, colour: red });
    const noisy = screen([20, 12, 10, 255], { x: 1, y: 2, colour: light });

    expect(changedBox(before, after)).toEqual({ x: 1, y: 2, width: 2, height: 1 });
    expect(changedBox(before, noisy)).toBeUndefined();
  });
});

describe('groupChanges', () => {
  it('puts the same restyled button on two screens in one group, another change apart', () => {
    const buttonOnMap = {
      name: 'shots/map.spec.ts/the-map.png',
      before: screen(dark, { x: 0, y: 0, colour: light }),
      after: screen(dark, { x: 0, y: 0, colour: red }),
    };
    const buttonOnLog = {
      name: 'shots/log.spec.ts/the-log.png',
      before: screen(dark, { x: 3, y: 3, colour: light }),
      after: screen(dark, { x: 3, y: 3, colour: red }),
    };
    const newBackground = {
      name: 'shots/campaign.spec.ts/the-campaign.png',
      before: screen(dark),
      after: screen(light),
    };
    const unchanged = {
      name: 'shots/setup.spec.ts/the-setup.png',
      before: screen(dark),
      after: screen(dark),
    };

    expect(groupChanges([buttonOnMap, newBackground, unchanged, buttonOnLog])).toEqual([
      ['shots/log.spec.ts/the-log.png', 'shots/map.spec.ts/the-map.png'],
      ['shots/campaign.spec.ts/the-campaign.png'],
    ]);
  });
});
