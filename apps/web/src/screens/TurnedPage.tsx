import { createContext, useContext, useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

/** The heading of a page a dialog has turned to, and how to turn back (its Cancel, Escape). */
export interface TurnedPageHeading {
  readonly title: string;
  readonly onBack: () => void;
}

/**
 * What a dialog that can turn its page offers the controls on it (MI.6c): where a turned page's
 * content goes (`slot`, an element of the dialog's page) and `turn`, which shows a page's heading
 * in place of the dialog's own and hides the rest of its page, or turns back with `undefined`.
 */
export interface PageTurner {
  readonly slot: HTMLElement | null;
  readonly turn: (page: TurnedPageHeading | undefined) => void;
}

/**
 * The page turner of the dialog around, or null outside one that turns its page (the phone's
 * location mode, the header's reminders), where a control opens a dialog of its own instead.
 */
export const PageTurnContext = createContext<PageTurner | null>(null);

/** The dialog around that can turn its page to a control's own, if there is one. */
export function usePageTurner(): PageTurner | null {
  return useContext(PageTurnContext);
}

/**
 * A page a control turns its dialog to instead of opening a dialog over it (MI.6c, the design
 * language's one dialog at a time): while it is mounted the dialog shows `title` as its heading and
 * `children` in place of its page, and its Escape calls `onBack`. The content is rendered through a
 * portal into the dialog's slot, so it stays part of the control that opened it (its state, the
 * board it reads) although the control itself is hidden with the rest of the page.
 */
export function TurnedPage({
  turner,
  title,
  onBack,
  children,
}: {
  turner: PageTurner;
  title: string;
  onBack: () => void;
  children: ReactNode;
}) {
  const back = useRef(onBack);
  useEffect(() => {
    back.current = onBack;
  });
  const { turn, slot } = turner;
  useEffect(() => {
    turn({ title, onBack: () => back.current() });
    return () => turn(undefined);
  }, [turn, title]);
  // The control that turned the page is hidden now, so focus moves onto the page.
  useEffect(() => {
    slot?.querySelector<HTMLElement>('input, select, textarea, button')?.focus();
  }, [slot]);
  return slot ? createPortal(children, slot) : null;
}
