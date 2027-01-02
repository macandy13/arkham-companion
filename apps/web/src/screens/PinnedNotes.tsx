import { useEffect, useId, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { assertNever } from '@arkham/util';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import type { LogLine } from '../log/gameLog';
import { lengthInPixels } from './PaperBubble';
import type { InstanceId, MapId } from '@arkham/engine';
import { anchorOf, type Anchor } from './pinned_places';
import { usePhone } from './usePhone';
import './pinned_notes.css';

/**
 * How long the notes stay, in milliseconds, while no one holds them: long enough to read two or
 * three short lines at the table, short enough that they are gone before the next step.
 */
export const PINNED_NOTES_MS = 5000;

/**
 * How many notes show at once, a wave (MT.4): a busy step changes more places than the table can
 * take in at a glance, so the rest follow in the order the step did them, each wave for its own
 * `PINNED_NOTES_MS`. Fewer on a phone, where two slips already cover much of the map.
 */
export const PINNED_WAVE = { tablet: 4, phone: 2 } as const;

/**
 * The lines pinned to one place on the screen, in the order the step did them, and the places in
 * sight their changes came from (MT.3), each outlined and joined to the note's place by a trail.
 */
interface Note {
  readonly anchor: Anchor;
  readonly lines: readonly LogLine[];
  readonly origins: readonly Anchor[];
}

/**
 * The changes of one step as notes pinned where they happened (MT.1, design C of "Smaller
 * self-closing notifications"): a paper slip beside each place the step changed, the agenda, an
 * investigator, a pile, a location, pointing at it while a ring lights it, the lines about that
 * place on it. The slips leave the board free and close by themselves after `PINNED_NOTES_MS`
 * (`onClosed`, as the page's Done would), a pocket watch on their corner running down; a press or
 * the pointer on one holds them all until it leaves. A tap on a slip opens the step's page
 * (`onOpen`), to read it whole or set something right by hand. More places than a wave holds
 * (`PINNED_WAVE`) show in waves, one after the other; a tap anywhere off the notes moves on to the
 * next wave at once, or closes the last.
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
  const perWave = PINNED_WAVE[usePhone() ? 'phone' : 'tablet'];
  const [wave, setWave] = useState(0);
  const closed = useRef(onClosed);
  useEffect(() => {
    closed.current = onClosed;
  });
  // What is left of a wave's time, kept across a hold, as their pocket watch stops while held too;
  // tied to its wave, so the next wave starts with its full time.
  const left = useRef({ wave: 0, ms: PINNED_NOTES_MS });
  const waves = notes === undefined ? 0 : Math.ceil(notes.length / perWave);
  const onward = useRef(() => {});
  useEffect(() => {
    onward.current = () => {
      left.current = { wave: wave + 1, ms: PINNED_NOTES_MS };
      if (wave + 1 < waves) setWave(wave + 1);
      else closed.current();
    };
  });
  useEffect(() => {
    if (notes === undefined || held) return;
    const started = performance.now();
    const timer = setTimeout(() => onward.current(), left.current.ms);
    return () => {
      clearTimeout(timer);
      if (left.current.wave === wave) left.current.ms -= performance.now() - started;
    };
  }, [notes, held, wave]);
  const section = useRef<HTMLElement>(null);
  useEffect(() => {
    if (notes === undefined) return;
    const skip = (event: PointerEvent) => {
      if (event.target instanceof Node && section.current?.contains(event.target)) return;
      onward.current();
    };
    document.addEventListener('pointerdown', skip);
    return () => document.removeEventListener('pointerdown', skip);
  }, [notes]);
  if (notes === undefined) return null;
  return createPortal(
    <section
      ref={section}
      data-part="pinned-notes"
      aria-live="polite"
      {...(held && { 'data-held': true })}
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onPointerDown={() => setHeld(true)}
    >
      {notes.slice(wave * perWave, (wave + 1) * perWave).map((note, at) => (
        // Keyed by the wave too, so each wave's watches start full.
        <PinnedNote key={`${wave}:${at}`} note={note} kicker={kicker} onOpen={onOpen} />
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
  const notes: { anchor: Anchor; lines: LogLine[]; origins: Anchor[] }[] = [];
  for (const line of lines) {
    const anchor = line.place && anchorOf(line.place, root, mapOf);
    if (anchor === undefined) return undefined;
    const found = notes.find((each) => each.anchor.key === anchor.key);
    const note = found ?? { anchor, lines: [], origins: [] };
    if (!found) notes.push(note);
    note.lines.push(line);
    // Only a place that shows where it is gets a trail: an edge or a tab would point nowhere.
    const origin = line.origin && anchorOf(line.origin, root, mapOf);
    if (
      origin?.mark.kind === 'ring' &&
      origin.key !== anchor.key &&
      !note.origins.some(({ key }) => key === origin.key)
    )
      note.origins.push(origin);
  }
  return notes;
}

/**
 * One note: the kicker over its lines on a slip below its place (above where there is no room
 * below), kept on the screen, its point on the place, and its mark: a ring around the place, or an
 * arrow on the map's edge towards it; a dashed outline on each place its changes came from, a trail
 * from there to the place (MT.3). Placed
 * by custom properties, as a paper bubble is (`PaperBubble`).
 */
function PinnedNote({ note, kicker, onOpen }: { note: Note; kicker: string; onOpen: () => void }) {
  const { t } = useTranslation();
  const heading = useId();
  const slip = useRef<HTMLElement>(null);
  const mark = useRef<HTMLSpanElement>(null);
  const outlines = useRef<HTMLSpanElement>(null);
  const trails = useRef<SVGSVGElement>(null);
  const place = () => {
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
    const to = centreOf(target);
    note.origins.forEach((origin, at) => {
      const box = origin.box();
      const from = centreOf(box);
      const outline = outlines.current?.children[at];
      if (outline instanceof HTMLElement) {
        outline.style.setProperty('--ring-left', `${box.left}px`);
        outline.style.setProperty('--ring-top', `${box.top}px`);
        outline.style.setProperty('--ring-width', `${box.width}px`);
        outline.style.setProperty('--ring-height', `${box.height}px`);
      }
      const trail = trails.current?.children[at];
      trail?.setAttribute('x1', `${from.x}`);
      trail?.setAttribute('y1', `${from.y}`);
      trail?.setAttribute('x2', `${to.x}`);
      trail?.setAttribute('y2', `${to.y}`);
    });
  };
  useLayoutEffect(place);
  // Each frame again while the note shows: a token still gliding to its new place, a scroll or a
  // resize moves the places under the notes, and each note follows its own.
  const follow = useRef(place);
  useEffect(() => {
    follow.current = place;
  });
  useEffect(() => {
    let frame = requestAnimationFrame(function tick() {
      follow.current();
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  return (
    <>
      {note.origins.length > 0 && (
        <>
          <svg ref={trails} data-part="pinned-trails" aria-hidden="true">
            {note.origins.map((_, at) => (
              <line key={at} />
            ))}
          </svg>
          <span ref={outlines} data-part="pinned-origins">
            {note.origins.map((_, at) => (
              <span key={at} data-part="pinned-origin" />
            ))}
          </span>
        </>
      )}
      <Mark mark={note.anchor.mark} at={mark} />
      <aside ref={slip} aria-labelledby={heading} data-bubble="note">
        <h2 id={heading}>{kicker}</h2>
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

function centreOf(box: DOMRect): { x: number; y: number } {
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
}
