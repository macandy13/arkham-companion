import { useState } from 'react';
import type { TFunction } from 'i18next';
import { isUpkeepDraw, type Reliance } from '@arkham/engine';
import { noticeOf, type OpenGame } from '../state/app_state';
import { askingOf, changesAsking, type AutomaticChanges } from '../log/gameLog';
import type { NewLocation } from '../map/newLocations';
import type { SkippedEffect } from '../state/gameSession';

/**
 * What the players read on a page of its own before the open question (`useReadBefore`), which
 * `StepPages` shows ahead of the question's dialog.
 */
export interface ReadBefore {
  /**
   * What the step that asked did before the question (`changesAsking` at the players' reliance):
   * the mythos phase's doom before a drawn card's question.
   */
  readonly before?: AutomaticChanges;
  /** The locations that step put into play or revealed (the Attic before its horror). */
  readonly locationsBefore: readonly NewLocation[];
  /**
   * The jobs at the table that step left before the question: a cost paid by hand ("Discard the
   * top 3 cards of your deck:" before Harlan Earnstone's Parley test), which the players pay
   * before the effects it pays for resolve (Rules Reference, "Costs").
   */
  readonly tasksBefore: readonly SkippedEffect[];
  /** Whether there is anything to read first, so the question's dialog waits. */
  readonly reads: boolean;
  /** Whether the players have read this asking's page, which `StepPages` then tells no more. */
  readonly read: boolean;
  /** The players have read it. */
  readonly onRead: () => void;
}

/**
 * The page before the open question. What a step did before a drawn card's question is a page of
 * its own ahead of the question, so the players read it before the card rather than after its
 * question, and the question's dialog tells only the card. A location the asking step put into
 * play or revealed is read before the question too, with what that step did; but for an advancing
 * card's back, whose own page tells what it did, so the players read the back through before
 * turning to the locations. A job at the table the asking step left comes before the question as
 * well, as it happened before it: an action's cost paid by hand is paid before its test.
 */
export function useReadBefore(open: OpenGame | undefined, t: TFunction): ReadBefore {
  /**
   * The asking of a question whose page the players have read, by its decision id and where the
   * log requested it: a revelation's id comes back when its card is drawn again, which asks anew.
   */
  const [readAsking, setReadAsking] = useState<string>();
  const board = open?.board;
  const decision = board?.decisions[0];
  const pending = open?.state.pending[0]?.id;
  const asking =
    pending !== undefined && open?.log ? askingOf(open.log.entries, pending) : undefined;
  const unread = decision !== undefined && asking !== undefined && readAsking !== asking;
  const locationsBefore =
    open && board && unread && !isUpkeepDraw(decision) && decision.kind !== 'reverseSide'
      ? (noticeOf(open, 'newLocations')?.locations ?? []).filter(({ id }) =>
          board.locations.some((location) => location.id === id),
        )
      : [];
  // The opening hands and the upkeep's own jobs keep their places on the setup's and the upkeep's
  // pages; an advancing card's back lists its jobs on its own page.
  const tasksBefore =
    open &&
    unread &&
    board?.phase !== 'setup' &&
    !isUpkeepDraw(decision) &&
    decision.kind !== 'reverseSide'
      ? (noticeOf(open, 'skippedEffects')?.effects ?? []).filter(({ kind }) => kind !== 'upkeep')
      : [];
  const before =
    open && unread && (board?.resolving !== undefined || locationsBefore.length > 0)
      ? changesAskedBefore(open, t, open.reliance)
      : undefined;
  return {
    ...(before && { before }),
    locationsBefore,
    tasksBefore,
    reads:
      (before !== undefined && before.lines.length > 0) ||
      locationsBefore.length > 0 ||
      tasksBefore.length > 0,
    read: asking !== undefined && readAsking === asking,
    onRead: () => setReadAsking(asking),
  };
}

/** What the game did in the step that asked the open question, at `reliance` (`changesAsking`). */
export function changesAskedBefore(
  open: OpenGame,
  t: TFunction,
  reliance: Reliance,
): AutomaticChanges | undefined {
  const pending = open.state.pending[0]?.id;
  return pending !== undefined && open.log
    ? changesAsking(t, open.log.ctx, open.log.state, open.log.entries, pending, reliance)
    : undefined;
}
