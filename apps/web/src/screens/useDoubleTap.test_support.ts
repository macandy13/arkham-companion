import { act, fireEvent } from '@testing-library/react';
import { vi } from 'vitest';
import { DOUBLE_TAP_MS } from './useDoubleTap';

/**
 * A single tap (with `init` for its pointer) on an element that also takes a double tap
 * (`useDoubleTap`): a tile, a small card. The single tap acts only once no second tap came within
 * `DOUBLE_TAP_MS`, so the wait runs on fake timers.
 */
export function tapOnce(element: Element, init?: MouseEventInit): void {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  fireEvent.click(element, init);
  act(() => vi.advanceTimersByTime(DOUBLE_TAP_MS));
  vi.useRealTimers();
}
