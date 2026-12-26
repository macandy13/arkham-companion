// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { screenWakeLock } from './screenWakeLock';

/** A wake lock as the browser hands it out: it can be released by us or by the browser. */
class FakeSentinel extends EventTarget {
  released = false;
  release(): Promise<void> {
    this.released = true;
    this.dispatchEvent(new Event('release'));
    return Promise.resolve();
  }
}

/** The browser's `navigator.wakeLock`, keeping every lock it grants. */
function fakeWakeLock() {
  const granted: FakeSentinel[] = [];
  const request = vi.fn(() => {
    const sentinel = new FakeSentinel();
    granted.push(sentinel);
    return Promise.resolve(sentinel as unknown as WakeLockSentinel);
  });
  return { wakeLock: { request } as unknown as WakeLock, request, granted };
}

/** Shows or hides the page, as switching apps or locking the phone does. */
function setVisibility(state: DocumentVisibilityState) {
  Object.defineProperty(document, 'visibilityState', { configurable: true, value: state });
  document.dispatchEvent(new Event('visibilitychange'));
}

describe('screenWakeLock', () => {
  afterEach(() => {
    setVisibility('visible');
    vi.restoreAllMocks();
  });

  it('asks for a screen lock when switched on and releases it when switched off', async () => {
    const { wakeLock, request, granted } = fakeWakeLock();
    const keepOn = screenWakeLock(wakeLock, document);

    keepOn(true);
    await vi.waitFor(() => expect(granted).toHaveLength(1));
    keepOn(false);

    expect(request).toHaveBeenCalledWith('screen');
    await vi.waitFor(() => expect(granted[0]?.released).toBe(true));
  });

  it('asks once while a lock is held', async () => {
    const { wakeLock, request } = fakeWakeLock();
    const keepOn = screenWakeLock(wakeLock, document);

    keepOn(true);
    keepOn(true);

    await vi.waitFor(() => expect(request).toHaveBeenCalledTimes(1));
  });

  it('asks again when the page comes back after the browser dropped the lock', async () => {
    const { wakeLock, request, granted } = fakeWakeLock();
    const keepOn = screenWakeLock(wakeLock, document);
    keepOn(true);
    await vi.waitFor(() => expect(granted).toHaveLength(1));

    setVisibility('hidden');
    await granted[0]?.release();
    setVisibility('visible');

    await vi.waitFor(() => expect(request).toHaveBeenCalledTimes(2));
  });

  it('does not ask while switched off when the page comes back', () => {
    const { wakeLock, request } = fakeWakeLock();
    screenWakeLock(wakeLock, document)(false);

    setVisibility('visible');

    expect(request).not.toHaveBeenCalled();
  });

  it('waits for the page to be shown before asking', () => {
    const { wakeLock, request } = fakeWakeLock();
    setVisibility('hidden');

    screenWakeLock(wakeLock, document)(true);

    expect(request).not.toHaveBeenCalled();
  });

  it('warns and asks again later when the browser refuses', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const refusal = new DOMException('Battery saver', 'NotAllowedError');
    const request = vi.fn(() => Promise.reject(refusal));
    const keepOn = screenWakeLock({ request } as unknown as WakeLock, document);

    keepOn(true);
    await vi.waitFor(() =>
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('keep the screen on'), refusal),
    );
    setVisibility('visible');

    expect(request).toHaveBeenCalledTimes(2);
  });

  it('does nothing in a browser without wake locks', () => {
    const keepOn = screenWakeLock(undefined, document);

    expect(() => keepOn(true)).not.toThrow();
  });
});
