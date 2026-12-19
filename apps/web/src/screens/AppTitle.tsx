import type { ReactNode } from 'react';
import { HomeTitle } from './HomeTitle';

/** Props of `AppTitle`. */
interface AppTitleProps {
  /** The line under the title's foot: home's tagline. */
  readonly line: ReactNode;
}

/**
 * The app's one title treatment (MI.15b): `HomeTitle` as the screen's heading with a line under
 * its foot, laid on the table. Home, its welcome page and the loading screen all open with it, so
 * the app's name has one face.
 */
export function AppTitle({ line }: AppTitleProps) {
  return (
    <hgroup data-part="app-title">
      <h1>
        <HomeTitle />
      </h1>
      <p>{line}</p>
    </hgroup>
  );
}
