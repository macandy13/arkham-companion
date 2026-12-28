import { withoutKey } from '@arkham/util';
import type { AddReminder, BlankCard, RemoveReminder } from './commands';
import { isInPlay } from './doom';
import type { ReminderAdded, ReminderRemoved } from './events';
import { reminderId, type InstanceId, type InvestigatorId, type ReminderId } from './ids';
import { activeInvestigator } from './investigators';
import { isBlankedByReminder, requireCard } from './lookup';
import { CommandRejected } from './rejection';
import type { ReminderTrigger } from './reminders_due';
import type { GameMeta, GameState } from './state';

/** What a reminder sits on: a card in play, an investigator, or the table as a whole. */
export type ReminderHolder = { card: InstanceId } | { investigator: InvestigatorId } | 'table';

/**
 * When a reminder expires on its own: at the end of the turn, the phase or the round, or never
 * before the scenario ends ('scenario'), so the players remove it when the card says it ends.
 * A reminder on a card also expires as that card leaves play (RR "Leaves Play").
 */
export type ReminderEnd = 'turn' | 'phase' | 'round' | 'scenario';

/**
 * A lasting effect the app keeps in view for the players, who still apply it themselves: "until
 * the end of the round", "this location gains …", a state a card gives a location. Added by
 * `AddReminder` and removed by `RemoveReminder` or as it ends (`ReminderEnd`), in the reducer.
 */
export interface Reminder {
  id: ReminderId;
  on: ReminderHolder;
  /** The card whose effect this is, when it is not the holder itself. */
  cause?: InstanceId;
  /**
   * A line copied from the card that caused it, or the few words a player typed. Absent only on a
   * blank reminder, which the screen names itself.
   */
  text?: string;
  /**
   * `text` is an i18n key the app translates, not words to show as they are: set on a reminder a
   * card effect adds ("Remember that you …", `rememberThat`), as card data holds no words.
   */
  textIsKey?: true;
  /**
   * The holding card's text box counts as blank while this lasts (`BlankCard`, read by
   * `isBlank`): the one reminder the engine applies itself.
   */
  blank?: true;
  ends: ReminderEnd;
  /**
   * When it comes back to the players, who then keep it for the next time, remove it or discard
   * its card (`reminderDueDecision`, MF.20): "at the end of your turn", "after this enemy
   * attacks". Absent on a reminder that is only kept in view.
   */
  trigger?: ReminderTrigger;
}

/** A reminder with words, as the players read it (`remindersOn`): every reminder but a blank one. */
export type WordedReminder = Reminder & { text: string };

/** The timing points that end reminders: the end of a turn, of a phase, of a round. */
type ReminderTimingPoint = Exclude<ReminderEnd, 'scenario'>;

/**
 * What ends with each timing point (RR "Lasting Effects"). A turn always ends before its phase and
 * a phase with its round, so the longer points also close the shorter reminders, should one be
 * left.
 */
const ENDS_WITH: Record<ReminderTimingPoint, readonly ReminderEnd[]> = {
  turn: ['turn'],
  phase: ['turn', 'phase'],
  round: ['turn', 'phase', 'round'],
};

/** `GameMeta` with `reminders` set to `kept`, or without the key once none is left. */
function withReminders(meta: GameMeta, kept: Reminder[]): GameMeta {
  return kept.length > 0 ? { ...meta, reminders: kept } : withoutKey(meta, 'reminders');
}

/** `GameMeta` without the reminders that end at `point` (`ENDS_WITH`). */
export function withoutRemindersEndingAt(meta: GameMeta, point: ReminderTimingPoint): GameMeta {
  if (!meta.reminders) return meta;
  return withReminders(
    meta,
    meta.reminders.filter(({ ends }) => !ENDS_WITH[point].includes(ends)),
  );
}

/** The card a reminder sits on, if it sits on one. */
function heldByCard(on: ReminderHolder): InstanceId | undefined {
  return typeof on !== 'string' && 'card' in on ? on.card : undefined;
}

/** The investigator a reminder sits on, if it sits on one. */
function heldByInvestigator(on: ReminderHolder): InvestigatorId | undefined {
  return typeof on !== 'string' && 'investigator' in on ? on.investigator : undefined;
}

/** The reminder held by `on` sits on `holder`: the same card, the same investigator or the table. */
function isOn(on: ReminderHolder, holder: ReminderHolder): boolean {
  if (on === 'table' || holder === 'table') return on === holder;
  return (
    heldByCard(on) === heldByCard(holder) && heldByInvestigator(on) === heldByInvestigator(holder)
  );
}

/**
 * `GameMeta` without the reminders on `holder`: a card that left play (RR "Leaves Play") or an
 * investigator who left the scenario, whose reminders nobody needs any more.
 */
export function withoutRemindersOn(
  meta: GameMeta,
  holder: { card: InstanceId } | { investigator: InvestigatorId },
): GameMeta {
  const reminders = meta.reminders;
  if (!reminders) return meta;
  const gone = ({ on }: Reminder) => isOn(on, holder);
  return reminders.some(gone)
    ? withReminders(
        meta,
        reminders.filter((r) => !gone(r)),
      )
    : meta;
}

/** The reminders with words, oldest first (`BoardView.reminders`): every reminder but a blank one. */
export function wordedReminders(meta: GameMeta): readonly WordedReminder[] {
  return (meta.reminders ?? []).filter(
    (reminder): reminder is WordedReminder => reminder.text !== undefined,
  );
}

