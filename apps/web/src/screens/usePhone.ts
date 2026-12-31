import { useCallback, useSyncExternalStore } from 'react';

/**
 * The phone layout's media query: a phone held upright. The stylesheets' phone blocks (tokens.css,
 * game.css, investigators.css) write out the same query, since CSS cannot read this constant.
 */
const PHONE_QUERY = '(orientation: portrait) and (max-width: 40rem)';

/**
 * Whether the screen is a phone held upright (`PHONE_QUERY`), following it as the phone turns.
 * What a tap does differs on a phone (it opens the detail view), and so does what the map's SVG
 * lays out itself (its lanes run in columns, `laneLayout`); the rest of the layout is CSS.
 * False where the browser has no `matchMedia`, as in unit tests.
 */
export function usePhone(): boolean {
  return useMediaQuery(PHONE_QUERY);
}

/**
 * Whether the browser matches `query`, following it as the window changes; false where it has no
 * `matchMedia`, as in unit tests.
 */
export function useMediaQuery(query: string): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const list = mediaQuery(query);
      list?.addEventListener('change', onChange);
      return () => list?.removeEventListener('change', onChange);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => mediaQuery(query)?.matches ?? false,
    () => false,
  );
}

function mediaQuery(query: string): MediaQueryList | undefined {
  return typeof window.matchMedia === 'function' ? window.matchMedia(query) : undefined;
}
