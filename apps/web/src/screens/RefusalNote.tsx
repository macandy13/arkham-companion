import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { BoardView, Rejection } from '@arkham/engine';
import { NotesOnTable, type Note } from './PinnedNotes';
import { rejectionText } from './rejectionText';

/**
 * How long a refusal's note stays, in milliseconds (MT.5): shorter than a step's notes, as it only
 * says why nothing happened; `--pinned-refusal-closes` is the same time for its pocket watch.
 */
export const REFUSAL_NOTE_MS = 4000;

/**
 * Says why the last action was refused (`OpenGame.rejection`) on a note pinned to the control the
 * player pressed (MT.5, design C of "Smaller self-closing notifications"), in red ink, "Not
 * possible" over the reason (`rejectionText`). It leaves the board free and closes by itself after
 * `REFUSAL_NOTE_MS` (`onDismiss`), or at a tap off it, as a step's notes do. Where the pressed
 * control no longer shows (a dialog that closed with the press), `onUnpinnable` says so before
 * anything is drawn, and the screen shows the refusal's page instead (`RefusalPage`).
 */
export function RefusalNote({
  rejection,
  board,
  pressed,
  onDismiss,
  onUnpinnable,
}: {
  rejection: Rejection;
  board: BoardView;
  /** The control pressed last (`usePressedControl`). */
  pressed: () => Element | undefined;
  onDismiss: () => void;
  onUnpinnable: () => void;
}) {
  const { t, i18n } = useTranslation();
  // Numbered, so a refusal that follows while one shows starts its own time and watch.
  const [shown, setShown] = useState<{ note: Note; count: number }>();
  const reason = rejectionText(t, i18n.language, board, rejection);
  const unpinnable = useRef(onUnpinnable);
  useEffect(() => {
    unpinnable.current = onUnpinnable;
  });
  // Looked for in the next frame, as a step's notes are, once the screen has settled after the
  // press (a menu closing with it).
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const control = pressed();
      if (control === undefined || !control.isConnected || control.getClientRects().length === 0) {
        unpinnable.current();
        return;
      }
      const note: Note = {
        anchor: {
          key: control,
          box: () => control.getBoundingClientRect(),
          mark: { kind: 'ring' },
        },
        lines: [reason],
        origins: [],
      };
      setShown((before) => ({ note, count: (before?.count ?? 0) + 1 }));
    });
    return () => cancelAnimationFrame(frame);
  }, [pressed, reason, rejection]);
  if (shown === undefined) return null;
  return (
    <NotesOnTable
      key={shown.count}
      notes={[shown.note]}
      kicker={t('toast.label')}
      ms={REFUSAL_NOTE_MS}
      tone="refusal"
      onClosed={onDismiss}
    />
  );
}
