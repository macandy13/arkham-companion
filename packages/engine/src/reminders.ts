import { withoutKey } from '@arkham/util';
import type { AddReminder, RemoveReminder } from './commands';
import { isInPlay } from './doom';
import type { ReminderAdded, ReminderRemoved } from './events';
import { reminderId, type InstanceId, type InvestigatorId, type ReminderId } from './ids';
import { activeInvestigator } from './investigators';
import { requireCard } from './lookup';
import { CommandRejected } from './rejection';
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
 * the end of the round", "this location gains …", a location state such as flooded. Added by
 * `AddReminder` and removed by `RemoveReminder` or as it ends (`ReminderEnd`), in the reducer.
 */
export interface Reminder {
  id: ReminderId;
  on: ReminderHolder;
  /** The card whose effect this is, when it is not the holder itself. */
  cause?: InstanceId;
  /** A line copied from the card that caused it, or the few words a player typed. */
  text: string;
  ends: ReminderEnd;
}

/** The timing points that end reminders: the end of a turn, of a phase, of a round. */
type ReminderTimingPoint = Exclude<ReminderEnd, 'scenario'>;

/**
 * What ends with each timing point. A turn reminder made outside a turn (in the mythos phase, say)
 * ends with that phase instead, and every shorter reminder ends with the round, as the same
 * timing points close them (RR "Lasting Effects").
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

/** `GameState` without the reminders on the card `cardId` once it is out of play (RR "Leaves Play"). */
export function withoutRemindersOnCardOutOfPlay(state: GameState, cardId: InstanceId): GameState {
  const reminders = state.meta.reminders;
  const card = state.cards[cardId];
  if (!reminders || !card || isInPlay(state, card)) return state;
  const kept = reminders.filter(
    ({ on }) => typeof on === 'string' || !('card' in on) || on.card !== cardId,
  );
  return kept.length === reminders.length
    ? state
    : { ...state, meta: withReminders(state.meta, kept) };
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
 * an investigator who is not in the scenario, and a reminder without words.
 */
export function handleAddReminder(state: GameState, cmd: AddReminder): ReminderAdded[] {
  const { on, cause, ends } = cmd;
  if (typeof on !== 'string') {
    if ('card' in on) {
      const card = requireCard(state.cards, on.card);
      if (!isInPlay(state, card))
        throw new CommandRejected({ code: 'cardNotInPlay', cardId: card.id });
    } else activeInvestigator(state, on.investigator);
  }
  const text = cmd.text.trim();
  if (text === '') throw new CommandRejected({ code: 'emptyReminder' });
  const id = reminderId(`reminder_${(state.meta.remindersAdded ?? 0) + 1}`);
  return [
    {
      type: 'ReminderAdded',
      reminder: { id, on, ...(cause !== undefined && { cause }), text, ends },
    },
  ];
}

/** `RemoveReminder`: removes a reminder the players are done with; rejects one that is gone. */
export function handleRemoveReminder(state: GameState, cmd: RemoveReminder): ReminderRemoved[] {
  const reminder = state.meta.reminders?.find(({ id }) => id === cmd.reminderId);
  if (!reminder) throw new CommandRejected({ code: 'unknownReminder', reminderId: cmd.reminderId });
  return [{ type: 'ReminderRemoved', reminderId: reminder.id, text: reminder.text }];
}
