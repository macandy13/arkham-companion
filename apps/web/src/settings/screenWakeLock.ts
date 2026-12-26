import { useEffect } from 'react';
import { loadSettings } from './settings';

/**
 * Holds a Screen Wake Lock while its switch is on and the page is shown (where: `useKeepScreenOn`,
 * `Settings.screen`): at the table nobody touches the app for minutes while the players handle their cards, and
 * a dimmed or locked screen hides the board. The browser drops the lock whenever the page is
 * hidden (another app, a locked phone), so the keeper asks again each time the page is shown.
 * A browser without the API, or one that refuses (battery saver), leaves the screen to the
 * device's own timeout.
 *
 * Returns the switch `useKeepScreenOn` turns on or off; `wakeLock` and `doc` are passed in so the
 * tests can stand in for the browser.
 */
export function screenWakeLock(
  wakeLock: WakeLock | undefined,
  doc: Document,
): (keepOn: boolean) => void {
  let wanted = false;
  let held: Promise<WakeLockSentinel | undefined> | undefined;

  function acquire() {
    // A hidden page is refused anyway; the next `visibilitychange` asks again.
    if (wakeLock === undefined || held !== undefined || doc.visibilityState !== 'visible') return;
    const request: Promise<WakeLockSentinel | undefined> = wakeLock.request('screen').then(
      (sentinel) => {
        sentinel.addEventListener('release', () => {
          if (held === request) held = undefined;
        });
        return sentinel;
      },
      (error: unknown) => {
        console.warn('Could not keep the screen on; it dims as the device sets.', error);
        if (held === request) held = undefined;
        return undefined;
      },
    );
    held = request;
  }

  function release() {
    const request = held;
    held = undefined;
    void request?.then((sentinel) => sentinel?.release());
  }

  doc.addEventListener('visibilitychange', () => {
    if (wanted) acquire();
  });

  return (keepOn) => {
    wanted = keepOn;
    if (keepOn) acquire();
    else release();
  };
}

/**
 * The app's one keeper, for the real browser. `navigator.wakeLock` is typed as always there, but
 * older browsers (iOS before 16.4) have none.
 */
const keepScreenOn = screenWakeLock(
  'wakeLock' in navigator ? navigator.wakeLock : undefined,
  document,
);

/**
 * Keeps the screen on while `atTable` holds and the settings want it (`Settings.screen`). The
 * layout passes whether the game board or a campaign is open, the screens the players watch
 * during play; elsewhere (home, the wizard, Settings) the screen dims as the device sets, to
 * spare the battery. The setting is read when the board opens: it changes only on the Settings
 * page, which is never the board.
 */
export function useKeepScreenOn(atTable: boolean): void {
  useEffect(() => {
    keepScreenOn(atTable && loadSettings().screen === 'stayOn');
    return () => keepScreenOn(false);
  }, [atTable]);
}
