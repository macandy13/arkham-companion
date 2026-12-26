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
import { HolderRow, RemindDialog, type HolderChoice } from './RemindAction';
import { holderKind } from './reminderTriggers';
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
  const [holderKey, setHolderKey] = useState('table');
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
  const holders: HolderChoice[] = [
    { key: 'table', holder: 'table', label: t('reminders.onTable') },
    ...investigators.map(({ id, name }) => ({
      key: id,
      holder: { investigator: id },
      label: name,
    })),
  ];
  const holderOf = (key: string) => holders.find((choice) => choice.key === key)?.holder ?? 'table';
  return (
    <CardDialog
      name="reminders"
      title={t('reminders.heading')}
      onCancel={(event) => {
        event.preventDefault();
        // A `ModalDialog` opened from here keeps its Escape; this keeps out any other dialog's.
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
          choices={[]}
          duringTurn={board.turn !== undefined}
          kind={holderKind(board, holderOf(holderKey))}
          onRemind={(text, ends, trigger) => {
            setAdding(false);
            void actions.perform(addReminder({ on: holderOf(holderKey), text, ends, trigger }));
          }}
          onCancel={() => setAdding(false)}
        >
          <HolderRow holders={holders} picked={holderKey} onPick={setHolderKey} />
        </RemindDialog>
      )}
    </CardDialog>
  );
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
