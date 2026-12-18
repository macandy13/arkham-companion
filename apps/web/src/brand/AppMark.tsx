import { MARK_SIZE, MARK_STROKES, MARK_TICK_COUNT, MARK_TICKS } from './appMark';
import './mark.css';

const VIEW_BOX = `0 0 ${MARK_SIZE} ${MARK_SIZE}`;

/** Props of `Ticks`. */
interface TicksProps {
  /** How many ticks are lit: the first ones, clockwise from the top. */
  readonly lit: number;
}

/** The ring's ticks; the first `lit` are lit. */
function Ticks({ lit }: TicksProps) {
  return (
    <>
      {MARK_TICKS.map((tick, i) => (
        <line
          key={i}
          x1={tick.x1}
          y1={tick.y1}
          x2={tick.x2}
          y2={tick.y2}
          strokeWidth={tick.long ? MARK_STROKES.long : MARK_STROKES.short}
          data-lit={i < lit || undefined}
        />
      ))}
    </>
  );
}

/** A third of the ring lit, so its turning reads as a hand going round. */
const SPINNER_LIT = MARK_TICK_COUNT / 3;

/**
 * The mark's ticks at the size of a line of text, as the inline spinner beside "Loading …" on
 * paper (MD.4b). At that size the rims would close the ring, so only the ticks are drawn, made
 * bold by CSS. It turns one tick at a time; with reduced motion it stands still.
 */
export function Spinner() {
  return (
    <svg viewBox={VIEW_BOX} data-spinner="" aria-hidden="true">
      <Ticks lit={SPINNER_LIT} />
    </svg>
  );
}
