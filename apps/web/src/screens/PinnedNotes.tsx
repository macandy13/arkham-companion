import { useEffect, useId, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { assertNever } from '@arkham/util';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import type { LogLine } from '../log/gameLog';
import { lengthInPixels } from './PaperBubble';
import type { InstanceId, MapId } from '@arkham/engine';
import { anchorOf, type Anchor } from './pinned_places';
import './pinned_notes.css';

/**
 * How long the notes stay, in milliseconds, while no one holds them: long enough to read two or
 * three short lines at the table, short enough that they are gone before the next step.
 */
export const PINNED_NOTES_MS = 5000;

/** The lines pinned to one place on the screen, in the order the step did them. */
interface Note {
  readonly anchor: Anchor;
  readonly lines: readonly LogLine[];
}

/**
 * The changes of one step as notes pinned where they happened (MT.1, design C of "Smaller
 * self-closing notifications"): a paper slip beside each place the step changed, the agenda, an
 * investigator, a pile, a location, pointing at it while a ring lights it, the lines about that
 * place on it. The slips leave the board free and close by themselves after `PINNED_NOTES_MS`
 * (`onClosed`, as the page's Done would), a brass pocket watch in their corner running down; a press or the pointer
 * on one holds them all until it leaves. A tap on a slip opens the step's page (`onOpen`), to read
 * it whole or set something right by hand.
 *
 * Every line needs a place on the screen (`anchorOf`: the place itself, the map's edge towards a
 * tile panned out of view, another map's tab, the middle of the line between two locations); when
 * one has none (a card that left play), `onUnpinnable` says so before anything is drawn, and the
 * page tells the step instead.
 */
export function PinnedNotes({
  lines,
  kicker,
  onClosed,
  onOpen,
  onUnpinnable,
  mapOf,
}: {
  lines: readonly LogLine[];
  /** The round and phase the step ended in ("Round 2, Mythos"), over each note's lines. */
  kicker: string;
  onClosed: () => void;
  onOpen: () => void;
  onUnpinnable: () => void;
  /** The map a card lies on, to pin a change on a map not shown to that map's tab. */
  mapOf: (card: InstanceId) => MapId | undefined;
}) {
  const [notes, setNotes] = useState<readonly Note[]>();
  const unpinnable = useRef(onUnpinnable);
  const mapOfNow = useRef(mapOf);
  useEffect(() => {
    unpinnable.current = onUnpinnable;
    mapOfNow.current = mapOf;
  });
  // Looked for in the next frame, once the board this step changed is laid out: a place the step
  // brought in (an enemy spawned) has no element before that.
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const found = notesOf(lines, document, mapOfNow.current);
      if (found === undefined) unpinnable.current();
      else setNotes(found);
    });
    return () => cancelAnimationFrame(frame);
  }, [lines]);
  const [held, setHeld] = useState(false);
  const closed = useRef(onClosed);
  useEffect(() => {
    closed.current = onClosed;
  });
  // What is left of their time, kept across a hold, as their pocket watch stops while held too.
  const left = useRef(PINNED_NOTES_MS);
  useEffect(() => {
    if (notes === undefined || held) return;
    const started = performance.now();
    const timer = setTimeout(() => closed.current(), left.current);
    return () => {
      clearTimeout(timer);
      left.current -= performance.now() - started;
    };
  }, [notes, held]);
  // A resize or a scroll moves the places under the notes, so each note follows its own.
  const [, setMoved] = useState(0);
  useEffect(() => {
    const moved = () => setMoved((count) => count + 1);
    window.addEventListener('resize', moved);
    document.addEventListener('scroll', moved, true);
    return () => {
      window.removeEventListener('resize', moved);
      document.removeEventListener('scroll', moved, true);
    };
  }, []);
  if (notes === undefined) return null;
  return createPortal(
    <section
      data-part="pinned-notes"
      aria-live="polite"
      {...(held && { 'data-held': true })}
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onPointerDown={() => setHeld(true)}
    >
      {notes.map((note, at) => (
        <PinnedNote key={at} note={note} kicker={kicker} onOpen={onOpen} />
      ))}
    </section>,
    document.body,
  );
}

/**
 * The step's lines grouped by the element each is pinned to, in the order the step first touched
 * each place; `undefined` as soon as one line has none on the screen.
 */
function notesOf(
  lines: readonly LogLine[],
  root: ParentNode,
  mapOf: (card: InstanceId) => MapId | undefined,
): readonly Note[] | undefined {
  const notes: { anchor: Anchor; lines: LogLine[] }[] = [];
  for (const line of lines) {
    const anchor = line.place && anchorOf(line.place, root, mapOf);
    if (anchor === undefined) return undefined;
    const note = notes.find((each) => each.anchor.key === anchor.key);
    if (note) note.lines.push(line);
    else notes.push({ anchor, lines: [line] });
  }
  return notes;
}

/**
 * One note: the kicker over its lines on a slip below its place (above where there is no room
 * below), kept on the screen, its point on the place, and its mark: a ring around the place, or an arrow on the map's edge towards it. Placed
 * by custom properties, as a paper bubble is (`PaperBubble`).
 */
function PinnedNote({ note, kicker, onOpen }: { note: Note; kicker: string; onOpen: () => void }) {
  const { t } = useTranslation();
  const heading = useId();
  const slip = useRef<HTMLElement>(null);
  const mark = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const element = slip.current;
    if (!element) return;
    const target = note.anchor.box();
    const { width, height } = element.getBoundingClientRect();
    const margin = lengthInPixels(getComputedStyle(element).getPropertyValue('--bubble-margin'));
    const centre = target.left + target.width / 2;
    const left = Math.max(margin, Math.min(window.innerWidth - width - margin, centre - width / 2));
    const below = target.bottom + height + margin <= window.innerHeight;
    element.style.setProperty('--bubble-left', `${left}px`);
    element.style.setProperty(
      '--bubble-top',
      `${below ? target.bottom + margin : target.top - height - margin}px`,
    );
    element.style.setProperty('--bubble-arrow', `${centre - left}px`);
    element.toggleAttribute('data-below', below);
    mark.current?.style.setProperty('--ring-left', `${target.left}px`);
    mark.current?.style.setProperty('--ring-top', `${target.top}px`);
    mark.current?.style.setProperty('--ring-width', `${target.width}px`);
    mark.current?.style.setProperty('--ring-height', `${target.height}px`);
  });
  return (
    <>
      <Mark mark={note.anchor.mark} at={mark} />
      <aside ref={slip} aria-labelledby={heading} data-bubble="note">
        <h2 id={heading}>{kicker}</h2>
        <span data-part="pinned-watch" aria-hidden="true" />
        <button type="button" title={t('pinnedNotes.open')} onClick={onOpen}>
          {note.lines.map((line, at) => (
            <span key={at}>
              {line.text}
              {/* The step of the round is the kicker; a card behind a change is worth naming. */}
              {line.cause !== undefined && line.step === undefined && (
                <> {t('log.because', { cause: line.cause })}</>
              )}
            </span>
          ))}
        </button>
      </aside>
    </>
  );
}

/**
 * The mark beside a note's place: a ring around it, an arrow on the map's edge pointing towards it,
 * or none (the middle of the line between two locations).
 */
function Mark({ mark, at }: { mark: Anchor['mark']; at: RefObject<HTMLSpanElement | null> }) {
  switch (mark.kind) {
    case 'ring':
      return <span ref={at} data-part="pinned-ring" />;
    case 'edge':
      return <span ref={at} data-part="pinned-edge" data-side={mark.side} />;
    case 'none':
      return null;
    default:
      return assertNever(mark);
  }
}
