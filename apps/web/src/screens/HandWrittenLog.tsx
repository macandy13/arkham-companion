import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type BoardView, type StoryValue } from '@arkham/engine';
import { assertNever } from '@arkham/util';
import { CounterBubble } from './CounterBubble';
import { usePlay } from './PlayContext';

/**
 * The campaign log during a campaign game (MH.7e), on the scenario card's page: the lines and
 * tallies the players wrote themselves (`BoardView.handWrittenRecords`), for a card's "record in
 * your campaign log", Conviction and Doubt or supplies, which the app keeps no record of its own
 * for. A line is struck out with its delete icon, as a reminder is taken off; a tally's count
 * opens its − / + bubble. The page's action row writes new ones (`ScenarioActions`). A "remember
 * that …" lasts only for its scenario and is no campaign log entry (RR glossary), so it belongs to
 * a reminder instead. Each change is a `RecordCampaignStory`, kept with the game, logged and
 * undone like any step; the resolution writes them into the campaign log. A standalone game keeps
 * no log, and a game with no entries yet has nothing to list, so both show nothing.
 */
export function HandWrittenLog({ board }: { board: BoardView }) {
  const { actions, busy } = usePlay();
  const { t } = useTranslation();
  const [open, setOpen] = useState<{ key: string; anchor: Element }>();
  const records = board.handWrittenRecords?.filter(({ value }) =>
    value.kind === 'flag' ? value.value : value.kind === 'count',
  );
  // An empty heading says nothing; the action row's Log group is what writes the first entry.
  if (records === undefined || records.length === 0) return null;
  const record = (key: string, value: StoryValue) =>
    void actions.perform({ type: 'RecordCampaignStory', key, value });
  const shown = records.find(({ key }) => key === open?.key);
  return (
    <section aria-labelledby="hand-written-log-title">
      <h3 id="hand-written-log-title">{t('header.campaignLog')}</h3>
      <ul>
        {records.map(({ key, text, value }) => {
          switch (value.kind) {
            case 'flag':
              return value.value ? (
                <li key={key}>
                  {text}
                  <button
                    type="button"
                    data-icon="delete"
                    aria-label={t('header.strikeOut', { line: text })}
                    disabled={busy}
                    onClick={() => record(key, { kind: 'flag', value: false })}
                  />
                </li>
              ) : null;
            case 'count':
              return (
                <li key={key}>
                  {text}
                  <button
                    type="button"
                    aria-label={t('header.counterValue', { name: text, value: value.value })}
                    disabled={busy}
                    onClick={(event) => setOpen({ key, anchor: event.currentTarget })}
                  >
                    {value.value}
                  </button>
                </li>
              );
            case 'list':
            case 'crossableList':
              // The players write lines and tallies only; a list stays the campaign's own record.
              return null;
            default:
              return assertNever(value);
          }
        })}
      </ul>
      {open && shown?.value.kind === 'count' && (
        <CounterBubble
          anchor={open.anchor}
          title={shown.text}
          counts={[
            {
              label: shown.text,
              value: String(shown.value.value),
              lower: {
                label: t('header.lowerCounter', { name: shown.text }),
                disabled: busy || shown.value.value === 0,
              },
              raise: { label: t('header.raiseCounter', { name: shown.text }), disabled: busy },
              onStep: (by) => {
                if (shown.value.kind === 'count')
                  record(shown.key, { kind: 'count', value: shown.value.value + by });
              },
            },
          ]}
          onClose={() => setOpen(undefined)}
        />
      )}
    </section>
  );
}
