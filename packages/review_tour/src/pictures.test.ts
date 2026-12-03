import { describe, expect, it } from 'vitest';
import { pictureCaption, pictureVariants, unnamedChangedPictures } from './pictures.ts';

const desktopShot = 'apps/web/e2e/__screenshots__/screenshot/shots/board.spec.ts/board.png';
const phoneShot = 'apps/web/e2e/__screenshots__/screenshot-phone/shots/board.spec.ts/board.png';
const flowPicture = 'apps/web/e2e/__screenshots__/flow-picture/play.spec.ts/draw-a-weakness.png';

describe('pictureVariants', () => {
  it.each([
    {
      case: 'a shot on desktop and phone',
      picture: 'shots/board.spec.ts/board.png',
      base: [desktopShot, phoneShot],
      head: [desktopShot, phoneShot],
      variants: [
        { device: 'desktop', before: desktopShot, after: desktopShot },
        { device: 'phone', before: phoneShot, after: phoneShot },
      ],
    },
    {
      case: 'a flow picture the PR adds',
      picture: 'play.spec.ts/draw-a-weakness.png',
      base: [],
      head: [flowPicture],
      variants: [{ device: 'tablet', after: flowPicture }],
    },
    {
      case: 'a phone shot the PR removes',
      picture: 'shots/board.spec.ts/board.png',
      base: [phoneShot],
      head: [],
      variants: [{ device: 'phone', before: phoneShot }],
    },
  ])('finds $case', ({ picture, base, head, variants }) => {
    expect(pictureVariants(picture, new Set(base), new Set(head))).toEqual(variants);
  });

  it('fails for a name no device has', () => {
    expect(() =>
      pictureVariants(
        'shots/board.spec.ts/bord.png',
        new Set([desktopShot]),
        new Set([desktopShot]),
      ),
    ).toThrow('No golden named shots/board.spec.ts/bord.png');
  });
});

describe('unnamedChangedPictures', () => {
  const boardDesktop = 'apps/web/e2e/__screenshots__/screenshot/shots/board.spec.ts/board.png';
  const boardPhone = 'apps/web/e2e/__screenshots__/screenshot-phone/shots/board.spec.ts/board.png';
  const newFlow = 'apps/web/e2e/__screenshots__/flow-picture/play.spec.ts/draw-a-weakness.png';
  const namedFlow = 'apps/web/e2e/__screenshots__/flow-picture/play.spec.ts/swap-a-location.png';

  it('lists each changed golden once, new ones first, leaving out those the tour names', () => {
    const changed = [boardDesktop, boardPhone, newFlow, namedFlow];
    const base = new Set([boardDesktop, boardPhone, namedFlow]);
    const named = new Set(['play.spec.ts/swap-a-location.png']);

    expect(unnamedChangedPictures(changed, base, named)).toEqual([
      'play.spec.ts/draw-a-weakness.png',
      'shots/board.spec.ts/board.png',
    ]);
  });

  it('lists a golden the PR removes', () => {
    expect(unnamedChangedPictures([boardPhone], new Set([boardPhone]), new Set())).toEqual([
      'shots/board.spec.ts/board.png',
    ]);
  });

  it('ignores changed files outside the golden projects', () => {
    const elsewhere = 'apps/web/e2e/__screenshots__/screencast/play.spec.ts/x.png';

    expect(unnamedChangedPictures([elsewhere], new Set(), new Set())).toEqual([]);
  });
});

describe('pictureCaption', () => {
  it.each([
    [
      'play_act.spec.ts/advance-the-act-to-a-chosen-act-then-reset-the-act-deck.png',
      'play_act: advance the act to a chosen act then reset the act deck',
    ],
    [
      'shots/game_screen.spec.ts/The-Barrier-opened-as-a-full-card.png',
      'game_screen: The Barrier opened as a full card',
    ],
    [
      'shots/game_screen.spec.ts/the-header-with-its-piles--2e1b0-n-the-victory-display.png',
      'game_screen: the header with its piles … n the victory display',
    ],
  ])('reads %s', (name, caption) => {
    expect(pictureCaption(name)).toBe(caption);
  });
});
