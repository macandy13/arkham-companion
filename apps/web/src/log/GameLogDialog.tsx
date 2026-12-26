import { useEffect, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { RELIANCES, type Reliance } from '@arkham/engine';
import type { PlayerEffect } from '../state/gameActions';
import type { GameLogSource } from '../state/appStore';
import { CardDialog } from '../screens/CardDialog';
import { ConfirmDialog } from '../screens/ConfirmDialog';
import { useBackCloses } from '../screens/useBackCloses';
import { LineText } from './LineText';
import { gameLog, logSections, type LogSection, type LogStep } from './gameLog';
import './game_log.css';

/**
 * How the players write a note of their own into the game log (`WriteNote`): `note` turns the
 * words into the step, `onWrite` performs it, and `busy` holds Write while a step is under way.
 */
export interface LogEntryWriting {
  readonly busy: boolean;
  readonly note: (words: string) => PlayerEffect;
  readonly onWrite: (note: PlayerEffect) => void;
}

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
 * the app did. Under the steps the players write a note of their own (`writing`, `EntryForm`), such
 * as a problem they found, kept with its time in the game and in an exported game. The steps scroll to the end again whenever a new one comes in, so the entry shows. The back
 * gesture closes it too (`useBackCloses`).
 */
export function GameLogDialog({
  log,
  scenario,
  reliance,
  onRelianceChange,
  onGoBack,
  writing,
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
  /** Without it the log only reads, as for a game that has ended. */
  writing?: LogEntryWriting;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const steps = useRef<HTMLOListElement>(null);
  const close = useBackCloses(onClose);
  const sections = logSections(gameLog(t, log.ctx, log.state, log));
  const newest = sections.at(-1)?.steps.at(-1)?.id;
  useEffect(() => {
    if (steps.current) steps.current.scrollTop = steps.current.scrollHeight;
  }, [newest]);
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
      {writing && <EntryForm writing={writing} />}
      {onGoBack && goingBack && (
        <ConfirmDialog
          kicker={t('terms.gameLog')}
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

/**
 * The line the players write a note on and Write, which writes it into the game log at this moment
 * and clears the line; Enter writes it too. Write waits for words.
 */
function EntryForm({ writing }: { writing: LogEntryWriting }) {
  const { t } = useTranslation();
  const [text, setText] = useState('');
  // Blank words make no note; the engine would refuse it (`blankNote`).
  const note = writing.busy || text.trim() === '' ? undefined : writing.note(text);
  const write = () => {
    if (!note) return;
    writing.onWrite(note);
    setText('');
  };
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        write();
      }}
    >
      <input
        type="text"
        aria-label={t('log.writeNote')}
        placeholder={t('log.notePlaceholder')}
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      {/* A plain button: the log has no central action that would earn the brass. */}
      <button type="button" disabled={note === undefined} onClick={write}>
        {t('log.write')}
      </button>
    </form>
  );
}

/**
 * One round and phase of the log: its heading, then its steps in the order played. The first
 * step's time and way back sit on the heading's line, so a step that only has those takes no row.
 */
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
  const [first] = section.steps;
  return (
    <li aria-labelledby={headingId}>
      <header>
        <h3 id={headingId}>
          {section.phase === 'setup' ? phase : t('log.section', { round: section.round, phase })}
        </h3>
        {first && <StepWhen step={first} onGoBack={onGoBack} />}
      </header>
      <ol>
        {section.steps.map((step) => (
          <Step key={step.id} step={step} onGoBack={onGoBack} whenShown={step !== first} />
        ))}
      </ol>
    </li>
  );
}

/**
 * One step: whose turn it was, when, and the way back to it unless it is the newest, all on one
 * line above its lines, so going back takes no row of its own. The first step of a section leaves
 * its time and way back to the section's heading (`whenShown` false).
 */
function Step({
  step,
  onGoBack,
  whenShown,
}: {
  step: LogStep;
  onGoBack?: (step: LogStep) => void;
  whenShown: boolean;
}) {
  const hasWhen = whenShown && (step.timestamp !== undefined || canGoBack(step, onGoBack));
  return (
    <li>
      {(step.actor !== undefined || hasWhen) && (
        <p>
          {step.actor}
          {whenShown && <StepWhen step={step} onGoBack={onGoBack} />}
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

/** Whether a step offers the way back to it: not the newest, and the screen can go back now. */
function canGoBack(
  step: LogStep,
  onGoBack?: (step: LogStep) => void,
): onGoBack is (step: LogStep) => void {
  return onGoBack !== undefined && step.later > 0;
}

/** When a step was stored and the way back to it, on its own line or on its section's heading. */
function StepWhen({ step, onGoBack }: { step: LogStep; onGoBack?: (step: LogStep) => void }) {
  const { t, i18n } = useTranslation();
  const time = step.timestamp === undefined ? undefined : new Date(step.timestamp);
  return (
    <>
      {time && (
        <time dateTime={time.toISOString()}>
          {time.toLocaleTimeString(i18n.language, { hour: '2-digit', minute: '2-digit' })}
        </time>
      )}
      {canGoBack(step, onGoBack) && (
        <button type="button" onClick={() => onGoBack(step)}>
          {t('log.goBack')}
        </button>
      )}
    </>
  );
}
