import { Fragment, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { BoardView, EncounterCardView, Reliance } from '@arkham/engine';
import type { GameLogSource } from '../state/appStore';
import type { SkippedEffect } from '../state/gameSession';
import { automaticChanges, type AutomaticChanges } from '../log/gameLog';
import { LineText } from '../log/LineText';
import { DrawnCardLines } from '../encounter/DrawnCardLines';
import type { DrawnCard } from '../encounter/drawnCards';
import { SkippedEffectLines } from './SkippedEffectLines';
import { Notice } from './Notice';

/**
 * How long a slip that tells only what the game did stays before it closes by itself, in seconds:
 * the same time as `--changes-notice-closes-after` (tokens.css), over which its countdown line drains.
 */
const CLOSES_AFTER_SECONDS = 10;

/** One kind of news on the step slip: its kicker and its lines. */
interface Section {
  readonly kind: 'changes' | 'drawn' | 'skipped';
  readonly kicker: string;
  readonly lines: ReactNode;
}

/**
 * The one slip that tells the players what a step did without asking them anything (MI.2b): what
 * the game did by itself (`automaticChanges`, M3.13a: the doom of the mythos phase, the resources
 * of the upkeep), the encounter cards drawn and where they went, and the effects to do by hand.
 * One step used to stack a box for each; now each kind is a section of one slip under its own
 * kicker, the first naming the slip, and one OK clears them all.
 *
 * The changes are worked out here from the log, one bullet each, so only a step played while the
 * screen is open shows them: the step the game opened at, or went back to with Undo, has been seen
 * before. With them the slip offers Undo, which takes the step back. They stay until OK, Undo or a
 * step that changes something by itself, so changes made while a dialog was open still show once
 * it closes. The drawn cards and skipped effects are the last step's notices (`OpenGame.notices`),
 * which the store keeps across a reload until dismissed.
 *
 * A slip that tells only what the game did closes by itself after `CLOSES_AFTER_SECONDS`, shown
 * as a line along its foot that drains, unless the players untick "Close by itself" (for the rest
 * of the game on this screen). The countdown waits while a dialog the step opened covers the board
 * (`held`) and starts afresh once it is answered. Drawn cards and effects to do by hand ask the
 * players to act at the table, so a slip with them stays until OK.
 */
export function StepSlip({
  board,
  log,
  reliance,
  drawn,
  skipped,
  onPutIntoPlay,
  onDismiss,
  onUndo,
  busy = false,
  held = false,
}: {
  board: BoardView;
  /** The game's log, whose last steps tell the changes; none for a game without one. */
  log: GameLogSource | undefined;
  /** How much the players rely on the helpers, which decides the changes told (`showsNotice`). */
  reliance: Reliance;
  drawn: readonly DrawnCard[];
  skipped: readonly SkippedEffect[];
  onPutIntoPlay: (card: EncounterCardView) => void;
  /** Clears the last step's notices in the store; the changes this slip clears itself. */
  onDismiss: () => void;
  /** Takes back the last step, the one whose changes the slip tells. */
  onUndo: () => void;
  /** Whether a step is still being played, so Undo waits, as every Undo does. */
  busy?: boolean;
  /**
   * Whether a dialog the step opened covers the board: the countdown waits for it and starts
   * afresh once it is answered, so the players get to read the slip.
   */
  held?: boolean;
}) {
  const { t } = useTranslation();
  const [changes, clearChanges, told] = useShownChanges(log, reliance);
  const [closesItself, setClosesItself] = useState(true);
  const onlyChanges = changes !== undefined && drawn.length === 0 && skipped.length === 0;
  const counting = onlyChanges && closesItself && !held;
  useEffect(() => {
    if (!counting) return;
    const close = setTimeout(clearChanges, CLOSES_AFTER_SECONDS * 1000);
    return () => clearTimeout(close);
  }, [counting, changes, clearChanges]);

  const sections: Section[] = [];
  if (changes)
    sections.push({
      kind: 'changes',
      kicker: t('changes.label'),
      lines: (
        <>
          <ul data-part="changes">
            {changes.lines.map((line, index) => (
              <li key={index}>
                <LineText line={line} />
              </li>
            ))}
          </ul>
          <p data-part="correct">{t('changes.correct')}</p>
        </>
      ),
    });
  if (drawn.length > 0)
    sections.push({
      kind: 'drawn',
      kicker: t('encounter.drawnLabel'),
      lines: <DrawnCardLines board={board} drawn={drawn} onPutIntoPlay={onPutIntoPlay} />,
    });
  if (skipped.length > 0)
    sections.push({
      kind: 'skipped',
      kicker: t('skipped.label'),
      lines: <SkippedEffectLines skipped={skipped} />,
    });
  const [first] = sections;
  if (first === undefined) return null;

  const dismiss = () => {
    clearChanges();
    onDismiss();
  };
  return (
    <Notice
      // A new element for each step told, so the countdown line drains anew.
      key={told}
      kicker={first.kicker}
      data-part="step"
      data-closing={counting || undefined}
      actions={[
        ...(changes ? [{ label: t('header.undo'), onClick: onUndo, disabled: busy }] : []),
        { label: t('notice.dismiss'), onClick: dismiss },
      ]}
    >
      {sections.map(({ kind, kicker, lines }) => (
        <Fragment key={kind}>
          {kind !== first.kind && <p data-part="kicker">{kicker}</p>}
          {lines}
        </Fragment>
      ))}
      {onlyChanges && (
        <label>
          <input
            type="checkbox"
            checked={closesItself}
            onChange={(event) => setClosesItself(event.target.checked)}
          />
          {t('changes.closesItself')}
        </label>
      )}
    </Notice>
  );
}

/**
 * The changes the slip shows for `log`, a way to clear them and how many times changes were told
 * (which keys the slip): those of the last step played while it showed that changed something by
 * itself, until cleared or undone.
 */
function useShownChanges(
  log: GameLogSource | undefined,
  reliance: Reliance,
): [AutomaticChanges | undefined, () => void, number] {
  const { t } = useTranslation();
  const changes = useMemo(
    () => log && automaticChanges(t, log.ctx, log.state, log.entries, reliance),
    [t, log, reliance],
  );
  const length = log?.entries.length ?? 0;
  const [seen, setSeen] = useState(length);
  const [shown, setShown] = useState<AutomaticChanges>();
  const [told, setTold] = useState(0);
  // Worked out while rendering rather than in an effect, so the slip shows with the step's board.
  // A later step that changes nothing by itself (answering a decision the step opened) keeps it, so
  // changes made while a dialog covered the board are still there when it closes; Undo drops it.
  if (length !== seen) {
    setSeen(length);
    if (length < seen) setShown(undefined);
    else if (changes !== undefined) {
      setShown(changes);
      setTold(told + 1);
    }
  }
  const clear = useCallback(() => setShown(undefined), []);
  return [shown, clear, told];
}
