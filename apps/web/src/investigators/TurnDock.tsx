import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import type { BoardView } from '@arkham/engine';
import { InvestigatorArt } from './InvestigatorArt';
import { TurnControls } from './TurnControls';
import { canStartTurn } from './turnSteps';
import { usePlay } from '../screens/PlayContext';
import './turn_dock.css';

/**
 * The turn dock at the foot of the map (MI.21), where a tablet or computer takes the turn's steps,
 * so the investigator column holds only their cards and they can be as big as the column allows.
 * While a turn runs it shows whose it is, their round portrait and name, then their turn controls
 * (`TurnControls`: the action arrows, the basic actions, the card actions and End); the map's width
 * has room for every caption and card action, which the column's could not hold. Between turns in
 * the investigation phase it offers a Start turn per investigator the players may pick next
 * (`canStartTurn`), each with their portrait, since the players choose the order. Otherwise it
 * shows nothing and the map takes its room.
 *
 * The phone keeps the turn controls in its investigator panel (`InvestigatorBar`'s `docked`),
 * where the compact view has no room for a dock under the map.
 */
export function TurnDock({ board }: { board: BoardView }) {
  const { actions, busy } = usePlay();
  const { t } = useTranslation();
  const titleId = useId();
  if (board.turn !== undefined) {
    const investigator = board.investigator(board.turn);
    return (
      <section id="turn" aria-label={t('investigators.turnOf', { name: investigator.name })}>
        <header>
          <InvestigatorArt image={investigator.image} />
          <h2>{investigator.name}</h2>
        </header>
        <TurnControls board={board} investigator={investigator} onTurn canStart={false} />
      </section>
    );
  }
  const next = board.investigators.filter((investigator) => canStartTurn(board, investigator));
  if (next.length === 0) return null;
  return (
    <section id="turn" aria-labelledby={titleId}>
      <h2 id={titleId}>{t('investigators.nextTurn')}</h2>
      <ul>
        {next.map((investigator) => (
          <li key={investigator.id}>
            <button
              type="button"
              data-primary
              aria-label={t('investigators.startTurnOf', { name: investigator.name })}
              disabled={busy}
              onClick={() => void actions.startTurn(investigator.id)}
            >
              <InvestigatorArt image={investigator.image} />
              {investigator.name}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
