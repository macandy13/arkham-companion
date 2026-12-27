import { useTranslation } from 'react-i18next';
import type { BoardView, DecisionView } from '@arkham/engine';
import { ResolvingCard } from '../encounter/ResolvingCard';
import { ActionGroup } from './ActionRow';
import { HandOverAction } from './HandOverAction';
import { usePlay } from './PlayContext';

/**
 * The page a drawn enemy waits on before it spawns (the engine's `drawnEnemyDecision`, in games
 * started in the app): its text and keywords (`ResolvingCard`), the Hand over pill in the Adjust
 * group for a card that has another investigator draw it instead (`HandOverAction`), and Undo and
 * Done, the brass primary, at the foot, as on the page of any card drawn. Done answers the
 * decision, and the enemy spawns for whoever drew it by then. The kicker above names the phase and
 * the drawer (`decisionHeading`).
 */
export function DrawnEnemyPage({ board, decision }: { board: BoardView; decision: DecisionView }) {
  const { t } = useTranslation();
  const { actions, busy } = usePlay();
  const { card } = decision;
  const [spawn] = decision.options;
  return (
    <>
      {card && (
        <ResolvingCard board={board} card={board.resolvingCard(card.id)} decider={decision.for} />
      )}
      {decision.drawerChoices && (
        <footer>
          <ActionGroup title={t('cardActions.adjust')}>
            <HandOverAction board={board} decision={decision} />
          </ActionGroup>
        </footer>
      )}
      <footer>
        <button type="button" disabled={busy} onClick={() => void actions.undo()}>
          {t('header.undo')}
        </button>
        <button
          type="button"
          data-primary
          disabled={busy || spawn === undefined}
          onClick={() => spawn !== undefined && void actions.answer(spawn)}
        >
          {t('decision.spawnEnemy')}
        </button>
      </footer>
    </>
  );
}
