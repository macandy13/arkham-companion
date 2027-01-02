import type { BoardView, ExploredLocationView } from '@arkham/engine';
import type { SkippedEffect } from '../state/gameSession';
import type { AutomaticChanges } from '../log/gameLog';
import type { DrawnCard } from '../encounter/drawnCards';
import type { NewLocation } from '../map/newLocations';
import type { ToldStep } from './told_step';

/**
 * One page of the step's dialog: what the game did by itself, what the players do at the table
 * with their own cards, a page per location it put into play or revealed, then a page per
 * encounter card it drew, last since putting one into play plays a step of its own (see
 * `StepPages`); and, once those are read, a location an Explore found, until it is put into play.
 */
export type StepPage =
  | { readonly kind: 'changes'; readonly changes: AutomaticChanges }
  | { readonly kind: 'found'; readonly found: ExploredLocationView }
  | { readonly kind: 'move'; readonly text: string; readonly changes?: AutomaticChanges }
  | { readonly kind: 'location'; readonly location: NewLocation }
  | { readonly kind: 'drawn'; readonly drawn: DrawnCard }
  | { readonly kind: 'tasks'; readonly effects: readonly SkippedEffect[] }
  | {
      readonly kind: 'upkeep';
      readonly changes?: AutomaticChanges;
      readonly effects: readonly SkippedEffect[];
    };

/**
 * How a page shows in the row of pips over the kicker: a card's outline for a card drawn or a
 * location, else a dot.
 */
export const PIP_OF: Readonly<Record<StepPage['kind'], 'card' | 'page'>> = {
  changes: 'page',
  found: 'card',
  move: 'page',
  location: 'card',
  drawn: 'card',
  tasks: 'page',
  upkeep: 'page',
};

/** The upkeep of one investigator, as the upkeep page lists it with a box for their resource. */
export type UpkeepEffect = Extract<SkippedEffect, { kind: 'upkeep' }>;

/**
 * The upkeep of every active investigator, whatever notices are left: the upkeep draw's question
 * asks them all, and after an Undo back to it there are none. Each draws what their notice says,
 * else the rules' one card.
 */
export function upkeepsOf(board: BoardView, skipped: readonly SkippedEffect[]): UpkeepEffect[] {
  return board.investigators
    .filter((investigator) => investigator.status === 'active')
    .map(({ id, name }) => ({
      kind: 'upkeep',
      investigatorId: id,
      investigator: name,
      draw:
        skipped.find(
          (effect): effect is UpkeepEffect =>
            effect.kind === 'upkeep' && effect.investigatorId === id,
        )?.draw ?? 1,
    }));
}

/**
 * Whether the step that asks the open question did something the players read before they answer
 * it: changes (`before`), locations put into play or revealed (`locationsBefore`) or jobs at the
 * table (`tasksBefore`).
 */
export function readsBeforeQuestion(
  before: AutomaticChanges | undefined,
  locationsBefore: readonly NewLocation[],
  tasksBefore: readonly SkippedEffect[],
): boolean {
  return before !== undefined || locationsBefore.length > 0 || tasksBefore.length > 0;
}

/**
 * The pages that tell `told`, in the order the players read them (see `StepPage`). What the step
 * did before the open question (`before`, `tasksBefore`, `locationsBefore`) is read on its own pages
 * ahead of it;
 * the upkeep draw's question (`upkeeps`, every active investigator's upkeep) puts its page first;
 * a pawn's paid move (`moved`, what it cost) leads the step's own pages, after an upkeep; with nothing to tell and no
 * question `held`, a location an Explore found has its page.
 */
export function stepPagesOf(
  board: BoardView,
  told: ToldStep,
  {
    before,
    locationsBefore,
    tasksBefore,
    upkeeps,
    moved,
    held,
  }: {
    readonly before?: AutomaticChanges;
    readonly locationsBefore: readonly NewLocation[];
    readonly tasksBefore: readonly SkippedEffect[];
    readonly upkeeps?: readonly UpkeepEffect[];
    readonly moved?: string;
    readonly held: boolean;
  },
): StepPage[] {
  const { changes, skipped, drawn, locations: toldLocations } = told;
  // The upkeep happens to every investigator at once, so what the app did and what the players
  // do in it are one page (MO.3), not two.
  const onlyUpkeep = skipped.length > 0 && skipped.every(({ kind }) => kind === 'upkeep');
  // A later step the pages merged in may have taken a location out of play again.
  const inPlay = new Set(board.locations.map(({ id }) => id));
  const locationPages = toldLocations
    .filter(({ id }) => inPlay.has(id))
    .map((location) => ({ kind: 'location', location }) as const);
  const readsBefore = readsBeforeQuestion(before, locationsBefore, tasksBefore);
  const others = skipped.filter(({ kind }) => kind !== 'upkeep');
  const toldPages: StepPage[] = readsBefore
    ? [
        ...(before ? [{ kind: 'changes', changes: before } as const] : []),
        ...(tasksBefore.length > 0 ? [{ kind: 'tasks', effects: tasksBefore } as const] : []),
        ...locationsBefore
          .filter(({ id }) => inPlay.has(id))
          .map((location) => ({ kind: 'location', location }) as const),
      ]
    : upkeeps
      ? [
          { kind: 'upkeep', ...(changes && { changes }), effects: upkeeps },
          ...(others.length > 0 ? [{ kind: 'tasks', effects: others } as const] : []),
          ...locationPages,
          ...drawn.map((card) => ({ kind: 'drawn', drawn: card }) as const),
        ]
      : [
          ...(onlyUpkeep
            ? [{ kind: 'upkeep', ...(changes && { changes }), effects: skipped } as const]
            : []),
          // A pawn dragged to a connected location spent an action: the move and what it set off
          // are one page, with Make free beside it (MO.4c).
          ...(moved !== undefined
            ? [{ kind: 'move', text: moved, ...(changes && { changes }) } as const]
            : []),
          ...(changes && !onlyUpkeep && moved === undefined
            ? [{ kind: 'changes', changes } as const]
            : []),
          // The drawn cards last: Put into play on one plays a step of its own, which replaces this
          // step's notices, so a page after it would be lost unread.
          ...(skipped.length > 0 && !onlyUpkeep
            ? [{ kind: 'tasks', effects: skipped } as const]
            : []),
          ...locationPages,
          ...drawn.map((card) => ({ kind: 'drawn', drawn: card }) as const),
        ];
  // A location an Explore found waits set aside, out of sight, until the players place it, so its
  // page stays until then, one at a time, once the step's own pages are read (MO.4b).
  const [found] = board.encounter.explored;
  return toldPages.length > 0 || held || found === undefined
    ? toldPages
    : [{ kind: 'found', found }];
}
