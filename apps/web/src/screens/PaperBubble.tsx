import {
  createContext,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useState,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { useDismiss } from './useDismiss';
import './paper_bubble.css';

/**
 * What a bubble holds (`PaperBubble`): the − / + steps of a card's counts (`CounterBubble`), what
 * a card does to a drawn chaos token (`DrawnTokenBubble`), the ways of an action behind a ⋮
 * (`SplitAction`) or the rarer pills of an action row (`MoreActions`), each laid out by its own
 * styles.
 */
export type BubbleKind = 'counter' | 'token' | 'menu' | 'tray';

/**
 * Tells the bubble a control inside it lies in which bubble that control opened (or none once it
 * closes): a ⋮ among the pills of `MoreActions` opens its menu over the tray, and working that
 * menu must not close the tray as a press elsewhere would.
 */
const NestedBubble = createContext<((inner: HTMLElement | null) => void) | undefined>(undefined);

/**
 * A small sheet of paper over the element it is about (`anchor`), pointing at it, titled with what
 * it changes (`title`) over its controls (`children`). A press anywhere else, or Escape wherever
 * the focus is, closes it (`onClose`, `useDismiss`), as does a scroll or a resize, which would
 * move the anchor away from under it. It goes to the page's body, so a card's clipped panels can't cut it, or into the open dialog the
 * anchor lies in, since a modal dialog makes the rest of the page inert; custom properties place
 * it by the anchor's place on the screen, kept on the screen, on the anchor's `side` (above unless
 * said otherwise) where it fits, else on the other. A scroll inside the bubble (a long menu) keeps
 * it open, and so does a press in a bubble opened from one of its controls (`NestedBubble`).
 * `hidden` puts it away without closing it, its controls still mounted, while nothing closes it: a
 * page one of them turned its dialog to stands in its place (`MoreActions`).
 */
export function PaperBubble({
  anchor,
  title,
  kind,
  side = 'above',
  hidden = false,
  onClose,
  children,
}: {
  anchor: Element;
  title: string;
  kind: BubbleKind;
  side?: 'above' | 'below';
  hidden?: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const [inner, setInner] = useState<HTMLElement | null>(null);
  const { ref: bubble } = useDismiss<HTMLElement>(!hidden, onClose, {
    besides: [anchor, inner],
    escapeAnywhere: true,
  });
  const outer = useContext(NestedBubble);
  useEffect(() => {
    if (!outer) return;
    outer(bubble.current);
    return () => outer(null);
  }, [outer, bubble]);
  const heading = useId();
  // On every render, not only a new anchor: its contents can change its size (a count, a next step).
  useLayoutEffect(() => {
    const element = bubble.current;
    if (!element) return;
    const target = anchor.getBoundingClientRect();
    const { width, height } = element.getBoundingClientRect();
    const margin = lengthInPixels(getComputedStyle(element).getPropertyValue('--bubble-margin'));
    const centre = target.left + target.width / 2;
    const left = Math.max(margin, Math.min(window.innerWidth - width - margin, centre - width / 2));
    // On its side where it fits, else on the other, as above a pill on the top edge of a phone held
    // sideways or below one at a window's foot.
    const fitsAbove = target.top - height - margin >= 0;
    const fitsBelow = target.bottom + height + margin <= window.innerHeight;
    const below = side === 'below' ? fitsBelow || !fitsAbove : !fitsAbove;
    element.style.setProperty('--bubble-left', `${left}px`);
    element.style.setProperty(
      '--bubble-top',
      `${below ? target.bottom + margin : target.top - height - margin}px`,
    );
    element.style.setProperty('--bubble-arrow', `${centre - left}px`);
    element.toggleAttribute('data-below', below);
  });
  useEffect(() => {
    if (hidden) return;
    // It stays where it was placed, so it closes once the anchor moves away under it.
    const moved = (event: Event) => {
      const target = event.target;
      if (target instanceof Node && (bubble.current?.contains(target) || inner?.contains(target)))
        return;
      onClose();
    };
    document.addEventListener('scroll', moved, true);
    window.addEventListener('resize', moved);
    return () => {
      document.removeEventListener('scroll', moved, true);
      window.removeEventListener('resize', moved);
    };
  }, [hidden, onClose, bubble, inner]);
  return createPortal(
    <aside ref={bubble} aria-labelledby={heading} data-bubble={kind} hidden={hidden}>
      <h2 id={heading}>{title}</h2>
      <NestedBubble.Provider value={setInner}>{children}</NestedBubble.Provider>
    </aside>,
    anchor.closest('dialog') ?? document.body,
  );
}

/**
 * A custom property's length in pixels: custom properties keep the units they were written in,
 * so a `rem` length is scaled by the root's font size.
 */
export function lengthInPixels(length: string, rootFontSize = rootFontPixels()): number {
  const value = Number.parseFloat(length);
  return length.trim().endsWith('rem') ? value * rootFontSize : value;
}

/** The root element's font size in pixels, which `rem` lengths count in. */
function rootFontPixels(): number {
  return Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
}
