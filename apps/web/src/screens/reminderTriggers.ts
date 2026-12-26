import type { CardTrigger } from '@arkham/carddata';
import type { BoardView, ReminderHolder, ReminderTrigger } from '@arkham/engine';

/**
 * What a reminder sits on, as far as the moments it can come back at go (MF.20): a card hears only
 * its own events and its investigator's turn (the engine's `hears`), so an enemy offers its attack
 * and an agenda its doom (an act only its advance), while an investigator, or a card in their threat area, offers their turn;
 * an investigator also hears themselves enter a location, which a card in their threat area doesn't.
 */
export type HolderKind =
  'investigator' | 'threatArea' | 'enemy' | 'location' | 'agenda' | 'act' | 'table' | 'other';

/** The moments one kind of holder offers: one tap each in the When row, the rest behind ⋯. */
interface KindMoments {
  readonly pills: readonly ReminderTrigger[];
  readonly more: readonly ReminderTrigger[];
}

const MYTHOS_ENDS: ReminderTrigger = { on: 'phaseEnds', phase: 'mythos' };
const INVESTIGATION_ENDS: ReminderTrigger = { on: 'phaseEnds', phase: 'investigation' };
const ENEMY_PHASE_ENDS: ReminderTrigger = { on: 'phaseEnds', phase: 'enemy' };

/**
 * The moments each kind of holder hears, the four most printed first (the timing census over the
 * encounter cards: the end of the turn and the round for a curse in a threat area, an attack and a
 * defeat for an enemy, entering and investigating for a location), the rest behind ⋯. Only
 * moments the holder hears: a curse in a threat area hears no other card's test, so it offers none.
 */
const MOMENTS: Readonly<Record<HolderKind, KindMoments>> = {
  investigator: {
    pills: [{ on: 'turnEnds' }, { on: 'roundEnds' }, { on: 'turnBegins' }, ENEMY_PHASE_ENDS],
    more: [MYTHOS_ENDS, INVESTIGATION_ENDS, { on: 'entered' }, { on: 'explored' }],
  },
  threatArea: {
    pills: [{ on: 'turnEnds' }, { on: 'roundEnds' }, { on: 'turnBegins' }, ENEMY_PHASE_ENDS],
    more: [MYTHOS_ENDS, INVESTIGATION_ENDS, { on: 'explored' }],
  },
  enemy: {
    pills: [{ on: 'attacked' }, { on: 'defeated' }, { on: 'engaged' }, ENEMY_PHASE_ENDS],
    more: [
      { on: 'evaded' },
      { on: 'tested', action: 'fight', outcome: 'pass' },
      { on: 'tested', action: 'fight', outcome: 'fail' },
      { on: 'tested', action: 'evade', outcome: 'pass' },
      { on: 'tested', action: 'evade', outcome: 'fail' },
      { on: 'roundEnds' },
      MYTHOS_ENDS,
      INVESTIGATION_ENDS,
    ],
  },
  location: {
    pills: [
      { on: 'entered' },
      { on: 'tested', action: 'investigate', outcome: 'fail' },
      { on: 'turnEnds' },
      { on: 'roundEnds' },
    ],
    more: [
      { on: 'tested', action: 'investigate', outcome: 'pass' },
      { on: 'cluesDiscovered' },
      { on: 'succeeded' },
      MYTHOS_ENDS,
      INVESTIGATION_ENDS,
      ENEMY_PHASE_ENDS,
      { on: 'explored' },
    ],
  },
  agenda: {
    pills: [
      { on: 'roundEnds' },
      { on: 'tokensPlaced', token: 'doom' },
      { on: 'advanced' },
      MYTHOS_ENDS,
    ],
    more: [INVESTIGATION_ENDS, ENEMY_PHASE_ENDS, { on: 'explored' }],
  },
  act: {
    pills: [{ on: 'roundEnds' }, { on: 'advanced' }, MYTHOS_ENDS, INVESTIGATION_ENDS],
    more: [ENEMY_PHASE_ENDS, { on: 'explored' }],
  },
  table: {
    pills: [{ on: 'roundEnds' }, { on: 'turnEnds' }, { on: 'turnBegins' }, ENEMY_PHASE_ENDS],
    more: [MYTHOS_ENDS, INVESTIGATION_ENDS, { on: 'explored' }],
  },
  other: {
    pills: [{ on: 'roundEnds' }, MYTHOS_ENDS, INVESTIGATION_ENDS, ENEMY_PHASE_ENDS],
    more: [{ on: 'explored' }],
  },
};

/**
 * The kind of holder `holder` is: the table, an investigator, or a card by its place and type (a
 * card in a threat area hears its investigator's turn).
 */
export function holderKind(board: BoardView, holder: ReminderHolder): HolderKind {
  if (holder === 'table') return 'table';
  if ('investigator' in holder) return 'investigator';
  if (board.placeOf(holder.card).kind === 'threatArea') return 'threatArea';
  switch (board.cardFace(holder.card).type) {
    case 'enemy':
      return 'enemy';
    case 'location':
      return 'location';
    case 'agenda':
      return 'agenda';
    case 'act':
      return 'act';
    default:
      return 'other';
  }
}

/** The moments a holder of `kind` offers, as one-tap pills and the rest behind ⋯. */
export function momentsOf(kind: HolderKind): KindMoments {
  return MOMENTS[kind];
}

/**
 * A key naming `trigger`, for its translation (`reminders.moment.<key>`) and to compare two: the
 * window, then its phase, action, outcome or token, as `tested.investigate.fail`.
 */
export function triggerKey(trigger: ReminderTrigger): string {
  return [
    trigger.on,
    'phase' in trigger ? trigger.phase : undefined,
    'action' in trigger ? trigger.action : undefined,
    'outcome' in trigger ? trigger.outcome : undefined,
    'token' in trigger ? trigger.token : undefined,
  ]
    .filter((part) => part !== undefined)
    .join('.');
}

/**
 * The trigger card text names (`reminderTriggerOf`) as the engine's: the two share their shapes, so
 * this compiles only while carddata's `CardTrigger` still fits the engine's `ReminderTrigger`.
 */
function asReminderTrigger(trigger: CardTrigger): ReminderTrigger {
  return trigger;
}

/**
 * The moment a Remind dialog starts on for a holder of `kind`: the card text's own (`read`) when
 * the holder hears it, else none, so a reminder never waits for a moment its holder can't hear.
 */
export function startingTrigger(
  kind: HolderKind,
  read: CardTrigger | undefined,
): ReminderTrigger | undefined {
  if (read === undefined) return undefined;
  const { pills, more } = momentsOf(kind);
  const key = triggerKey(asReminderTrigger(read));
  return [...pills, ...more].find((offered) => triggerKey(offered) === key);
}
