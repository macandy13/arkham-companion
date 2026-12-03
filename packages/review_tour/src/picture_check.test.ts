import { describe, expect, it } from 'vitest';
import { pictureCheck, uiFiles } from './picture_check.ts';
import type { SpotlightBehaviour } from './spotlight.ts';
import type { Tour } from './tour.ts';

describe('uiFiles', () => {
  it('keeps components, styles, pictures and English texts, without tests and logic', () => {
    const changed = [
      'apps/web/src/screens/ActionRow.tsx',
      'apps/web/src/screens/action_row.css',
      'apps/web/src/screens/icons/advance.svg',
      'apps/web/src/i18n/en/app.ts',
      'apps/web/src/i18n/de/app.ts',
      'apps/web/src/screens/ActionRow.test.tsx',
      'apps/web/src/state/gameActions.ts',
      'packages/engine/src/game.ts',
    ];

    expect(uiFiles(changed)).toEqual([
      'apps/web/src/screens/ActionRow.tsx',
      'apps/web/src/screens/action_row.css',
      'apps/web/src/screens/icons/advance.svg',
      'apps/web/src/i18n/en/app.ts',
    ]);
  });
});

describe('pictureCheck', () => {
  const ui = ['apps/web/src/screens/ActionRow.tsx'];
  const plainTour: Tour = { concept: 'C.', questions: [], stops: [], evidence: [], rest: [] };
  const advanceMenu: SpotlightBehaviour = {
    texts: ['Advance to {{card}}'],
    test: 'play_act.spec.ts › advance the act',
    pictures: [{ device: 'desktop', changed: true, after: 'spotlight/after-act-6.png' }],
  };
  const tourWithGolden: Tour = {
    ...plainTour,
    stops: [{ title: 'Menu', text: 'T.', code: [], picture: 'play_act.spec.ts/advance.png' }],
  };
  const tourWithReason: Tour = { ...plainTour, noPicture: 'a rename, the screen looks the same' };

  it.each([
    ['passes a PR without UI changes', [], plainTour, [], 'success'],
    ['passes a spotlight picture', ui, plainTour, [advanceMenu], 'success'],
    ['passes a golden the tour names', ui, tourWithGolden, [], 'success'],
    ['passes a tour that says why there is no picture', ui, tourWithReason, [], 'success'],
    ['waits for the preview', ui, plainTour, 'pending', 'pending'],
    ['fails a UI change without any picture', ui, plainTour, [], 'failure'],
  ] as const)('%s', (_case, changed, tour, spotlight, state) => {
    expect(pictureCheck(changed, tour, spotlight).state).toBe(state);
  });

  it('says how to fix a failure', () => {
    expect(pictureCheck(ui, plainTour, []).description).toBe(
      '1 UI file changes but no picture shows it: add a shot or flow that reaches it, or noPicture in the tour',
    );
  });
});
