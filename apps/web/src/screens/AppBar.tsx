import { createContext, useContext, useLayoutEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, NavLink, useLocation, type Location } from 'react-router';
import { Menu } from './Menu';
import { OfflineMark } from './OfflineMark';
import './app_bar.css';

/**
 * What the app bar shows for the open screen (MD.3a): its name, a line under it, and the screen
 * the back chevron leads up to. Home sets none, so its bar holds only the ⋮ menu.
 */
export interface AppBarContent {
  readonly title: string;
  readonly subtitle?: string;
  /** Route of the screen above this one; the chevron goes there rather than back in history, so a deep link still has a way up. */
  readonly up: string;
  /**
   * The bar's name is the screen's heading (`h1`), for a page whose paper starts straight with its
   * content (Settings, Collection, MI.16a) instead of naming itself a second time.
   */
  readonly heading?: boolean;
  /**
   * A place opened from anywhere (Settings from the game's menu or the app bar's, Collection from
   * the wizard): the chevron returns to the page whose link opened it (`ReturnState`), and goes
   * `up` only when no link said where from (a deep link).
   */
  readonly returns?: boolean;
}

/**
 * Where a place was opened from, carried in the router's location state by the link that opened
 * it (`useReturnHere`). It nests, so Settings → Collection → back → back still ends where
 * Settings was opened.
 */
export interface ReturnState {
  /** Path and search of the page that opened the place. */
  readonly returnTo: string;
  /** That page's own return state, given back to it on the way back. */
  readonly returnState?: ReturnState;
}

function returnStateOf(location: Location): ReturnState | undefined {
  const state: unknown = location.state;
  // The browser keeps the state across reloads and app versions, so check its shape first.
  return typeof state === 'object' &&
    state !== null &&
    'returnTo' in state &&
    typeof state.returnTo === 'string'
    ? (state as ReturnState)
    : undefined;
}

/**
 * The location state for a link to a place (Settings, Collection), so its chevron comes back to
 * this page.
 */
export function useReturnHere(): ReturnState {
  const location = useLocation();
  return {
    returnTo: location.pathname + location.search,
    returnState: returnStateOf(location),
  };
}

/** Lets a screen name itself in the app bar the layout draws above it (`useAppBar`). */
const AppBarContext = createContext<(content: AppBarContent | undefined) => void>(() => undefined);

/**
 * Names the open screen in the app bar while it is mounted. The bar sits outside the screen's
 * paper page (`#app > main`), so the screen hands its title up instead of drawing it.
 */
export function useAppBar({ title, subtitle, up, heading, returns }: AppBarContent) {
  const show = useContext(AppBarContext);
  // Before paint, so a screen never shows a frame of the app's title without its chevron.
  useLayoutEffect(() => {
    show({ title, subtitle, up, heading, returns });
    return () => show(undefined);
  }, [show, title, subtitle, up, heading, returns]);
}

/**
 * The bar on the table over every screen outside play (design language "Screens"): a back
 * chevron up to the screen above, the screen's name in the display face with its subtitle, an
 * "Offline" mark while there is no network (`OfflineMark`), and a ⋮ menu with the app's places.
 * `children` is the screen below, which names itself with `useAppBar`.
 */
export function AppBarFrame({ children }: { readonly children: ReactNode }) {
  const { t } = useTranslation();
  const [content, setContent] = useState<AppBarContent>();
  // A new screen starts with the menu closed, however the players left the last one.
  const location = useLocation();
  const { key } = location;
  const from = returnStateOf(location);
  return (
    <AppBarContext.Provider value={setContent}>
      <header>
        {content &&
          (content.returns && from ? (
            <Link
              to={from.returnTo}
              state={from.returnState}
              data-icon="back"
              aria-label={t('appBar.up')}
            />
          ) : (
            <Link to={content.up} data-icon="back" aria-label={t('appBar.up')} />
          ))}
        {/* Home names the app in its own title, so its bar holds only the menu. */}
        <div>
          {content && (content.heading ? <h1>{content.title}</h1> : <p>{content.title}</p>)}
          {content?.subtitle && <p>{content.subtitle}</p>}
        </div>
        <OfflineMark />
        <AppMenu key={key} />
      </header>
      {children}
    </AppBarContext.Provider>
  );
}

/** The app bar's ⋮ menu: the app's places (Your games, Settings, About). */
function AppMenu() {
  const { t } = useTranslation();
  const here = useReturnHere();
  const location = useLocation();
  // Opening a place from itself keeps its way back rather than pointing at itself.
  const backFrom = (path: string) => (location.pathname === path ? returnStateOf(location) : here);
  return (
    <Menu icon="more" label={t('header.menu')} navLabel={t('nav.label')}>
      {() => (
        <ul>
          <li>
            <NavLink to="/" end data-icon="games">
              {t('appBar.games')}
            </NavLink>
          </li>
          <li>
            <NavLink to="/settings" state={backFrom('/settings')} data-icon="settings">
              {t('settings.title')}
            </NavLink>
          </li>
          <li>
            <NavLink to="/about" state={backFrom('/about')} data-icon="about">
              {t('about.title')}
            </NavLink>
          </li>
        </ul>
      )}
    </Menu>
  );
}
