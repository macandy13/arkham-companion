// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, onTestFinished, expect, it, vi } from 'vitest';
import {
  blankAgenda,
  atLocation,
  blankEnemy,
  blankLocation,
  blankTreachery,
  byName,
  engagedWith,
  fixed,
  instanceId,
  investigatorId,
  mapId,
  newGame,
  PlayTable,
  explorationDeck,
  explore,
  placeDoomOnAgenda,
  revealLocation,
  scenarioDeck,
  whenRevealed,
  type EncounterCardView,
  type Reliance,
} from '@arkham/engine';
import { initI18n } from '../i18n';
import type { SkippedEffect } from '../state/gameSession';
import type { DrawnCard } from '../encounter/drawnCards';
import type { NewLocation } from '../map/newLocations';
import { PlayingOn } from '../state/gameActions.test_support';
import { boardWhere, investigatorWhere } from '../state/boardWhere.test_support';
import { StepPages } from './StepPages';
import { MOVE_NOTES_MS, PINNED_NOTES_MS } from './PinnedNotes';
import type { ComponentProps } from 'react';
import type { AutomaticChanges } from '../log/gameLog';

const study = instanceId('study');
const roland = investigatorId('roland');

/**
 * The step's dialog for what `table` holds now: its log, as the app store hands it over, for
 * players relying on the helpers as much as `reliance`, with the cards drawn and jobs at the table
 * named at the call, and the locations that entered play or were revealed (none unless given).
 */
const pagesFor = (
  table: PlayTable,
  {
    board = table.board,
    reliance = 'display' as Reliance,
    drawn = [] as readonly DrawnCard[],
    skipped = [] as readonly SkippedEffect[],
    locations = [] as readonly NewLocation[],
    onDismissLocations = () => {},
    onUndo = () => {},
    canUndo = true,
    toldElsewhere = false,
    onDismissDrawn = () => {},
    onDismissTasks = () => {},
    busy = false,
    held = false,
    picking = false,
    closesAfter = undefined as number | undefined,
    onAnswer = undefined as (() => void) | undefined,
    before = undefined as AutomaticChanges | undefined,
    locationsBefore = [] as readonly NewLocation[],
    tasksBefore = [] as readonly SkippedEffect[],
    onReadBefore = undefined as (() => void) | undefined,
    onPutIntoPlay = (() => {}) as (card: EncounterCardView) => void,
    moved = undefined as ComponentProps<typeof StepPages>['moved'],
    freeBoard = undefined as ComponentProps<typeof StepPages>['freeBoard'],
    pinned = false,
  } = {},
) => (
  <PlayingOn table={table}>
    <StepPages
      board={board}
      log={{
        ctx: table.ctx,
        state: table.state,
        entries: [...table.entries],
        stepTimes: new Map(),
      }}
      reliance={reliance}
      drawn={drawn}
      skipped={skipped}
      locations={locations}
      onDismissLocations={onDismissLocations}
      onPutIntoPlay={onPutIntoPlay}
      onDismissDrawn={onDismissDrawn}
      onDismissTasks={onDismissTasks}
      onUndo={onUndo}
      canUndo={canUndo}
      busy={busy}
      held={held}
      toldElsewhere={toldElsewhere}
      picking={picking}
      closesAfter={closesAfter}
      {...(onAnswer && { onAnswer })}
      {...(before && { before })}
      locationsBefore={locationsBefore}
      tasksBefore={tasksBefore}
      {...(onReadBefore && { onReadBefore })}
      {...(moved && { moved })}
      {...(freeBoard && { freeBoard })}
      pinned={pinned}
    />
  </PlayingOn>
);

/** The rows of what the app did on the page shown, as the players read them. */
const doneRows = () =>
  within(screen.getByRole('group', { name: 'Done by the app' }))
    .getAllByRole('checkbox')
    .map((row) => row.closest('label')?.textContent);

