import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  adjustStat,
  type BoardView,
  correctHandSize,
  PRINTED_HAND_SIZE,
  type InvestigatorView,
  placeYourClues,
  takeOneClue,
} from '@arkham/engine';
import { Brain, Heart } from '../catalog/cardFace';
import type { SteppedStat } from '../state/gameActions';
import { deltaText, useCountChange } from '../screens/countChange';
import type { TokenDragHandlers } from '../screens/useTokenDrag';
import { useReturnToPool } from '../screens/useReturnToPool';
import { GameToken, type GameTokenKind } from '../tokens/GameToken';
import { PipRing } from './PipRing';
import printedHeart from '../symbols/printed_heart.png';
import printedBrain from '../symbols/printed_brain.png';
import { useClueDrag } from './useClueDrag';
import { CounterBubble, type BubbleSide } from '../screens/CounterBubble';
import { useDoubleTap } from '../screens/useDoubleTap';
import { usePlay } from '../screens/PlayContext';

/**
 * The counters on the card's notebook page, each a token like the ones on the table; a step plays
 * the open game's actions unless one is queued (`usePlay().busy`). A clue can be dragged off the clue count onto their location or the act
 * (`useClueDrag`), and damage, horror, a resource or the doom on their player cards back onto the
 * header's token pool, which heals, spends or removes it (`useReturnToPool`). A double tap on a counter opens its − / + bubble
 * (`CounterBubble`, M6.9), whose steps go by rule, so damage can defeat; a
 * clue goes to or comes from their location, as dragging it does, since the game's clues only
 * move between investigators and locations. The hand size, which the players discard down to in
 * the upkeep phase, shows while it isn't the printed 8, and always on the `whole` card, where the
 * players correct it for a player card the app doesn't know (`correctHandSize`).
 */
