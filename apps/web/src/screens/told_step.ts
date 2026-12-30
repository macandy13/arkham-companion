import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Reliance } from '@arkham/engine';
import type { GameLogSource } from '../state/app_state';
import type { SkippedEffect } from '../state/gameSession';
import { automaticChanges, type AutomaticChanges } from '../log/gameLog';
import type { DrawnCard } from '../encounter/drawnCards';
import type { NewLocation } from '../map/newLocations';

/**
 * What the pages tell: the step's changes, the jobs it left, the locations it put into play or
 * revealed and the cards it drew.
 */
export interface ToldStep {
  readonly changes?: AutomaticChanges;
  readonly skipped: readonly SkippedEffect[];
  readonly drawn: readonly DrawnCard[];
  readonly locations: readonly NewLocation[];
}

/**
 * What the pages tell for `log` and the last step's notices, a way to clear it and how many times
 * a step was told (which keys the dialog): the changes of the last step played while the screen
 * showed it that changed something by itself, and the jobs and cards drawn the notices hold, until
 * cleared or undone. `held` tells whether a decision waits, which the players answer before they
 * read the pages; `changesTold` whether that decision's own page tells the changes. The notices of
 * an answering step hold the asking step's too, as the store keeps them (`GameSession`, MO.3d).
 */
export function useToldStep(
  log: GameLogSource | undefined,
  reliance: Reliance,
  notices: Omit<ToldStep, 'changes'>,
  held: boolean,
  changesTold: boolean,
): [ToldStep, () => void, number] {
  const { t } = useTranslation();
  const changes = useMemo(
    () => log && automaticChanges(t, log.ctx, log.state, log.entries, reliance),
    [t, log, reliance],
  );
  const length = log?.entries.length ?? 0;
  const [seen, setSeen] = useState(length);
  const [shown, setShown] = useState<AutomaticChanges>();
  const [kept, setKept] = useState(notices);
  const [told, setTold] = useState(0);
  const [answering, setAnswering] = useState(held);
  const [answeringTold, setAnsweringTold] = useState(changesTold);
  // Worked out while rendering rather than in an effect, so the page shows with the step's board.
  // A step that answers a decision keeps what the step before it told and adds its own, as the
  // players read the pages only once the questions are answered; any other step starts afresh, so
  // the pages never tell two moments. Undo back to an open question tells the asking step again
  // once it is answered anew; any other Undo drops what was told. A decision whose page told the
  // changes (a card's back) drops them once answered, so none is told twice.
  if (held !== answering) setAnswering(held);
  if (changesTold !== answeringTold) setAnsweringTold(changesTold);
  if (length < seen && held) {
    setSeen(length);
    setShown(changes);
    setKept(notices);
  } else if (length !== seen) {
    setSeen(length);
    const grew = length > seen;
    const keepsChanges = grew && answering && !answeringTold;
    const ownChanges = grew ? changes : undefined;
    const lines = [...(keepsChanges ? (shown?.lines ?? []) : []), ...(ownChanges?.lines ?? [])];
    setShown(ownChanges ? { step: ownChanges.step, lines } : keepsChanges ? shown : undefined);
    if (grew) setTold(told + 1);
    // The store keeps the asking step's notices through its answers (MO.3d).
    setKept(notices);
  }
  const clear = useCallback(() => {
    setShown(undefined);
    setKept({ skipped: [], drawn: [], locations: [] });
  }, []);
  return [{ ...kept, ...(shown && { changes: shown }) }, clear, told];
}
