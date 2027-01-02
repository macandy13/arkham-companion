import { useCallback, useEffect, useRef } from 'react';

/** What counts as a control a player presses: buttons, links, form fields, focusable widgets. */
const CONTROL =
  'button, [role="button"], a[href], input, select, summary, [tabindex]:not([tabindex="-1"])';

/**
 * The control the player pressed last, anywhere on the page, to pin a refusal to it (MT.5): the
 * action it started is refused only once the game has tried it, a moment later. Read when needed
 * rather than kept in state, since every press would otherwise render the screen again. Both a
 * press and a click count, so a key pressed on a focused button is seen as well as a tap.
 */
export function usePressedControl(): () => Element | undefined {
  const pressed = useRef<Element>(undefined);
  useEffect(() => {
    const remember = (event: Event) => {
      const control = event.target instanceof Element ? event.target.closest(CONTROL) : null;
      if (control) pressed.current = control;
    };
    document.addEventListener('pointerdown', remember, true);
    document.addEventListener('click', remember, true);
    return () => {
      document.removeEventListener('pointerdown', remember, true);
      document.removeEventListener('click', remember, true);
    };
  }, []);
  return useCallback(() => pressed.current, []);
}