export function Counters({
  board,
  investigator,
  whole = false,
  look = 'printed',
}: {
  /** The board a clue dragged off the card lands on (`useClueDrag`). */
  board: BoardView;
  investigator: InvestigatorView;
  /** On the whole card (`InvestigatorCard`), which shows the hand size even at the printed 8. */
  whole?: boolean;
  look?: HealthLook;
}) {
  const { actions, busy } = usePlay();
  const { t } = useTranslation();
  const { id, health, damage, sanity, horror } = investigator;
  // A stepper's damage or horror defeats by the rules, so it is performed, not corrected.
  const adjust = (stat: SteppedStat, delta: number) =>
    void actions.perform(adjustStat(stat, delta, id));
  // A defeated or resigned investigator has left the game, so their counters no longer change.
  const off = busy || investigator.status !== 'active';
  const clueDrag = useClueDrag(board, id);
  const damageBack = useReturnToPool('damage', () => adjust('damage', -1));
  const horrorBack = useReturnToPool('horror', () => adjust('horror', -1));
  const resourceBack = useReturnToPool('resource', () => adjust('resource', -1));
  const doomBack = useReturnToPool('doom', () => adjust('doom', -1));
  const doom = investigator.doom ?? 0;
  const hand = investigator.handSize ?? PRINTED_HAND_SIZE;
  const dragOff = (count: number, drag: TokenDragHandlers) =>
    off || count === 0 ? undefined : drag;
  const [open, setOpen] = useState<{ kind: StatKind; anchor: Element }>();
  const at = board.locationOf(id);
  const cluesAt = at === undefined ? 0 : board.location(at).clues;
  // A clue moved to or from the location waits while the game asks something inside a resolution;
  // a question that waits for steps by hand or stands at a player window takes it. Resources,
  // damage, horror and doom are paid meanwhile either way (`AdjustInvestigator`).
  const [asking] = board.decisions;
  const cluesWait = asking !== undefined && asking.takesStepsByHand !== true;
  const bubbles: Record<StatKind, Bubble> = {
    health: {
      label: t('investigators.health'),
      value: health - damage,
      lower: { label: t('investigators.takeDamage'), disabled: off },
      raise: { label: t('investigators.healDamage'), disabled: off || damage === 0 },
      onStep: (delta) => adjust('damage', -delta),
    },
    sanity: {
      label: t('investigators.sanity'),
      value: sanity - horror,
      lower: { label: t('investigators.takeHorror'), disabled: off },
      raise: { label: t('investigators.healHorror'), disabled: off || horror === 0 },
      onStep: (delta) => adjust('horror', -delta),
    },
    clues: {
      label: t('investigators.clues'),
      value: investigator.clues,
      lower: {
        label: t('investigators.placeClue'),
        disabled: off || cluesWait || at === undefined || investigator.clues === 0,
      },
      raise: { label: t('investigators.takeClue'), disabled: off || cluesWait || cluesAt === 0 },
      onStep: (delta) =>
        void (delta < 0
          ? actions.perform(placeYourClues(1, id))
          : at && actions.perform(takeOneClue(at, id))),
    },
    resources: {
      label: t('investigators.resources'),
      value: investigator.resources,
      lower: {
        label: t('investigators.spendResource'),
        disabled: off || investigator.resources === 0,
      },
      raise: { label: t('investigators.gainResource'), disabled: off },
      onStep: (delta) => adjust('resource', delta),
    },
    doom: {
      label: t('investigators.doom'),
      value: doom,
      lower: { label: t('tokens.doom.remove'), disabled: off || doom === 0 },
      raise: { label: t('tokens.doom.add'), disabled: off },
      onStep: (delta) => adjust('doom', delta),
    },
    handSize: {
      label: t('investigators.handSize'),
      value: hand,
      lower: { label: t('investigators.lowerHandSize'), disabled: off || hand === 0 },
      raise: { label: t('investigators.raiseHandSize'), disabled: off },
      onStep: (delta) => void actions.correct(correctHandSize(id, delta)),
    },
  };
  // Not while a step is queued, nor once they left the game.
  const bubbleFor = (kind: StatKind) =>
    off ? {} : { onDoubleTap: (anchor: Element) => setOpen({ kind, anchor }) };
  // Kept open while its own step is queued (`usePlay().busy`), its buttons off, so it doesn't flicker.
  const shown = open && investigator.status === 'active' ? bubbles[open.kind] : undefined;
  return (
    <>
      <dl>
        <Stat
          kind="health"
          label={t('investigators.health')}
          value={health - damage}
          shown={t('investigators.left', { left: health - damage, max: health })}
          {...(look === 'printed' && { printed: { max: health, taken: damage } })}
          drag={dragOff(damage, damageBack.handlers)}
          {...bubbleFor('health')}
        />
        <Stat
          kind="sanity"
          label={t('investigators.sanity')}
          value={sanity - horror}
          shown={t('investigators.left', { left: sanity - horror, max: sanity })}
          {...(look === 'printed' && { printed: { max: sanity, taken: horror } })}
          drag={dragOff(horror, horrorBack.handlers)}
          {...bubbleFor('sanity')}
        />
        <Stat
          kind="clues"
          label={t('investigators.clues')}
          value={investigator.clues}
          drag={dragOff(investigator.clues, clueDrag.handlers)}
          {...bubbleFor('clues')}
        />
        <Stat
          kind="resources"
          label={t('investigators.resources')}
          short={t('investigators.resourcesShort')}
          value={investigator.resources}
          drag={dragOff(investigator.resources, resourceBack.handlers)}
          {...bubbleFor('resources')}
        />
        {/* Kept at none while its bubble is open, so the bubble's anchor stays and + can follow. */}
        {(doom > 0 || open?.kind === 'doom') && (
          <Stat
            kind="doom"
            label={t('investigators.doom')}
            value={doom}
            drag={dragOff(doom, doomBack.handlers)}
            {...bubbleFor('doom')}
          />
        )}
        {investigator.status === 'active' &&
          (whole || investigator.handSize !== undefined || open?.kind === 'handSize') && (
            <Stat
              kind="handSize"
              label={t('investigators.handSize')}
              short={t('investigators.handSizeShort')}
              value={hand}
              shown={t('investigators.handSizeOf', { count: hand })}
              {...bubbleFor('handSize')}
            />
          )}
      </dl>
      {clueDrag.shown}
      {damageBack.shown}
      {horrorBack.shown}
      {resourceBack.shown}
      {doomBack.shown}
      {open && shown && (
        <CounterBubble
          anchor={open.anchor}
          title={t('investigators.counterBubble', {
            investigator: investigator.name,
            counter: shown.label,
          })}
          counts={[{ ...shown, value: String(shown.value) }]}
          onClose={() => setOpen(undefined)}
        />
      )}
    </>
  );
}

/**
 * Where the investigator is and how their round goes: out of the game once defeated or resigned,
 * else their location, marked while it is their turn and once they have taken it.
 */
export function statusLine(
  investigator: InvestigatorView,
  onTurn: boolean,
  t: ReturnType<typeof useTranslation>['t'],
): string {
  if (investigator.status !== 'active') return t(`investigators.${investigator.status}`);
  const location = investigator.at ?? t('investigators.offMap');
  if (onTurn) return t('investigators.turnAt', { location });
  if (investigator.turnTaken) return t('investigators.turnTakenAt', { location });
  return location;
}

