// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  blankAgenda,
  blankLocation,
  blankTreachery,
  byName,
  fixed,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
  type Reliance,
} from '@arkham/engine';
import { initI18n } from '../i18n';
import { StepSlip } from './StepSlip';
import type { SkippedEffect } from '../state/gameSession';

const study = instanceId('study');
const roland = investigatorId('roland');

/**
 * The slip for what `table` holds now: its log, as the app store hands it over, and its state,
 * for players relying on the helpers as much as `reliance` (every change shows unless named). The
 * last step drew no card and skipped no effect.
 */
const noticeFor = (
  table: PlayTable,
  reliance: Reliance = 'display',
  { onUndo = () => {}, busy = false, held = false } = {},
) => (
  <StepSlip
    board={table.board}
    log={{ ctx: table.ctx, state: table.state, entries: [...table.entries], stepTimes: new Map() }}
    reliance={reliance}
    drawn={[]}
    skipped={[]}
    onPutIntoPlay={() => {}}
    onDismiss={() => {}}
    onUndo={onUndo}
    busy={busy}
    held={held}
  />
);

describe('StepSlip', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  /**
   * Roland Banks in the Study, his turn ended and the enemy phase begun: the next step is the
   * upkeep, in which he draws 1 card and gains 1 resource.
   */
  const beforeUpkeep = () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('Study'), { revealed: true })
        .withAgenda(instanceId('agenda'), blankAgenda('What Lurks Below', fixed(5)))
        .withInvestigator(roland, { name: 'Roland Banks', locationId: study })
        .withTurnOf(roland),
    );
    table.endTurn(byName('Roland Banks'));
    table.nextPhase();
    return table;
  };

  it('tells what the game did in a step played while it shows', () => {
    const table = beforeUpkeep();
    const { rerender } = render(noticeFor(table));

    table.nextPhase();
    rerender(noticeFor(table));

    const notice = screen.getByRole('status', { name: 'What the game did' });
    expect(
      within(notice)
        .getAllByRole('listitem')
        .map((line) => line.textContent),
    ).toEqual([
      'Roland Banks draws 1 card (upkeep phase)',
      'Roland Banks gains 1 resource (upkeep phase)',
    ]);
  });

  it('tells how to set a wrong change right', () => {
    const table = beforeUpkeep();
    const { rerender } = render(noticeFor(table));

    table.nextPhase();
    rerender(noticeFor(table));

    expect(
      within(screen.getByRole('status')).getByText('Not right? Undo, or adjust it by hand.'),
    ).toBeTruthy();
  });

  it('starts afresh for a step played while the last notice still shows', () => {
    const table = beforeUpkeep();
    const { rerender } = render(noticeFor(table));
    table.nextPhase();
    rerender(noticeFor(table));

    table.nextPhase();
    rerender(noticeFor(table));

    const mythosNotice = screen.getByRole('status', { name: 'What the game did' });
    expect(within(mythosNotice).getByRole('listitem').textContent).toBe(
      '1 doom on What Lurks Below (mythos phase)',
    );
  });

  it.each<[Reliance, string[]]>([
    [
      'display',
      ['Roland Banks draws 1 card (upkeep phase)', 'Roland Banks gains 1 resource (upkeep phase)'],
    ],
    [
      'assist',
      ['Roland Banks draws 1 card (upkeep phase)', 'Roland Banks gains 1 resource (upkeep phase)'],
    ],
    ['auto', ['Roland Banks draws 1 card (upkeep phase)']],
  ])("tells players relying on the helpers as %s the upkeep's %j", (reliance, lines) => {
    const table = beforeUpkeep();
    const { rerender } = render(noticeFor(table, reliance));

    table.nextPhase();
    rerender(noticeFor(table, reliance));

    const notice = screen.getByRole('status', { name: 'What the game did' });
    expect(
      within(notice)
        .getAllByRole('listitem')
        .map((line) => line.textContent),
    ).toEqual(lines);
  });

  it("leaves the mythos phase's doom out for players relying on the helpers to assist", () => {
    const table = beforeUpkeep();
    table.nextPhase();
    const { rerender } = render(noticeFor(table, 'assist'));

    table.nextPhase();
    rerender(noticeFor(table, 'assist'));

    expect(screen.queryByRole('status')).toBeNull();
  });

  it('stays through answering a dialog the step opened, which tells nothing', () => {
    const table = beforeUpkeep();
    const { rerender } = render(noticeFor(table, 'assist'));
    table.nextPhase();
    rerender(noticeFor(table, 'assist', { held: true }));

    // The mythos phase's doom is not told to players relying on the helpers to assist.
    table.nextPhase();
    rerender(noticeFor(table, 'assist'));

    const notice = screen.getByRole('status', { name: 'What the game did' });
    expect(within(notice).getAllByRole('listitem')[0]?.textContent).toBe(
      'Roland Banks draws 1 card (upkeep phase)',
    );
  });

  it('goes with the next step played on the board, even one that tells nothing', () => {
    const table = beforeUpkeep();
    const { rerender } = render(noticeFor(table, 'assist'));
    table.nextPhase();
    rerender(noticeFor(table, 'assist'));

    // The mythos phase's doom is not told to players relying on the helpers to assist.
    table.nextPhase();
    rerender(noticeFor(table, 'assist'));

    expect(screen.queryByRole('status')).toBeNull();
  });

  it('goes once the players tap OK', () => {
    const table = beforeUpkeep();
    const { rerender } = render(noticeFor(table));
    table.nextPhase();
    rerender(noticeFor(table));

    fireEvent.click(screen.getByRole('button', { name: 'OK' }));

    expect(screen.queryByRole('status')).toBeNull();
  });

  it('goes with the next step even when that step opens a dialog', () => {
    const table = beforeUpkeep();
    const { rerender } = render(noticeFor(table, 'assist'));
    table.nextPhase();
    rerender(noticeFor(table, 'assist'));

    // The mythos phase's doom is not told to players relying on the helpers to assist.
    table.nextPhase();
    rerender(noticeFor(table, 'assist', { held: true }));

    expect(screen.queryByRole('status')).toBeNull();
  });

  it('takes the step back with its Undo', () => {
    const table = beforeUpkeep();
    const undo = vi.fn();
    const { rerender } = render(noticeFor(table, 'display', { onUndo: undo }));
    table.nextPhase();
    rerender(noticeFor(table, 'display', { onUndo: undo }));

    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));

    expect(undo).toHaveBeenCalledOnce();
  });

  it('counts down and closes by itself after ten seconds', () => {
    vi.useFakeTimers();
    const table = beforeUpkeep();
    const { rerender } = render(noticeFor(table));
    table.nextPhase();
    rerender(noticeFor(table));

    act(() => vi.advanceTimersByTime(9_900));
    expect(screen.getByRole('checkbox', { name: 'Close by itself' })).toHaveProperty(
      'checked',
      true,
    );
    act(() => vi.advanceTimersByTime(100));

    expect(screen.queryByRole('status')).toBeNull();
  });

  it('keeps Undo waiting while a step is still being played', () => {
    const table = beforeUpkeep();
    const { rerender } = render(noticeFor(table));
    table.nextPhase();
    rerender(noticeFor(table, 'display', { busy: true }));

    expect(screen.getByRole('button', { name: 'Undo' })).toHaveProperty('disabled', true);
  });

  it('holds its countdown while a dialog covers the board, then gives ten seconds afresh', () => {
    vi.useFakeTimers();
    const table = beforeUpkeep();
    const { rerender } = render(noticeFor(table));
    table.nextPhase();
    rerender(noticeFor(table, 'display', { held: true }));

    act(() => vi.advanceTimersByTime(60_000));
    rerender(noticeFor(table));
    act(() => vi.advanceTimersByTime(9_900));

    expect(screen.getByRole('status', { name: 'What the game did' })).toBeTruthy();
  });

  it('stays until OK once the players untick Close by itself', () => {
    vi.useFakeTimers();
    const table = beforeUpkeep();
    const { rerender } = render(noticeFor(table));
    table.nextPhase();
    rerender(noticeFor(table));

    fireEvent.click(screen.getByRole('checkbox', { name: 'Close by itself' }));
    act(() => vi.advanceTimersByTime(60_000));

    expect(screen.getByRole('status', { name: 'What the game did' })).toBeTruthy();
  });

  it('stays quiet about the step the game opened at', () => {
    const table = beforeUpkeep();
    table.nextPhase();

    render(noticeFor(table));

    expect(screen.queryByRole('status')).toBeNull();
  });

  it('stays quiet about the earlier step that Undo goes back to', () => {
    const table = beforeUpkeep();
    table.nextPhase();
    table.nextPhase();
    const { rerender } = render(noticeFor(table));

    table.undo();
    rerender(noticeFor(table));

    expect(screen.queryByRole('status')).toBeNull();
  });

  describe('with a card drawn and an effect to do by hand in the same step', () => {
    /** The upkeep's step drew Crypt Chill for Roland Banks and skipped The Barrier's spawn. */
    const barrierSkipped: SkippedEffect = {
      kind: 'missingCard',
      card: 'The Barrier',
      effect: 'SpawnEnemy',
      missing: ['Ghoul Priest'],
    };
    const crypt = instanceId('crypt_chill');
    const slipFor = (table: PlayTable, onDismiss = () => {}) => (
      <StepSlip
        board={table.board}
        log={{
          ctx: table.ctx,
          state: table.state,
          entries: [...table.entries],
          stepTimes: new Map(),
        }}
        reliance="display"
        drawn={[
          {
            card: table.board.encounterCard(crypt),
            drawnFor: roland,
            place: { kind: 'encounterDiscard' },
          },
        ]}
        skipped={[barrierSkipped]}
        onPutIntoPlay={() => {}}
        onDismiss={onDismiss}
        onUndo={() => {}}
      />
    );
    const upkeepWithCryptChill = () => {
      const table = PlayTable.start(
        newGame()
          .withLocation(study, blankLocation('Study'), { revealed: true })
          .withAgenda(instanceId('agenda'), blankAgenda('What Lurks Below', fixed(5)))
          .withInvestigator(roland, { name: 'Roland Banks', locationId: study })
          .withCard(crypt, blankTreachery('Crypt Chill'), { kind: 'encounterDiscard' })
          .withTurnOf(roland),
      );
      table.endTurn(byName('Roland Banks'));
      table.nextPhase();
      return table;
    };

    it('tells all of it on one slip, each kind under its own kicker', () => {
      const table = upkeepWithCryptChill();
      const { rerender } = render(slipFor(table));

      table.nextPhase();
      rerender(slipFor(table));

      const slip = screen.getByRole('status', { name: 'What the game did' });
      expect(screen.getAllByRole('status')).toHaveLength(1);
      expect(
        [...slip.querySelectorAll('[data-part="kicker"]')].map((kicker) => kicker.textContent),
      ).toEqual(['What the game did', 'Encounter cards drawn', 'Do this by hand']);
      expect(
        within(slip)
          .getAllByRole('list')
          .map((list) =>
            within(list)
              .getAllByRole('listitem')
              .map((item) => item.textContent),
          ),
      ).toEqual([
        [
          'Roland Banks draws 1 card (upkeep phase)',
          'Roland Banks gains 1 resource (upkeep phase)',
        ],
        ['Crypt Chill for Roland Banks: discard pile'],
        [
          'The Barrier: spawning the enemy was skipped, as the game does not hold exactly one copy of Ghoul Priest. Please do it by hand.',
        ],
      ]);
    });

    it('is named after the cards drawn when the game changed nothing by itself', () => {
      const table = upkeepWithCryptChill();

      render(slipFor(table));

      expect(screen.getByRole('status', { name: 'Encounter cards drawn' })).toBeTruthy();
    });

    it('waits for OK, without Close by itself, as the cards drawn need the players', () => {
      vi.useFakeTimers();
      const table = upkeepWithCryptChill();
      const { rerender } = render(slipFor(table));
      table.nextPhase();
      rerender(slipFor(table));

      act(() => vi.advanceTimersByTime(60_000));

      expect(screen.getByRole('status', { name: 'What the game did' })).toBeTruthy();
      expect(screen.queryByRole('checkbox', { name: 'Close by itself' })).toBeNull();
    });

    it('clears all of it with one OK', () => {
      const table = upkeepWithCryptChill();
      const onDismiss = vi.fn();
      const { rerender } = render(slipFor(table, onDismiss));
      table.nextPhase();
      rerender(slipFor(table, onDismiss));

      fireEvent.click(screen.getByRole('button', { name: 'OK' }));

      // The store clears the drawn cards and skipped effects it hands over; the slip, the changes.
      expect(onDismiss).toHaveBeenCalledOnce();
      expect(within(screen.getByRole('status')).queryByText('What the game did')).toBeNull();
    });
  });
});
