import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { matchingFirst } from '@arkham/util';
import {
  woundsByHand,
  placeTokens,
  type BoardView,
  type DecisionView,
  type InvestigatorView,
  type RevelationDoom,
  type RevelationTest,
  type RevelationWounds,
} from '@arkham/engine';
import { cardLines } from '../catalog/cardText';
import { PlaceWoundsDialog, placesWounds } from '../investigators/PlaceWoundsDialog';
import { SkillTestDialog } from '../investigators/SkillTestDialog';
import { useCardTexts } from '../catalog/cardTexts';
import { ActionButton, ActionGroup, type ActionIcon } from './ActionRow';
import { cardDestinations, type CardDestination } from './cardDestinations';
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
 * into the drawer's skill test calculator (`UsualTests`), the damage and horror it deals, each one
 * tap onto the drawer (`UsualWounds`), the doom it places on the agenda or the drawer's location,
 * each one tap (`UsualDoom`), then a treachery's usual moves, each one tap (`UsualMoves`), then
 * Move to… (every place, these too; a tap discards it) and Remind, which asks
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
            {drawer && <UsualWounds board={board} card={card} drawer={drawer} />}
            <UsualDoom board={board} card={card} drawer={drawer} />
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
 * offered, and a location it marks `true` comes first. The rarer places (next to the agenda deck,
 * the victory display, set aside) are offered only where it marks them.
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
  const marked = card.usualPlaces ?? {};
  const usual = cardDestinations(board, card).filter(
    (destination): destination is UsualDestination => {
      switch (destination.to) {
        case 'location':
          return marked.location !== false;
        case 'threatArea':
          return destination.investigator === drawer?.id && marked.threatArea !== false;
        case 'nextToDeck':
          return destination.deck === 'agenda' && marked.nextToAgenda === true;
        case 'victoryDisplay':
          return marked.victoryDisplay === true;
        case 'setAside':
          return marked.setAside === true;
        default:
          return false;
      }
    },
  );
  return matchingFirst(usual, ({ to }) => to === 'location' && marked.location === true).map(
    (destination) => {
      const { icon, caption } = USUAL_MOVE_LOOKS[destination.to];
      return (
        <ActionButton
          key={destination.to}
          icon={icon}
          caption={t(caption)}
          name={nameOf(destination)}
          disabled={busy}
          onClick={() => moveTo(destination)}
        />
      );
    },
  );
}

/** The places `UsualMoves` offers. */
type UsualMove = 'location' | 'threatArea' | 'nextToDeck' | 'victoryDisplay' | 'setAside';

/** A destination of Move to… that `UsualMoves` offers. */
type UsualDestination = Extract<CardDestination, { to: UsualMove }>;

/** Each usual move's icon and short caption; its full name comes from Move to… (`useDestinationName`). */
const USUAL_MOVE_LOOKS: Record<UsualMove, { icon: ActionIcon; caption: `moveTo.${string}` }> = {
  location: { icon: 'attach', caption: 'moveTo.locationCaption' },
  threatArea: { icon: 'threatArea', caption: 'moveTo.threatAreaCaption' },
  nextToDeck: { icon: 'move', caption: 'moveTo.nextToAgendaCaption' },
  victoryDisplay: { icon: 'move', caption: 'moveTo.victoryDisplayCaption' },
  setAside: { icon: 'move', caption: 'moveTo.setAsideCaption' },
};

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
 * The damage and horror the drawn card's revelation deals, one tap each onto the drawer
 * (`TakeDamageAndHorror`), so a failed test's "take 2 horror" or a choice's "take 1 damage and 1
 * horror" is one tap; a "for each point you fail by" amount is tapped once per point. The card
 * says which (`CardFaceView.revelationWounds`, read from its printed text when it was entered):
 * none for a card that deals none, and 1 damage and 1 horror apart for one nobody read. A drawer
 * with allies first splits wounds that aren't direct between them (`PlaceWoundsDialog`, as for an
 * attack); otherwise they go on the drawer at once.
 */
