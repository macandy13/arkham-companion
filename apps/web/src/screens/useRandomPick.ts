import { useState } from 'react';
import type { BoardView, RandomPick, RandomPickSet } from '@arkham/engine';
import { pickAtRandom } from '@arkham/engine';
import { usePlay } from './PlayContext';

/**
 * A view's own random pick (MH.7b): `pick` performs a `PickAtRandom` among a set, and `picked` is
 * the card or investigator it drew once the board has it (`BoardView.lastRandomPick`), so only the
 * view that asked shows the result; a pick made elsewhere, or one taken back by an undo, shows none,
 * and `reset` forgets it.
 */
export function useRandomPick(board: BoardView): {
  pick: (among: RandomPickSet) => void;
  picked: RandomPick | undefined;
  /** Forgets the pick, as the players turn to another card. */
  reset: () => void;
} {
  const { actions } = usePlay();
  const [askedAfter, setAskedAfter] = useState<number>();
  const last = board.lastRandomPick;
  const picked =
    askedAfter !== undefined && last !== undefined && last.sequence > askedAfter
      ? last.pick
      : undefined;
  return {
    picked,
    reset: () => setAskedAfter(undefined),
    pick: (among) => {
      setAskedAfter(last?.sequence ?? 0);
      void actions.perform(pickAtRandom(among));
    },
  };
}