describe('StepPages', () => {
  beforeAll(async () => {
    await initI18n('en');
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  /**
   * Roland Banks in the Study, his turn ended and the enemy phase begun: the next step is the
   * upkeep, in which he draws 1 card (told at the table) and gains 1 resource.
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

  describe('a page of the hunters’ moves', () => {
    /** A hunter ghoul in the Hallway, next to the Study where Roland Banks ends his turn. */
    const ghoulHunting = () => {
      const hallway = instanceId('hallway');
      const table = PlayTable.start(
        newGame()
          .withLocation(study, blankLocation('Study'), { revealed: true })
          .withLocation(hallway, blankLocation('Hallway'), { revealed: true })
          .withConnection(study, hallway)
          .withAgenda(instanceId('agenda'), blankAgenda('What Lurks Below', fixed(5)))
          .withInvestigator(roland, { name: 'Roland Banks', locationId: study })
          .withCard(
            instanceId('ghoul'),
            blankEnemy('Hunting Ghoul', { keywords: [{ name: 'hunter' }] }),
            atLocation(hallway),
          )
          .withTurnOf(roland),
      );
      table.endTurn(byName('Roland Banks'));
      return table;
    };

    it('names a page of only the hunters’ moves “Enemies move”', () => {
      const table = ghoulHunting();
      const { rerender } = render(pagesFor(table));

      table.nextPhase();
      rerender(pagesFor(table));

      expect(screen.getByRole('dialog', { name: 'Enemies move' })).toBeTruthy();
      expect(doneRows()).toEqual([
        'Hunting Ghoul moves to Study (hunters move)',
        'Hunting Ghoul engages Roland Banks (hunters move)',
      ]);
    });

    it('pins the moves to the ghoul, with a trail from the Hallway it left, outlined there', () => {
      vi.useFakeTimers();
      // On the screen side by side, each 100 px wide: the ghoul at 100, the Hallway at 300, the
      // Study at 500 (jsdom lays out nothing, so each hook carries its left edge).
      const places = [
        { hook: 'enemy', id: 'ghoul', left: 100 },
        { hook: 'location', id: 'hallway', left: 300 },
        { hook: 'location', id: 'study', left: 500 },
      ].map(({ hook, id, left }) => {
        const place = document.createElement('p');
        place.dataset[hook] = id;
        place.dataset.left = `${left}`;
        document.body.append(place);
        return place;
      });
      onTestFinished(() => {
        places.forEach((place) => place.remove());
        vi.useRealTimers();
      });
      vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
        this: Element,
      ) {
        const left = this instanceof HTMLElement ? Number(this.dataset.left ?? 0) : 0;
        return new DOMRect(left, 100, left ? 100 : 0, left ? 100 : 0);
      });
      const table = ghoulHunting();
      const { rerender } = render(pagesFor(table, { pinned: true }));

      table.nextPhase();
      rerender(pagesFor(table, { pinned: true }));
      act(() => vi.advanceTimersToNextFrame());

      const note = screen.getByRole('complementary', { name: 'Round 1, Enemy' });
      expect(within(note).getByRole('button').textContent).toBe(
        'Hunting Ghoul moves to StudyHunting Ghoul engages Roland Banks',
      );
      const outline = document.querySelector<HTMLElement>('[data-part="pinned-origin"]');
      expect(outline?.style.getPropertyValue('--ring-left')).toBe('300px');
      const trail = document.querySelector('[data-part="pinned-trails"] > line');
      expect([trail?.getAttribute('x1'), trail?.getAttribute('x2')]).toEqual(['350', '150']);
    });

    it('keeps “What the game did” for the changes of any other step, the upkeep’s', () => {
      const table = beforeUpkeep();
      const { rerender } = render(pagesFor(table));

      table.nextPhase();
      rerender(pagesFor(table));

      expect(screen.getByRole('dialog', { name: 'What the game did' })).toBeTruthy();
    });
  });

  describe('what the game did', () => {
    it('lists it as rows ticked by the app, under the round and phase', () => {
      const table = beforeUpkeep();
      const { rerender } = render(pagesFor(table));

      table.nextPhase();
      rerender(pagesFor(table));

      const page = screen.getByRole('dialog', { name: 'What the game did' });
      expect(page.querySelector('hgroup > p')?.textContent).toBe('Round 1, Upkeep');
      expect(doneRows()).toEqual(['Roland Banks gains 1 resource (upkeep phase)']);
      expect(within(page).getByRole('checkbox')).toHaveProperty('disabled', true);
    });

    it('tells how to set a wrong change right', () => {
      const table = beforeUpkeep();
      const { rerender } = render(pagesFor(table));

      table.nextPhase();
      rerender(pagesFor(table));

      expect(screen.getByText('Not right? Undo, or adjust it by hand.')).toBeTruthy();
    });

    it('starts afresh for a step played while the last page still shows', () => {
      const table = beforeUpkeep();
      const { rerender } = render(pagesFor(table));
      table.nextPhase();
      rerender(pagesFor(table));

      table.nextPhase();
      rerender(pagesFor(table));

      expect(doneRows()).toEqual(['1 doom on What Lurks Below (mythos phase)']);
    });

    it.each<{ reliance: Reliance; shown: boolean }>([
      { reliance: 'display', shown: true },
      { reliance: 'assist', shown: true },
      { reliance: 'auto', shown: false },
    ])(
      "shows the upkeep's resource to players relying on the helpers as $reliance: $shown",
      ({ reliance, shown }) => {
        const table = beforeUpkeep();
        const { rerender } = render(pagesFor(table, { reliance }));

        table.nextPhase();
        rerender(pagesFor(table, { reliance }));

        expect(screen.queryByRole('dialog', { name: 'What the game did' }) !== null).toBe(shown);
      },
    );

    it('waits while a question is open, the players answering it first', () => {
      const table = beforeUpkeep();
      const { rerender } = render(pagesFor(table));

      table.nextPhase();
      rerender(pagesFor(table, { held: true }));

      expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('tells what came before an open question on a page of its own, Done saying it was read', () => {
      const table = beforeUpkeep();
      const onReadBefore = vi.fn();
      const doomBeforeTheDraw: AutomaticChanges = {
        step: 'mythos phase',
        lines: [
          { event: 'TokensChanged', text: '1 doom on What Lurks Below', cause: 'mythos phase' },
        ],
      };
      render(pagesFor(table, { held: true, before: doomBeforeTheDraw, onReadBefore }));

      const page = screen.getByRole('dialog', { name: 'What the game did' });
      expect(doneRows()).toEqual(['1 doom on What Lurks Below (mythos phase)']);
      fireEvent.click(within(page).getByRole('button', { name: 'Done' }));

      expect(onReadBefore).toHaveBeenCalledOnce();
    });

    it('tells the step once its question is answered by a step that tells nothing', () => {
      const table = beforeUpkeep();
      const { rerender } = render(pagesFor(table, { reliance: 'assist' }));
      table.nextPhase();
      rerender(pagesFor(table, { reliance: 'assist', held: true }));

      // The mythos phase's doom is not told to players relying on the helpers to assist.
      table.nextPhase();
      rerender(pagesFor(table, { reliance: 'assist' }));

      expect(doneRows()).toEqual(['Roland Banks gains 1 resource (upkeep phase)']);
    });

    it('tells what the answer did after what the step did, on one page', () => {
      const table = beforeUpkeep();
      const { rerender } = render(pagesFor(table));
      table.nextPhase();
      rerender(pagesFor(table, { held: true }));

      table.nextPhase();
      rerender(pagesFor(table));

      expect(doneRows()).toEqual([
        'Roland Banks gains 1 resource (upkeep phase)',
        '1 doom on What Lurks Below (mythos phase)',
      ]);
    });

    it('tells the asking step again once its question, back after Undo, is answered anew', () => {
      const table = beforeUpkeep();
      const { rerender } = render(pagesFor(table));
      table.nextPhase();
      rerender(pagesFor(table, { held: true }));
      table.nextPhase();
      rerender(pagesFor(table));

      table.undo();
      rerender(pagesFor(table, { held: true }));
      table.nextPhase();
      rerender(pagesFor(table));

      expect(doneRows()).toEqual([
        'Roland Banks gains 1 resource (upkeep phase)',
        '1 doom on What Lurks Below (mythos phase)',
      ]);
    });

    it('closes the whole moment, the step and its answer, on Done', () => {
      const table = beforeUpkeep();
      const { rerender } = render(pagesFor(table));
      table.nextPhase();
      rerender(pagesFor(table, { held: true }));
      table.nextPhase();
      rerender(pagesFor(table));

      fireEvent.click(screen.getByRole('button', { name: 'Done' }));

      expect(screen.queryByRole('dialog')).toBeNull();
    });

    it("tells the step's jobs at the table once its question is answered", () => {
      const table = beforeUpkeep();
      const rolandsDraw: SkippedEffect[] = [
        { kind: 'upkeep', investigatorId: roland, investigator: 'Roland Banks', draw: 1 },
      ];
      const { rerender } = render(pagesFor(table, { reliance: 'auto' }));
      table.nextPhase();
      rerender(pagesFor(table, { reliance: 'auto', held: true, skipped: rolandsDraw }));

      // The answer is a step of its own; the store keeps the asking step's jobs through it.
      table.nextPhase();
      rerender(pagesFor(table, { reliance: 'auto', skipped: rolandsDraw }));

      expect(screen.getByRole('dialog', { name: 'Upkeep phase' })).toBeTruthy();
    });

    it('goes with the next step played on the board, even one that tells nothing', () => {
      const table = beforeUpkeep();
      const { rerender } = render(pagesFor(table, { reliance: 'assist' }));
      table.nextPhase();
      rerender(pagesFor(table, { reliance: 'assist' }));

      table.nextPhase();
      rerender(pagesFor(table, { reliance: 'assist' }));

      expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('leaves the changes to a decision page that tells them, and drops them once it is answered', () => {
      const table = beforeUpkeep();
      const { rerender } = render(pagesFor(table));
      table.nextPhase();
      rerender(pagesFor(table, { held: true, toldElsewhere: true }));
      const whileAsked = screen.queryByRole('dialog');

      table.nextPhase();
      rerender(pagesFor(table, { reliance: 'assist' }));

      expect(whileAsked).toBeNull();
      expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('stays quiet about the step the game opened at', () => {
      const table = beforeUpkeep();
      table.nextPhase();

      render(pagesFor(table));

      expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('stays quiet about the earlier step that Undo goes back to', () => {
      const table = beforeUpkeep();
      table.nextPhase();
      table.nextPhase();
      const { rerender } = render(pagesFor(table));

      table.undo();
      rerender(pagesFor(table));

      expect(screen.queryByRole('dialog')).toBeNull();
    });
  });

  describe('its footer', () => {
    it('closes on Done, the only page being the last', () => {
      const table = beforeUpkeep();
      const { rerender } = render(pagesFor(table));
      table.nextPhase();
      rerender(pagesFor(table));

      fireEvent.click(screen.getByRole('button', { name: 'Done' }));

      expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('takes the step back with its Undo', () => {
      const table = beforeUpkeep();
      const undo = vi.fn();
      const { rerender } = render(pagesFor(table, { onUndo: undo }));
      table.nextPhase();
      rerender(pagesFor(table, { onUndo: undo }));

      fireEvent.click(screen.getByRole('button', { name: 'Undo' }));

      expect(undo).toHaveBeenCalledOnce();
    });

    it('offers no Undo while there is no step to take back', () => {
      const table = PlayTable.start(
        newGame()
          .withLocation(study, blankLocation('Study'), { revealed: true })
          .withInvestigator(roland, { name: 'Roland Banks', locationId: study }),
      );

      render(
        pagesFor(table, {
          canUndo: false,
          skipped: [{ kind: 'openingHand', investigatorId: roland, investigator: 'Roland Banks' }],
        }),
      );

      expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
    });

    it('keeps Undo waiting while a step is still being played', () => {
      const table = beforeUpkeep();
      const { rerender } = render(pagesFor(table));
      table.nextPhase();
      rerender(pagesFor(table, { busy: true }));

      expect(screen.getByRole('button', { name: 'Undo' })).toHaveProperty('disabled', true);
    });
  });

  describe('pinned to the table', () => {
    /**
     * Roland Banks' panel on the screen, where his changes are pinned: an element with his hook
     * (`data-investigator`), which jsdom lays out nowhere, so every element gets a box inside the
     * window.
     */
    const panels: HTMLElement[] = [];
    const rolandsPanel = () => {
      const panel = document.createElement('section');
      panel.dataset.investigator = roland;
      document.body.append(panel);
      panels.push(panel);
      vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(
        new DOMRect(100, 600, 200, 100),
      );
      return panel;
    };
    // The notes find their places in the frame after the step, once the board is laid out.
    beforeEach(() => {
      vi.useFakeTimers();
    });
    afterEach(() => {
      vi.useRealTimers();
      panels.splice(0).forEach((panel) => panel.remove());
    });

    it('pins the upkeep resource to Roland Banks under the round and phase, with no page', () => {
      rolandsPanel();
      const table = beforeUpkeep();
      const { rerender } = render(pagesFor(table, { pinned: true }));

      table.nextPhase();
      rerender(pagesFor(table, { pinned: true }));
      act(() => vi.advanceTimersToNextFrame());

      const note = screen.getByRole('complementary', { name: 'Round 1, Upkeep' });
      expect(within(note).getByRole('button').textContent).toBe('Roland Banks gains 1 resource');
      expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('closes the note by itself as if Done', () => {
      rolandsPanel();
      const table = beforeUpkeep();
      const { rerender } = render(pagesFor(table, { pinned: true }));
      table.nextPhase();
      rerender(pagesFor(table, { pinned: true }));
      act(() => vi.advanceTimersToNextFrame());

      act(() => vi.advanceTimersByTime(PINNED_NOTES_MS));

      expect(screen.queryByRole('complementary', { name: 'Round 1, Upkeep' })).toBeNull();
      expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('keeps the note while a player holds it, closing once let go for the time left', () => {
      rolandsPanel();
      const table = beforeUpkeep();
      const { rerender } = render(pagesFor(table, { pinned: true }));
      table.nextPhase();
      rerender(pagesFor(table, { pinned: true }));
      act(() => vi.advanceTimersToNextFrame());
      const note = screen.getByRole('complementary', { name: 'Round 1, Upkeep' });

      act(() => vi.advanceTimersByTime(1000));
      fireEvent.pointerDown(note);
      act(() => vi.advanceTimersByTime(PINNED_NOTES_MS));
      const held = screen.queryByRole('complementary', { name: 'Round 1, Upkeep' });
      fireEvent.pointerLeave(note);
      act(() => vi.advanceTimersByTime(PINNED_NOTES_MS - 1000));

      expect(held).not.toBeNull();
      expect(screen.queryByRole('complementary', { name: 'Round 1, Upkeep' })).toBeNull();
    });

    it('gives the next step’s note, the mythos doom, its full time, though the last one nearly closed', () => {
      rolandsPanel();
      const agenda = document.createElement('section');
      agenda.dataset.tokenCard = 'agenda';
      document.body.append(agenda);
      panels.push(agenda);
      const table = beforeUpkeep();
      const { rerender } = render(pagesFor(table, { pinned: true }));
      table.nextPhase();
      rerender(pagesFor(table, { pinned: true }));
      act(() => vi.advanceTimersToNextFrame());
      act(() => vi.advanceTimersByTime(PINNED_NOTES_MS - 100));

      table.nextPhase();
      rerender(pagesFor(table, { pinned: true }));
      act(() => vi.advanceTimersToNextFrame());
      act(() => vi.advanceTimersByTime(1000));

      expect(screen.getByRole('complementary', { name: 'Round 2, Mythos' })).toBeTruthy();
    });

    it('pins what came before an open question, the question following once the note closes', () => {
      rolandsPanel();
      const table = beforeUpkeep();
      const onReadBefore = vi.fn();
      const horrorBeforeTheQuestion: AutomaticChanges = {
        step: 'mythos phase',
        lines: [
          {
            event: 'TokensChanged',
            text: 'Roland Banks takes 1 horror',
            place: { kind: 'investigator', investigatorId: roland },
          },
        ],
      };
      render(
        pagesFor(table, {
          held: true,
          pinned: true,
          before: horrorBeforeTheQuestion,
          onReadBefore,
        }),
      );
      act(() => vi.advanceTimersToNextFrame());
      const note = screen.getByRole('complementary', { name: 'Round 1, Enemy' });
      const pinnedLine = within(note).getByRole('button').textContent;
      const readWhilePinned = onReadBefore.mock.calls.length;

      act(() => vi.advanceTimersByTime(PINNED_NOTES_MS));

      expect(pinnedLine).toBe('Roland Banks takes 1 horror');
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(readWhilePinned).toBe(0);
      expect(onReadBefore).toHaveBeenCalledOnce();
    });

    it('opens the page of what the game did on a tap on the note', () => {
      rolandsPanel();
      const table = beforeUpkeep();
      const { rerender } = render(pagesFor(table, { pinned: true }));
      table.nextPhase();
      rerender(pagesFor(table, { pinned: true }));
      act(() => vi.advanceTimersToNextFrame());

      fireEvent.click(screen.getByRole('button', { name: 'Roland Banks gains 1 resource' }));

      expect(screen.getByRole('dialog', { name: 'What the game did' })).toBeTruthy();
      expect(doneRows()).toEqual(['Roland Banks gains 1 resource (upkeep phase)']);
    });

    it('tells the step on its page while Roland Banks shows nowhere on the screen', () => {
      const table = beforeUpkeep();
      const { rerender } = render(pagesFor(table, { pinned: true }));

      table.nextPhase();
      rerender(pagesFor(table, { pinned: true }));
      act(() => vi.advanceTimersToNextFrame());

      expect(screen.getByRole('dialog', { name: 'What the game did' })).toBeTruthy();
    });
  });

  describe('set to close by itself', () => {
    afterEach(() => {
      vi.useRealTimers();
    });

    it('closes the page of what the game did after the seconds set, as if Done', () => {
      vi.useFakeTimers();
      const table = beforeUpkeep();
      const { rerender } = render(pagesFor(table, { closesAfter: 10 }));
      table.nextPhase();
      rerender(pagesFor(table, { closesAfter: 10 }));
      const before = screen.queryByRole('dialog', { name: 'What the game did' });

      act(() => vi.advanceTimersByTime(10_000));

      expect(before).not.toBeNull();
      expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('waits for Done when the pages ask the players to act at the table', () => {
      vi.useFakeTimers();
      const table = beforeUpkeep();
      const rolandsDraw: SkippedEffect[] = [
        { kind: 'upkeep', investigatorId: roland, investigator: 'Roland Banks', draw: 1 },
      ];
      const { rerender } = render(pagesFor(table, { closesAfter: 10 }));
      table.nextPhase();
      rerender(pagesFor(table, { closesAfter: 10, skipped: rolandsDraw }));

      act(() => vi.advanceTimersByTime(30_000));

      expect(screen.getByRole('dialog', { name: 'Upkeep phase' })).toBeTruthy();
    });

    it('waits for Done when set never to close', () => {
      vi.useFakeTimers();
      const table = beforeUpkeep();
      const { rerender } = render(pagesFor(table));
      table.nextPhase();
      rerender(pagesFor(table));

      act(() => vi.advanceTimersByTime(60_000));

      expect(screen.getByRole('dialog', { name: 'What the game did' })).toBeTruthy();
    });
  });

  describe('with the box that keeps the board free', () => {
    it('opens what the game did beside the board, the box ticked, when the players keep it free', () => {
      const show = vi.spyOn(HTMLDialogElement.prototype, 'show');
      const freeBoard = { free: true, onFree: vi.fn() };
      const table = beforeUpkeep();
      const { rerender } = render(pagesFor(table, { freeBoard }));
      table.nextPhase();
      rerender(pagesFor(table, { freeBoard }));
      const box = within(screen.getByRole('dialog', { name: 'What the game did' })).getByRole(
        'checkbox',
        { name: 'Show as notification' },
      );
      const tickedAtFirst = (box as HTMLInputElement).checked;

      fireEvent.click(box);

      expect(tickedAtFirst).toBe(true);
      expect(show).toHaveBeenCalledOnce();
      expect(freeBoard.onFree).toHaveBeenCalledWith(false);
    });

    it('opens it over the board while the players let it block the board', () => {
      const showModal = vi.spyOn(HTMLDialogElement.prototype, 'showModal');
      const freeBoard = { free: false, onFree: vi.fn() };
      const table = beforeUpkeep();
      const { rerender } = render(pagesFor(table, { freeBoard }));
      table.nextPhase();
      rerender(pagesFor(table, { freeBoard }));
      const page = screen.getByRole('dialog', { name: 'What the game did' });

      fireEvent.click(within(page).getByRole('checkbox', { name: 'Show as notification' }));

      expect(showModal).toHaveBeenCalledOnce();
      expect(freeBoard.onFree).toHaveBeenCalledWith(true);
    });

    it('keeps the upkeep over the board, without the box, as it asks the players to act', () => {
      const showModal = vi.spyOn(HTMLDialogElement.prototype, 'showModal');
      const freeBoard = { free: true, onFree: vi.fn() };
      const rolandsDraw: SkippedEffect[] = [
        { kind: 'upkeep', investigatorId: roland, investigator: 'Roland Banks', draw: 1 },
      ];
      const table = beforeUpkeep();
      const { rerender } = render(pagesFor(table, { freeBoard }));
      table.nextPhase();
      rerender(pagesFor(table, { freeBoard, skipped: rolandsDraw }));
      const page = screen.getByRole('dialog', { name: 'Upkeep phase' });

      expect(within(page).queryByRole('checkbox', { name: 'Show as notification' })).toBeNull();
      expect(showModal).toHaveBeenCalledOnce();
    });
  });

  describe('at a table whose players say they drew in the upkeep', () => {
    /** Roland Banks in the enemy phase, at a table that says it drew before the upkeep's resource. */
    const rolandBeforeTheUpkeep = () => {
      const table = PlayTable.start(
        newGame()
          .withLocation(study, blankLocation('Study'), { revealed: true })
          .withAgenda(instanceId('agenda'), blankAgenda('What Lurks Below', fixed(5)))
          .withInvestigator(roland, { name: 'Roland Banks', locationId: study })
          .atTable()
          .withTurnOf(roland),
      );
      table.endTurn(byName('Roland Banks'));
      table.nextPhase();
      return table;
    };
    /** Roland Banks' draw, the job the upkeep leaves him. */
    const rolandsDraw: SkippedEffect[] = [
      { kind: 'upkeep', investigatorId: roland, investigator: 'Roland Banks', draw: 1 },
    ];

    it('lists his readying, draw, resource and discard to hand size, and gives the resource he ticked with Done', () => {
      const table = rolandBeforeTheUpkeep();
      const onAnswer = vi.fn();
      const { rerender } = render(pagesFor(table));
      table.nextPhase();
      rerender(pagesFor(table, { skipped: rolandsDraw, onAnswer }));
      const upkeep = screen.getByRole('dialog', { name: 'Upkeep phase' });
      const rows = within(upkeep)
        .getAllByRole('checkbox')
        .map((row) => row.closest('label')?.textContent);

      fireEvent.click(within(upkeep).getByRole('checkbox', { name: 'Gain 1 resource' }));
      fireEvent.click(within(upkeep).getByRole('button', { name: 'Done' }));

      expect(rows).toEqual([
        'Ready your exhausted cards',
        'Draw 1 card',
        'Gain 1 resource',
        'Discard down to your hand size of 8 cards',
      ]);
      expect(onAnswer).toHaveBeenCalledExactlyOnceWith([roland]);
    });

    it('still lists his four upkeep jobs when no notice is left, as after an Undo back to the question', () => {
      const table = rolandBeforeTheUpkeep();
      const { rerender } = render(pagesFor(table));
      table.nextPhase();
      rerender(pagesFor(table, { skipped: [], onAnswer: () => {} }));

      expect(
        within(screen.getByRole('dialog', { name: 'Upkeep phase' }))
          .getAllByRole('checkbox')
          .map((row) => row.closest('label')?.textContent),
      ).toEqual([
        'Ready your exhausted cards',
        'Draw 1 card',
        'Gain 1 resource',
        'Discard down to your hand size of 8 cards',
      ]);
    });

    it("warns once on Done with Roland's resource unticked, and goes on without it with the second", () => {
      const table = rolandBeforeTheUpkeep();
      const onAnswer = vi.fn();
      const { rerender } = render(pagesFor(table));
      table.nextPhase();
      rerender(pagesFor(table, { skipped: rolandsDraw, onAnswer }));
      const upkeep = screen.getByRole('dialog', { name: 'Upkeep phase' });

      fireEvent.click(within(upkeep).getByRole('button', { name: 'Done' }));
      const warning = within(upkeep).getByRole('alert').textContent;
      const answeredAtFirst = onAnswer.mock.calls.length;
      fireEvent.click(within(upkeep).getByRole('button', { name: 'Done' }));

      expect(warning).toBe(
        'Roland Banks gains no resource this round. Tick it, or press Done again to go on without it.',
      );
      expect(answeredAtFirst).toBe(0);
      expect(onAnswer).toHaveBeenCalledExactlyOnceWith([]);
    });

    it('offers him no resource while a card forbids him to gain any, and takes the first Done', () => {
      const table = rolandBeforeTheUpkeep();
      const onAnswer = vi.fn();
      const { rerender } = render(pagesFor(table));
      table.nextPhase();
      rerender(
        pagesFor(table, {
          skipped: rolandsDraw,
          onAnswer,
          board: investigatorWhere(table.board, roland, { forbidden: { resources: ['gain'] } }),
        }),
      );
      const upkeep = screen.getByRole('dialog', { name: 'Upkeep phase' });

      expect(within(upkeep).queryByRole('checkbox', { name: 'Gain 1 resource' })).toBeNull();
      expect(
        within(upkeep).getByRole('checkbox', { name: 'Gain no resource: a card forbids it' }),
      ).toHaveProperty('disabled', true);
      fireEvent.click(within(upkeep).getByRole('button', { name: 'Done' }));
      expect(onAnswer).toHaveBeenCalledExactlyOnceWith([]);
    });

    it('tells him to draw no card while a card forbids him to draw in the upkeep', () => {
      const table = rolandBeforeTheUpkeep();
      const { rerender } = render(pagesFor(table));
      table.nextPhase();
      rerender(
        pagesFor(table, {
          skipped: rolandsDraw,
          board: investigatorWhere(table.board, roland, { forbidden: { cards: ['draw'] } }),
        }),
      );
      const upkeep = screen.getByRole('dialog', { name: 'Upkeep phase' });

      expect(within(upkeep).queryByRole('checkbox', { name: 'Draw 1 card' })).toBeNull();
      expect(
        within(upkeep).getByRole('checkbox', { name: 'Draw no card: a card forbids it' }),
      ).toHaveProperty('disabled', true);
    });
  });

  describe('with a card drawn and a job at the table in the same step', () => {
    /** The upkeep's step drew Crypt Chill for Roland Banks and leaves him his upkeep draw. */
    const crypt = instanceId('crypt_chill');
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
    const cryptChillDrawn = (table: PlayTable): DrawnCard[] => [
      {
        card: table.board.encounterCard(crypt),
        drawnFor: roland,
        place: { kind: 'encounterDiscard' },
      },
    ];
    const rolandsUpkeep: SkippedEffect[] = [
      { kind: 'upkeep', investigatorId: roland, investigator: 'Roland Banks', draw: 1 },
    ];

    it('shows the upkeep on one page, then the card drawn, with a pip each: a card for the card', () => {
      const table = upkeepWithCryptChill();
      const { rerender } = render(pagesFor(table));

      table.nextPhase();
      rerender(pagesFor(table, { drawn: cryptChillDrawn(table), skipped: rolandsUpkeep }));

      const pips = screen.getByRole('list', { name: 'Page 1 of 2' });
      expect([...pips.children].map((pip) => pip.getAttribute('data-pip'))).toEqual([
        'page',
        'card',
      ]);
      expect(screen.getByRole('dialog', { name: 'Upkeep phase' })).toBeTruthy();
    });

    it('tells the jobs the upkeep leaves, then the resources the app gave after the draw, under the round', () => {
      const table = upkeepWithCryptChill();
      const { rerender } = render(pagesFor(table));

      table.nextPhase();
      rerender(pagesFor(table, { skipped: rolandsUpkeep }));

      const upkeep = screen.getByRole('dialog', { name: 'Upkeep phase' });
      expect(upkeep.querySelector('hgroup > p')?.textContent).toBe('Round 1');
      expect(
        within(upkeep)
          .getAllByRole('group')
          .map(
            (group) =>
              group.querySelector('legend')?.textContent ?? group.getAttribute('aria-label'),
          ),
      ).toEqual(['Roland Banks', 'After the draw']);
      expect(
        within(within(upkeep).getByRole('group', { name: 'After the draw' })).getByRole(
          'checkbox',
          {
            name: /Roland Banks gains 1 resource \(upkeep phase\)/,
          },
        ),
      ).toHaveProperty('checked', true);
      expect(screen.queryByRole('list', { name: /^Page/ })).toBeNull();
    });

    it('turns to the next page with Continue, then closes on Done and clears each notice', () => {
      const table = upkeepWithCryptChill();
      const onDismissDrawn = vi.fn();
      const onDismissTasks = vi.fn();
      const props = () => ({
        drawn: cryptChillDrawn(table),
        skipped: rolandsUpkeep,
        onDismissDrawn,
        onDismissTasks,
      });
      const { rerender } = render(pagesFor(table, props()));
      table.nextPhase();
      rerender(pagesFor(table, props()));

      fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
      const drawnPage = screen.getByRole('dialog', { name: 'Crypt Chill' });
      expect(drawnPage.querySelector('hgroup > p')?.textContent).toMatch(
        / · drawn for Roland Banks$/,
      );
      expect(
        within(drawnPage).getByRole('checkbox', { name: /Crypt Chill: discard pile/ }),
      ).toHaveProperty('checked', true);
      fireEvent.click(screen.getByRole('button', { name: 'Done' }));

      expect(onDismissDrawn).toHaveBeenCalledOnce();
      expect(onDismissTasks).toHaveBeenCalledOnce();
    });

    it('steps aside while the players pick a place on the map, and comes back if they call it off', () => {
      const table = upkeepWithCryptChill();
      const props = { drawn: cryptChillDrawn(table), skipped: rolandsUpkeep };
      const { rerender } = render(pagesFor(table, props));
      table.nextPhase();
      rerender(pagesFor(table, props));
      fireEvent.click(screen.getByRole('button', { name: 'Continue' }));

      rerender(pagesFor(table, { ...props, picking: true }));
      const whilePicking = screen.queryByRole('dialog');
      rerender(pagesFor(table, props));

      expect(whilePicking).toBeNull();
      expect(screen.getByRole('dialog', { name: 'Crypt Chill' })).toBeTruthy();
    });

    it('gives each card drawn a page of its own, in the order drawn', () => {
      const ghoul = instanceId('ghoul');
      const table = PlayTable.start(
        newGame()
          .withLocation(study, blankLocation('Study'), { revealed: true })
          .withInvestigator(roland, { name: 'Roland Banks', locationId: study })
          .withCard(crypt, blankTreachery('Crypt Chill'), { kind: 'encounterDiscard' })
          .withCard(ghoul, blankEnemy('Ghoul Minion'), engagedWith(roland)),
      );
      const drawn: DrawnCard[] = [
        {
          card: table.board.encounterCard(crypt),
          drawnFor: roland,
          place: { kind: 'encounterDiscard' },
        },
        {
          card: table.board.encounterCard(ghoul),
          drawnFor: roland,
          place: { kind: 'engaged', investigator: roland },
        },
      ];

      render(pagesFor(table, { drawn }));
      const first = screen.getByRole('dialog', { name: 'Crypt Chill' });
      fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
      const second = screen.getByRole('dialog', { name: 'Ghoul Minion' });

      expect(
        within(first).getByRole('checkbox', { name: /Crypt Chill: discard pile/ }),
      ).toHaveProperty('checked', true);
      expect(
        within(second).getByRole('checkbox', { name: /Ghoul Minion: engaged with Roland Banks/ }),
      ).toHaveProperty('checked', true);
      expect(screen.getByRole('list', { name: 'Page 2 of 2' })).toBeTruthy();
    });

    it('shows the jobs alone, without pips, when nothing else happened', () => {
      const table = upkeepWithCryptChill();

      render(pagesFor(table, { skipped: rolandsUpkeep }));

      expect(screen.getByRole('dialog', { name: 'Upkeep phase' })).toBeTruthy();
      expect(screen.queryByRole('list', { name: /^Page/ })).toBeNull();
    });

    it.each([
      {
        effects: [
          { kind: 'openingHand', investigatorId: roland, investigator: 'Roland Banks' },
        ] as SkippedEffect[],
        kicker: 'Setup',
      },
      {
        effects: [
          {
            kind: 'deferred',
            card: 'Crypt Chill',
            investigator: 'Roland Banks',
            command: { type: 'DrawCards', investigatorId: roland, amount: 1 },
          },
        ] as SkippedEffect[],
        kicker: 'Do this by hand',
      },
    ])('names why the jobs are asked in their kicker: $kicker', ({ effects, kicker }) => {
      const table = upkeepWithCryptChill();

      render(pagesFor(table, { skipped: effects }));

      const page = screen.getByRole('dialog', { name: 'At the table' });
      expect(page.querySelector('hgroup > p')?.textContent).toBe(kicker);
    });
  });
  describe('with a job at the table before the question its step asks', () => {
    /** Roland Banks's turn in the Study. */
    const rolandsTurn = () =>
      PlayTable.start(
        newGame()
          .withLocation(study, blankLocation('Study'), { revealed: true })
          .withInvestigator(roland, { name: 'Roland Banks', locationId: study })
          .withTurnOf(roland),
      );
    /** Harlan Earnstone's Parley costs "Discard the top 3 cards of your deck", paid before its test. */
    const parleyDiscard: SkippedEffect[] = [
      {
        kind: 'deferred',
        card: 'Harlan Earnstone',
        investigator: 'Roland Banks',
        command: { type: 'DiscardFromDeck', investigatorId: roland, amount: 3 },
      },
    ];

    it('asks for the discard ahead of the question, Done clearing it and saying it was read', () => {
      const table = rolandsTurn();
      const onDismissTasks = vi.fn();
      const onReadBefore = vi.fn();

      render(
        pagesFor(table, {
          held: true,
          skipped: parleyDiscard,
          tasksBefore: parleyDiscard,
          onDismissTasks,
          onReadBefore,
        }),
      );
      const page = screen.getByRole('dialog', { name: 'At the table' });
      fireEvent.click(within(page).getByRole('button', { name: 'Done' }));

      expect(page.textContent).toContain('Discard the top 3 cards of your deck');
      expect(onDismissTasks).toHaveBeenCalledOnce();
      expect(onReadBefore).toHaveBeenCalledOnce();
    });

    it('waits with the same job for the answer when it is not read before the question', () => {
      const table = rolandsTurn();

      render(pagesFor(table, { held: true, skipped: parleyDiscard }));

      expect(screen.queryByRole('dialog')).toBeNull();
    });
  });

  describe('with a location that came into play or was revealed', () => {
    /**
     * Roland Banks's turn in the Study, beside the unrevealed Hallway; the Attic lies set aside and
     * Crypt Chill discarded.
     */
    const attic = instanceId('attic');
    const hallway = instanceId('hallway');
    const crypt = instanceId('crypt_chill');
    const rolandsTurn = () =>
      PlayTable.start(
        newGame()
          .withLocation(study, blankLocation('Study'), { revealed: true })
          .withLocation(hallway, blankLocation('Hallway'))
          .withInvestigator(roland, { name: 'Roland Banks', locationId: study })
          .withCard(attic, blankLocation('Attic'), { kind: 'setAside' })
          .withCard(crypt, blankTreachery('Crypt Chill'), { kind: 'encounterDiscard' })
          .withTurnOf(roland),
      );
    const hallwayRevealed: NewLocation[] = [{ id: hallway, came: 'revealed' }];

    it('gives the Hallway a page of its own before the card drawn, its card beside the page', () => {
      const table = rolandsTurn();
      const cryptChillDrawn: DrawnCard[] = [
        { card: table.board.encounterCard(crypt), place: { kind: 'encounterDiscard' } },
      ];
      const { rerender } = render(pagesFor(table));

      table.play(revealLocation(hallway));
      rerender(pagesFor(table, { locations: hallwayRevealed, drawn: cryptChillDrawn }));
      const hallwayPage = screen.getByRole('dialog', { name: 'Hallway' });
      const pips = screen.getByRole('list', { name: 'Page 1 of 2' });
      fireEvent.click(screen.getByRole('button', { name: 'Continue' }));

      expect(hallwayPage.querySelector('hgroup > p')?.textContent).toBe(
        'Round 1, Investigation · revealed',
      );
      expect(hallwayPage.querySelector("[data-part='subject']")).not.toBeNull();
      expect([...pips.children].map((pip) => pip.getAttribute('data-pip'))).toEqual([
        'card',
        'card',
      ]);
      expect(screen.getByRole('dialog', { name: 'Crypt Chill' })).toBeTruthy();
    });

    it('shows the Hallway ahead of the question its step asks, Done saying it was read', () => {
      const table = rolandsTurn();
      const onReadBefore = vi.fn();
      const { rerender } = render(pagesFor(table));

      table.play(revealLocation(hallway));
      rerender(
        pagesFor(table, {
          held: true,
          locations: hallwayRevealed,
          locationsBefore: hallwayRevealed,
          onReadBefore,
        }),
      );
      fireEvent.click(
        within(screen.getByRole('dialog', { name: 'Hallway' })).getByRole('button', {
          name: 'Done',
        }),
      );

      expect(onReadBefore).toHaveBeenCalledOnce();
    });

    it("clears the Hallway's notice when it is read before the question", () => {
      const table = rolandsTurn();
      const onDismissLocations = vi.fn();
      const { rerender } = render(pagesFor(table));

      table.play(revealLocation(hallway));
      rerender(
        pagesFor(table, {
          held: true,
          locations: hallwayRevealed,
          locationsBefore: hallwayRevealed,
          onReadBefore: vi.fn(),
          onDismissLocations,
        }),
      );
      fireEvent.click(
        within(screen.getByRole('dialog', { name: 'Hallway' })).getByRole('button', {
          name: 'Done',
        }),
      );

      expect(onDismissLocations).toHaveBeenCalledOnce();
    });

    it("clears the locations' notice on Done", () => {
      const table = rolandsTurn();
      const onDismissLocations = vi.fn();
      const { rerender } = render(pagesFor(table));

      table.play(revealLocation(hallway));
      rerender(pagesFor(table, { locations: hallwayRevealed, onDismissLocations }));
      fireEvent.click(screen.getByRole('button', { name: 'Done' }));

      expect(onDismissLocations).toHaveBeenCalledOnce();
      expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('tells a location put into play so in its kicker', () => {
      const table = rolandsTurn();
      const { rerender } = render(pagesFor(table));

      table.play({ type: 'PutLocationIntoPlay', locationId: attic, mapId: mapId('main') });
      rerender(pagesFor(table, { locations: [{ id: attic, came: 'enteredPlay' }] }));

      expect(
        screen.getByRole('dialog', { name: 'Attic' }).querySelector('hgroup > p')?.textContent,
      ).toBe('Round 1, Investigation · put into play');
    });
  });
  describe('with a location an Explore found', () => {
    const camp = instanceId('expedition_camp');
    const alder = investigatorId('alder');

    /** Alder at the Expedition Camp, River Canyon (circle, which the camp connects to) on top of the exploration deck. */
    const alderExplored = () => {
      const table = PlayTable.start(
        newGame()
          .withLocation(
            camp,
            blankLocation('Expedition Camp', { symbol: 'square', connectsTo: ['circle'] }),
            { revealed: true },
          )
          .withInvestigator(alder, { locationId: camp, name: 'Alder' })
          .withScenarioDecks([explorationDeck])
          .withCard(
            instanceId('river_canyon'),
            blankLocation('River Canyon', { symbol: 'circle' }),
            scenarioDeck(explorationDeck),
          ),
      );
      table.play(explore(alder, explorationDeck));
      return table;
    };

    it("shows River Canyon's page with the job, and Put into play hands it to the map", () => {
      const handed: string[] = [];
      render(pagesFor(alderExplored(), { onPutIntoPlay: (card) => handed.push(card.name) }));
      const page = screen.getByRole('dialog', { name: 'River Canyon' });

      fireEvent.click(within(page).getByRole('button', { name: 'Put into play' }));

      expect(page.textContent).toContain(
        'Alder found River Canyon: put it into play on the map, then Alder moves there',
      );
      expect(handed).toEqual(['River Canyon']);
    });

    it("says on River Canyon's page that Alder stays while a card keeps them where they are", () => {
      const table = alderExplored();
      const { encounter } = table.board;
      const board = boardWhere(table.board, {
        encounter: {
          ...encounter,
          explored: encounter.explored.map((found) => ({ ...found, explorerStays: true })),
        },
      });
      render(pagesFor(table, { board }));

      expect(screen.getByRole('dialog', { name: 'River Canyon' }).textContent).toContain(
        'Alder found River Canyon: put it into play on the map. Alder can’t move now and stays where they are',
      );
    });

    it("says on River Canyon's page that its own text decides about Alder's move", () => {
      const table = alderExplored();
      const { encounter } = table.board;
      const board = boardWhere(table.board, {
        encounter: {
          ...encounter,
          explored: encounter.explored.map((found) => ({ ...found, explorerMovesLater: true })),
        },
      });
      render(pagesFor(table, { board }));

      expect(screen.getByRole('dialog', { name: 'River Canyon' }).textContent).toContain(
        'Alder found River Canyon: put it into play on the map, then its own text says whether Alder moves there',
      );
    });

    it("says on River Canyon's page that Alder chooses between it and the other location found", () => {
      const table = alderExplored();
      const { encounter } = table.board;
      const board = boardWhere(table.board, {
        encounter: {
          ...encounter,
          explored: encounter.explored.map((found) => ({ ...found, explorerChooses: true })),
        },
      });
      render(pagesFor(table, { board }));

      expect(screen.getByRole('dialog', { name: 'River Canyon' }).textContent).toContain(
        'Once both are in play, Alder chooses which one to move to',
      );
    });

    it("shows River Canyon's page only once the step's own page is read", () => {
      const alderToDraw: SkippedEffect[] = [
        { kind: 'upkeep', investigatorId: alder, investigator: 'Alder', draw: 1 },
      ];
      render(pagesFor(alderExplored(), { skipped: alderToDraw }));
      const canyonBefore = screen.queryByRole('dialog', { name: 'River Canyon' });

      fireEvent.click(
        within(screen.getByRole('dialog', { name: 'Upkeep phase' })).getByRole('button', {
          name: 'Done',
        }),
      );

      expect(canyonBefore).toBeNull();
      expect(screen.getByRole('dialog', { name: 'River Canyon' })).toBeDefined();
    });

    it('waits while a question is open', () => {
      render(pagesFor(alderExplored(), { held: true }));

      expect(screen.queryByRole('dialog', { name: 'River Canyon' })).toBeNull();
    });
  });
  describe('after a pawn dragged to a connected location', () => {
    const hallway = instanceId('hallway');

    /**
     * Roland Banks in the Study on his turn, the unrevealed Hallway connected to it, whose forced
     * ability places 1 doom on the agenda What Lurks Below when it is revealed.
     */
    const rolandInTheStudy = () =>
      PlayTable.start(
        newGame()
          .withLocation(study, blankLocation('Study'), { revealed: true })
          .withLocation(
            hallway,
            blankLocation('Hallway', { abilities: [whenRevealed(placeDoomOnAgenda(1))] }),
          )
          .withConnection(study, hallway)
          .withAgenda(instanceId('agenda'), blankAgenda('What Lurks Below', fixed(5)))
          .withInvestigator(roland, { locationId: study, name: 'Roland Banks' })
          .withTurnOf(roland),
      );

    it("tells the move, then the doom the Hallway's reveal placed, with Make free beside Done", () => {
      const table = rolandInTheStudy();
      const onMakeFree = vi.fn();
      const onDone = vi.fn();
      const { rerender } = render(pagesFor(table));
      table.moveTo(roland, hallway);
      rerender(
        pagesFor(table, {
          moved: {
            text: 'Roland Banks moved to Hallway, for 1 action.',
            to: hallway,
            onMakeFree,
            onDone,
          },
        }),
      );
      const page = screen.getByRole('dialog', { name: 'Move' });
      const rows = doneRows();

      fireEvent.click(within(page).getByRole('button', { name: 'Make free' }));
      fireEvent.click(within(page).getByRole('button', { name: 'Done' }));

      expect(rows).toEqual([
        'Roland Banks moved to Hallway, for 1 action.',
        '1 doom on What Lurks Below (Hallway)',
      ]);
      expect([onMakeFree.mock.calls.length, onDone.mock.calls.length]).toEqual([1, 1]);
    });

    describe('pinned to the table', () => {
      /**
       * The Hallway's tile and the agenda on the screen, where the move and its doom are pinned:
       * elements with their hooks, which jsdom lays out nowhere, so every element gets a box.
       */
      const places: HTMLElement[] = [];
      beforeEach(() => {
        vi.useFakeTimers();
        const tile = document.createElement('section');
        tile.dataset.location = hallway;
        const agenda = document.createElement('section');
        agenda.dataset.tokenCard = 'agenda';
        document.body.append(tile, agenda);
        places.push(tile, agenda);
        vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(
          new DOMRect(100, 600, 200, 100),
        );
      });
      afterEach(() => {
        vi.useRealTimers();
        places.splice(0).forEach((place) => place.remove());
      });
      const moveRolandToTheHallway = (moved: { onMakeFree?: () => void; onDone?: () => void }) => {
        const table = rolandInTheStudy();
        const { rerender } = render(pagesFor(table, { pinned: true }));
        table.moveTo(roland, hallway);
        rerender(
          pagesFor(table, {
            pinned: true,
            moved: {
              text: 'Roland Banks moved to Hallway, for 1 action.',
              to: hallway,
              onMakeFree: moved.onMakeFree ?? vi.fn(),
              onDone: moved.onDone ?? vi.fn(),
            },
          }),
        );
        act(() => vi.advanceTimersToNextFrame());
      };
      const noteAt = (place: string) =>
        screen.getAllByRole('complementary').find((note) => note.textContent?.includes(place))
          ?.textContent;

      it('pins the move to the Hallway with Undo and Make free, the doom to the agenda, no page', () => {
        const onMakeFree = vi.fn();
        moveRolandToTheHallway({ onMakeFree });

        fireEvent.click(screen.getByRole('button', { name: 'Make free' }));

        expect(screen.getByRole('button', { name: 'Undo' })).toBeDefined();
        expect(noteAt('Roland Banks moved')).toContain(
          'Roland Banks moved to Hallway, for 1 action.',
        );
        expect(noteAt('doom')).toContain('1 doom on What Lurks Below');
        expect(onMakeFree).toHaveBeenCalledOnce();
        expect(screen.queryByRole('dialog')).toBeNull();
      });

      it('closes by itself after the move’s longer time, as if Done', () => {
        const onDone = vi.fn();
        moveRolandToTheHallway({ onDone });

        act(() => vi.advanceTimersByTime(MOVE_NOTES_MS - 100));
        const before = onDone.mock.calls.length;
        act(() => vi.advanceTimersByTime(100));

        expect(before).toBe(0);
        expect(onDone).toHaveBeenCalledOnce();
      });
    });
  });
});
