import { describe, expect, it } from 'vitest';
import { changedBox, goldenCaption, groupChanges, outline, type Picture } from './golden_groups.ts';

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
      {
        names: ['shots/log.spec.ts/the-log.png', 'shots/map.spec.ts/the-map.png'],
        box: { x: 3, y: 3, width: 2, height: 1 },
      },
      {
        names: ['shots/campaign.spec.ts/the-campaign.png'],
        box: { x: 0, y: 0, width: 6, height: 4 },
      },
    ]);
  });
});

describe('goldenCaption', () => {
  it.each([
    [
      'shots/game_screen.spec.ts/The-Barrier-opened-as-a-full-card.png',
      'game_screen.spec.ts › The Barrier opened as a full card',
    ],
    [
      'play_act.spec.ts/advance-the-act-then-reset-it.png',
      'play_act.spec.ts › advance the act then reset it',
    ],
    [
      'shots/game_screen.spec.ts/the-header-with-its-piles--2e1b0-n-the-victory-display.png',
      'game_screen.spec.ts › the header with its piles … n the victory display',
    ],
  ])('reads %s', (name, caption) => {
    expect(goldenCaption(name)).toBe(caption);
  });
});

describe('outline', () => {
  it('draws a frame around the box, clipped to the picture, leaving the box itself', () => {
    const picture = { width: 20, height: 20, data: new Uint8Array(20 * 20 * 4) };
    const colourAt = (x: number, y: number) => [
      ...picture.data.subarray((y * 20 + x) * 4, (y * 20 + x) * 4 + 4),
    ];

    outline(picture, { x: 8, y: 8, width: 2, height: 2 });

    expect(colourAt(1, 1)).toEqual([0xe0, 0x24, 0x9a, 0xff]);
    expect(colourAt(8, 8)).toEqual([0, 0, 0, 0]);
    expect(colourAt(0, 0)).toEqual([0, 0, 0, 0]);
  });
});
