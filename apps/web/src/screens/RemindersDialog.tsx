import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { unique } from '@arkham/util';
import {
  addReminder,
  type BoardView,
  type InstanceId,
  type ReminderHolder,
  type WordedReminder,
} from '@arkham/engine';
import { CardDialog } from './CardDialog';
import { ReminderList } from './CardReminders';
import { RemindDialog } from './RemindAction';
import { usePlay } from './PlayContext';
import { useBackCloses } from './useBackCloses';

/**
 * The status row's Reminders button (MH.4d2): the bookmark icon, with how many reminders lie
 * anywhere (`BoardView.reminders`) on its corner while there are any, opening `RemindersDialog`.
 */
export function RemindersButton({ board }: { board: BoardView }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const count = board.reminders.length;
  return (
    <>
      <button
        type="button"
        data-icon="remind"
        data-count={count > 0 ? count : undefined}
        aria-label={count > 0 ? t('reminders.openCount', { count }) : t('reminders.open')}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      />
      {open && <RemindersDialog board={board} onClose={() => setOpen(false)} />}
    </>
  );
}

/** The card a reminder sits on, if it sits on one. */
function cardOf(on: ReminderHolder): InstanceId | undefined {
  return typeof on !== 'string' && 'card' in on ? on.card : undefined;
}

/**
 * Every reminder in the game, on the card shell: the table's, then each investigator's in play,
 * then each card's under the card's name, every one removable (`ReminderList`). Remind… adds one
 * to the table or an investigator (`RemindDialog` with where it goes picked first, the table at
 * first), as card text that lasts for everyone ("Time 3") or for one of them ("you cannot gain
 * resources") has no card of its own to sit on; a card's own reminder is added from its Adjust
 * group (`RemindAction`).
 */
function RemindersDialog({ board, onClose }: { board: BoardView; onClose: () => void }) {
  const { t } = useTranslation();
  const { actions, busy } = usePlay();
  const close = useBackCloses(onClose);
  const [adding, setAdding] = useState(false);
  const [holder, setHolder] = useState<ReminderHolder>('table');
  const onId = useId();
  const investigators = board.investigatorsInPlay;
  const cards = unique(board.reminders.flatMap(({ on }) => cardOf(on) ?? []));
  const groups = [
    { key: 'table', title: t('reminders.onTable'), reminders: board.remindersOn('table') },
    ...investigators.map(({ id, name }) => ({
      key: id,
      title: name,
      reminders: board.remindersOn({ investigator: id }),
    })),
    ...cards.map((card) => ({
      key: card,
      title: board.cardFace(card).name,
      reminders: board.remindersOn({ card }),
    })),
  ].filter(({ reminders }) => reminders.length > 0);
  const holders: { key: string; holder: ReminderHolder; label: string }[] = [
    { key: 'table', holder: 'table', label: t('reminders.onTable') },
    ...investigators.map(({ id, name }) => ({
      key: id,
      holder: { investigator: id },
      label: name,
    })),
  ];
  return (
    <CardDialog
      name="reminders"
      title={t('reminders.heading')}
      onCancel={(event) => {
        event.preventDefault();
        // The Remind dialog's own Escape reaches this one too; it closes only that one.
        if (event.target === event.currentTarget) close();
      }}
      onClose={close}
    >
      {groups.length === 0 && <p>{t('reminders.none')}</p>}
      {groups.map((group) => (
        <ReminderGroup key={group.key} title={group.title} reminders={group.reminders} />
      ))}
      <footer>
        <button
          type="button"
          data-primary
          aria-haspopup="dialog"
          disabled={busy}
          onClick={() => setAdding(true)}
        >
          {t('reminders.remindOf')}
        </button>
      </footer>
      {adding && (
        <RemindDialog
          title={t('reminders.newTitle')}
          lines={[]}
          duringTurn={board.turn !== undefined}
          onRemind={(text, ends) => {
            setAdding(false);
            void actions.perform(addReminder({ on: holder, text, ends }));
          }}
          onCancel={() => setAdding(false)}
        >
          <section aria-labelledby={onId}>
            <h3 id={onId}>{t('reminders.on')}</h3>
            <fieldset aria-labelledby={onId} data-segmented>
              {holders.map((choice) => (
                <label key={choice.key}>
                  <input
                    type="radio"
                    name="reminder-on"
                    checked={sameHolder(choice.holder, holder)}
                    onChange={() => setHolder(choice.holder)}
                  />
                  {choice.label}
                </label>
              ))}
            </fieldset>
          </section>
        </RemindDialog>
      )}
    </CardDialog>
  );
}

/**
 * Whether two holders the dialog offers are the same: the table, or the same investigator. Cards
 * never compare equal here, as the dialog offers no card holder (a card's own Remind pill does).
 */
function sameHolder(a: ReminderHolder, b: ReminderHolder): boolean {
  if (a === 'table' || b === 'table') return a === b;
  return 'investigator' in a && 'investigator' in b && a.investigator === b.investigator;
}

/** The reminders on one holder in `RemindersDialog`, under its name. */
function ReminderGroup({
  title,
  reminders,
}: {
  title: string;
  reminders: readonly WordedReminder[];
}) {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} data-part="reminders">
      <h3 id={titleId}>{title}</h3>
      <ReminderList reminders={reminders} />
    </section>
  );
}
