import { useId, type KeyboardEvent, type ReactNode } from 'react';
import { cycledIndex } from '@arkham/util';

/**
 * A dialog's views as tabs on one rule, the chosen one underlined in brass, with the chosen
 * view's content as the tab panel under them: the chaos bag's Draw / In the bag / Sealed and the
 * encounter deck's Draw / Search / Discard pile. It follows the tabs pattern (WAI-ARIA): the row is
 * one stop for Tab, the arrow keys choose the view and move the focus with it, Home and End go to
 * the first and last. `views` lists the views in their order and `labels` names each, often with a
 * count ("Search · 26").
 */
export function ViewTabs<View extends string>({
  label,
  views,
  labels,
  view,
  onChoose,
  children,
}: {
  label: string;
  views: readonly View[];
  labels: Record<View, string>;
  view: View;
  onChoose: (view: View) => void;
  children: ReactNode;
}) {
  const tabsId = useId();
  const tabId = (each: View) => `${tabsId}-${each}`;
  const panelId = `${tabsId}-panel`;
  const onTabKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const at = views.indexOf(view);
    const next: Record<string, number> = {
      ArrowRight: cycledIndex(at, 1, views.length),
      ArrowLeft: cycledIndex(at, -1, views.length),
      Home: 0,
      End: views.length - 1,
    };
    const index = next[event.key];
    const chosen = index === undefined ? undefined : views[index];
    if (chosen === undefined) return;
    event.preventDefault();
    onChoose(chosen);
    document.getElementById(tabId(chosen))?.focus();
  };
  return (
    <>
      <div role="tablist" aria-label={label} onKeyDown={onTabKey}>
        {views.map((each) => (
          <button
            key={each}
            type="button"
            role="tab"
            id={tabId(each)}
            aria-selected={each === view}
            aria-controls={panelId}
            tabIndex={each === view ? 0 : -1}
            onClick={() => onChoose(each)}
          >
            {labels[each]}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={panelId} aria-labelledby={tabId(view)}>
        {children}
      </div>
    </>
  );
}
