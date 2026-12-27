import { useTranslation } from 'react-i18next';
import { changeDrawer, type BoardView, type DecisionView } from '@arkham/engine';
import { usePlay } from './PlayContext';
import { SplitAction, type ActionWay } from './SplitAction';

/**
 * The Hand over pill of a drawn card's question or by-hand page (Adjust group): another
 * investigator is "considered to have drawn that encounter card, instead" ("Let me handle this!",
 * "You handle this one!", Martyr's Vambrace), so the card asks them, hits them and lands in their
 * threat area (`ChangeDrawer`). Those cards are the players', out of the app's sight, so it is
 * offered on every card the engine lets them hand over (`DecisionView.drawerChoices`: none with
 * peril). With one other investigator the pill hands it to them at once; with more it opens a menu
 * naming each.
 */
export function HandOverAction({ board, decision }: { board: BoardView; decision: DecisionView }) {
  const { t } = useTranslation();
  const { actions, busy } = usePlay();
  const { card, drawerChoices = [] } = decision;
  if (card === undefined) return null;
  const ways = drawerChoices.map((investigator): ActionWay => ({
    key: investigator,
    name: t('handOver.to', { name: board.investigator(investigator).name }),
    onPick: () => void actions.perform(changeDrawer(card.id, investigator)),
  }));
  const [only] = ways;
  return (
    <SplitAction
      icon="swap"
      caption={t('handOver.caption')}
      waysName={t('handOver.ways', { card: card.name })}
      {...(ways.length === 1 && only ? { primary: only } : {})}
      ways={ways.length === 1 ? [] : ways}
      disabled={busy}
    />
  );
}
