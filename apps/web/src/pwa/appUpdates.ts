/** How often a running app asks for a new deploy while it stays in front. */
export const UPDATE_CHECK_INTERVAL_MS = 15 * 60 * 1000;

/** The parts of the browser `keepAppUpToDate` uses, so a test can hand it fakes. */
export interface AppUpdateHost {
  /** `navigator.serviceWorker`; missing where the browser has none (tests, an insecure origin). */
  readonly serviceWorker?: {
    /** The service worker serving this page, `null` before the first install. */
    readonly controller: unknown;
    getRegistration(): Promise<{ update(): Promise<unknown> } | undefined>;
    addEventListener(type: 'controllerchange', listener: () => void): void;
  };
  /** `document`, whose visibility tells when the players switch to the app and away from it. */
  readonly page: {
    readonly visibilityState: DocumentVisibilityState;
    addEventListener(type: 'visibilitychange', listener: () => void): void;
  };
  /**
   * `window`, where Vite reports a code file of the page that failed to load (`vite:preloadError`):
   * such as the export or import code, which loads only when it is used.
   */
  readonly loader: {
    addEventListener(type: 'vite:preloadError', listener: () => void): void;
  };
  /** Loads the page again, from the new service worker's files. */
  readonly reload: () => void;
  /** `setInterval`. */
  readonly every: (check: () => void, milliseconds: number) => void;
}

/**
 * Brings an installed copy of the app to the latest deploy (`deploy.yml`, every merge to main)
 * without the players closing it twice.
 *
 * A browser looks for a new service worker only when the app is opened, and the new files show
 * on the open after that, so an app that lives in the background of a phone stayed hours
 * behind. So the app asks for a new deploy whenever the players come back to it and every
 * `UPDATE_CHECK_INTERVAL_MS` while it is in front. The service worker takes over as soon as it
 * is installed (`registerType: 'autoUpdate'` in vite.config.ts), but the page reloads only once
 * the players have left it: a reload in front of them would throw away an open dialog. A game is
 * saved after every step, so it loses nothing; only a form left half filled in, such as the new
 * game wizard, may start over.
 *
 * Until then the page runs the old version, whose code files the deploy and the new service worker
 * have removed: a part that loads only when it is used, such as the export, fails to load. That
 * failure reloads the page at once, so the players get the new version and can try again instead
 * of a button that does nothing.
 */
export function keepAppUpToDate(host: AppUpdateHost): void {
  const { serviceWorker, page, loader } = host;
  if (!serviceWorker) return;
  // The first service worker takes over a page that had none; that is an install, not an update.
  let controlled = serviceWorker.controller !== null;
  let newVersionWaiting = false;

  const checkForUpdate = () => {
    serviceWorker
      .getRegistration()
      .then((registration) => registration?.update())
      .catch((error: unknown) => {
        console.warn('Could not look for a new version of the app; trying again later.', error);
      });
  };

  serviceWorker.addEventListener('controllerchange', () => {
    if (!controlled) {
      controlled = true;
      return;
    }
    if (page.visibilityState === 'hidden') host.reload();
    else newVersionWaiting = true;
  });
  page.addEventListener('visibilitychange', () => {
    if (page.visibilityState === 'visible') checkForUpdate();
    else if (newVersionWaiting) host.reload();
  });
  // Only a page known to be out of date reloads: any other failure, such as a file missing
  // offline, would fail again after the reload, and the page would reload over and over.
  loader.addEventListener('vite:preloadError', () => {
    if (newVersionWaiting) host.reload();
  });
  host.every(() => {
    if (page.visibilityState === 'visible') checkForUpdate();
  }, UPDATE_CHECK_INTERVAL_MS);
}
