import type { ComponentProps, ReactNode } from 'react';

/** One of a notice's buttons, an outlined pill in its footer. */
export interface NoticeAction {
  readonly label: string;
  readonly onClick: () => void;
  readonly disabled?: boolean;
}

/**
 * The one look of everything the app tells the players without asking a question (MI.2): a slip
 * of the guide's paper with a kicker naming what kind of notice it is (`kicker`, also its
 * accessible name), what it says (`children`) and its `actions` as outlined pills at its foot.
 * What the game did, the cards drawn, the effects to do by hand, a pick on the map, a refused
 * action and the campaign log's Undo all take it, so a notice reads the same wherever it comes
 * from. Each screen places its notices; the play screen stacks them at the foot of the map.
 */
export function Notice({
  kicker,
  actions = [],
  children,
  role = 'status',
  ...aside
}: Omit<ComponentProps<'aside'>, 'aria-label' | 'role'> & {
  kicker: string;
  actions?: readonly NoticeAction[];
  /** `alert` for a refusal, which the players must hear at once; `status` otherwise. */
  role?: 'status' | 'alert';
  children: ReactNode;
}) {
  return (
    <aside role={role} aria-label={kicker} data-notice {...aside}>
      <p data-part="kicker">{kicker}</p>
      {children}
      {actions.length > 0 && (
        <footer>
          {actions.map(({ label, onClick, disabled }) => (
            <button key={label} type="button" disabled={disabled} onClick={onClick}>
              {label}
            </button>
          ))}
        </footer>
      )}
    </aside>
  );
}
