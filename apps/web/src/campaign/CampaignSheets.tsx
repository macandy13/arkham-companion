import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { CounterBubble } from '../screens/CounterBubble';
import {
  campaign,
  tokenCounts,
  type CampaignLog,
  type CrossableEntry,
  type LogSection,
  type LogSheet,
  type StoryValue,
} from '@arkham/engine';
import { assertNever } from '@arkham/util';
import type { CampaignEntry } from '../scenarios/scenarioCatalog';
import { ChaosTokenFace } from '../tokens/ChaosTokenFace';
import { LogSectionPicker } from './LogSectionPicker';
import { Tally } from './Tally';

/**
 * The campaign notes, the campaign's own sheets in the order its `CampaignLogLayout` lists them,
 * then the killed and insane investigators and the chaos bag, which every campaign's log has. Every
 * campaign gets the same sheets for the same kinds; only the records and their words
 * (`CampaignEntry.storyKey`) differ.
 */
export function CampaignSheets({
  log,
  entry,
  onWrite,
  busy = false,
}: {
  readonly log: CampaignLog;
  readonly entry: CampaignEntry;
  /** Writes a story record of the log (`CampaignNotes`); without it the notes only read. */
  readonly onWrite?: WriteNote;
  /** A write is under way: the notes' buttons wait for it, so two taps never count the same total. */
  readonly busy?: boolean;
}) {
  const { notes, sheets } = entry.definition.log;
  return (
    <>
      <CampaignNotes
        log={log}
        records={notes}
        storyKey={entry.storyKey}
        sheets={sheets}
        onWrite={onWrite}
        busy={busy}
      />
      {sheets.map((sheet) => (
        <Sheet
          key={sheet.record}
          sheet={sheet}
          log={log}
          storyKey={entry.storyKey}
          onWrite={onWrite}
          busy={busy}
        />
      ))}
      <FallenInvestigators log={log} />
      <ChaosBag log={log} />
    </>
  );
}

/**
 * The i18n key of the note a flag record writes when it is `value` (`CampaignEntry.storyKey`). A
 * flag has words for one side only when the guide records just that sentence, so the key may not
 * exist.
 */
export function flagNoteKey(storyKey: string, record: string, value: boolean): string {
  return `${storyKey}.${record}.${value ? 'yes' : 'no'}`;
}

/**
 * The notes the log holds in `records`, each in the players' words, then the lines and tallies the
 * players wrote themselves (`campaign.handWrittenRecords`), during a game (MH.7e) or here. With
 * `onWrite` the players keep their own entries on the page too (MF.9b): a ruled line under the
 * notes writes a line or starts a tally at 1 (`campaign.handWrittenRecord`), as a card's "record
 * in your campaign log" between scenarios asks; each hand-written line has a strike-out and each
 * tally − / +. The players add to the campaign's sheets but never change what a resolution wrote,
 * except a tally sheet's count (`Sheet`).
 */
function CampaignNotes({
  log,
  records,
  storyKey,
  sheets,
  onWrite,
  busy,
}: {
  readonly log: CampaignLog;
  readonly records: readonly string[];
  readonly storyKey: string;
  /** The campaign's own sheets, which the note line can also write into. */
  readonly sheets: readonly LogSheet[];
  readonly onWrite?: WriteNote;
  readonly busy: boolean;
}) {
  const { t, i18n } = useTranslation();
  const lines = records.flatMap((record) => {
    const value = log.story[record];
    if (value?.kind !== 'flag') return [];
    const key = flagNoteKey(storyKey, record, value.value);
    return i18n.exists(key) ? [{ record, text: t(key) }] : [];
  });
  const handWritten = campaign.handWrittenRecords(log);
  return (
    <section id="campaign-notes" aria-labelledby="campaign-notes-title">
      <h2 id="campaign-notes-title">{t('campaignLog.notes')}</h2>
      <ul>
        {lines.map(({ record, text }) => (
          <li key={record}>{text}</li>
        ))}
        {handWritten.map(({ key, text, value }) => (
          <HandWrittenNote
            key={key}
            record={key}
            text={text}
            value={value}
            onWrite={onWrite}
            busy={busy}
          />
        ))}
      </ul>
      {onWrite && (
        <NewNote log={log} sheets={sheets} storyKey={storyKey} onWrite={onWrite} busy={busy} />
      )}
    </section>
  );
}

/**
 * Writes `value` under the story record `key` of the log (a `RecordStory`, one undo step); settles
 * once written, and rejects when the log refused it.
 */
type WriteNote = (key: string, value: StoryValue) => Promise<void>;

/**
 * One line or tally the players wrote themselves: a line while its flag is set, with a strike-out,
 * and a tally with its count (`HandWrittenTally`), both changed only with `onWrite`.
 */
