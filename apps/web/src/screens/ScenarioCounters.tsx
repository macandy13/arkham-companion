import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { BoardView, CounterName } from '@arkham/engine';
import { changeScenarioCounter, removeScenarioCounter } from '@arkham/engine';
import { CounterBubble } from './CounterBubble';
import { usePlay } from './PlayContext';

/**
 * The named counters on the scenario card (MH.7d: time, shelter, the strength of the abyss), as
 * rows of the scenario page's list (`ScenarioDetails`): each counter's name beside its count, a
 * button that opens its − / + bubble (`CounterBubble`), one step a `ChangeScenarioCounter`, so the
 * game log records it and Undo takes it back. The counts' own buttons open the bubble at a single
 * tap, as they do nothing else. The count reads like the page's other values (`CardStats`, MI.14b),
 * and Remove sits in its bubble (`BubbleRemove`) instead of standing beside every count.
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
              onStep: (by) => void actions.perform(changeScenarioCounter(shown.name, by)),
            },
          ]}
          remove={{
            label: t('header.removeCounter', { name: shown.name }),
            disabled: busy,
            onRemove: () => {
              setOpen(undefined);
              void actions.perform(removeScenarioCounter(shown.name));
            },
          }}
          onClose={() => setOpen(undefined)}
        />
      )}
    </>
  );
}
