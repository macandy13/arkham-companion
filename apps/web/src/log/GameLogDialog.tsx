import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { RELIANCES, type Reliance } from '@arkham/engine';
import type { GameLogSource } from '../state/appStore';
import { CardDialog } from '../screens/CardDialog';
import { ConfirmDialog } from '../screens/ConfirmDialog';
import { useBackCloses } from '../screens/useBackCloses';
import { LineText } from './LineText';
import { gameLog, logSections, type LogSection, type LogStep } from './gameLog';
import './game_log.css';

/**
 * The game log (M3.8): every step of the open game (`gameLog`) in the order played,
 * under a heading per round and phase that stays at the top while its steps scroll by. It opens
 * scrolled to the end, so the newest step shows first under its own heading. Each step is one
 * list item with whose turn it was, when it was stored and a line per thing it did. Every step but the newest undo group offers to go back to it (`onGoBack`,
 * after a confirm, then the log closes), unless the screen can't take steps back now (busy), which leaves `onGoBack` out. It is not tied to a moment in the game and grows long,
 * so it is a page of its own on the card shell (`CardDialog`, without a card): the whole height of
 * a tablet at the wide dialog width, the whole screen of a phone held upright, its steps scrolling
 * inside under the scenario's name (`scenario`) and the title (game_log.css). Above the steps the
 * players choose how much they rely on the helpers (`reliance`), as the log is where they see what
 * the app did. The back gesture closes it too (`useBackCloses`).
 */
export function GameLogDialog({
  log,
  scenario,
  reliance,
  onRelianceChange,
  onGoBack,
  onClose,
}: {
  log: GameLogSource;
  /** The scenario's name, the page's kicker. */
  scenario?: string;
  /**
   * How much the players rely on the helpers, which they can change here (M1C.2d); without
   * `onRelianceChange` there is no choice to show.
   */
  reliance?: Reliance;
  onRelianceChange?: (reliance: Reliance) => void;
  onGoBack?: (stepId: string) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const steps = useRef<HTMLOListElement>(null);
  useEffect(() => {
    if (steps.current) steps.current.scrollTop = steps.current.scrollHeight;
  }, []);
  const close = useBackCloses(onClose);
  const sections = logSections(gameLog(t, log.ctx, log.state, log));
  const [goingBack, setGoingBack] = useState<LogStep>();
  const goBack = onGoBack && setGoingBack;

  return (
    <CardDialog
      name="log"
      kicker={scenario}
      title={t('log.title')}
      onCancel={(event) => {
        event.preventDefault();
        // A `ModalDialog` opened from here keeps its Escape; this keeps out any other dialog's.
        if (event.target === event.currentTarget) close();
      }}
      onClose={close}
    >
      {reliance && onRelianceChange && (
        <label>
          {t('reliance.title')}
          <select
            value={reliance}
            onChange={(event) => {
              const chosen = RELIANCES.find((level) => level === event.target.value);
              if (chosen) onRelianceChange(chosen);
            }}
          >
            {RELIANCES.map((level) => (
              <option key={level} value={level}>
                {t(`reliance.levels.${level}`)}
              </option>
            ))}
          </select>
        </label>
      )}
      <ol ref={steps}>
        {sections.map((section) => (
          <Section key={section.steps[0]?.id} section={section} onGoBack={goBack} />
        ))}
      </ol>
      {onGoBack && goingBack && (
        <ConfirmDialog
          title={t('log.goBackTitle')}
          confirmLabel={t('log.goBack')}
          onConfirm={() => {
            onGoBack(goingBack.id);
            close();
          }}
          onCancel={() => setGoingBack(undefined)}
        >
          <p>{t('log.goBackWarning', { count: goingBack.later })}</p>
        </ConfirmDialog>
      )}
    </CardDialog>
  );
}

/** One round and phase of the log: its heading, then its steps in the order played. */
function Section({
  section,
  onGoBack,
}: {
  section: LogSection;
  onGoBack?: (step: LogStep) => void;
}) {
  const { t } = useTranslation();
  const headingId = useId();
  const phase = t(`games.phases.${section.phase}`);
  return (
    <li aria-labelledby={headingId}>
      <h3 id={headingId}>
        {section.phase === 'setup' ? phase : t('log.section', { round: section.round, phase })}
      </h3>
      <ol>
        {section.steps.map((step) => (
          <Step key={step.id} step={step} onGoBack={onGoBack} />
        ))}
      </ol>
    </li>
  );
}

/**
 * One step: whose turn it was, when, and the way back to it unless it is the newest, all on one
 * heading line above its lines, so going back takes no row of its own.
 */
function Step({ step, onGoBack }: { step: LogStep; onGoBack?: (step: LogStep) => void }) {
  const { t, i18n } = useTranslation();
  const time = step.timestamp === undefined ? undefined : new Date(step.timestamp);
  const canGoBack = onGoBack !== undefined && step.later > 0;
  return (
    <li>
      {(step.actor !== undefined || time !== undefined || canGoBack) && (
        <p>
          {step.actor}
          {time && (
            <time dateTime={time.toISOString()}>
              {time.toLocaleTimeString(i18n.language, { hour: '2-digit', minute: '2-digit' })}
            </time>
          )}
          {canGoBack && (
            <button type="button" onClick={() => onGoBack(step)}>
              {t('log.goBack')}
            </button>
          )}
        </p>
      )}
      <ul>
        {step.lines.map((line, index) => (
          <li key={index}>
            <LineText line={line} />
          </li>
        ))}
      </ul>
    </li>
  );
}
