import { useState } from 'react';
import type { TFunction } from 'i18next';
import { isUpkeepDraw, type Reliance } from '@arkham/engine';
import { noticeOf, type OpenGame } from '../state/app_state';
import { askingOf, changesAsking, type AutomaticChanges } from '../log/gameLog';
import type { NewLocation } from '../map/newLocations';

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
 * turning to the locations.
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
  const before =
    open && unread && (board?.resolving !== undefined || locationsBefore.length > 0)
      ? changesAskedBefore(open, t, open.reliance)
      : undefined;
  return {
    ...(before && { before }),
    locationsBefore,
    reads: (before !== undefined && before.lines.length > 0) || locationsBefore.length > 0,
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
