import { useCallback, useEffect, useRef } from 'react';

/** What counts as a control a player presses: buttons, links, form fields, focusable widgets. */
const CONTROL =
  'button, [role="button"], a[href], input, select, summary, [tabindex]:not([tabindex="-1"])';

/** A piece dragged on the map (a pawn, an enemy, a token), which is a picture rather than a control. */
const PIECE = '[role="img"]';

/**
 * The control the player pressed last, anywhere on the page, to pin a refusal to it (MT.5): the
 * action it started is refused only once the game has tried it, a moment later. A drag starts on a
 * piece, which the refusal is pinned to as it lies back at its start; a press on anything else
 * forgets the control, so a refusal is never pinned to one pressed earlier for something else.
 * Read when needed rather than kept in state, since every press would otherwise render the screen
 * again. Both a press and a click count, so a key pressed on a focused button is seen as well.
 */
export function usePressedControl(): () => Element | undefined {
  const pressed = useRef<Element>(undefined);
  useEffect(() => {
    const remember = (event: Event) => {
      if (!(event.target instanceof Element)) return;
      pressed.current = event.target.closest(CONTROL) ?? event.target.closest(PIECE) ?? undefined;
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
