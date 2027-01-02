import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import {
  cannotGainResources,
  type BoardView,
  type EncounterCardView,
  type InstanceId,
  type InvestigatorId,
  type Reliance,
} from '@arkham/engine';
import type { GameLogSource } from '../state/app_state';
import type { SkippedEffect } from '../state/gameSession';
import { type AutomaticChanges } from '../log/gameLog';
import { LineText } from '../log/LineText';
import { DrawnCardPage } from '../encounter/DrawnCardPage';
import type { DrawnCard } from '../encounter/drawnCards';
import { sideInPlay } from '../map/LocationCard';
import { NewLocationPage } from '../map/NewLocationPage';
import type { NewLocation } from '../map/newLocations';
import { CardDialog } from './CardDialog';
import { FreeBoardBox } from './FreeBoardBox';
import { ModalDialog } from './ModalDialog';
import { TaskRows } from './TaskRows';
import { TableTaskGroups, tableTasksKicker } from './TableTaskGroups';
import {
  PIP_OF,
  readsBeforeQuestion,
  stepPagesOf,
  upkeepsOf,
  type StepPage,
} from './step_page_list';
import { useToldStep } from './told_step';
import { FoundPage } from './FoundPage';
import { PinnedNotes } from './PinnedNotes';
import './step_pages.css';

/**
 * The one dialog that tells the players what a step did (MO.1): every notice of the step is a page
 * of it, in the guide's paper frame of the "At the table" dialog, so nothing the app did hides
 * under another dialog or closes by itself. A row of pips over the kicker shows the page among the
 * step's pages ("2 of 3"); Continue turns to the next one and Done on the last closes the dialog.
 * Undo on every page takes back the whole step, as one undo group is one step.
 *
 * The pages are what the game did by itself (`automaticChanges`, ticked rows "Done by the app",
 * worked out from the log, so only a step played while the screen is open shows them), the jobs
 * at the table, a page per location that entered play or was revealed (MO.7: its card beside the
 * page with what it prints, as the map has no room to read it) and a page per encounter card drawn (MO.2: the card beside the page, dealt in as
 * a revelation's, the investigator it was drawn for in the kicker; the last step's notices, `OpenGame.notices`,
 * which the store keeps across a reload until Done dismisses them). It waits while a decision is
 * open, as the players answer the game's questions first, and then tells what the step did and
 * what answering it did, together.
 */
