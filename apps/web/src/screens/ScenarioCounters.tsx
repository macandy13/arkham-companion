import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { counterName, type BoardView, type CounterName } from '@arkham/engine';
import { ActionButton, ActionGroup } from './ActionRow';
import { ConfirmDialog } from './ConfirmDialog';
import { CounterBubble } from './CounterBubble';
import { usePlay } from './PlayContext';
import { useRandomPick } from './useRandomPick';

/**
 * The named counters on the scenario card (MH.7d: time, shelter, the strength of the abyss), as
 * rows of the scenario page's list (`ScenarioDetails`): each counter's name beside its count, a
 * button that opens its − / + bubble (`CounterBubble`), one step a `ChangeScenarioCounter`, so the
 * game log records it and Undo takes it back. The counts' own buttons open the bubble at a single
 * tap, as they do nothing else. A delete icon beside the count takes a counter off the card, as a
 * reminder's does (`CardReminders`).
 */
export function ScenarioCounterRows({ board }: { board: BoardView }) {
  const { actions, busy } = usePlay();
  const { t } = useTranslation();
  const [open, setOpen] = useState<{ name: CounterName; anchor: Element }>();
  const shown = board.scenarioCounters.find(({ name }) => name === open?.name);
  return (
    <>
      {board.scenarioCounters.map(({ name, value }) => (
        <div key={name}>
          <dt>{name}</dt>
          <dd>
            <button
              type="button"
              aria-label={t('header.counterValue', { name, value })}
              onClick={(event) => setOpen({ name, anchor: event.currentTarget })}
            >
              {value}
            </button>
            <button
              type="button"
              data-icon="delete"
              aria-label={t('header.removeCounter', { name })}
              disabled={busy}
              onClick={() => void actions.perform({ type: 'RemoveScenarioCounter', name })}
            />
          </dd>
        </div>
      ))}
      {open && shown && (
        <CounterBubble
          anchor={open.anchor}
          title={shown.name}
          counts={[
            {
              label: shown.name,
              value: String(shown.value),
              lower: {
                label: t('header.lowerCounter', { name: shown.name }),
                disabled: busy || shown.value === 0,
              },
              raise: { label: t('header.raiseCounter', { name: shown.name }), disabled: busy },
              onStep: (by) =>
                void actions.perform({ type: 'ChangeScenarioCounter', name: shown.name, by }),
            },
          ]}
          onClose={() => setOpen(undefined)}
        />
      )}
    </>
  );
}

/**
 * The scenario page's action row (`ActionGroup` of icon pills, as the details windows show): Counter
 * opens a dialog for the name of a counter to add at 0 (a `ChangeScenarioCounter` by 0), for a
 * scenario that keeps a count no card holds, a name already on the card kept as it is; and with
 * more than one active investigator, Random picks one of them (Locked Inside's "a random
 * investigator", MH.7b, `useRandomPick`), named above the row.
 */
export function ScenarioActions({ board }: { board: BoardView }) {
  const { actions, busy } = usePlay();
  const { t } = useTranslation();
  const [adding, setAdding] = useState(false);
  const random = useRandomPick(board);
  const active = board.investigators.filter((investigator) => investigator.status === 'active');
  const picked = random.picked && 'investigator' in random.picked ? random.picked : undefined;
  const add = (typed: string) => {
    setAdding(false);
    const name = counterName(typed);
    if (name === '' || board.scenarioCounters.some((counter) => counter.name === name)) return;
    void actions.perform({ type: 'ChangeScenarioCounter', name, by: 0 });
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
            onClick={() => setAdding(true)}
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
      </footer>
      {adding && <AddCounterDialog onAdd={add} onCancel={() => setAdding(false)} />}
    </>
  );
}

/** Asks for the name of the counter to add, as the players read it off the card. */
function AddCounterDialog({
  onAdd,
  onCancel,
}: {
  onAdd: (name: string) => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const [name, setName] = useState('');
  return (
    <ConfirmDialog
      title={t('header.addCounter')}
      confirmLabel={t('header.addCounterConfirm')}
      onConfirm={() => onAdd(name)}
      onCancel={onCancel}
    >
      <label>
        {t('header.counterName')}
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
