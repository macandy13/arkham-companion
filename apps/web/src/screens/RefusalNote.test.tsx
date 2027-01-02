// @vitest-environment jsdom
import { act, cleanup, render, renderHook, screen, fireEvent } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  blankLocation,
  blankTreachery,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
  threatAreaOf,
  type Rejection,
} from '@arkham/engine';
import { initI18n } from '../i18n';
import { PINNED_NOTES_MS } from './PinnedNotes';
import { RefusalNote } from './RefusalNote';
import { usePressedControl } from './usePressedControl';

const study = instanceId('study');
const entombed = instanceId('entombed');
const leo = investigatorId('leo');

beforeAll(async () => {
  await initI18n('en');
});

describe('RefusalNote', () => {
  // Leo in the Study with Entombed ("You cannot move") in his threat area; a move is refused.
  const board = PlayTable.start(
    newGame()
      .withLocation(study, blankLocation('study', { name: 'Study' }), { revealed: true })
      .withInvestigator(leo, { locationId: study })
      .withCard(entombed, blankTreachery('entombed', { name: 'Entombed' }), threatAreaOf(leo)),
  ).board;
  const moveRefused: Rejection = {
    code: 'restrictedFor',
    cannot: 'move',
    what: 'self',
    investigatorId: leo,
    cardId: entombed,
  };
  const moveButton = document.createElement('button');
  moveButton.textContent = 'Move';
  beforeEach(() => {
    vi.useFakeTimers();
    document.body.append(moveButton);
    // jsdom lays nothing out, so every element gets a box inside the window.
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(100, 600, 80, 40),
    );
    vi.spyOn(Element.prototype, 'getClientRects').mockReturnValue([
      new DOMRect(100, 600, 80, 40),
    ] as unknown as DOMRectList);
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
    moveButton.remove();
  });
  const refuse = (pressed: Element | undefined, onDismiss = vi.fn(), onUnpinnable = vi.fn()) => {
    render(
      <RefusalNote
        rejection={moveRefused}
        board={board}
        pressed={() => pressed}
        onDismiss={onDismiss}
        onUnpinnable={onUnpinnable}
      />,
    );
    act(() => vi.advanceTimersToNextFrame());
    return { onDismiss, onUnpinnable };
  };

  it('pins the reason under "Not possible" beside the pressed Move button, in red ink', () => {
    refuse(moveButton);

    const note = screen.getByRole('complementary', { name: 'Not possible' });
    expect(note.textContent).toContain('Entombed: leo cannot move.');
    expect(note.closest('[data-tone]')?.getAttribute('data-tone')).toBe('refusal');
    expect(document.querySelector('[data-part="pinned-ring"]')).not.toBeNull();
  });

  it('closes by itself once its time is up, not before', () => {
    const { onDismiss } = refuse(moveButton);

    act(() => vi.advanceTimersByTime(PINNED_NOTES_MS - 100));
    const before = onDismiss.mock.calls.length;
    act(() => vi.advanceTimersByTime(100));

    expect(before).toBe(0);
    expect(onDismiss).toHaveBeenCalledOnce();
  });

  it('closes at a tap off the note', () => {
    const { onDismiss } = refuse(moveButton);

    fireEvent.pointerDown(document.body);

    expect(onDismiss).toHaveBeenCalledOnce();
  });

  it('says it has no place when the pressed button is gone, drawing nothing', () => {
    moveButton.remove();

    const { onUnpinnable } = refuse(moveButton);

    expect(onUnpinnable).toHaveBeenCalledOnce();
    expect(screen.queryByRole('complementary')).toBeNull();
  });
});

describe('usePressedControl', () => {
  afterEach(() => {
    cleanup();
    document.body.replaceChildren();
  });

  it('remembers the button a press landed in', () => {
    const next = document.createElement('button');
    const label = document.createElement('span');
    next.append(label);
    document.body.append(next);
    const { result } = renderHook(() => usePressedControl());

    fireEvent.pointerDown(label);

    expect(result.current()).toBe(next);
  });

  it('remembers the pawn a drag started on, a picture rather than a control', () => {
    const pawn = document.createElement('span');
    pawn.setAttribute('role', 'img');
    document.body.append(pawn);
    const { result } = renderHook(() => usePressedControl());

    fireEvent.pointerDown(pawn);

    expect(result.current()).toBe(pawn);
  });

  it('forgets the button pressed earlier once a press lands on plain text', () => {
    const next = document.createElement('button');
    const text = document.createElement('p');
    document.body.append(next, text);
    const { result } = renderHook(() => usePressedControl());

    fireEvent.pointerDown(next);
    fireEvent.pointerDown(text);

    expect(result.current()).toBeUndefined();
  });
});
