import { useTranslation } from 'react-i18next';
import {
  changeDrawer,
  type BoardView,
  type CardName,
  type InstanceId,
  type InvestigatorId,
} from '@arkham/engine';
import { usePlay } from './PlayContext';
import { SplitAction, type ActionWay } from './SplitAction';

/**
 * The Hand over pill of a drawn card (Adjust group of its question or by-hand page, or the drawn
 * enemy's page after the draw): another investigator is "considered to have drawn that encounter
 * card, instead" ("Let me handle this!", "You handle this one!", Martyr's Vambrace), so the card
 * asks them, hits them and lands in their threat area, or an enemy spawns again for them
 * (`ChangeDrawer`). Those cards are the players', out of the app's sight, so it is offered to
 * everyone the engine lets take it over (`choices`: `DecisionView.drawerChoices`,
 * `BoardView.enemyDrawerChoices`; none with peril). With one other investigator the pill hands it
 * to them at once; with more it opens a menu naming each; with none it shows nothing.
 */
export function HandOverAction({
  board,
  card,
  choices,
}: {
  board: BoardView;
  card: { id: InstanceId; name: CardName };
  choices: readonly InvestigatorId[];
}) {
  const { t } = useTranslation();
  const { actions, busy } = usePlay();
  const ways = choices.map((investigator): ActionWay => ({
    key: investigator,
    name: t('handOver.to', { name: board.investigator(investigator).name }),
    onPick: () => void actions.perform(changeDrawer(card.id, investigator)),
  }));
  const [only] = ways;
  if (only === undefined) return null;
  return (
    <SplitAction
      icon="swap"
      caption={t('handOver.caption')}
      waysName={t('handOver.ways', { card: card.name })}
      {...(ways.length === 1 ? { primary: only } : {})}
      ways={ways.length === 1 ? [] : ways}
      disabled={busy}
    />
  );
}