function UsualWounds({
  board,
  card,
  drawer,
}: {
  board: BoardView;
  card: NonNullable<DecisionView['card']>;
  drawer: InvestigatorView;
}) {
  const { t } = useTranslation();
  const { actions, busy } = usePlay();
  const [placing, setPlacing] = useState<RevelationWounds>();
  const take = (wounds: RevelationWounds) =>
    !wounds.direct && placesWounds(board, drawer.id, wounds.damage, wounds.horror)
      ? setPlacing(wounds)
      : void actions.perform(woundsByHand(drawer.id, wounds));
  return (
    <>
      {(card.revelationWounds ?? UNREAD_CARD_WOUNDS).map((wounds) => {
        const { damage, horror, direct } = wounds;
        return (
          <ActionButton
            key={`${damage}:${horror}:${direct ?? ''}`}
            icon={damage > 0 ? 'damage' : 'horror'}
            caption={
              damage > 0 && horror > 0
                ? t('decision.woundsBothCaption', { damage, horror })
                : damage > 0
                  ? t('decision.woundsDamage', { count: damage })
                  : t('decision.woundsHorror', { count: horror })
            }
            name={t('decision.woundsName', {
              investigator: drawer.name,
              wounds: woundsText(t, wounds),
            })}
            disabled={busy}
            onClick={() => take(wounds)}
          />
        );
      })}
      {placing && (
        <PlaceWoundsDialog
          board={board}
          investigator={drawer.id}
          damage={placing.damage}
          horror={placing.horror}
          card={card.id}
          onPlaced={({ damage, horror, assets }) => {
            setPlacing(undefined);
            void actions.perform(woundsByHand(drawer.id, { damage, horror }, assets));
          }}
          onClose={() => setPlacing(undefined)}
        />
      )}
    </>
  );
}

/** The wounds offered for a card nobody read (`CardStats.revelationWounds` absent): 1 of each, apart. */
const UNREAD_CARD_WOUNDS: readonly RevelationWounds[] = [
  { damage: 1, horror: 0 },
  { damage: 0, horror: 1 },
];

/**
 * The doom the drawn card's revelation places, one tap each: on the first agenda deck's current
 * agenda, or on the drawer's location (`placeTokens`, as a card effect places it). The card says
 * which (`CardFaceView.revelationDoom`, read from its printed text when it was entered): none for
 * a card that places none there or nobody read (MF.23 drops the other pills' guesses too). It
 * doesn't check the agenda's threshold: a card that says its doom can advance the agenda leaves
 * that to the players' Advance. A place the board lacks (no agenda, a drawer at no location)
 * offers nothing.
 */
function UsualDoom({
  board,
  card,
  drawer,
}: {
  board: BoardView;
  card: NonNullable<DecisionView['card']>;
  drawer: InvestigatorView | undefined;
}) {
  const { t } = useTranslation();
  const { actions, busy } = usePlay();
  const targetOf = (on: RevelationDoom['on']) => {
    if (on === 'agenda') return board.agenda && { id: board.agenda.id, name: board.agenda.name };
    const location = drawer && board.locationOf(drawer.id);
    return location && { id: location, name: board.cardFace(location).name };
  };
  return (card.revelationDoom ?? []).flatMap(({ doom, on }) => {
    const target = targetOf(on);
    if (!target) return [];
    return [
      <ActionButton
        key={`${doom}:${on}`}
        icon="doom"
        caption={t('decision.doomCaption', { count: doom })}
        name={t('decision.doomName', { count: doom, target: target.name })}
        disabled={busy}
        onClick={() => void actions.perform(placeTokens(target.id, 'doom', doom))}
      />,
    ];
  });
}

/** "1 damage", "2 direct horror", "1 damage and 1 horror": the wounds as the card words them. */
function woundsText(t: TFunction, { damage, horror, direct }: RevelationWounds): string {
  const damageText = t(direct ? 'decision.woundsDirectDamage' : 'decision.woundsDamage', {
    count: damage,
  });
  const horrorText = t(direct ? 'decision.woundsDirectHorror' : 'decision.woundsHorror', {
    count: horror,
  });
  if (damage > 0 && horror > 0)
    return t('decision.woundsBoth', { damage: damageText, horror: horrorText });
  return damage > 0 ? damageText : horrorText;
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
  const ordered = matchingFirst(board.investigatorsInPlay, ({ id }) => id === drawer?.id);
  return [
    ...(location === undefined
      ? []
      : [{ key: location, holder: { card: location }, label: board.cardFace(location).name }]),
    { key: 'table', holder: 'table', label: t('reminders.onTable') },
    ...ordered.map(({ id, name }) => ({ key: id, holder: { investigator: id }, label: name })),
  ];
}