export function StepPages({
  board,
  log,
  reliance,
  drawn: drawnNow,
  skipped: skippedNow,
  locations: locationsNow,
  onPutIntoPlay,
  moved,
  onDismissDrawn,
  onDismissTasks,
  onDismissLocations,
  onUndo,
  canUndo = true,
  busy = false,
  held = false,
  toldElsewhere = false,
  picking = false,
  closesAfter,
  freeBoard,
  pinned = false,
  onAnswer,
  before,
  locationsBefore = [],
  tasksBefore = [],
  onReadBefore,
}: {
  board: BoardView;
  /** The game's log, whose last steps tell the changes; none for a game without one. */
  log: GameLogSource | undefined;
  /** How much the players rely on the helpers, which decides the changes told (`showsNotice`). */
  reliance: Reliance;
  drawn: readonly DrawnCard[];
  skipped: readonly SkippedEffect[];
  /** The locations the step put into play or revealed (`newLocations`), a page each. */
  locations: readonly NewLocation[];
  onPutIntoPlay: (card: EncounterCardView) => void;
  /**
   * The move a pawn's drag just played, which spent an action (`MapBoard.onDragMove`): what it
   * cost (`text`), a way to make it free instead, as a card grants (`onMakeFree`), and to forget it
   * once the page is read (`onDone`). The step's first page then tells the move with what it set
   * off (MO.4c); pinned, the move is a note at the location it went to (`to`), Undo and Make free
   * on it (MT.5b).
   */
  moved?: {
    readonly text: string;
    readonly to: InstanceId;
    readonly onMakeFree: () => void;
    readonly onDone: () => void;
  };
  /** Clears the drawn cards' notice in the store, so a reload doesn't show them again. */
  onDismissDrawn: () => void;
  /** Clears the jobs' notice in the store, so a reload doesn't ask again. */
  onDismissTasks: () => void;
  /** Clears the locations' notice in the store, so a reload doesn't show them again. */
  onDismissLocations: () => void;
  /** Takes back the last step, the one the pages tell. */
  onUndo: () => void;
  /** Whether there is a step to take back: the scenario start, never taken back, offers no Undo. */
  canUndo?: boolean;
  /** Whether a step is still being played, so Undo waits, as every Undo does. */
  busy?: boolean;
  /**
   * Whether a decision waits: the pages wait for its answer, then tell the step that raised it
   * together with the steps that answered it.
   */
  held?: boolean;
  /**
   * Whether the open decision's page tells the step's changes itself (an advancing card's back,
   * `ReverseSidePage`, or the pages of what came before the question, `before` and
   * `locationsBefore`): the pages drop them once it is answered, so no change is told twice.
   */
  toldElsewhere?: boolean;
  /**
   * Whether the players pick a place on the map (Put into play on a drawn card): the dialog steps
   * aside, since a modal page would keep the map out of reach. A pick called off brings it back on
   * the same page; a pick made is a step of its own, which tells its own pages.
   */
  picking?: boolean;
  /**
   * Seconds after which pages that only tell what the game did close by themselves, as if Done
   * (`Settings.pagesClose`); none waits for Done. Jobs, locations and cards drawn always wait.
   */
  closesAfter?: number;
  /**
   * Whether the small pages, a pawn's move and what the game did, leave the board free to play on
   * (`Settings.smallPages`), and the box at their foot that changes that (MO.8). Jobs, locations,
   * cards drawn and the upkeep always come over the board, as they ask the players to act.
   */
  freeBoard?: ComponentProps<typeof FreeBoardBox>;
  /**
   * Whether a step that only changed things the screen shows tells them as notes pinned where they
   * happened, closing by themselves (MT.1, `PinnedNotes`, `Settings.changesShown`), rather than on
   * its page; the page still opens from a note, and tells a step with a change the screen can't
   * point at.
   */
  pinned?: boolean;
  /**
   * The open question the pages answer as they close: the upkeep draw's (`isUpkeepDraw`). Its
   * page lists every active investigator's upkeep with a box for their resource, and Done says
   * they drew and gives the resource to those ticked (`gaining`), as a card can skip one.
   */
  onAnswer?: (gaining: readonly InvestigatorId[]) => void;
  /**
   * What the step did before the open question about a drawn card (the mythos phase's doom), told
   * ahead of the question though the pages wait for it: as notes pinned where it happened when
   * `pinned` and it is all there is to read before the question (MT.4), else on a page of its own.
   * Their closing, or Done, says it was read (`onReadBefore`), and the question's dialog follows.
   */
  before?: AutomaticChanges;
  /**
   * The locations the step that asks the open question put into play or revealed (the Attic
   * entered, before its horror), a page each ahead of the question, as the players read a new
   * location before they answer what it asks; after `before`, and Done on the last says all was
   * read (`onReadBefore`).
   */
  locationsBefore?: readonly NewLocation[];
  /**
   * The jobs at the table the step that asks the open question left before it (a cost paid by
   * hand before the action's test), a page ahead of the question, after `before`: the players do
   * them first, and Done on the last page dismisses them, so the answer doesn't ask them again.
   */
  tasksBefore?: readonly SkippedEffect[];
  onReadBefore?: () => void;
}) {
  const { t } = useTranslation();
  const [toldStep, clearTold, told] = useToldStep(
    log,
    reliance,
    { skipped: skippedNow, drawn: drawnNow, locations: locationsNow },
    held,
    toldElsewhere,
  );
  // Once Done answered the upkeep draw's question, its page stays closed while the answer is
  // played.
  const [answeredAt, setAnsweredAt] = useState<number>();
  const asksUpkeep = onAnswer !== undefined && answeredAt !== told;
  const { skipped } = toldStep;
  const upkeeps = upkeepsOf(board, skipped);
  const [gaining, setGaining] = useState<{
    readonly told: number;
    readonly ids: ReadonlySet<InvestigatorId>;
  }>({ told, ids: new Set() });
  const ticked = gaining.told === told ? gaining.ids : new Set<InvestigatorId>();
  const resources = {
    gaining: ticked,
    onTick: (investigator: InvestigatorId, tick: boolean) => {
      const ids = new Set(ticked);
      if (tick) ids.add(investigator);
      else ids.delete(investigator);
      setGaining({ told, ids });
    },
  };
  const withoutResource = upkeeps.filter(
    ({ investigatorId }) =>
      !ticked.has(investigatorId) && !cannotGainResources(board.investigator(investigatorId)),
  );
  // Done with a resource left unticked warns once, as forgetting it is likelier than a card
  // skipping it; a second Done goes on without it.
  const [warned, setWarned] = useState<number>();
  const readsBefore = readsBeforeQuestion(before, locationsBefore, tasksBefore);
  const pages = stepPagesOf(board, toldStep, {
    ...(before && { before }),
    locationsBefore,
    tasksBefore,
    ...(asksUpkeep && { upkeeps }),
    ...(moved && { moved: moved.text }),
    held,
  });
  const [turned, setTurned] = useState<{ readonly told: number; readonly page: number }>({
    told,
    page: 0,
  });
  // A new step told starts on its first page.
  const index = Math.min(turned.told === told ? turned.page : 0, pages.length - 1);
  const page = pages[index];
  const shown = page !== undefined && !picking && (!held || readsBefore);
  const warning =
    asksUpkeep && page?.kind === 'upkeep' && warned === told && withoutResource.length > 0;
  // The step told on its page after all: a note opened it, or a change had no place to pin.
  const [pagedAt, setPagedAt] = useState<number>();
  // What the step did before an open question pins too when that is all it tells (MT.4, the
  // mythos doom before a drawn card): its notes play first and the question opens once they close,
  // as the players read what happened before they answer what it asks.
  const pins =
    pinned &&
    (!held || readsBefore) &&
    pagedAt !== told &&
    pages.length === 1 &&
    (page?.kind === 'changes' || page?.kind === 'move');
  const closing =
    shown && !pins && closesAfter !== undefined && pages.every(({ kind }) => kind === 'changes');
  const done = () => {
    if (readsBefore) {
      // Read before the question, the locations and jobs are dismissed in the store, so neither the answer
      // nor a reload tells them again (MO.3d).
      if (locationsBefore.length > 0) onDismissLocations();
      if (tasksBefore.length > 0) onDismissTasks();
      onReadBefore?.();
      return;
    }
    clearTold();
    moved?.onDone();
    if (drawnNow.length > 0) onDismissDrawn();
    if (locationsNow.length > 0) onDismissLocations();
    // The upkeep's jobs go before its answer, as the store keeps the asking step's notices through
    // the answer (MO.3d); the page itself is built from the investigators and stays answered.
    if (skippedNow.length > 0) onDismissTasks();
    setTurned({ told, page: 0 });
    if (!asksUpkeep) return;
    setAnsweredAt(told);
    onAnswer(
      upkeeps.flatMap(({ investigatorId }) => (ticked.has(investigatorId) ? [investigatorId] : [])),
    );
  };
  const closeNow = useRef(done);
  useEffect(() => {
    closeNow.current = done;
  });
  useEffect(() => {
    if (!closing) return;
    const timer = setTimeout(() => closeNow.current(), closesAfter * 1000);
    return () => clearTimeout(timer);
  }, [closing, closesAfter, told]);
  // The questions come first: the players read what happened once the game stops asking.
  if (!shown) return null;
  if (pins && (page.kind === 'changes' || page.kind === 'move')) {
    return (
      <PinnedNotes
        // A new step starts its notes afresh: their places, their hold and their full time.
        key={told}
        lines={page.changes?.lines ?? []}
        {...(page.kind === 'move' &&
          moved && {
            move: {
              text: moved.text,
              to: moved.to,
              actions: [
                ...(canUndo ? [{ label: t('header.undo'), onClick: onUndo, disabled: busy }] : []),
                { label: t('moveNotice.makeFree'), onClick: moved.onMakeFree, disabled: busy },
              ],
            },
          })}
        kicker={phaseOf(board, t)}
        onClosed={done}
        onOpen={() => setPagedAt(told)}
        onUnpinnable={() => setPagedAt(told)}
        mapOf={(card) => board.mapOfCard(card)}
      />
    );
  }

  const last = index === pages.length - 1;
  const small = page.kind === 'changes' || page.kind === 'move';
  const next = () => {
    if (asksUpkeep && page.kind === 'upkeep' && withoutResource.length > 0 && warned !== told) {
      setWarned(told);
      return;
    }
    if (last) done();
    else setTurned({ told, page: index + 1 });
  };
  const pips = pages.length > 1 && (
    <ol
      data-part="pips"
      aria-label={t('stepPages.position', { page: index + 1, of: pages.length })}
    >
      {pages.map(({ kind }, at) => (
        <li
          key={at}
          data-pip={PIP_OF[kind]}
          {...(at === index && { 'aria-current': 'step' })}
          {...(at < index && { 'data-seen': true })}
        />
      ))}
    </ol>
  );
  const form = (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        next();
      }}
    >
      {page.kind !== 'drawn' && page.kind !== 'location' && page.kind !== 'found' && (
        <PageBody page={page} board={board} {...(asksUpkeep && { resources })} />
      )}
      {warning && (
        <p role="alert" data-part="warning">
          {t('stepPages.noResource', {
            names: withoutResource.map(({ investigator }) => investigator).join(', '),
            count: withoutResource.length,
          })}
        </p>
      )}
      <footer>
        {small && freeBoard && <FreeBoardBox {...freeBoard} />}
        {canUndo && (
          <button type="button" disabled={busy} onClick={onUndo}>
            {t('header.undo')}
          </button>
        )}
        {page.kind === 'move' && moved && (
          <button type="button" disabled={busy} onClick={moved.onMakeFree}>
            {t('moveNotice.makeFree')}
          </button>
        )}
        <button type="submit">{t(last ? 'stepPages.done' : 'stepPages.continue')}</button>
      </footer>
    </form>
  );

  if (page.kind === 'drawn') {
    const { card, drawnFor } = page.drawn;
    const phase = phaseOf(board, t);
    return (
      <CardDialog
        // A new dialog for each card, so each deals in as it is turned to.
        key={`${told}-${index}`}
        name="step"
        card={board.cardFace(card.id)}
        justDrawn
        above={pips}
        kicker={
          drawnFor === undefined
            ? phase
            : t('stepPages.drawnFor', { phase, name: board.investigator(drawnFor).name })
        }
        title={card.name}
        onCancel={(event) => {
          event.preventDefault();
          next();
        }}
      >
        <DrawnCardPage board={board} drawn={page.drawn} onPutIntoPlay={onPutIntoPlay} />
        {form}
      </CardDialog>
    );
  }

  if (page.kind === 'found') {
    return (
      <FoundPage
        board={board}
        found={page.found}
        onPutIntoPlay={onPutIntoPlay}
        onUndo={onUndo}
        canUndo={canUndo}
        busy={busy}
      />
    );
  }

  if (page.kind === 'location') {
    const { id, came } = page.location;
    const location = board.location(id);
    return (
      <CardDialog
        key={`${told}-${index}`}
        name="step"
        card={board.cardFace(id)}
        side={sideInPlay(location)}
        justDrawn
        above={pips}
        kicker={t(`stepPages.location.${came}`, { phase: phaseOf(board, t) })}
        title={location.name}
        onCancel={(event) => {
          event.preventDefault();
          next();
        }}
      >
        <NewLocationPage board={board} location={location} />
        {form}
      </CardDialog>
    );
  }

  // The upkeep's title names the phase, so its kicker names only the round.
  const kicker =
    page.kind === 'tasks'
      ? t(tableTasksKicker(page.effects))
      : page.kind === 'upkeep'
        ? t('header.round', { round: board.round })
        : phaseOf(board, t);
  // The enemy phase's moves are one moment of their own, so a page of only those says so.
  const huntersMoved =
    page.kind === 'changes' && page.changes.lines.every(({ step }) => step === 'huntersMove');
  const title = {
    changes: t(huntersMoved ? 'stepPages.enemiesMove' : 'changes.label'),
    tasks: t('tableTasks.title'),
    upkeep: t('tableTasks.upkeep'),
    move: t('moveNotice.label'),
  }[page.kind];
  return (
    <ModalDialog
      // A new dialog for each step told, so it opens afresh on the first page.
      key={told}
      aria-labelledby="step-page-title"
      data-dialog="step"
      data-page={page.kind}
      modal={!(small && freeBoard?.free)}
      {...(closing && { 'data-closes-after': closesAfter })}
      onCancel={next}
    >
      {pips}
      <hgroup>
        <p>{kicker}</p>
        <h2 id="step-page-title">{title}</h2>
      </hgroup>
      {form}
    </ModalDialog>
  );
}

