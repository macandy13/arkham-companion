import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  campaign,
  tokenCounts,
  type CampaignLog,
  type CrossableEntry,
  type LogSheet,
  type StoryValue,
} from '@arkham/engine';
import { assertNever } from '@arkham/util';
import type { CampaignEntry } from '../scenarios/scenarioCatalog';
import { ChaosTokenFace } from '../tokens/ChaosTokenFace';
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
}: {
  readonly log: CampaignLog;
  readonly entry: CampaignEntry;
  /** Writes a hand-written note (`CampaignNotes`); without it the notes only read. */
  readonly onWrite?: (key: string, value: StoryValue) => void;
}) {
  const { notes, sheets } = entry.definition.log;
  return (
    <>
      <CampaignNotes log={log} records={notes} storyKey={entry.storyKey} onWrite={onWrite} />
      {sheets.map((sheet) => (
        <Sheet key={sheet.record} sheet={sheet} log={log} storyKey={entry.storyKey} />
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
 * tally − / +. The campaign's own records stay as the resolutions wrote them.
 */
function CampaignNotes({
  log,
  records,
  storyKey,
  onWrite,
}: {
  readonly log: CampaignLog;
  readonly records: readonly string[];
  readonly storyKey: string;
  readonly onWrite?: WriteNote;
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
          <HandWrittenNote key={key} record={key} text={text} value={value} onWrite={onWrite} />
        ))}
      </ul>
      {onWrite && <NewNote log={log} onWrite={onWrite} />}
    </section>
  );
}

/** Writes `value` under the hand-written record `key` (a `RecordStory`, one undo step). */
type WriteNote = (key: string, value: StoryValue) => void;

/**
 * One line or tally the players wrote themselves: a line while its flag is set, with a strike-out,
 * and a tally with its count and − / +, both only with `onWrite`.
 */
function HandWrittenNote({
  record,
  text,
  value,
  onWrite,
}: {
  readonly record: string;
  readonly text: string;
  readonly value: StoryValue;
  readonly onWrite: WriteNote | undefined;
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
              aria-label={t('campaignLog.strikeOut', { line: text })}
              onClick={() => onWrite(record, { kind: 'flag', value: false })}
            />
          )}
        </li>
      ) : null;
    case 'count':
      return (
        <li>
          {t('campaignLog.tally', { text, count: value.value })}
          {onWrite && (
            <>
              <button
                type="button"
                aria-label={t('campaignLog.lowerTally', { name: text })}
                disabled={value.value === 0}
                onClick={() => onWrite(record, { kind: 'count', value: value.value - 1 })}
              >
                −
              </button>
              <button
                type="button"
                aria-label={t('campaignLog.raiseTally', { name: text })}
                onClick={() => onWrite(record, { kind: 'count', value: value.value + 1 })}
              >
                +
              </button>
            </>
          )}
        </li>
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
 * The ruled line under the campaign notes: Write adds the words as a line, Tally starts a tally of
 * that name at 1. Words the log already holds as a line or a tally write nothing; a struck-out line
 * comes back when written again.
 */
function NewNote({ log, onWrite }: { readonly log: CampaignLog; readonly onWrite: WriteNote }) {
  const { t } = useTranslation();
  const [words, setWords] = useState('');
  const key = campaign.handWrittenRecord(words);
  const held = log.story[key];
  const struck = held?.kind === 'flag' && !held.value;
  const blank = words.trim() === '';
  const write = (value: StoryValue) => {
    onWrite(key, value);
    setWords('');
  };
  return (
    <form
      aria-label={t('campaignLog.newEntry')}
      onSubmit={(event) => {
        // Enter on the line writes it, as Write does; a plain button, since the log page's one
        // brass action is setting the next scenario up.
        event.preventDefault();
        if (!blank && (held === undefined || struck)) write({ kind: 'flag', value: true });
      }}
    >
      <input
        type="text"
        aria-label={t('campaignLog.newEntry')}
        placeholder={t('campaignLog.newEntryHint')}
        value={words}
        onChange={(event) => setWords(event.currentTarget.value)}
      />
      <button
        type="button"
        disabled={blank || (held !== undefined && !struck)}
        onClick={() => write({ kind: 'flag', value: true })}
      >
        {t('campaignLog.write')}
      </button>
      <button
        type="button"
        disabled={blank || held !== undefined}
        onClick={() => write({ kind: 'count', value: 1 })}
      >
        {t('campaignLog.startTally')}
      </button>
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

/** One of the campaign's own sheets, drawn by its kind. */
function Sheet({
  sheet,
  log,
  storyKey,
}: {
  readonly sheet: LogSheet;
  readonly log: CampaignLog;
  readonly storyKey: string;
}) {
  const { t } = useTranslation();
  const titleId = `campaign-sheet-${sheet.record}`;
  switch (sheet.kind) {
    case 'nameList':
      return (
        <section data-sheet={sheet.kind} aria-labelledby={titleId}>
          <h2 id={titleId}>{t(`${storyKey}.${sheet.record}`)}</h2>
          <ul>
            {listedNames(log.story[sheet.record]).map(({ name, crossedOut }) => (
              <li key={name}>{crossedOut ? <del>{name}</del> : name}</li>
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
          <Tally count={count} label={t('campaignLog.tally', { text: heading, count })} />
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
