import { describe, expect, it, vi } from 'vitest';
import { keepAppUpToDate, UPDATE_CHECK_INTERVAL_MS } from './appUpdates';

/**
 * A browser the test drives by hand: `switchTo` makes the page visible or hidden and fires
 * `visibilitychange`, `newVersionTakesOver` fires `controllerchange`, `codeFileFailsToLoad` fires
 * `vite:preloadError`, `timer` runs the periodic check.
 */
function fakeBrowser({ controlled, visible }: { controlled: boolean; visible: boolean }) {
  const pageListeners: (() => void)[] = [];
  const workerListeners: (() => void)[] = [];
  const loadFailureListeners: (() => void)[] = [];
  const update = vi.fn(() => Promise.resolve());
  const reload = vi.fn();
  let timer = () => {};
  let interval = 0;
  const page = {
    visibilityState: (visible ? 'visible' : 'hidden') as DocumentVisibilityState,
    addEventListener: (_type: string, listener: () => void) => pageListeners.push(listener),
  };
  keepAppUpToDate({
    serviceWorker: {
      controller: controlled ? 'the deployed version' : null,
      getRegistration: () => Promise.resolve({ update }),
      addEventListener: (_type: string, listener: () => void) => workerListeners.push(listener),
    },
    page,
    loader: {
      addEventListener: (_type: string, listener: () => void) =>
        loadFailureListeners.push(listener),
    },
    reload,
    every: (check, milliseconds) => {
      timer = check;
      interval = milliseconds;
    },
  });
  return {
    update,
    reload,
    switchTo(state: DocumentVisibilityState) {
      page.visibilityState = state;
      pageListeners.forEach((listener) => listener());
    },
    newVersionTakesOver: () => workerListeners.forEach((listener) => listener()),
    codeFileFailsToLoad: () => loadFailureListeners.forEach((listener) => listener()),
    timer: () => timer(),
    interval: () => interval,
  };
}

describe('keepAppUpToDate', () => {
  it('looks for a new version when the players come back to the app', async () => {
    const browser = fakeBrowser({ controlled: true, visible: false });

    browser.switchTo('visible');

    await vi.waitFor(() => expect(browser.update).toHaveBeenCalledOnce());
  });

  it.each([
    ['in front of the players', 'visible', 1],
    ['in the background', 'hidden', 0],
  ] as const)('on the timer, looks for a new version while %s', async (_, state, checks) => {
    const browser = fakeBrowser({ controlled: true, visible: state === 'visible' });

    browser.timer();

    await new Promise((resolve) => setTimeout(resolve));
    expect(browser.interval()).toBe(UPDATE_CHECK_INTERVAL_MS);
    expect(browser.update).toHaveBeenCalledTimes(checks);
  });

  it('waits with the reload until the players leave the app', () => {
    const browser = fakeBrowser({ controlled: true, visible: true });

    browser.newVersionTakesOver();
    expect(browser.reload).not.toHaveBeenCalled();

    browser.switchTo('hidden');
    expect(browser.reload).toHaveBeenCalledOnce();
  });

  it('reloads in front of the players when the old version cannot load a file it needs, such as the export', () => {
    const browser = fakeBrowser({ controlled: true, visible: true });

    browser.newVersionTakesOver();
    browser.codeFileFailsToLoad();

    expect(browser.reload).toHaveBeenCalledOnce();
  });

  it('does not reload for a file that fails to load while the page is up to date', () => {
    const browser = fakeBrowser({ controlled: true, visible: true });

    browser.codeFileFailsToLoad();

    expect(browser.reload).not.toHaveBeenCalled();
  });

  it('reloads at once when the new version arrives in the background', () => {
    const browser = fakeBrowser({ controlled: true, visible: false });

    browser.newVersionTakesOver();

    expect(browser.reload).toHaveBeenCalledOnce();
  });

  it('never reloads for the first install, which takes over a page that had no service worker', () => {
    const browser = fakeBrowser({ controlled: false, visible: true });

    browser.newVersionTakesOver();
    browser.switchTo('hidden');

    expect(browser.reload).not.toHaveBeenCalled();
  });

  it('reloads for a later deploy after the first install', () => {
    const browser = fakeBrowser({ controlled: false, visible: false });

    browser.newVersionTakesOver();
    expect(browser.reload).not.toHaveBeenCalled();

    browser.newVersionTakesOver();
    expect(browser.reload).toHaveBeenCalledOnce();
  });

  it('leaves the players switching apps alone while no new version came', () => {
    const browser = fakeBrowser({ controlled: true, visible: true });

    browser.switchTo('hidden');

    expect(browser.reload).not.toHaveBeenCalled();
  });

  it('does nothing in a browser without service workers', () => {
    const reload = vi.fn();

    keepAppUpToDate({
      page: { visibilityState: 'visible', addEventListener: () => {} },
      loader: { addEventListener: () => {} },
      reload,
      every: () => expect.fail('no check is scheduled without a service worker'),
    });

    expect(reload).not.toHaveBeenCalled();
  });
});
