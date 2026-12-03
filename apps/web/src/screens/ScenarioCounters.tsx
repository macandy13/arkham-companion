import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { counterName, type BoardView, type CounterName } from '@arkham/engine';
import { CounterBubble } from './CounterBubble';
import { usePlay } from './PlayContext';

/**
 * The named counters on the scenario card (MH.7d: time, shelter, the strength of the abyss), as
 * rows of the scenario page's list (`ScenarioDetails`): each counter's name beside its count, a
 * button that opens its − / + bubble (`CounterBubble`), one step a `ChangeScenarioCounter`, so the
 * game log records it and Undo takes it back. The counts' own buttons open the bubble at a single
 * tap, as they do nothing else. A Remove beside the count takes a counter off the card.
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
              disabled={busy}
              onClick={() => void actions.perform({ type: 'RemoveScenarioCounter', name })}
            >
              {t('header.removeCounter', { name })}
            </button>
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
 * Adds a counter to the scenario card under the name the players type, at 0 (a
 * `ChangeScenarioCounter` by 0), for a scenario that keeps a count no card holds. A name already
 * on the card is kept as it is.
 */
export function AddScenarioCounter({ board }: { board: BoardView }) {
  const { actions, busy } = usePlay();
  const { t } = useTranslation();
  const input = useRef<HTMLInputElement>(null);
  // A pill, not the form's submit button, which would be the page's brass primary; Enter in the
  // field still adds, as a form with one field submits on it.
  const add = () => {
    const field = input.current;
    if (!field) return;
    const name = counterName(field.value);
    field.value = '';
    if (name === '' || board.scenarioCounters.some((counter) => counter.name === name)) return;
    void actions.perform({ type: 'ChangeScenarioCounter', name, by: 0 });
  };
  return (
    <form
      aria-label={t('header.addCounter')}
      onSubmit={(event) => {
        event.preventDefault();
        add();
      }}
    >
      <label>
        {t('header.counterName')}
        <input ref={input} name="counter" />
      </label>
      <footer>
        <button type="button" disabled={busy} onClick={add}>
          {t('header.addCounter')}
        </button>
      </footer>
    </form>
  );
}
