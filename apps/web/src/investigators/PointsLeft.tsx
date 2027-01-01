import type { ReactNode } from 'react';
import { deltaText, useCountChange } from '../screens/countChange';
import printedBrain from '../symbols/printed_brain.png';
import printedHeart from '../symbols/printed_heart.png';
import { PipRing } from './PipRing';
import './points_left.css';

/** The two pools of points a card can lose: health to damage, sanity to horror. */
export type PointsKind = 'health' | 'sanity';

/**
 * What is left of a card's health or sanity, the one way the app shows it on investigators, allies
 * and enemies: the bare printed heart or brain with the number left on it, in a ring of a pip per
 * point whose lost ones are dark (`PipRing`). The heart or brain set in a token (`GameToken`)
 * always means the opposite, damage or horror dealt. It has no name of its own: the element it is
 * drawn in says "2 of 3 health left". It is its own size container (`points_left.css`), so the
 * stylesheet where it is used sets its width. A change of the number plays its effect.
 */
export function PointsLeft({ kind, left, max }: { kind: PointsKind; left: number; max: number }) {
  const change = useCountChange(left);
  return (
    <span data-points={kind}>
      <PrintedSymbol kind={kind} max={max} taken={max - left} />
      <data key={change?.key} value={left} data-delta={deltaText(change)}>
        {left}
      </data>
    </span>
  );
}

/**
 * The printed heart or brain in its ring of pips, without a number: decoration, as the element
 * around it says what is left. `drawing` is our own drawing of the symbol for the investigator card
 * in the card themes that draw the whole face, whose stylesheet shows one or the other.
 */
export function PrintedSymbol({
  kind,
  max,
  taken,
  drawing,
}: {
  kind: PointsKind;
  max: number;
  taken: number;
  drawing?: ReactNode;
}) {
  return (
    <svg viewBox={PRINTED_SYMBOL_VIEW_BOX} aria-hidden="true">
      {drawing}
      <image data-printed-art="" {...PRINTED_ART[kind]} />
      <PipRing max={max} taken={taken} radius={PIP_RING_RADIUS} />
    </svg>
  );
}

/** The square around the heart's and brain's drawings (`Heart`, `Brain`), centred on the origin. */
const PRINTED_SYMBOL_VIEW_BOX = '-15 -15 30 30';

/** The pips' circle round the heart or brain, in its drawing's units: just clear of the symbol. */
const PIP_RING_RADIUS = 17;

/** The symbol's size in scan units, which must stay in step with `--investigator-symbol-size`. */
const SYMBOL_SCAN_SIZE = 36;

/** The width of the symbol's own units (`PRINTED_SYMBOL_VIEW_BOX`). */
const SYMBOL_UNITS = 30;

/**
 * How many scan units (`--scan-unit`, a 419th of the card's width) one unit of the symbol is, on
 * the banner and the whole card alike.
 */
const SCAN_UNITS_PER_SYMBOL_UNIT = SYMBOL_SCAN_SIZE / SYMBOL_UNITS;

/**
 * The printed heart and brain without their number, for the card pictures theme: combined from
 * the ArkhamDB scans of 56 investigators, each pixel taken from the scans whose printed maximum
 * leaves it uncovered. Each is placed by the box it was cut from on the scan (in scan units),
 * relative to where the scan prints the symbol's centre, so on the whole card it lies exactly
 * over the printed one and covers its maximum.
 */
const PRINTED_ART = {
  health: printedArt(
    printedHeart,
    { left: 289, top: 240, right: 321, bottom: 275 },
    { x: 305, y: 258 },
  ),
  sanity: printedArt(
    printedBrain,
    { left: 328, top: 242, right: 367, bottom: 275 },
    { x: 347, y: 259 },
  ),
};

function printedArt(
  href: string,
  box: { left: number; top: number; right: number; bottom: number },
  centre: { x: number; y: number },
) {
  return {
    href,
    x: (box.left - centre.x) / SCAN_UNITS_PER_SYMBOL_UNIT,
    y: (box.top - centre.y) / SCAN_UNITS_PER_SYMBOL_UNIT,
    width: (box.right - box.left) / SCAN_UNITS_PER_SYMBOL_UNIT,
    height: (box.bottom - box.top) / SCAN_UNITS_PER_SYMBOL_UNIT,
  };
}
