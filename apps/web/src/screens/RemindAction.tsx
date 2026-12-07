import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { unique } from '@arkham/util';
import { lastingEndOf } from '@arkham/carddata';
import { addReminder, type BoardView, type CardFaceView, type ReminderEnd } from '@arkham/engine';
import { cardText } from '../catalog/cardText';
import { useCardTexts } from '../catalog/cardTexts';
import { ActionButton } from './ActionRow';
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
        <CardRemindDialog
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

/**
 * What a reminder of the card can say (MH.8): its whole text first, the lines it prints on either
 * side (`CardTexts`) run together, then each line once, in the catalog's markup. The whole text
 * comes first because it fits every card without anyone reading which sentence lasts: a card the
 * game runs no rules of is reminded of whole. A card of one line offers just that line.
 */
function textLines(texts: { text?: string; backText?: string } | undefined): string[] {
  const printed = [texts?.text, texts?.backText].flatMap((text) => text?.split('\n') ?? []);
  const lines = unique(printed.map((line) => line.trim()).filter((line) => line !== ''));
  return lines.length > 1 ? [lines.join(' '), ...lines] : lines;
}

/** `RemindDialog` for the card `card`, offering the lines it prints (from the card catalog). */
function CardRemindDialog({
  card,
  ...rest
}: {
  card: CardFaceView;
  duringTurn: boolean;
  onRemind: (text: string, ends: ReminderEnd) => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  return (
    <RemindDialog
      title={t('reminders.title', { card: card.name })}
      lines={textLines(useCardTexts(card.code))}
      {...rest}
    />
  );
}

/**
 * What to remind of, and until when (MH.4c), written like a form of the campaign guide as
 * Settings is (`form[data-rows]`, base.css): a row per subject under its label in spaced capitals.
 * What: one of `lines` (a card's, drawn as the card draws it) as ruled lines, or a few words of the
 * players' own on the last line when no line says it, the first line picked if there is any. Until:
 * pills for the end of the turn (only `duringTurn`, as the engine takes no turn reminder between
 * turns), the phase, the round, or none before the players remove it. Until the players pick one,
 * the end follows the picked line's own words (`lastingEndOf`: "until the end of the round", or
 * none for a constant ability), and the round for words of their own, as most lasting effects say. `children` come first, rows for what else the reminder needs: where it goes
 * when it isn't a card's (`RemindersDialog`). A plain dialog, not a question before something is
 * removed (`ConfirmDialog`), so Remind is the brass primary.
 */
export function RemindDialog({
  title,
  lines,
  duringTurn,
  onRemind,
  onCancel,
  children,
}: {
  title: string;
  lines: readonly string[];
  duringTurn: boolean;
  onRemind: (text: string, ends: ReminderEnd) => void;
  onCancel: () => void;
  children?: ReactNode;
}) {
  const { t } = useTranslation();
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const whatId = useId();
  const untilId = useId();
  const [line, setLine] = useState<string | undefined>(lines[0]);
  const [words, setWords] = useState('');
  const [pickedEnd, setPickedEnd] = useState<ReminderEnd>();
  const ends = pickedEnd ?? (line === undefined ? 'round' : endOfLine(line, duringTurn));
  const own = line === undefined;
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  return (
    <dialog ref={dialog} aria-labelledby={titleId} data-dialog="remind" onCancel={onCancel}>
      <h2 id={titleId}>{title}</h2>
      <form
        data-rows
        onSubmit={(event) => {
          event.preventDefault();
          onRemind(line ?? words, ends);
        }}
      >
        {children}
        <section>
          <h3 id={whatId}>{t('reminders.what')}</h3>
          <fieldset aria-labelledby={whatId} data-ruled>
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
            <div>
              <input
                type="radio"
                name="reminder-text"
                aria-label={t('reminders.ownWords')}
                checked={own}
                onChange={() => setLine(undefined)}
              />
              <input
                type="text"
                aria-label={t('reminders.words')}
                placeholder={t('reminders.ownWordsHint')}
                value={words}
                required={own}
                pattern=".*\S.*"
                onChange={(event) => {
                  setWords(event.target.value);
                  setLine(undefined);
                }}
              />
            </div>
          </fieldset>
        </section>
        <section>
          <h3 id={untilId}>{t('reminders.until')}</h3>
          <fieldset aria-labelledby={untilId} data-segmented>
            {ENDS.filter((end) => end !== 'turn' || duringTurn).map((end) => (
              <label key={end}>
                <input
                  type="radio"
                  name="reminder-ends"
                  checked={end === ends}
                  onChange={() => setPickedEnd(end)}
                />
                {t(`reminders.endsShort.${end}`)}
              </label>
            ))}
          </fieldset>
        </section>
        <footer>
          <button type="button" onClick={onCancel}>
            {t('games.cancel')}
          </button>
          <button type="submit">{t('reminders.confirm')}</button>
        </footer>
      </form>
    </dialog>
  );
}

/** When a reminder of `line` ends by its words, the round where it says the turn but no turn is on. */
function endOfLine(line: string, duringTurn: boolean): ReminderEnd {
  const end = lastingEndOf(line);
  return end === 'turn' && !duringTurn ? 'round' : end;
}
