import { useState, type ReactNode } from 'react';
import { useDismiss } from './useDismiss';

/** The line icons a menu's action entries take (base.css draws each). */
type MenuActionIcon = 'campaign-log' | 'log' | 'rename' | 'duplicate' | 'export' | 'delete';

/** One action entry of a menu: a cover's ⋮ or a screen's own in the app bar's (`MenuEntries`). */
export interface MenuAction {
  readonly label: string;
  readonly icon: MenuActionIcon;
  /** Removes something, so the entry is red. */
  readonly danger?: true;
  readonly onSelect: () => void;
}

/**
 * A ⋮ or ☰ menu (MU.7): a round icon button that opens its entries under it (`children`, given
 * the way to close the menu as an entry acts), drawn by base.css's menu rule. It closes like every
 * popup of the app (`useDismiss`): on its button again, a press elsewhere, or Escape, which then
 * does not reach a dialog around it. As a `nav` (`navLabel`) it holds the app's places: the app
 * bar's and the play screen's menu; else a plain block, a cover's actions.
 */
export function Menu({
  icon,
  label,
  navLabel,
  children,
}: {
  /** The button's line icon. */
  readonly icon: 'more' | 'menu';
  /** The button's name ("Menu", "More for The Gathering"). */
  readonly label: string;
  /** Names the menu as a navigation landmark; without it the menu is a plain block. */
  readonly navLabel?: string;
  readonly children: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const { ref, onKeyDown } = useDismiss<HTMLElement>(open, close);
  // A callback ref, since one `RefObject<HTMLElement>` types as neither a `div`'s nor a `nav`'s ref.
  const hold = (element: HTMLElement | null) => {
    ref.current = element;
  };
  const content = (
    <>
      <button
        type="button"
        data-icon={icon}
        aria-label={label}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      />
      {open && children(close)}
    </>
  );
  return navLabel === undefined ? (
    <div ref={hold} onKeyDown={onKeyDown}>
      {content}
    </div>
  ) : (
    <nav ref={hold} aria-label={navLabel} onKeyDown={onKeyDown}>
      {content}
    </nav>
  );
}

/**
 * A menu's action entries as one list, each with its line icon and Delete in red; choosing one
 * closes the menu (`close`) before it acts. A cover's menu and a screen's entries in the app bar's
 * (`AppBarContent.actions`) share it.
 */
export function MenuEntries({
  actions,
  close,
}: {
  readonly actions: readonly MenuAction[];
  readonly close: () => void;
}) {
  return (
    <ul>
      {actions.map(({ label, icon, danger, onSelect }) => (
        <li key={label}>
          <button
            type="button"
            data-icon={icon}
            data-danger={danger}
            onClick={() => {
              close();
              onSelect();
            }}
          >
            {label}
          </button>
        </li>
      ))}
    </ul>
  );
}
