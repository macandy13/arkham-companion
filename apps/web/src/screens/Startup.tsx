import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Spinner } from '../brand/AppMark';
import { AppTitle } from './AppTitle';
import './startup.css';

/** What the app loads before its first screen, in the order the loading screen lists it. */
const STARTUP_STEPS = ['games', 'cards'] as const;

/** One step of the start-up: the saved games, or the card data. */
export type StartupStep = (typeof STARTUP_STEPS)[number];

/**
 * The work behind each start-up step (`main.tsx` builds it). A step that fails still ends the
 * start-up, so the app opens offline; the screen that needs it shows its own error.
 */
export type StartupTasks = Readonly<Record<StartupStep, () => Promise<unknown>>>;

/** Props of `Startup`. */
interface StartupProps {
  readonly tasks: StartupTasks;
  /** The app, shown once every step has finished. */
  readonly children: ReactNode;
}

/**
 * Runs the start-up steps once and shows the loading screen (MD.4b) until all of them have
 * finished, then the app.
 */
export function Startup({ tasks, children }: StartupProps) {
  const [finished, setFinished] = useState<ReadonlySet<StartupStep>>(new Set());

  useEffect(() => {
    let current = true;
    for (const step of STARTUP_STEPS) {
      tasks[step]()
        .catch((error: unknown) => console.warn(`Start-up step "${step}" failed.`, error))
        .finally(() => current && setFinished((done) => new Set(done).add(step)));
    }
    return () => {
      current = false;
    };
  }, [tasks]);

  return finished.size < STARTUP_STEPS.length ? <StartupScreen finished={finished} /> : children;
}

/** Props of `StartupScreen`. */
interface StartupScreenProps {
  /** The steps that have finished, whether they succeeded or not. */
  readonly finished: ReadonlySet<StartupStep>;
}

/**
 * The loading screen on the table (design language "Screens"): the app's title as home has it
 * (`AppTitle`, MI.15b), the turning spinner with its word, and the steps, each ticked off when
 * done; an empty progress bar beside them counts the finished steps for assistive technology,
 * so the steps stay a list of their own.
 */
function StartupScreen({ finished }: StartupScreenProps) {
  const { t } = useTranslation();
  return (
    <main id="startup" aria-busy="true">
      <AppTitle line={t('home.tagline')} />
      <p>
        <Spinner />
        {t('startup.tagline')}
      </p>
      <div
        role="progressbar"
        aria-label={t('startup.progress')}
        aria-valuemin={0}
        aria-valuemax={STARTUP_STEPS.length}
        aria-valuenow={finished.size}
      />
      <ul aria-label={t('startup.steps')}>
        {STARTUP_STEPS.map((step) => (
          <li key={step} data-done={finished.has(step) || undefined}>
            {t(`startup.step.${step}`)}
          </li>
        ))}
      </ul>
    </main>
  );
}
