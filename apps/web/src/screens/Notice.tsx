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
 * accessible name), what it says (`children`) and its `actions` as outlined pills beside that.
 * The campaign log's Undo takes it; the play screen tells everything on its pages instead (MO.5:
 * `StepPages`, `RefusalPage`, `MapPickStrip`).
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