/** What a page without a card says: its rows of what the app did, or its jobs at the table. */
function PageBody({
  page,
  board,
  resources,
}: {
  page: Exclude<StepPage, { kind: 'drawn' | 'location' | 'found' }>;
  board: BoardView;
  /** The upkeep's resources the page gives as it closes (`TableTaskGroups`' `resources`). */
  resources?: ComponentProps<typeof TableTaskGroups>['resources'];
}): ReactNode {
  const { t } = useTranslation();
  const doneByTheApp = (changes: AutomaticChanges, label = t('stepPages.doneByTheApp')) => (
    <TaskRows
      label={label}
      tasks={changes.lines.map((line) => ({
        kind: 'effect',
        text: <LineText line={line} />,
        done: true,
      }))}
    />
  );
  const correct = <p data-part="correct">{t('changes.correct')}</p>;
  switch (page.kind) {
    case 'move':
      return (
        <>
          <TaskRows
            label={t('stepPages.doneByTheApp')}
            tasks={[
              { kind: 'effect', text: page.text, done: true },
              ...(page.changes?.lines ?? []).map((line) => ({
                kind: 'effect' as const,
                text: <LineText line={line} />,
                done: true as const,
              })),
            ]}
          />
          {correct}
        </>
      );
    case 'changes':
      return (
        <>
          {doneByTheApp(page.changes)}
          {correct}
        </>
      );
    case 'tasks':
      return <TableTaskGroups board={board} effects={page.effects} />;
    case 'upkeep': {
      // Each investigator draws, then gains the resource (Rules Reference 4.4), which can matter
      // for timing, so the resources follow the draw; what came before it (readying, 4.3) leads.
      const lines = page.changes?.lines ?? [];
      const step = page.changes?.step ?? '';
      const before = { step, lines: lines.filter((line) => line.step !== 'drawAndGain') };
      const after = { step, lines: lines.filter((line) => line.step === 'drawAndGain') };
      return (
        <>
          {before.lines.length > 0 && doneByTheApp(before)}
          <TableTaskGroups board={board} effects={page.effects} {...(resources && { resources })} />
          {after.lines.length > 0 && doneByTheApp(after, t('stepPages.afterTheDraw'))}
          {page.changes && correct}
        </>
      );
    }
  }
}

/** The round and phase the step ended in, as the pages' kicker: "Round 2, Mythos". */
export function phaseOf(board: BoardView, t: TFunction): string {
  return board.phase === 'setup'
    ? t('games.phases.setup')
    : t('games.roundPhase', { round: board.round, phase: t(`games.phases.${board.phase}`) });
}
