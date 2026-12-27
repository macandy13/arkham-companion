import { useId, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { unique } from '@arkham/util';
import { lastingEndOf, reminderTriggerOf } from '@arkham/carddata';
import {
  addReminder,
  type BoardView,
  type CardFaceView,
  type ReminderEnd,
  type ReminderHolder,
  type ReminderTrigger,
} from '@arkham/engine';
import { cardText } from '../catalog/cardText';
import { useCardTexts } from '../catalog/cardTexts';
import { ChoiceRows } from './ChoiceRows';
import { ActionButton } from './ActionRow';
import { usePlay } from './PlayContext';
import { ModalDialog } from './ModalDialog';
import { TurnedPage, usePageTurner } from './TurnedPage';
import {
  holderKind,
  offeredMoments,
  startingTrigger,
  type OfferedMoments,
  triggerKey,
  type HolderKind,
} from './reminderTriggers';

/** How long a reminder can last, shortest first, as the dialog offers them. */
const ENDS: readonly ReminderEnd[] = ['turn', 'phase', 'round', 'scenario'];

/** A place a reminder can go, as the Remind dialog's On row offers it, under its label. */
export interface HolderChoice {
  key: string;
  holder: ReminderHolder;
  label: string;
}

/**
 * The Remind pill of a card's Adjust group (MH.4c): it asks what to remind of (`RemindForm`), and
 * the reminder goes on the card (a performed `AddReminder`) for the players to keep in view, such
 * as "Smoke-filled" on a location or a line of a treachery that lasts until the end of the round.
 * The card's page lists it then (`CardReminders`), so the view around stays open. In a card's
 * dialog the form turns the dialog's page (MI.6c) and Remind or Cancel turn it back; elsewhere (the
 * phone's location mode) it is a dialog of its own (`RemindDialog`). With `holders` (a drawn card
 * done by hand, MH.8b2, which leaves play once done) it asks where the reminder goes instead, the
 * first holder picked.
 */
export function RemindAction({
  board,
  card,
  holders,
}: {
  board: BoardView;
  card: CardFaceView;
  holders?: readonly HolderChoice[];
}) {
  const { t } = useTranslation();
  const { actions, busy } = usePlay();
  const [open, setOpen] = useState(false);
  const [holderKey, setHolderKey] = useState(holders?.[0]?.key);
  const holder = holders?.find(({ key }) => key === holderKey)?.holder ?? { card: card.id };
  return (
    <>
      <ActionButton
        icon="remind"
        caption={t('reminders.caption')}
        name={t('reminders.add', { card: card.name })}
        disabled={busy}
        opensDialog
        onClick={() => {
          setHolderKey(holders?.[0]?.key);
          setOpen(true);
        }}
      />
      {open && (
        <CardRemind
          card={card}
          duringTurn={board.turn !== undefined}
          kind={holderKind(board, holder)}
          onRemind={(text, ends, trigger) => {
            setOpen(false);
            void actions.perform(addReminder({ on: holder, text, ends, trigger }));
          }}
          onCancel={() => setOpen(false)}
        >
          {holders && <HolderRow holders={holders} picked={holderKey} onPick={setHolderKey} />}
        </CardRemind>
      )}
    </>
  );
}

/** One thing a reminder can say: the card's words in its markup, under a caption naming them. */
interface ReminderChoice {
  caption: string;
  text: string;
}

/**
 * What a reminder of the card can say (MH.8): its whole text first, the lines it prints on either
 * side (`CardTexts`) run together, then each line once, in the catalog's markup, captioned "Whole
 * text", "Line 1", "Line 2" … so the players see where each comes from. The whole text comes first
 * because it fits every card without anyone reading which sentence lasts: a card the game runs no
 * rules of is reminded of whole. A card of one line offers just that line, as its whole text.
 */
function cardChoices(
  texts: { text?: string; backText?: string } | undefined,
  t: TFunction,
): ReminderChoice[] {
  const printed = [texts?.text, texts?.backText].flatMap((text) => text?.split('\n') ?? []);
  const lines = unique(printed.map((line) => line.trim()).filter((line) => line !== ''));
  if (lines.length === 0) return [];
  const whole = { caption: t('reminders.wholeText'), text: lines.join(' ') };
  if (lines.length === 1) return [whole];
  return [
    whole,
    ...lines.map((text, index) => ({ caption: t('reminders.line', { number: index + 1 }), text })),
  ];
}

/**
 * What to remind of the card `card`, offering the text it prints (from the card catalog): a page
 * the dialog around turns to, or `RemindDialog` where no dialog turns its page.
 */
function CardRemind({
  card,
  onCancel,
  ...rest
}: {
  card: CardFaceView;
  duringTurn: boolean;
  kind: HolderKind;
  onRemind: Remind;
  onCancel: () => void;
  children?: ReactNode;
}) {
  const { t } = useTranslation();
  const turner = usePageTurner();
  const title = t('reminders.title', { card: card.name });
  const choices = cardChoices(useCardTexts(card.code), t);
  if (turner === null) {
    return (
      <RemindDialog
        title={title}
        choices={choices}
        cardName={card.name}
        onCancel={onCancel}
        {...rest}
      />
    );
  }
  return (
    <TurnedPage turner={turner} title={title} onBack={onCancel}>
      <RemindForm choices={choices} cardName={card.name} onCancel={onCancel} {...rest} />
    </TurnedPage>
  );
}

/** `RemindForm` in a dialog of its own, under `title`. */
export function RemindDialog({ title, onCancel, ...form }: { title: string } & RemindFormProps) {
  const titleId = useId();
  return (
    <ModalDialog aria-labelledby={titleId} data-dialog="remind" onCancel={onCancel}>
      <h2 id={titleId}>{title}</h2>
      <RemindForm onCancel={onCancel} {...form} />
    </ModalDialog>
  );
}

/**
 * What the players remind of, until when, and the moment it comes back at (MF.20): with a
 * `trigger` the reminder pops up at that moment and lasts until they remove it (`ends` then
 * `scenario`); without, it stays in view quietly until `ends`.
 */
type Remind = (text: string, ends: ReminderEnd, trigger?: ReminderTrigger) => void;

/** What `RemindForm` offers and whom it tells. */
interface RemindFormProps {
  choices: readonly ReminderChoice[];
  /** The name of the card reminded of, as its text names itself ("After Gaunt Stalker attacks"). */
  cardName?: string;
  duringTurn: boolean;
  /** What the reminder sits on, which decides the moments it can come back at (`offeredMoments`). */
  kind: HolderKind;
  onRemind: Remind;
  onCancel: () => void;
  children?: ReactNode;
}

/**
 * What to remind of, and until when (MH.4c), written like a form of the campaign guide as
 * Settings is (`form[data-rows]`, base.css): a row per subject under its label in spaced capitals.
 * What: one of `choices` as choice rows (MI.3: its caption, the card's text under it as the card
 * draws it), or a few words of the players' own on the last row, after a pen, when no line says
 * it; the first line picked if there is any. Until:
 * pills for the end of the turn (only `duringTurn`, as the engine takes no turn reminder between
 * turns), the phase, the round, or none before the players remove it. Until the players pick one,
 * the end follows the picked line's own words (`lastingEndOf`: "until the end of the round", or
 * none for a constant ability), and the round for words of their own, as most lasting effects say.
 * Comes back (`WhenRow`, MF.20): the moment the reminder pops up at instead, starting on the one
 * the picked words name ("At the end of your turn:", `reminderTriggerOf`) when its holder (`kind`)
 * hears it; with one picked the Until row goes and the reminder lasts until removed. `children`
 * come first, rows for what else the reminder needs: where it goes when it isn't a card's
 * (`RemindersDialog`). A plain form, not a question before something is
 * removed (`ConfirmDialog`), so Remind is the brass primary. Its title is the dialog's or the
 * turned page's (`RemindDialog`, `CardRemind`).
 */
function RemindForm({
  choices,
  cardName,
  duringTurn,
  kind,
  onRemind,
  onCancel,
  children,
}: RemindFormProps) {
  const { t } = useTranslation();
  const whatId = useId();
  const untilId = useId();
  const [line, setLine] = useState<string | undefined>(choices[0]?.text);
  const [words, setWords] = useState('');
  const [pickedEnd, setPickedEnd] = useState<ReminderEnd>();
  const [pickedWhen, setPickedWhen] = useState<ReminderTrigger | 'none'>();
  const read = startingTrigger(kind, reminderTriggerOf(line ?? words, cardName));
  const moments = offeredMoments(
    kind,
    choices.flatMap(({ text }) => reminderTriggerOf(text, cardName) ?? []),
  );
  const when = pickedWhen === 'none' ? undefined : (pickedWhen ?? read);
  const ends = pickedEnd ?? (line === undefined ? 'round' : endOfLine(line, duringTurn));
  const own = line === undefined;
  return (
    <form
      data-rows
      onSubmit={(event) => {
        event.preventDefault();
        if (when === undefined) onRemind(line ?? words, ends);
        else onRemind(line ?? words, 'scenario', when);
      }}
    >
      {children}
      <section>
        <h3 id={whatId}>{t('reminders.what')}</h3>
        <ChoiceRows
          aria-labelledby={whatId}
          name="reminder-text"
          rows={choices.map(({ caption, text }) => ({
            key: text,
            label: caption,
            note: cardText(text),
          }))}
          picked={line}
          onPick={setLine}
        >
          <div>
            <input
              type="radio"
              name="reminder-text"
              aria-label={t('reminders.ownWords')}
              checked={own}
              onChange={() => setLine(undefined)}
            />
            <span data-part="key" />
            <span>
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
            </span>
          </div>
        </ChoiceRows>
      </section>
      <WhenRow
        moments={moments}
        picked={when}
        onPick={(trigger) => setPickedWhen(trigger ?? 'none')}
      />
      {when === undefined && (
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
      )}
      <footer>
        <button type="button" onClick={onCancel}>
          {t('games.cancel')}
        </button>
        <button type="submit">{t('reminders.confirm')}</button>
      </footer>
    </form>
  );
}

/**
 * The Remind dialog's When row (MF.20): the moment the reminder comes back at, so the game asks
 * about it then (ask again, remove it, discard the card). None, then the `moments` offered as one
 * tap each (`offeredMoments`: the ones the card's words name, else the three its holder hears most
 * often), and at their end a ⋯ menu of the rest when there are any; a moment picked from the menu, or read from
 * the players' own words, is shown as a pill too.
 */
function WhenRow({
  moments,
  picked,
  onPick,
}: {
  moments: OfferedMoments;
  picked: ReminderTrigger | undefined;
  onPick: (trigger: ReminderTrigger | undefined) => void;
}) {
  const { t } = useTranslation();
  const whenId = useId();
  const pickedKey = picked === undefined ? undefined : triggerKey(picked);
  const shown =
    picked === undefined || moments.pills.some((pill) => triggerKey(pill) === pickedKey)
      ? moments.pills
      : [...moments.pills, picked];
  const rest = moments.more.filter((trigger) => triggerKey(trigger) !== pickedKey);
  return (
    <section>
      <h3 id={whenId}>{t('reminders.when')}</h3>
      <fieldset aria-labelledby={whenId} data-segmented>
        <label>
          <input
            type="radio"
            name="reminder-when"
            checked={picked === undefined}
            onChange={() => onPick(undefined)}
          />
          {t('reminders.whenNone')}
        </label>
        {shown.map((trigger) => {
          const key = triggerKey(trigger);
          return (
            <label key={key}>
              <input
                type="radio"
                name="reminder-when"
                checked={key === pickedKey}
                onChange={() => onPick(trigger)}
              />
              {t(`reminders.moment.${key}`)}
            </label>
          );
        })}
        {rest.length > 0 && (
          <select
            aria-label={t('reminders.moreMoments')}
            value=""
            onChange={(event) =>
              onPick(rest.find((trigger) => triggerKey(trigger) === event.currentTarget.value))
            }
          >
            <option value="">⋯</option>
            {rest.map((trigger) => {
              const key = triggerKey(trigger);
              return (
                <option key={key} value={key}>
                  {t(`reminders.moment.${key}`)}
                </option>
              );
            })}
          </select>
        )}
      </fieldset>
    </section>
  );
}

/** When a reminder of `line` ends by its words, the round where it says the turn but no turn is on. */
function endOfLine(line: string, duringTurn: boolean): ReminderEnd {
  const end = lastingEndOf(line);
  return end === 'turn' && !duringTurn ? 'round' : end;
}

/**
 * The Remind dialog's On row: where the reminder goes, one pill per holder (`HolderChoice`), the
 * one keyed `picked` checked. Shared by the header's Remind… (the table or an investigator,
 * `RemindersDialog`) and a drawn card done by hand (`ByHandPage`).
 */
export function HolderRow({
  holders,
  picked,
  onPick,
}: {
  holders: readonly HolderChoice[];
  picked: string | undefined;
  onPick: (key: string) => void;
}) {
  const { t } = useTranslation();
  const onId = useId();
  return (
    <section>
      <h3 id={onId}>{t('reminders.on')}</h3>
      <fieldset aria-labelledby={onId} data-segmented>
        {holders.map(({ key, label }) => (
          <label key={key}>
            <input
              type="radio"
              name="reminder-on"
              checked={key === picked}
              onChange={() => onPick(key)}
            />
            {label}
          </label>
        ))}
      </fieldset>
    </section>
  );
}
