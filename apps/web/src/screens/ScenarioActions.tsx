import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { counterName, type BoardView } from '@arkham/engine';
import { ActionButton, ActionGroup } from './ActionRow';
import { ConfirmDialog } from './ConfirmDialog';
import { usePlay } from './PlayContext';
import { useRandomPick } from './useRandomPick';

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
