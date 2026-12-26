// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SETTINGS, saveSettings } from './settings';

/** The browser's wake lock, in place before the app's keeper reads it on import. */
const browser = vi.hoisted(() => {
  const sentinels: { released: boolean }[] = [];
  const request = vi.fn(() => {
    const sentinel = Object.assign(new EventTarget(), {
      released: false,
      release() {
        sentinel.released = true;
        return Promise.resolve();
      },
    });
    sentinels.push(sentinel);
    return Promise.resolve(sentinel);
  });
  Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request } });
  return { request, sentinels };
});

const { useKeepScreenOn } = await import('./screenWakeLock');

describe('useKeepScreenOn', () => {
  afterEach(() => {
    browser.request.mockClear();
    browser.sentinels.length = 0;
    localStorage.clear();
  });

  it('keeps the screen on at the table and lets it go when the table closes', async () => {
    saveSettings({ ...DEFAULT_SETTINGS, screen: 'stayOn' });
    const { unmount } = renderHook(() => useKeepScreenOn(true));
    await vi.waitFor(() => expect(browser.sentinels).toHaveLength(1));

    unmount();

    await vi.waitFor(() => expect(browser.sentinels[0]?.released).toBe(true));
  });

  it.each([
    { where: 'away from the table', atTable: false, screen: 'stayOn' },
    { where: 'at the table when the screen should dim', atTable: true, screen: 'deviceTimeout' },
  ] as const)('leaves the screen alone $where', ({ atTable, screen }) => {
    saveSettings({ ...DEFAULT_SETTINGS, screen });

    renderHook(() => useKeepScreenOn(atTable));

    expect(browser.request).not.toHaveBeenCalled();
  });
});
