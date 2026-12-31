import { useEffect, useState } from 'react';
import { type BoardView, type InvestigatorCode, type InvestigatorId } from '@arkham/engine';
import { type PrintedInvestigator, type SoakAssetDef, type WeaknessDef } from '@arkham/carddata';
import './investigators.css';
import './card_effects.css';
import { InvestigatorPanel } from './InvestigatorPanel';
import { OtherInvestigators } from './OtherInvestigators';
import { canStartTurn } from './turnSteps';

/**
 * The investigators at the foot or the side of the play screen. Only one acts at a time, so off the
 * phone the focused investigator alone has a panel (`useFocus`: whose turn it is, or whoever the
 * players tapped since) and the others wait beside it as small portraits (`OtherInvestigators`),
 * which leaves the map their room. The panel replaces the
 * health and sanity dials and the clue and resource piles on the table: a counter changes in its
 * − / + bubble (`CounterBubble`), which plays the open game's actions (`usePlay`); nothing is tapped while a step is queued
 * (`usePlay().busy`).
 *
 * A phone has room for one panel only, so in its compact view (`onOpen`) the stylesheet lays the
 * panels in a row a screen wide each, and the players swipe sideways between them; the one in
 * view is the focused one (`data-focus`, `useSwipedTo`), and dots on each panel show its seat in
 * the row. Focus follows the turn, see `useFocus`,
 * and the row scrolls to it. There the focused investigator's name is a button that opens the
 * detail view on their panel.
 * Expanded in place there (`whole`), each panel shows the whole card (`WholeCard`) instead.
 *
 * Off the phone the turn's steps lie in the turn dock beside or under the panels (`TurnDock`,
 * `docked`, `ControlsPlace`).
 */
export function InvestigatorBar({
  board,
  onOpen,
  whole = false,
  printed,
  weaknesses,
  assets,
  onMoveByCard,
  onFocus,
  docked = false,
}: {
  board: BoardView;
  onOpen?: ((investigator: InvestigatorId) => void) | undefined;
  /** The phone's expanded bar: every panel shows the whole card, its text included. */
  whole?: boolean;
  /** Looks up what each investigator's card prints (`printedInvestigatorOf`), once the catalog has loaded. */
  printed?: ((code: InvestigatorCode) => PrintedInvestigator | undefined) | undefined;
  /** The catalog's weaknesses an investigator can draw (`DrawWeakness`), once it has loaded. */
  weaknesses?: readonly WeaknessDef[] | undefined;
  /** The catalog's assets with health or sanity the players can put into play (`AllyRows`), once it has loaded. */
  assets?: readonly SoakAssetDef[] | undefined;
  /**
   * Starts picking on the map where a card effect moves an investigator, connected or not
   * (`AppState.startPick`); the whole card offers it when given.
   */
  onMoveByCard?: ((investigator: InvestigatorId) => void) | undefined;
  /**
   * Hears which investigator is focused, at first and on every change (`useFocus`), so the
   * phone's map can show their lane (`MapBoard.follow`).
   */
  onFocus?: ((investigator: InvestigatorId | undefined) => void) | undefined;
  /**
   * The turn dock (`TurnDock`) holds the turn controls, so the panel leaves them out, and one panel
   * shows at a time; the phone, which has no dock, keeps them in its panels, one per investigator
   * in seat order.
   */
  docked?: boolean;
}) {
  const [focus, setFocus] = useFocus(board);
  useEffect(() => onFocus?.(focus), [focus, onFocus]);
  const shown = docked ? board.investigators.filter(({ id }) => id === focus) : board.investigators;
  return (
    <>
      {docked && <OtherInvestigators board={board} shown={focus} onShow={setFocus} />}
      {shown.map((investigator, seat) => (
        <InvestigatorPanel
          key={investigator.id}
          seat={
            onOpen && board.investigators.length > 1
              ? { at: seat, of: board.investigators.length }
              : undefined
          }
          board={board}
          investigator={investigator}
          printed={printed?.(investigator.code)}
          weaknesses={weaknesses}
          assets={assets}
          onMoveByCard={onMoveByCard}
          focused={focus === investigator.id}
          onShown={onOpen ? () => setFocus(investigator.id) : undefined}
          onOpen={focus === investigator.id ? onOpen : undefined}
          whole={whole}
          onTurn={board.turn === investigator.id}
          lead={board.lead === investigator.id}
          engaged={board.enemiesEngagedWith(investigator.id)}
          canStart={canStartTurn(board, investigator)}
          docked={docked}
        />
      ))}
    </>
  );
}

/**
 * The investigator shown in full: the one the players tapped last, until the turn
 * changes, else the one whose turn it is, else the lead investigator (the first one once nobody
 * leads, as everyone has left the game). A tap is kept with the round, phase and turn it was made
 * in (`turnKey`), so a new turn brings its investigator to the front without an effect, even when
 * the same investigator's turn comes round again.
 */
function useFocus(board: BoardView): [InvestigatorId | undefined, (id: InvestigatorId) => void] {
  const [picked, setPicked] = useState<{ id: InvestigatorId; turn: string }>();
  const focus =
    picked && picked.turn === turnKey(board)
      ? picked.id
      : (board.turn ?? board.lead ?? board.investigators[0]?.id);
  return [focus, (id) => setPicked({ id, turn: turnKey(board) })];
}

/** Names the turn in progress, or the time between turns, uniquely within a game (`useFocus`). */
function turnKey(board: BoardView): string {
  return `${board.round}:${board.phase}:${board.turn ?? ''}`;
}