/**
 * How the counters show health and sanity: `printed`, the card's heart and brain in a ring of a pip
 * per point (`PipRing`), or as `tokens` beside a number like the other counters, on the panel's
 * portrait, which has no printed card under it.
 */
type HealthLook = 'printed' | 'tokens';

/**
 * The counters of an investigator's panel, which the stylesheet gives their icons by. A double tap
 * opens a − / + bubble on each, doom too, which shows once a card places it and goes when the
 * players remove it, and the hand size, which no token counts.
 */
type StatKind = 'health' | 'sanity' | 'clues' | 'resources' | 'doom' | 'handSize';

/** What a counter's bubble shows and does (`CounterBubble`): its name, count and two steps. */
interface Bubble {
  label: string;
  value: number;
  lower: BubbleSide;
  raise: BubbleSide;
  onStep: (delta: -1 | 1) => void;
}

/**
 * The token each counter counts (MD.8b), which it shows its count on. Health and sanity count the
 * damage and horror taken, but show what is left, on their printed symbol instead of the token where
 * the card is drawn (`HealthLook`).
 */
const STAT_TOKENS: Record<Exclude<StatKind, 'handSize'>, GameTokenKind> = {
  health: 'damage',
  sanity: 'horror',
  clues: 'clue',
  resources: 'resource',
  doom: 'doom',
};

/**
 * One counter of the panel (`kind`): its name (`short` where the full one does not fit its column,
 * with the full one as its title), its `value` (written as `shown` where the panel says more, such
 * as health against its maximum). Most show their count on their
 * token (`GameToken`, `STAT_TOKENS`). With `printed`, health and sanity show as the card prints them:
 * an anatomical heart or a brain with what is left on it, in a ring of a pip per point of the
 * printed maximum whose last pips, the damage or horror taken, are greyed (`PipRing`); the whole is
 * one image named by `shown` ("4/7"). The symbol also holds the printed heart or brain without
 * its number (`PRINTED_ART`), which the card pictures theme shows in place of our drawing. A
 * change of the count while it shows plays its effect (`useCountChange`).
 */
function Stat({
  kind,
  label,
  short,
  value,
  shown = String(value),
  printed,
  drag,
  onDoubleTap,
}: {
  kind: StatKind;
  label: string;
  short?: string;
  value: number;
  shown?: string;
  printed?: { max: number; taken: number };
  /**
   * Makes a token draggable off the count (`useTokenDrag`), marked `data-drag` with its kind: off
   * the printed heart or brain for health and sanity, where the damage or horror lies.
   */
  drag?: TokenDragHandlers | undefined;
  /** Opens the counter's − / + bubble on a double tap (`CounterBubble`), pointing at the counter. */
  onDoubleTap?: (counter: Element) => void;
}) {
  const origin = { x: 0, y: 0 };
  const change = useCountChange(value);
  // The bubble points at the counter's `<dd>`, not at the token tapped: a token is drawn anew on
  // each change to replay its effect, which would leave the bubble pointing at nothing.
  const tap = useDoubleTap((counter) => onDoubleTap?.(counter.closest('dd') ?? counter));
  const bubble = onDoubleTap ? { onClick: tap } : {};
  return (
    <div data-stat={kind}>
      <dt>{short ? <abbr title={label}>{short}</abbr> : label}</dt>
      <dd>
        {printed ? (
          <span
            role="img"
            aria-label={shown}
            data-printed=""
            data-drag={drag && kind}
            {...drag}
            {...bubble}
          >
            <svg viewBox={PRINTED_SYMBOL_VIEW_BOX} aria-hidden="true">
              {kind === 'health' ? (
                <Heart centre={origin} scale={1} />
              ) : (
                <Brain centre={origin} scale={1} />
              )}
              <image
                data-printed-art=""
                {...PRINTED_ART[kind === 'health' ? 'health' : 'sanity']}
              />
              <PipRing max={printed.max} taken={printed.taken} radius={PIP_RING_RADIUS} />
            </svg>
            <data key={change?.key} value={value} data-delta={deltaText(change)}>
              {value}
            </data>
          </span>
        ) : kind === 'handSize' ? (
          <span role="img" aria-label={shown} data-hand="" {...bubble}>
            <data key={change?.key} value={value} data-delta={deltaText(change)}>
              {value}
            </data>
          </span>
        ) : (
          <GameToken
            key={change?.key}
            kind={STAT_TOKENS[kind]}
            count={value}
            label={shown}
            data-delta={deltaText(change)}
            data-drag={drag && kind}
            {...drag}
            {...bubble}
          />
        )}
      </dd>
    </div>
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
