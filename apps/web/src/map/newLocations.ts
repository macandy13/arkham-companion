import type { BoardView, InstanceId, LoggedEvent } from '@arkham/engine';

/**
 * A location one step put into play or revealed, for its page of the step's dialog (MO.7, a
 * `newLocations` notice in `OpenGame.notices`): which location, and whether it entered play (it
 * may enter revealed) or was revealed where it stood. The page reads the location from the board
 * it shows, so it tells the location as it is now.
 */
export interface NewLocation {
  readonly id: InstanceId;
  readonly came: 'enteredPlay' | 'revealed';
}

/**
 * The locations on `board`'s maps that the step logged as `entries` put into play or revealed by
 * itself, in map order: those not in play on the board `before` the step, and those there
 * unrevealed that now are revealed. By itself means a rule or a card did it (`LoggedEvent.cause`),
 * or an investigator entered it, which reveals it (Rules Reference, "Locations"). One the players
 * revealed or put into play with their own command is left out, as they already look at it (its
 * details, a drawn card's Put into play), and so are locations laid out in the setup: the players
 * lay them out by the setup's own instructions, and a page for each would bury the scenario's first
 * moments.
 */
export function newLocations(
  before: BoardView,
  board: BoardView,
  entries: readonly LoggedEvent[],
): NewLocation[] {
  if (board.phase === 'setup') return [];
  const entered = new Set(
    entries.flatMap(({ event }) => (event.type === 'InvestigatorMoved' ? [event.to] : [])),
  );
  const byTheGame = new Set(
    entries.flatMap(({ event, cause }) =>
      (event.type === 'CardMoved' || event.type === 'CardFlipped') &&
      (cause !== undefined || entered.has(event.cardId))
        ? [event.cardId]
        : [],
    ),
  );
  const unrevealed = new Map(before.locations.map(({ id, revealed }) => [id, !revealed]));
  return board.locations.flatMap(({ id, revealed }): NewLocation[] => {
    if (!byTheGame.has(id)) return [];
    const wasUnrevealed = unrevealed.get(id);
    if (wasUnrevealed === undefined) return [{ id, came: 'enteredPlay' }];
    return wasUnrevealed && revealed ? [{ id, came: 'revealed' }] : [];
  });
}
