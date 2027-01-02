// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { investigatorId, type InvestigatorId } from '@arkham/engine';
import { initI18n } from '../i18n';
import type { LogLine } from '../log/gameLog';
import { PINNED_NOTES_MS, PinnedNotes } from './PinnedNotes';

beforeAll(async () => {
  await initI18n('en');
});

describe('PinnedNotes in waves', () => {
  /**
   * Five investigators' panels on the screen, each with a change pinned to it: an element with
   * the investigator's hook (`data-investigator`), which jsdom lays out nowhere, so every element
   * gets a box inside the window.
   */
  const five = ['roland', 'daisy', 'skids', 'agnes', 'wendy'].map(investigatorId);
  const panels: HTMLElement[] = [];
  const lineFor = (investigator: InvestigatorId): LogLine => ({
    event: 'TokensChanged',
    text: `${investigator} gains 1 resource`,
    place: { kind: 'investigator', investigatorId: investigator },
  });
  const notesShown = () =>
    screen.queryAllByRole('complementary').map((note) => note.querySelector('button')?.textContent);
  beforeEach(() => {
    vi.useFakeTimers();
    for (const investigator of five) {
      const panel = document.createElement('section');
      panel.dataset.investigator = investigator;
      document.body.append(panel);
      panels.push(panel);
    }
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(100, 600, 200, 100),
    );
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    panels.splice(0).forEach((panel) => panel.remove());
  });
  const pinFive = (onClosed = vi.fn()) => {
    render(
      <PinnedNotes
        lines={five.map(lineFor)}
        kicker="Round 1, Upkeep"
        onClosed={onClosed}
        onOpen={vi.fn()}
        onUnpinnable={vi.fn()}
        mapOf={() => undefined}
      />,
    );
    act(() => vi.advanceTimersToNextFrame());
    return onClosed;
  };

  it('shows the first four changes on a tablet, the fifth once their time is up', () => {
    pinFive();
    const first = notesShown();

    act(() => vi.advanceTimersByTime(PINNED_NOTES_MS));

    expect(first).toEqual([
      'roland gains 1 resource',
      'daisy gains 1 resource',
      'skids gains 1 resource',
      'agnes gains 1 resource',
    ]);
    expect(notesShown()).toEqual(['wendy gains 1 resource']);
  });

  it('gives the last wave its full time before closing', () => {
    const onClosed = pinFive();

    act(() => vi.advanceTimersByTime(PINNED_NOTES_MS));
    act(() => vi.advanceTimersByTime(PINNED_NOTES_MS - 100));
    const shortlyBefore = onClosed.mock.calls.length;
    act(() => vi.advanceTimersByTime(100));

    expect(shortlyBefore).toBe(0);
    expect(onClosed).toHaveBeenCalledOnce();
  });

  it('moves on to the next wave at a tap on the table, giving it its full time', () => {
    const onClosed = pinFive();
    act(() => vi.advanceTimersByTime(1000));

    fireEvent.pointerDown(document.body);
    const second = notesShown();
    act(() => vi.advanceTimersByTime(PINNED_NOTES_MS - 100));

    expect(second).toEqual(['wendy gains 1 resource']);
    expect(notesShown()).toEqual(['wendy gains 1 resource']);
    expect(onClosed).not.toHaveBeenCalled();
  });

  it('closes at a tap on the table during the last wave', () => {
    const onClosed = pinFive();
    fireEvent.pointerDown(document.body);

    fireEvent.pointerDown(document.body);

    expect(onClosed).toHaveBeenCalledOnce();
  });

  it('keeps the wave at a tap on one of its notes', () => {
    pinFive();

    fireEvent.pointerDown(screen.getByRole('button', { name: 'roland gains 1 resource' }));

    expect(notesShown()).toHaveLength(4);
  });

  it('shows two changes at a time on a phone', () => {
    vi.stubGlobal(
      'matchMedia',
      (query: string) =>
        ({
          matches: true,
          media: query,
          addEventListener: () => {},
          removeEventListener: () => {},
        }) as unknown as MediaQueryList,
    );
    pinFive();

    expect(notesShown()).toEqual(['roland gains 1 resource', 'daisy gains 1 resource']);
  });
});
