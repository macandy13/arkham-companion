import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import {
  removeReminder,
  type BoardView,
  type InstanceId,
  type WordedReminder,
} from '@arkham/engine';
import { cardText, plainCardText } from '../catalog/cardText';
import { usePlay } from './PlayContext';
import { triggerKey } from './reminderTriggers';
import { reminderWords } from './reminder_words';

/**
 * The reminders on the card `cardId` (`BoardView.remindersOn`, MH.4c) on its page, under a small
 * title (`ReminderList`), each removable once the players are done with it before it ends.
 * Nothing while there is none.
 */
export function CardReminders({ board, cardId }: { board: BoardView; cardId: InstanceId }) {
  const { t } = useTranslation();
  const titleId = useId();
  const reminders = board.remindersOn({ card: cardId });
  if (reminders.length === 0) return null;
  return (
    <section aria-labelledby={titleId} data-part="reminders">
      <h3 id={titleId}>{t('reminders.heading')}</h3>
      <ReminderList reminders={reminders} />
    </section>
  );
}

/**
 * Reminders as a list, shared by a card's page (`CardReminders`) and the header's list
 * (`RemindersDialog`): each its words drawn as card text and how long it lasts, with a button that
 * removes it (a performed `RemoveReminder`). A reminder that comes back at a moment (MF.20) says
 * which instead, as it lasts until removed. Nothing is pressed while a step is queued.
 */
export function ReminderList({ reminders }: { reminders: readonly WordedReminder[] }) {
  const { t } = useTranslation();
  const { actions, busy } = usePlay();
  return (
    <ul>
      {reminders.map(({ id, ends, trigger, ...worded }) => (
        <li key={id}>
          <p>{cardText(reminderWords(t, worded))}</p>
          <p>
            {trigger === undefined
              ? t(`reminders.ends.${ends}`)
              : t('reminders.comesBack', { moment: t(`reminders.moment.${triggerKey(trigger)}`) })}
          </p>
          <button
            type="button"
            data-icon="delete"
            aria-label={t('reminders.remove', { text: plainCardText(reminderWords(t, worded)) })}
            disabled={busy}
            onClick={() => void actions.perform(removeReminder(id))}
          />
        </li>
      ))}
    </ul>
  );
}