function HandWrittenNote({
  record,
  text,
  value,
  onWrite,
  busy,
}: {
  readonly record: string;
  readonly text: string;
  readonly value: StoryValue;
  readonly onWrite: WriteNote | undefined;
  readonly busy: boolean;
}) {
  const { t } = useTranslation();
  switch (value.kind) {
    case 'flag':
      return value.value ? (
        <li>
          {text}
          {onWrite && (
            <button
              type="button"
              data-icon="delete"
              aria-label={t('header.strikeOut', { line: text })}
              disabled={busy}
              onClick={() => onWrite(record, { kind: 'flag', value: false })}
            />
          )}
        </li>
      ) : null;
    case 'count':
      return onWrite ? (
        <HandWrittenTally
          record={record}
          text={text}
          count={value.value}
          onWrite={onWrite}
          busy={busy}
        />
      ) : (
        <li>{t('campaignLog.tally', { text, count: value.value })}</li>
      );
    case 'list':
    case 'crossableList':
      // The players write lines and tallies only; a list stays the campaign's own record.
      return null;
    default:
      return assertNever(value);
  }
}

/**
 * A tally the players keep themselves, with `onWrite`: its count is a button that opens the
 * board's − / + bubble (`TallyCount`), as the game log's tallies do (`HandWrittenLog`).
 */
function HandWrittenTally({
  record,
  text,
  count,
  onWrite,
  busy,
}: {
  readonly record: string;
  readonly text: string;
  readonly count: number;
  readonly onWrite: WriteNote;
  readonly busy: boolean;
}) {
  return (
    <li>
      {text}
      <TallyCount
        record={record}
        text={text}
        count={count}
        shown={count}
        onWrite={onWrite}
        busy={busy}
      />
    </li>
  );
}

/**
 * The count of the tally record `record`, `shown` as its number or its marks, as a button that
 * opens the board's − / + bubble (`CounterBubble`); each tap writes one step. Hand-written tallies
 * and the campaign's tally sheets (Yig's Fury) share it, so every count on the page is corrected
 * the same way.
 */
function TallyCount({
  record,
  text,
  count,
  shown,
  onWrite,
  busy,
}: {
  readonly record: string;
  readonly text: string;
  readonly count: number;
  readonly shown: ReactNode;
  readonly onWrite: WriteNote;
  readonly busy: boolean;
}) {
  const { t } = useTranslation();
  const [anchor, setAnchor] = useState<Element>();
  const write = (next: number) => {
    onWrite(record, { kind: 'count', value: next }).catch((error: unknown) => {
      console.warn(`The tally ${text} could not be written into the log.`, error);
    });
  };
  return (
    <>
      <button
        type="button"
        aria-label={t('header.counterValue', { name: text, value: count })}
        onClick={(event) => setAnchor(event.currentTarget)}
      >
        {shown}
      </button>
      {anchor && (
        <CounterBubble
          anchor={anchor}
          title={text}
          counts={[
            {
              label: text,
              value: String(count),
              lower: {
                label: t('header.lowerCounter', { name: text }),
                disabled: busy || count === 0,
              },
              raise: { label: t('header.raiseCounter', { name: text }), disabled: busy },
              onStep: (by) => write(count + by),
            },
          ]}
          onClose={() => setAnchor(undefined)}
        />
      )}
    </>
  );
}

/**
 * The ruled line under the campaign notes: "Write in" picks the section (`LogSectionPicker`), the
 * notes or one of the campaign's sheets, and Write puts the words there (`campaign.sectionEntry`:
 * a line, a name on a list, a mark on a tally). In the notes, Tally starts a tally of that name at
 * 1 instead. What the log already holds writes nothing; a struck-out line comes back.
 */
function NewNote({
  log,
  sheets,
  storyKey,
  onWrite,
  busy,
}: {
  readonly log: CampaignLog;
  readonly sheets: readonly LogSheet[];
  readonly storyKey: string;
  readonly onWrite: WriteNote;
  readonly busy: boolean;
}) {
  const { t } = useTranslation();
  const [words, setWords] = useState('');
  const [section, setSection] = useState<LogSection>({ kind: 'notes' });
  const entry = busy ? undefined : campaign.sectionEntry(log, section, words);
  const tallyKey = campaign.handWrittenRecord(words);
  const canTally =
    !busy && section.kind === 'notes' && words.trim() !== '' && log.story[tallyKey] === undefined;
  // The words stay on the line until the log took them, so a refused write loses nothing; words
  // typed meanwhile stay too.
  const write = (key: string, value: StoryValue) => {
    const written = words;
    void onWrite(key, value).then(
      () => setWords((current) => (current === written ? '' : current)),
      (error: unknown) => console.warn('The entry could not be written into the log.', error),
    );
  };
  return (
    <form
      aria-label={t('campaignLog.newEntry')}
      onSubmit={(event) => {
        // Enter on the line writes it, as Write does; Write is a plain button, since the log
        // page's one brass action is setting the next scenario up.
        event.preventDefault();
        if (entry) write(entry.key, entry.value);
      }}
    >
      <input
        type="text"
        aria-label={t('campaignLog.newEntry')}
        placeholder={t('campaignLog.newEntryHint')}
        value={words}
        onChange={(event) => setWords(event.currentTarget.value)}
      />
      {sheets.length > 0 && (
        <LogSectionPicker
          sheets={sheets}
          storyKey={storyKey}
          section={section}
          onSection={setSection}
        />
      )}
      <button
        type="button"
        disabled={entry === undefined}
        onClick={() => entry && write(entry.key, entry.value)}
      >
        {t('campaignLog.write')}
      </button>
      {section.kind === 'notes' && (
        <button
          type="button"
          disabled={!canTally}
          onClick={() => write(tallyKey, { kind: 'count', value: 1 })}
        >
          {t('campaignLog.startTally')}
        </button>
      )}
    </form>
  );
}

