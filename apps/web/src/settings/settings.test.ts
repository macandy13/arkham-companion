// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { closingSeconds, DEFAULT_SETTINGS, loadSettings, saveSettings } from './settings';

const KEY = 'arkham-companion.settings';

describe('settings storage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('returns the defaults when nothing is stored', () => {
    expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
  });

  it('round-trips saved settings', () => {
    const settings = {
      ownedPacks: ['core_2026', 'dwl'],
      cardLanguage: 'de',
      uiLanguage: 'de',
      tableSkin: 'stars',
      tokenSet: 'cardboard',
      cardTheme: 'pictures',
      enemyTokens: 'initials',
      chaosDraw: 'table',
      reliance: 'auto',
      screen: 'deviceTimeout',
      pagesClose: 'after30',
      smallPages: 'leaveBoardFree',
      changesShown: 'page',
      storyText: 'guide',
      investigatorPlace: 'side',
    } as const;

    saveSettings(settings);

    expect(loadSettings()).toEqual(settings);
  });

  it('falls back to the defaults and warns for corrupt JSON', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    localStorage.setItem(KEY, '{not json');

    expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('using the defaults'),
      expect.any(SyntaxError),
    );
  });

  it('falls back to the defaults for stored values that are not an object', () => {
    localStorage.setItem(KEY, '42');

    expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
  });

  it('names the story passages on a device whose settings predate the choice', () => {
    localStorage.setItem(KEY, JSON.stringify({ changesShown: 'page' }));

    expect(loadSettings().storyText).toBe('name');
  });

  it('pins what the game did to the table on a device whose settings predate the choice', () => {
    localStorage.setItem(KEY, JSON.stringify({ pagesClose: 'after10' }));

    expect(loadSettings().changesShown).toBe('pinned');
  });

  it('lets the map pick where the investigators stand on a device whose settings predate the choice', () => {
    localStorage.setItem(KEY, JSON.stringify({ storyText: 'guide' }));

    expect(loadSettings().investigatorPlace).toBe('fit');
  });

  it('moves a device from the former resin tokens to the enamel ones', () => {
    localStorage.setItem(KEY, JSON.stringify({ tokenSet: 'resin' }));

    expect(loadSettings().tokenSet).toBe('enamel');
  });

  it('replaces invalid fields but keeps valid ones', () => {
    localStorage.setItem(
      KEY,
      JSON.stringify({
        ownedPacks: [1],
        cardLanguage: 'xx',
        uiLanguage: 'fr',
        tableSkin: 'moon',
        tokenSet: 'glass',
        cardTheme: 'scans',
        enemyTokens: 'initials',
        chaosDraw: 'nobody',
        reliance: 'telepathy',
        screen: 'blank',
        pagesClose: 'later',
      }),
    );

    expect(loadSettings()).toEqual({ ...DEFAULT_SETTINGS, enemyTokens: 'initials' });
  });

  it.each([
    { closing: 'after10', seconds: 10 },
    { closing: 'after30', seconds: 30 },
  ] as const)(
    'waits $seconds seconds before closing pages set to $closing',
    ({ closing, seconds }) => {
      expect(closingSeconds(closing)).toBe(seconds);
    },
  );

  it('gives no seconds to pages set never to close, which wait for Done', () => {
    expect(closingSeconds('never')).toBeUndefined();
  });

  it.each([
    { theme: 'light', saved: 'nightAndBrass', tableSkin: 'parchment' },
    { theme: 'light', saved: 'stars', tableSkin: 'parchment' },
    { theme: 'dark', saved: 'stars', tableSkin: 'stars' },
  ] as const)(
    'reads the old $theme theme beside the $saved skin as the $tableSkin table',
    ({ theme, saved, tableSkin }) => {
      localStorage.setItem(KEY, JSON.stringify({ theme, tableSkin: saved }));

      expect(loadSettings().tableSkin).toBe(tableSkin);
    },
  );

  it('opens the new default table where the former default, night and brass, was saved', () => {
    localStorage.setItem(KEY, JSON.stringify({ tableSkin: 'nightAndBrass' }));

    expect(loadSettings().tableSkin).toBe('deep');
  });

  it('keeps a night and brass table picked since', () => {
    saveSettings({ ...DEFAULT_SETTINGS, tableSkin: 'nightAndBrass' });

    expect(loadSettings().tableSkin).toBe('nightAndBrass');
  });

  it.each([
    { cardLook: 'frames', cardTheme: 'exact' },
    { cardLook: 'faces', cardTheme: 'pictures' },
  ] as const)(
    'reads the old card look $cardLook as the $cardTheme theme',
    ({ cardLook, cardTheme }) => {
      localStorage.setItem(KEY, JSON.stringify({ cardLook }));

      expect(loadSettings().cardTheme).toBe(cardTheme);
    },
  );

  it('returns the defaults and warns when reading throws', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const failure = new Error('blocked');
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw failure;
    });

    expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('using the defaults'), failure);
  });

  it('warns instead of throwing when writing fails', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const failure = new DOMException('quota', 'QuotaExceededError');
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw failure;
    });

    expect(() => saveSettings(DEFAULT_SETTINGS)).not.toThrow();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('this session only'), failure);
  });
});