/**
 * The reminders with words on `holder`, in the order they were added (`BoardView.remindersOn`).
 * A blank one is left out: the card's view says it is blank (`CardFaceView.blank`).
 */
export function remindersOn(meta: GameMeta, holder: ReminderHolder): readonly WordedReminder[] {
  return wordedReminders(meta).filter((reminder) => isOn(reminder.on, holder));
}

/** `GameState` without the reminders on the card `cardId` once it is out of play. */
export function withoutRemindersOnCardOutOfPlay(state: GameState, cardId: InstanceId): GameState {
  const card = state.cards[cardId];
  if (!state.meta.reminders || !card || isInPlay(state, card)) return state;
  return { ...state, meta: withoutRemindersOn(state.meta, { card: cardId }) };
}

/** `GameMeta` with the reminder `reminder` added and counted (`GameMeta.remindersAdded`). */
export function withReminderAdded(meta: GameMeta, reminder: Reminder): GameMeta {
  return {
    ...meta,
    reminders: [...(meta.reminders ?? []), reminder],
    remindersAdded: (meta.remindersAdded ?? 0) + 1,
  };
}

/** `GameMeta` without the reminder `id`. */
export function withReminderRemoved(meta: GameMeta, id: ReminderId): GameMeta {
  return withReminders(
    meta,
    (meta.reminders ?? []).filter((reminder) => reminder.id !== id),
  );
}

/**
 * `AddReminder`: numbers the reminder after those added before (`GameMeta.remindersAdded`), so an
 * ID is never reused. Rejects a card that is not in play (a reminder on it would expire at once),
 * an investigator who is not in the scenario, a reminder without words, and one until the end of
 * the turn outside a turn, as an effect that lasts until the end of a period can only be initiated
 * during it (RR "Lasting Effects").
 */
export function handleAddReminder(state: GameState, cmd: AddReminder): ReminderAdded[] {
  const { on, cause, ends, trigger, textIsKey } = cmd;
  const cardId = heldByCard(on);
  if (cardId !== undefined && !isInPlay(state, requireCard(state.cards, cardId)))
    throw new CommandRejected({ code: 'cardNotInPlay', cardId });
  const investigatorId = heldByInvestigator(on);
  if (investigatorId !== undefined) activeInvestigator(state, investigatorId);
  if (ends === 'turn' && state.meta.turn === undefined)
    throw new CommandRejected({ code: 'noTurnToRemindOf' });
  const text = cmd.text.trim();
  if (text === '') throw new CommandRejected({ code: 'emptyReminder' });
  // "Remember that …" a second time adds nothing: the table already holds the fact.
  if (textIsKey === true && alreadyRemembered(state.meta, on, text)) return [];
  const id = nextReminderId(state);
  return [
    {
      type: 'ReminderAdded',
      reminder: {
        id,
        on,
        ...(cause !== undefined && { cause }),
        text,
        ...(textIsKey !== undefined && { textIsKey }),
        ends,
        ...(trigger !== undefined && { trigger }),
      },
    },
  ];
}

/** Whether `on` already holds a card effect's reminder with the i18n key `textKey`. */
/**
 * Whether the table remembers the fact `textKey`: a card's "Remember that …" put it there
 * (`rememberThat`) and no player took it off again. Cards that ask "if an investigator has
 * '…'" read it through the `remembered` quantity, so removing the reminder is how the players
 * correct a fact noted by mistake.
 */
export function isRemembered(meta: GameMeta, textKey: string): boolean {
  return alreadyRemembered(meta, 'table', textKey);
}

function alreadyRemembered(meta: GameMeta, on: ReminderHolder, textKey: string): boolean {
  return remindersOn(meta, on).some(
    (reminder) => reminder.textIsKey === true && reminder.text === textKey,
  );
}

/** The ID of the next reminder, numbered after all those ever added (`GameMeta.remindersAdded`). */
export function nextReminderId(state: GameState): ReminderId {
  return reminderId(`reminder_${(state.meta.remindersAdded ?? 0) + 1}`);
}

/**
 * `BlankCard`: a blank reminder on a card in play until the turn ends; nothing for a card already
 * blank. Unlike `AddReminder` it takes no turn in progress: played between turns it lasts until
 * the next turn or the phase ends (`ENDS_WITH`), as blanks did before they were reminders.
 */
export function handleBlankCard(state: GameState, cmd: BlankCard): ReminderAdded[] {
  const card = requireCard(state.cards, cmd.cardId);
  if (!isInPlay(state, card)) throw new CommandRejected({ code: 'cardNotInPlay', cardId: card.id });
  if (isBlankedByReminder(state, card)) return [];
  return [
    {
      type: 'ReminderAdded',
      reminder: { id: nextReminderId(state), on: { card: card.id }, blank: true, ends: cmd.until },
    },
  ];
}

/** `RemoveReminder`: removes a reminder the players are done with; rejects one that is gone. */
export function handleRemoveReminder(state: GameState, cmd: RemoveReminder): ReminderRemoved[] {
  const reminder = state.meta.reminders?.find(({ id }) => id === cmd.reminderId);
  if (!reminder) throw new CommandRejected({ code: 'unknownReminder', reminderId: cmd.reminderId });
  return [
    {
      type: 'ReminderRemoved',
      reminderId: reminder.id,
      ...(reminder.text !== undefined && { text: reminder.text }),
      ...(reminder.textIsKey !== undefined && { textIsKey: reminder.textIsKey }),
    },
  ];
}
