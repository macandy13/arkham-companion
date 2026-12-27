import type { CardTrigger } from '@arkham/carddata';
import type { BoardView, ReminderHolder, ReminderTrigger } from '@arkham/engine';

/**
 * What a reminder sits on, as far as the moments it can come back at go (MF.20): a card hears only
 * its own events and its investigator's turn (the engine's `hears`), so an enemy offers its
 * attack, an agenda its doom and an act its advance, while an investigator, or a card in their
 * threat area, offers their turn; an investigator also hears themselves enter a location, which a
 * card in their threat area doesn't.
 */
export type HolderKind =
  'investigator' | 'threatArea' | 'enemy' | 'location' | 'agenda' | 'act' | 'table' | 'other';

const MYTHOS_ENDS: ReminderTrigger = { on: 'phaseEnds', phase: 'mythos' };
const INVESTIGATION_ENDS: ReminderTrigger = { on: 'phaseEnds', phase: 'investigation' };
const ENEMY_PHASE_ENDS: ReminderTrigger = { on: 'phaseEnds', phase: 'enemy' };

/**
 * The moments each kind of holder hears, the most printed first (the timing census over the
 * encounter cards: the end of the turn and the round for a curse in a threat area, an attack and a
 * defeat for an enemy, entering and investigating for a location). Only moments the holder hears:
 * a curse in a threat area hears no other card's test, so it offers none.
 */
const MOMENTS: Readonly<Record<HolderKind, readonly ReminderTrigger[]>> = {
  investigator: [
    { on: 'turnEnds' },
    { on: 'roundEnds' },
    { on: 'turnBegins' },
    ENEMY_PHASE_ENDS,
    MYTHOS_ENDS,
    INVESTIGATION_ENDS,
    { on: 'entered' },
    { on: 'explored' },
  ],
  threatArea: [
    { on: 'turnEnds' },
    { on: 'roundEnds' },
    { on: 'turnBegins' },
    ENEMY_PHASE_ENDS,
    MYTHOS_ENDS,
    INVESTIGATION_ENDS,
    { on: 'explored' },
  ],
  enemy: [
    { on: 'attacked' },
    { on: 'defeated' },
    { on: 'engaged' },
    ENEMY_PHASE_ENDS,
    { on: 'evaded' },
    { on: 'tested', action: 'fight', outcome: 'pass' },
    { on: 'tested', action: 'fight', outcome: 'fail' },
    { on: 'tested', action: 'evade', outcome: 'pass' },
    { on: 'tested', action: 'evade', outcome: 'fail' },
    { on: 'roundEnds' },
    MYTHOS_ENDS,
    INVESTIGATION_ENDS,
  ],
  location: [
    { on: 'entered' },
    { on: 'tested', action: 'investigate', outcome: 'fail' },
    { on: 'turnEnds' },
    { on: 'roundEnds' },
    { on: 'tested', action: 'investigate', outcome: 'pass' },
    { on: 'cluesDiscovered' },
    { on: 'succeeded' },
    MYTHOS_ENDS,
    INVESTIGATION_ENDS,
    ENEMY_PHASE_ENDS,
    { on: 'explored' },
  ],
  agenda: [
    { on: 'roundEnds' },
    { on: 'tokensPlaced', token: 'doom' },
    { on: 'advanced' },
    MYTHOS_ENDS,
    INVESTIGATION_ENDS,
    ENEMY_PHASE_ENDS,
    { on: 'explored' },
  ],
  act: [
    { on: 'roundEnds' },
    { on: 'advanced' },
    MYTHOS_ENDS,
    INVESTIGATION_ENDS,
    ENEMY_PHASE_ENDS,
    { on: 'explored' },
  ],
  table: [
    { on: 'roundEnds' },
    { on: 'turnEnds' },
    { on: 'turnBegins' },
    ENEMY_PHASE_ENDS,
    MYTHOS_ENDS,
    INVESTIGATION_ENDS,
    { on: 'explored' },
  ],
  other: [
    { on: 'roundEnds' },
    MYTHOS_ENDS,
    INVESTIGATION_ENDS,
    ENEMY_PHASE_ENDS,
    { on: 'explored' },
  ],
};

/** How many moments the When row offers as one tap each. */
const PILLS = 3;

/** The moments a Remind dialog offers: one tap each in the When row, the rest in its ⋯ menu. */
export interface OfferedMoments {
  readonly pills: readonly ReminderTrigger[];
  readonly more: readonly ReminderTrigger[];
}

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

/**
 * The moments a holder of `kind` offers when its card's words name `named` (`reminderTriggerOf`
 * over its lines): only those the holder hears, as the card says when it acts, three as one tap each; a card
 * whose words name none (or the table, an investigator) gets the kind's three most printed and
 * every other one it hears in the ⋯ menu, those the scenario's cards wait for most (`scenario`,
 * `TableProfile.triggers`, MF.22d) first, so a scenario that ends things at the end of the
 * enemy phase offers that as one tap.
 */
export function offeredMoments(
  kind: HolderKind,
  named: readonly CardTrigger[],
  scenario: readonly CardTrigger[] = [],
): OfferedMoments {
  const heard = MOMENTS[kind].filter((moment) => namesMoment(named, moment));
  if (heard.length > 0) return { pills: heard.slice(0, PILLS), more: heard.slice(PILLS) };
  const keys = scenario.map((trigger) => triggerKey(asReminderTrigger(trigger)));
  const rank = (moment: ReminderTrigger) => {
    const at = keys.indexOf(triggerKey(moment));
    return at === -1 ? keys.length : at;
  };
  const ordered = [...MOMENTS[kind]].sort((a, b) => rank(a) - rank(b));
  return { pills: ordered.slice(0, PILLS), more: ordered.slice(PILLS) };
}

/** Whether one of `triggers` is `moment`. */
function namesMoment(triggers: readonly CardTrigger[], moment: ReminderTrigger): boolean {
  return triggers.some((trigger) => triggerKey(asReminderTrigger(trigger)) === triggerKey(moment));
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
  const key = triggerKey(asReminderTrigger(read));
  return MOMENTS[kind].find((offered) => triggerKey(offered) === key);
}