/** The newspaper clipping: every investigator killed or driven insane, those replaced first. */
function FallenInvestigators({ log }: { readonly log: CampaignLog }) {
  const { t } = useTranslation();
  const fallen = [...log.formerInvestigators, ...log.investigators].filter(
    (member) => member.fate !== 'alive',
  );
  return (
    <section id="campaign-fallen" aria-labelledby="campaign-fallen-title">
      <h2 id="campaign-fallen-title">{t('campaignLog.fallen')}</h2>
      <ul>
        {fallen.map((member) => (
          <li key={member.code}>
            {t('campaignLog.fallenAs', {
              name: member.name,
              fate: t(`campaignLog.fate.${member.fate}`),
            })}
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * The chaos bag's tokens as the players note them: each kind once (`ChaosTokenFace`), with how
 * many it holds when more than one.
 */
function ChaosBag({ log }: { readonly log: CampaignLog }) {
  const { t } = useTranslation();
  const kinds = tokenCounts(log.chaosBag);
  return (
    <section id="campaign-chaos-bag" aria-labelledby="campaign-chaos-bag-title">
      <h2 id="campaign-chaos-bag-title">{t('campaignLog.chaosBag')}</h2>
      <ul>
        {kinds.map(({ token, count }) => (
          <li key={token}>
            <ChaosTokenFace token={token} />
            {count > 1 && (
              <>
                {' '}
                <data value={count}>×{count}</data>
              </>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * One of the campaign's own sheets, drawn by its kind. With `onWrite` a tally sheet's marks are a
 * button that opens its − / + bubble (`TallyCount`), as trauma's marks are in the investigators'
 * columns, since a resolution's count may need correcting (a vengeance point missed at the table);
 * its number stands beside the marks, so a sheet without marks still shows what to tap.
 */
function Sheet({
  sheet,
  log,
  storyKey,
  onWrite,
  busy,
}: {
  readonly sheet: LogSheet;
  readonly log: CampaignLog;
  readonly storyKey: string;
  readonly onWrite: WriteNote | undefined;
  readonly busy: boolean;
}) {
  const { t } = useTranslation();
  const titleId = `campaign-sheet-${sheet.record}`;
  switch (sheet.kind) {
    case 'nameList':
      return (
        <section data-sheet={sheet.kind} aria-labelledby={titleId}>
          <h2 id={titleId}>{t(`${storyKey}.${sheet.record}`)}</h2>
          <ul>
            {/* A list may name one card twice, once per copy (the jungle watches). */}
            {listedNames(log.story[sheet.record]).map(({ name, crossedOut }, index) => (
              <li key={`${index}:${name}`}>{crossedOut ? <del>{name}</del> : name}</li>
            ))}
          </ul>
        </section>
      );
    case 'tally': {
      const heading = t(`${storyKey}.${sheet.record}`);
      const count = campaign.countRecord(log.story[sheet.record]);
      return (
        <section data-sheet={sheet.kind} aria-labelledby={titleId}>
          <h2 id={titleId}>{heading}</h2>
          {onWrite ? (
            <TallyCount
              record={sheet.record}
              text={heading}
              count={count}
              shown={
                <>
                  <Tally count={count} label={heading} />
                  <data value={count}>{count}</data>
                </>
              }
              onWrite={onWrite}
              busy={busy}
            />
          ) : (
            <Tally count={count} label={t('campaignLog.tally', { text: heading, count })} />
          )}
        </section>
      );
    }
    default:
      return assertNever(sheet);
  }
}

/** The names a list record holds, none for a record not written yet. */
function listedNames(value: StoryValue | undefined): readonly CrossableEntry[] {
  if (value?.kind === 'list') return value.entries.map((name) => ({ name, crossedOut: false }));
  if (value?.kind === 'crossableList') return value.entries;
  return [];
}
