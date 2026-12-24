import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  campaign,
  counterName,
  type BoardView,
  type StoryValue,
  changeScenarioCounter,
  recordStory,
} from '@arkham/engine';
import { ActionButton, ActionGroup } from './ActionRow';
import { ConfirmDialog } from './ConfirmDialog';
import { usePlay } from './PlayContext';
import { useRandomPick } from './useRandomPick';
import { KeyMoves } from './ScenarioKeys';

/** What the players are naming in the scenario page's dialog: a counter, a log line or a tally. */
type Naming = 'counter' | 'line' | 'tally';

/**
 * The scenario page's action row (`ActionGroup` of icon pills, as the details windows show):
 * - Counter opens a dialog for the name of a counter to add at 0 (a `ChangeScenarioCounter` by 0),
 *   for a scenario that keeps a count no card holds (MH.7d);
 * - with more than one active investigator, Random picks one of them (Locked Inside's "a random
 *   investigator", MH.7b, `useRandomPick`), named above the row;
 * - in a campaign game, Record and Tally write a line or start a tally at 0 in the campaign log
 *   (a `RecordCampaignStory`, MH.7e), for a card's "record in your campaign log", Conviction and
 *   Doubt or supplies; the lines and tallies show above the row (`HandWrittenLog`);
 * - in a scenario with keys, a Move to… pill per key (`KeyMoves`, MC8.12b).
 * A name already on the card or in the log is kept as it is; a line struck out comes back when
 * typed again.
 */
export function ScenarioActions({ board }: { board: BoardView }) {
  const { actions, busy } = usePlay();
  const { t } = useTranslation();
  const [naming, setNaming] = useState<Naming>();
  const random = useRandomPick(board);
  const active = board.investigators.filter((investigator) => investigator.status === 'active');
  const picked = random.picked && 'investigator' in random.picked ? random.picked : undefined;
  const records = board.handWrittenRecords;
  const addCounter = (typed: string) => {
    const name = counterName(typed);
    if (name === '' || board.scenarioCounters.some((counter) => counter.name === name)) return;
    void actions.perform(changeScenarioCounter(name, 0));
  };
  const write = (typed: string, value: StoryValue) => {
    if (typed.trim() === '') return;
    const key = campaign.handWrittenRecord(typed);
    const written = records?.find((entry) => entry.key === key)?.value;
    const struck = written?.kind === 'flag' && !written.value;
    if (written === undefined || (struck && value.kind === 'flag'))
      void actions.perform(recordStory(key, value));
  };
  const named = (typed: string) => {
    setNaming(undefined);
    if (naming === 'counter') addCounter(typed);
    else if (naming === 'line') write(typed, { kind: 'flag', value: true });
    else if (naming === 'tally') write(typed, { kind: 'count', value: 0 });
  };
  return (
    <>
      {picked && (
        <p role="status">
          {t('header.pickedInvestigator', { name: board.investigator(picked.investigator).name })}
        </p>
      )}
      <footer>
        <ActionGroup title={t('cardActions.adjust')}>
          <ActionButton
            icon="add"
            caption={t('header.counterCaption')}
            name={t('header.addCounter')}
            disabled={busy}
            onClick={() => setNaming('counter')}
          />
          {active.length > 1 && (
            <ActionButton
              icon="shuffle"
              caption={t('encounter.actions.random')}
              name={t('header.pickInvestigator')}
              disabled={busy}
              onClick={() => random.pick({ investigators: active.map(({ id }) => id) })}
            />
          )}
        </ActionGroup>
        <KeyMoves board={board} />
        {records && (
          <ActionGroup title={t('header.logGroup')}>
            <ActionButton
              icon="record"
              caption={t('header.recordCaption')}
              name={t('header.writeInLog')}
              disabled={busy}
              onClick={() => setNaming('line')}
            />
            <ActionButton
              icon="add"
              caption={t('header.tallyCaption')}
              name={t('header.addTally')}
              disabled={busy}
              onClick={() => setNaming('tally')}
            />
          </ActionGroup>
        )}
      </footer>
      {naming && (
        <NameDialog naming={naming} onName={named} onCancel={() => setNaming(undefined)} />
      )}
    </>
  );
}

/** Asks for the name of the counter, log line or tally to add, as the players read it off a card. */
function NameDialog({
  naming,
  onName,
  onCancel,
}: {
  naming: Naming;
  onName: (name: string) => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const [name, setName] = useState('');
  const texts = {
    counter: { title: 'header.addCounter', label: 'header.counterName' },
    line: { title: 'header.writeInLog', label: 'header.logLine' },
    tally: { title: 'header.addTally', label: 'header.tallyName' },
  } as const;
  return (
    <ConfirmDialog
      kicker={t('terms.scenario')}
      title={t(texts[naming].title)}
      confirmLabel={t('header.addCounterConfirm')}
      onConfirm={() => onName(name)}
      onCancel={onCancel}
    >
      <label>
        {t(texts[naming].label)}
        <input
          type="text"
          value={name}
          required
          pattern=".*\S.*"
          onChange={(event) => setName(event.target.value)}
        />
      </label>
    </ConfirmDialog>
  );
}
