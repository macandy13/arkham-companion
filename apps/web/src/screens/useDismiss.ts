import { useEffect, useRef, type KeyboardEvent } from 'react';

/** Where else a popup's dismissal looks, beside the element that takes `ref`. */
export interface DismissOptions {
  /**
   * Elements a press on counts as inside too: the control a bubble points at, and a bubble opened
   * from inside this one (`PaperBubble`), so working the inner one leaves the outer open.
   */
  readonly besides?: Element | readonly (Element | null)[];
  /**
   * Escape closes the popup wherever the focus is, caught before the dialog around it sees it:
   * for a popup that never takes the focus (`PaperBubble`). Otherwise only an Escape inside the
   * element counts, through `onKeyDown`.
   */
  readonly escapeAnywhere?: boolean;
}

/**
 * Closes a popup the way the app's popups close (`Menu`, `SplitAction`, a location's connections,
 * a chaos token's menu, `PaperBubble`): on a press outside `ref`'s element, or on Escape inside
 * it, which then does not reach the dialog around it, so the window stays open. `open` says
 * whether one is showing; `close` hides it. Spread `onKeyDown` onto the same element that takes
 * `ref`.
 */
export function useDismiss<T extends HTMLElement>(
  open: boolean,
  close: () => void,
  { besides, escapeAnywhere = false }: DismissOptions = {},
) {
  const ref = useRef<T>(null);
  // Callers pass a new `close` each render; held in a ref, it doesn't re-add the listener each time.
  const closeRef = useRef(close);
  useEffect(() => {
    closeRef.current = close;
  });
  useEffect(() => {
    if (!open) return;
    const away = (event: PointerEvent) => {
      const target = event.target as Node;
      const others = besides === undefined ? [] : Array.isArray(besides) ? besides : [besides];
      if (ref.current?.contains(target) || others.some((other) => other?.contains(target))) return;
      closeRef.current();
    };
    const escape = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      closeRef.current();
    };
    document.addEventListener('pointerdown', away);
    if (escapeAnywhere) document.addEventListener('keydown', escape, true);
    return () => {
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('keydown', escape, true);
    };
  }, [open, besides, escapeAnywhere]);
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || !open) return;
    event.stopPropagation();
    event.preventDefault();
    close();
  };
  return { ref, onKeyDown };
}
