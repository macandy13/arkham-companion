import { useState, type ReactNode } from 'react';
import { useDismiss } from './useDismiss';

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
