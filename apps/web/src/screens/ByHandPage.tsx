import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { matchingFirst } from '@arkham/util';
import type { BoardView, DecisionView, InvestigatorView, RevelationTest } from '@arkham/engine';
import { cardLines } from '../catalog/cardText';
import { SkillTestDialog } from '../investigators/SkillTestDialog';
import { useCardTexts } from '../catalog/cardTexts';
import { ActionButton, ActionGroup } from './ActionRow';
import { cardDestinations } from './cardDestinations';
import { MoveToAction, useDestinationName, useMoveTo } from './MoveToAction';
import { RemindAction, type HolderChoice } from './RemindAction';
import { TaskRows } from './TaskRows';
import { usePlay } from './PlayContext';

/**
 * The page of a drawn card the game runs no rules of (MH.8b2, the engine's `byHand` decision): a
 * line saying the app doesn't run it, then the card's text from the catalog as the job it leaves to
 * the players, a row to tick off in the look of every job at the table (`TaskRows`, MF.4; without
 * a text in the catalog, a row saying to do it at the table), the
 * investigator who drew it named in the kicker above, and the by-hand steps the engine accepts
 * while it waits, in the Adjust group: first the skill tests its revelation asks for, each one tap
 * into the drawer's skill test calculator (`UsualTests`), then a treachery's usual moves, each one
 * tap (`UsualMoves`), then Move to… (every place, these too; a tap discards it) and Remind, which asks
 * where the reminder goes, since the card itself leaves play once done (`byHandHolders`). Done,
 * the brass primary, answers the decision: the game places a card still where it was drawn
 * (discarded) and goes on. Undo takes back the last step, as on every decision page.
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
      <TaskRows
        label={t('tableTasks.title')}
        tasks={[
          text === undefined
            ? { kind: 'effect', text: t('tableTasks.cardText'), from: t('tableTasks.cardTextNote') }
            : { kind: 'effect', text: cardLines(text), from: t('tableTasks.doIt') },
        ]}
      />
      <footer>
        {card && (
          <ActionGroup title={t('cardActions.adjust')}>
            {drawer && <UsualTests board={board} card={card} drawer={drawer} />}
            <UsualMoves board={board} card={card} drawer={drawer} />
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
 * The places a drawn treachery usually goes, one tap each instead of a pick in Move to…'s menu:
 * the drawer's threat area and onto a location, which starts the map pick and so lowers the
 * dialog (`GameScreen`). The card says which (`CardFaceView.usualPlaces`, read from its printed
 * text when it was entered): a place it marks `false` is left out, one it leaves unmarked is
 * offered, and one it marks `true` comes first.
 */
function UsualMoves({
  board,
  card,
  drawer,
}: {
  board: BoardView;
  card: NonNullable<DecisionView['card']>;
  drawer: InvestigatorView | undefined;
}) {
  const { t } = useTranslation();
  const { busy } = usePlay();
  const nameOf = useDestinationName(board, card);
  const moveTo = useMoveTo(card);
  const marked = (to: 'threatArea' | 'location') => card.usualPlaces?.[to];
  const usual = cardDestinations(board, card).filter(
    (destination) =>
      (destination.to === 'location' ||
        (destination.to === 'threatArea' && destination.investigator === drawer?.id)) &&
      marked(destination.to) !== false,
  );
  return matchingFirst(usual, ({ to }) => to === 'location' && marked(to) === true).map(
    (destination) => (
      <ActionButton
        key={destination.to}
        icon={destination.to === 'location' ? 'attach' : 'threatArea'}
        caption={t(
          destination.to === 'location' ? 'moveTo.locationCaption' : 'moveTo.threatAreaCaption',
        )}
        name={nameOf(destination)}
        disabled={busy}
        onClick={() => moveTo(destination)}
      />
    ),
  );
}

/**
 * The skill tests the drawn card's revelation asks for, one tap each into the drawer's skill test
 * calculator at its skill and printed difficulty (`SkillTestDialog`), where the players draw the
 * token; the outcome is theirs to do, as the rest of the card. The card says which
 * (`CardFaceView.revelationTests`, read from its printed text when it was entered): none for a card
 * that tests nothing, and a willpower test the players set to the card's for one nobody read.
 */
function UsualTests({
  board,
  card,
  drawer,
}: {
  board: BoardView;
  card: NonNullable<DecisionView['card']>;
  drawer: InvestigatorView;
}) {
  const { t } = useTranslation();
  const { busy } = usePlay();
  const [testing, setTesting] = useState<RevelationTest>();
  const tests = card.revelationTests ?? [UNREAD_CARD_TEST];
  return (
    <>
      {tests.map((test) => {
        const difficulty = test.difficulty ?? 'X';
        return (
          <ActionButton
            key={`${test.skill}:${difficulty}`}
            icon={test.skill}
            caption={t('skillTest.usualCaption', { difficulty })}
            name={t('skillTest.usualName', { skill: t(`skill.${test.skill}`), difficulty })}
            disabled={busy}
            opensDialog
            onClick={() => setTesting(test)}
          />
        );
      })}
      {testing && (
        <SkillTestDialog
          board={board}
          investigator={drawer}
          skill={testing.skill}
          {...(testing.difficulty === undefined ? {} : { startDifficulty: testing.difficulty })}
          onClose={() => setTesting(undefined)}
        />
      )}
    </>
  );
}

/** The test offered for a card nobody read (`CardStats.revelationTests` absent): the most common one. */
const UNREAD_CARD_TEST: RevelationTest = { skill: 'willpower' };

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
  const ordered = matchingFirst(board.investigatorsInPlay, ({ id }) => id === drawer?.id);
  return [
    ...(location === undefined
      ? []
      : [{ key: location, holder: { card: location }, label: board.cardFace(location).name }]),
    { key: 'table', holder: 'table', label: t('reminders.onTable') },
    ...ordered.map(({ id, name }) => ({ key: id, holder: { investigator: id }, label: name })),
  ];
}
