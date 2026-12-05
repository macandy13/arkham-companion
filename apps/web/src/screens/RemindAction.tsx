import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { unique } from '@arkham/util';
import { addReminder, type BoardView, type CardFaceView, type ReminderEnd } from '@arkham/engine';
import { cardText } from '../catalog/cardText';
import { useCardTexts } from '../catalog/cardTexts';
import { ActionButton } from './ActionRow';
import { ConfirmDialog } from './ConfirmDialog';
import { usePlay } from './PlayContext';

/** How long a reminder can last, shortest first, as the dialog offers them. */
const ENDS: readonly ReminderEnd[] = ['turn', 'phase', 'round', 'scenario'];

/**
 * The Remind pill of a card's Adjust group (MH.4c): it opens `RemindDialog`, whose reminder goes
 * on the card (a performed `AddReminder`) for the players to keep in view, such as "Smoke-filled" on a
 * location or a line of a treachery that lasts until the end of the round. The card's page lists
 * it then (`CardReminders`), so the view around stays open.
 */
export function RemindAction({ board, card }: { board: BoardView; card: CardFaceView }) {
  const { t } = useTranslation();
  const { actions, busy } = usePlay();
  const [open, setOpen] = useState(false);
  return (
    <>
      <ActionButton
        icon="remind"
        caption={t('reminders.caption')}
        name={t('reminders.add', { card: card.name })}
        disabled={busy}
        onClick={() => setOpen(true)}
      />
      {open && (
        <RemindDialog
          card={card}
          duringTurn={board.turn !== undefined}
          onRemind={(text, ends) => {
            setOpen(false);
            void actions.perform(addReminder({ on: { card: card.id }, text, ends }));
          }}
          onCancel={() => setOpen(false)}
        />
      )}
    </>
  );
}

/** The lines the card prints on either side (`CardTexts`), each once, in the catalog's markup. */
function textLines(texts: { text?: string; backText?: string } | undefined): string[] {
  const lines = [texts?.text, texts?.backText].flatMap((text) => text?.split('\n') ?? []);
  return unique(lines.map((line) => line.trim()).filter((line) => line !== ''));
}

/**
 * What to remind of, and until when: a line the card prints (from the card catalog, drawn as the
 * card draws it), or a few words of the players' own when no line says it, the first line picked
 * if the card has any; and the end of the turn (only during one, as the engine takes no turn
 * reminder between turns), the phase, the round, or none before the players remove it, the round
 * picked, as most lasting effects say.
 */
function RemindDialog({
  card,
  duringTurn,
  onRemind,
  onCancel,
}: {
  card: CardFaceView;
  duringTurn: boolean;
  onRemind: (text: string, ends: ReminderEnd) => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const lines = textLines(useCardTexts(card.code));
  const [line, setLine] = useState<string | undefined>(lines[0]);
  const [words, setWords] = useState('');
  const [ends, setEnds] = useState<ReminderEnd>('round');
  const own = line === undefined;
  return (
    <ConfirmDialog
      title={t('reminders.title', { card: card.name })}
      confirmLabel={t('reminders.confirm')}
      onConfirm={() => onRemind(line ?? words, ends)}
      onCancel={onCancel}
    >
      <fieldset>
        <legend>{t('reminders.what')}</legend>
        {lines.map((printed) => (
          <label key={printed}>
            <input
              type="radio"
              name="reminder-text"
              checked={printed === line}
              onChange={() => setLine(printed)}
            />
            <span>{cardText(printed)}</span>
          </label>
        ))}
        <label>
          <input
            type="radio"
            name="reminder-text"
            checked={own}
            onChange={() => setLine(undefined)}
          />
          {t('reminders.ownWords')}
        </label>
        <input
          type="text"
          aria-label={t('reminders.words')}
          value={words}
          required={own}
          pattern=".*\S.*"
          onChange={(event) => {
            setWords(event.target.value);
            setLine(undefined);
          }}
        />
      </fieldset>
      <fieldset>
        <legend>{t('reminders.until')}</legend>
        {ENDS.filter((end) => end !== 'turn' || duringTurn).map((end) => (
          <label key={end}>
            <input
              type="radio"
              name="reminder-ends"
              checked={end === ends}
              onChange={() => setEnds(end)}
            />
            {t(`reminders.ends.${end}`)}
          </label>
        ))}
      </fieldset>
    </ConfirmDialog>
  );
}
