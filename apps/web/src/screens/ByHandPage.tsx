import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import type { BoardView, DecisionView, InvestigatorView } from '@arkham/engine';
import { cardParagraphs } from '../catalog/cardText';
import { useCardTexts } from '../catalog/cardTexts';
import { ActionGroup } from './ActionRow';
import { MoveToAction } from './MoveToAction';
import { RemindAction, type HolderChoice } from './RemindAction';
import { usePlay } from './PlayContext';

/**
 * The page of a drawn card the game runs no rules of (MH.8b2, the engine's `byHand` decision): a
 * line saying the players do it by hand, the card's text from the catalog, and the by-hand steps
 * the engine accepts while it waits, in the Adjust group: Move to… (attach it, put it in a threat
 * area, shuffle it back; a tap discards it) and Remind, which asks where the reminder goes, since
 * the card itself leaves play once done (`byHandHolders`). Done, the brass primary, answers the
 * decision: the game places a card still where it was drawn (discarded) and goes on. Undo takes
 * back the last step, as on every decision page.
 */
export function ByHandPage({ board, decision }: { board: BoardView; decision: DecisionView }) {
  const { t } = useTranslation();
  const { actions, busy } = usePlay();
  const { card } = decision;
  const text = useCardTexts(card?.code)?.text;
  const drawer = decision.for === undefined ? undefined : board.investigator(decision.for);
  const [done] = decision.options;
  return (
    <>
      <p>{t('decision.byHandHint')}</p>
      {text !== undefined && (
        <section aria-label={t('decision.cardText')}>{cardParagraphs(text)}</section>
      )}
      <footer>
        {card && (
          <ActionGroup title={t('cardActions.adjust')}>
            <MoveToAction board={board} card={card} />
            <RemindAction board={board} card={card} holders={byHandHolders(t, board, drawer)} />
          </ActionGroup>
        )}
      </footer>
      <footer>
        <button type="button" disabled={busy} onClick={() => void actions.undo()}>
          {t('header.undo')}
        </button>
        <button
          type="button"
          data-primary
          disabled={busy || done === undefined}
          onClick={() => done !== undefined && void actions.answer(done)}
        >
          {t('decision.doneByHand')}
        </button>
      </footer>
    </>
  );
}

/**
 * Where a reminder of a card done by hand can go: the drawer's location first, as most lasting
 * effects of an encounter card sit there ("Attached location gets +2 shroud"), then the table and
 * each investigator in play, the drawer first among them.
 */
function byHandHolders(
  t: TFunction,
  board: BoardView,
  drawer: InvestigatorView | undefined,
): HolderChoice[] {
  const location = drawer === undefined ? undefined : board.locationOf(drawer.id);
  const investigators = board.investigatorsInPlay;
  const ordered = drawer
    ? [drawer, ...investigators.filter(({ id }) => id !== drawer.id)]
    : investigators;
  return [
    ...(location === undefined
      ? []
      : [{ key: location, holder: { card: location }, label: board.cardFace(location).name }]),
    { key: 'table', holder: 'table', label: t('reminders.onTable') },
    ...ordered.map(({ id, name }) => ({ key: id, holder: { investigator: id }, label: name })),
  ];
}
