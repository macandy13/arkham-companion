import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Reliance } from '@arkham/engine';
import type { GameLogSource } from '../state/appStore';
import { automaticChanges, type AutomaticChanges } from './gameLog';
import { LineText } from './LineText';
import { Notice } from '../screens/Notice';

/**
 * How long the notice stays before it closes by itself, in seconds: the same time as
 * `--changes-notice-closes-after` (tokens.css), over which its countdown line drains.
 */
const CLOSES_AFTER_SECONDS = 10;

/**
 * What the game did by itself in the step just played (`automaticChanges`, M3.13a): the doom of
 * the mythos phase, the resources of the upkeep, one bullet a change. It asks nothing, so it never
 * holds up play: it stays at the foot of the map, like every notice, until OK, its Undo (which
 * takes the step back), a step that changes something by itself, or its countdown runs out. The
 * countdown waits while a dialog the step opened covers the board (`held`), so changes made while
 * a dialog was open still show once it closes. The countdown of
 * `CLOSES_AFTER_SECONDS` starts afresh with each notice (each notice is a new element, so its
 * line drains anew), shown as a line along its foot that drains; the players can untick "Close by itself"
 * to keep notices until OK, which holds for the rest of the game on this screen. Only a step played
 * while the screen is open shows one: the step the game opened at, or went back to with Undo, has
 * been seen before.
 */
export function ChangesNotice({
  log,
  reliance,
  onUndo,
  busy = false,
  held = false,
}: {
  log: GameLogSource;
  /** How much the players rely on the helpers, which decides the changes told (`showsNotice`). */
  reliance: Reliance;
  /** Takes back the last step, the one whose changes the notice tells. */
  onUndo: () => void;
  /** Whether a step is still being played, so Undo waits, as every Undo does. */
  busy?: boolean;
  /**
   * Whether a dialog the step opened covers the board: the countdown waits for it and starts
   * afresh once it is answered, so the players get to read the notice.
   */
  held?: boolean;
}) {
  const { t } = useTranslation();
  const changes = useMemo(
    () => automaticChanges(t, log.ctx, log.state, log.entries, reliance),
    [t, log.ctx, log.entries, log.state, reliance],
  );
  const [length, setLength] = useState(log.entries.length);
  const [shown, setShown] = useState<AutomaticChanges>();
  const [told, setTold] = useState(0);
  // Worked out while rendering rather than in an effect, so the notice shows with the step's board.
  // A later step that changes nothing by itself (answering a decision the step opened) keeps it, so
  // changes made while a dialog covered the board are still there when it closes; Undo drops it.
  if (log.entries.length !== length) {
    setLength(log.entries.length);
    if (log.entries.length < length) setShown(undefined);
    else if (changes !== undefined) {
      setShown(changes);
      setTold(told + 1);
    }
  }
  const [closesItself, setClosesItself] = useState(true);
  const counting = shown !== undefined && closesItself && !held;
  useEffect(() => {
    if (!counting) return;
    const close = setTimeout(() => setShown(undefined), CLOSES_AFTER_SECONDS * 1000);
    return () => clearTimeout(close);
  }, [counting, shown]);
  if (shown === undefined) return null;

  return (
    <Notice
      key={told}
      kicker={t('changes.label')}
      data-part="changes"
      data-closing={counting || undefined}
      actions={[
        { label: t('header.undo'), onClick: onUndo, disabled: busy },
        { label: t('notice.dismiss'), onClick: () => setShown(undefined) },
      ]}
    >
      <ul>
        {shown.lines.map((line, index) => (
          <li key={index}>
            <LineText line={line} />
          </li>
        ))}
      </ul>
      <p>{t('changes.correct')}</p>
      <label>
        <input
          type="checkbox"
          checked={closesItself}
          onChange={(event) => setClosesItself(event.target.checked)}
        />
        {t('changes.closesItself')}
      </label>
    </Notice>
  );
}
