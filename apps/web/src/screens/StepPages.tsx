import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import type { BoardView, EncounterCardView, Reliance } from '@arkham/engine';
import type { GameLogSource } from '../state/appStore';
import type { SkippedEffect } from '../state/gameSession';
import { automaticChanges, type AutomaticChanges } from '../log/gameLog';
import { LineText } from '../log/LineText';
import { DrawnCardPage } from '../encounter/DrawnCardPage';
import type { DrawnCard } from '../encounter/drawnCards';
import { CardDialog } from './CardDialog';
import { ModalDialog } from './ModalDialog';
import { TaskRows } from './TaskRows';
import { TableTaskGroups, tableTasksKicker } from './TableTaskGroups';
import './step_pages.css';

/**
 * One page of the step's dialog: what the game did by itself, what the players do at the table
 * with their own cards, then a page per encounter card it drew, last since putting one into play
 * plays a step of its own (see `StepPages`).
 */
type StepPage =
  | { readonly kind: 'changes'; readonly changes: AutomaticChanges }
  | { readonly kind: 'drawn'; readonly drawn: DrawnCard }
  | { readonly kind: 'tasks'; readonly effects: readonly SkippedEffect[] }
  | {
      readonly kind: 'upkeep';
      readonly changes?: AutomaticChanges;
      readonly effects: readonly SkippedEffect[];
    };

/** How a page shows in the row of pips over the kicker: a card's outline for a card drawn, else a dot. */
const PIP_OF: Readonly<Record<StepPage['kind'], 'card' | 'page'>> = {
  changes: 'page',
  drawn: 'card',
  tasks: 'page',
  upkeep: 'page',
};

/**
 * The one dialog that tells the players what a step did (MO.1): every notice of the step is a page
 * of it, in the guide's paper frame of the "At the table" dialog, so nothing the app did hides
 * under another dialog or closes by itself. A row of pips over the kicker shows the page among the
 * step's pages ("2 of 3"); Continue turns to the next one and Done on the last closes the dialog.
 * Undo on every page takes back the whole step, as one undo group is one step.
 *
 * The pages are what the game did by itself (`automaticChanges`, ticked rows "Done by the app",
 * worked out from the log, so only a step played while the screen is open shows them), the jobs
 * at the table and a page per encounter card drawn (MO.2: the card beside the page, dealt in as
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
  onPutIntoPlay,
  onDismissDrawn,
  onDismissTasks,
  onUndo,
  canUndo = true,
  busy = false,
  held = false,
  toldElsewhere = false,
  picking = false,
  closesAfter,
  onAnswer,
  before,
  onReadBefore,
}: {
  board: BoardView;
  /** The game's log, whose last steps tell the changes; none for a game without one. */
  log: GameLogSource | undefined;
  /** How much the players rely on the helpers, which decides the changes told (`showsNotice`). */
  reliance: Reliance;
  drawn: readonly DrawnCard[];
  skipped: readonly SkippedEffect[];
  onPutIntoPlay: (card: EncounterCardView) => void;
  /** Clears the drawn cards' notice in the store, so a reload doesn't show them again. */
  onDismissDrawn: () => void;
  /** Clears the jobs' notice in the store, so a reload doesn't ask again. */
  onDismissTasks: () => void;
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
   * `ReverseSidePage`, or the page of what came before a drawn card's question, `before`): the
   * pages drop them once it is answered, so no change is told twice.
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
   * (`Settings.pagesClose`); none waits for Done. Jobs and cards drawn always wait.
   */
  closesAfter?: number;
  /**
   * The open question the pages answer as they close: the upkeep draw's (`isUpkeepDraw`), whose
   * answer gives the resources, so the players' Done on the upkeep's jobs says they drew.
   */
  onAnswer?: () => void;
  /**
   * What the step did before the open question about a drawn card (the mythos phase's doom), told
   * on a page of its own ahead of the question though the pages wait for it; Done says it was
   * read (`onReadBefore`), and the question's dialog follows.
   */
  before?: AutomaticChanges;
  onReadBefore?: () => void;
}) {
  const { t } = useTranslation();
  const [{ changes, skipped, drawn }, clearTold, told] = useToldStep(
    log,
    reliance,
    { skipped: skippedNow, drawn: drawnNow },
    held,
    toldElsewhere,
  );
  // The upkeep happens to every investigator at once, so what the app did and what the players
  // do in it are one page (MO.3), not two.
  const onlyUpkeep = skipped.length > 0 && skipped.every(({ kind }) => kind === 'upkeep');
  // Where the resources wait for the draw (`onAnswer`), the upkeep's page asks only for the
  // readying and the draw, and the discard to hand size follows the resources on a page of its
  // own (Rules Reference 4.4, 4.5).
  const upkeepEffects = skipped.map((effect) =>
    effect.kind === 'upkeep' && onAnswer !== undefined
      ? { ...effect, part: 'draw' as const }
      : effect,
  );
  // Known by the step that answers the upkeep's Done, not by its resource lines alone, as players
  // relying on the helpers to do it all see no such line and still discard to hand size.
  const [handSizeAt, setHandSizeAt] = useState<number>();
  const gained =
    board.confirmsUpkeepDraws &&
    skipped.length === 0 &&
    (handSizeAt === told || changes?.lines.some((line) => line.step === 'drawAndGain') === true);
  const handSizes: SkippedEffect[] = board.investigators
    .filter((investigator) => investigator.status === 'active')
    .map((investigator) => ({
      kind: 'upkeep',
      investigatorId: investigator.id,
      investigator: investigator.name,
      draw: 0,
      part: 'handSize',
    }));
  const pages: StepPage[] = before
    ? [{ kind: 'changes', changes: before }]
    : [
        ...(onlyUpkeep
          ? [{ kind: 'upkeep', ...(changes && { changes }), effects: upkeepEffects } as const]
          : []),
        ...(gained
          ? [{ kind: 'upkeep', ...(changes && { changes }), effects: handSizes } as const]
          : []),
        ...(changes && !onlyUpkeep && !gained ? [{ kind: 'changes', changes } as const] : []),
        // The drawn cards last: Put into play on one plays a step of its own, which replaces this
        // step's notices, so a page after it would be lost unread.
        ...(skipped.length > 0 && !onlyUpkeep
          ? [{ kind: 'tasks', effects: skipped } as const]
          : []),
        ...drawn.map((card) => ({ kind: 'drawn', drawn: card }) as const),
      ];
  const [turned, setTurned] = useState<{ readonly told: number; readonly page: number }>({
    told,
    page: 0,
  });
  // A new step told starts on its first page.
  const index = Math.min(turned.told === told ? turned.page : 0, pages.length - 1);
  const page = pages[index];
  const shown = page !== undefined && !picking && (!held || before !== undefined);
  const closing =
    shown && closesAfter !== undefined && pages.every(({ kind }) => kind === 'changes');
  const done = () => {
    if (before !== undefined) {
      onReadBefore?.();
      return;
    }
    clearTold();
    if (drawnNow.length > 0) onDismissDrawn();
    // An answer's step replaces the notices; dismissing the jobs first would drop the upkeep page
    // as the question before the answer lands, and the dialog would ask it again meanwhile.
    if (skippedNow.length > 0 && onAnswer === undefined) onDismissTasks();
    setTurned({ told, page: 0 });
    setHandSizeAt(onAnswer === undefined ? undefined : told + 1);
    onAnswer?.();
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

  const last = index === pages.length - 1;
  const next = () => (last ? done() : setTurned({ told, page: index + 1 }));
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
      {page.kind !== 'drawn' && <PageBody page={page} board={board} />}
      <footer>
        {canUndo && (
          <button type="button" disabled={busy} onClick={onUndo}>
            {t('header.undo')}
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

  // The upkeep's title names the phase, so its kicker names only the round.
  const kicker =
    page.kind === 'tasks'
      ? t(tableTasksKicker(page.effects))
      : page.kind === 'upkeep'
        ? t('header.round', { round: board.round })
        : phaseOf(board, t);
  const title = {
    changes: t('changes.label'),
    tasks: t('tableTasks.title'),
    upkeep: t('tableTasks.upkeep'),
  }[page.kind];
  return (
    <ModalDialog
      // A new dialog for each step told, so it opens afresh on the first page.
      key={told}
      aria-labelledby="step-page-title"
      data-dialog="step"
      data-page={page.kind}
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
}: {
  page: Exclude<StepPage, { kind: 'drawn' }>;
  board: BoardView;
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
      // The discard to hand size alone follows the resources (4.5) rather than leads them.
      const handSizeOnly = page.effects.every(
        (effect) => effect.kind === 'upkeep' && effect.part === 'handSize',
      );
      return (
        <>
          {before.lines.length > 0 && doneByTheApp(before)}
          {handSizeOnly && after.lines.length > 0 && doneByTheApp(after)}
          <TableTaskGroups board={board} effects={page.effects} />
          {!handSizeOnly &&
            after.lines.length > 0 &&
            doneByTheApp(after, t('stepPages.afterTheDraw'))}
          {page.changes && correct}
        </>
      );
    }
  }
}

/** The round and phase the step ended in, as the pages' kicker: "Round 2, Mythos". */
function phaseOf(board: BoardView, t: TFunction): string {
  return board.phase === 'setup'
    ? t('games.phases.setup')
    : t('games.roundPhase', { round: board.round, phase: t(`games.phases.${board.phase}`) });
}

/** What the pages tell: the step's changes, the jobs it left and the cards it drew. */
interface ToldStep {
  readonly changes?: AutomaticChanges;
  readonly skipped: readonly SkippedEffect[];
  readonly drawn: readonly DrawnCard[];
}

/**
 * What the pages tell for `log` and the last step's notices, a way to clear it and how many times
 * a step was told (which keys the dialog): the changes of the last step played while the screen
 * showed it that changed something by itself, and the jobs and cards drawn the notices hold, until
 * cleared or undone. `held` tells whether a decision waits, which the players answer before they
 * read the pages; `changesTold` whether that decision's own page tells the changes.
 */
function useToldStep(
  log: GameLogSource | undefined,
  reliance: Reliance,
  notices: Omit<ToldStep, 'changes'>,
  held: boolean,
  changesTold: boolean,
): [ToldStep, () => void, number] {
  const { t } = useTranslation();
  const changes = useMemo(
    () => log && automaticChanges(t, log.ctx, log.state, log.entries, reliance),
    [t, log, reliance],
  );
  const length = log?.entries.length ?? 0;
  const [seen, setSeen] = useState(length);
  const [shown, setShown] = useState<AutomaticChanges>();
  const [kept, setKept] = useState(notices);
  const [told, setTold] = useState(0);
  const [answering, setAnswering] = useState(held);
  const [answeringTold, setAnsweringTold] = useState(changesTold);
  // Worked out while rendering rather than in an effect, so the page shows with the step's board.
  // A step that answers a decision keeps what the step before it told and adds its own, as the
  // players read the pages only once the questions are answered; any other step starts afresh, so
  // the pages never tell two moments. Undo back to an open question tells the asking step again
  // once it is answered anew; any other Undo drops what was told. A decision whose page told the
  // changes (a card's back) drops them once answered, so none is told twice.
  if (held !== answering) setAnswering(held);
  if (changesTold !== answeringTold) setAnsweringTold(changesTold);
  if (length < seen && held) {
    setSeen(length);
    setShown(changes);
    setKept(notices);
  } else if (length !== seen) {
    setSeen(length);
    const grew = length > seen;
    const keepsChanges = grew && answering && !answeringTold;
    const ownChanges = grew ? changes : undefined;
    const lines = [...(keepsChanges ? (shown?.lines ?? []) : []), ...(ownChanges?.lines ?? [])];
    setShown(ownChanges ? { step: ownChanges.step, lines } : keepsChanges ? shown : undefined);
    if (grew) setTold(told + 1);
    const keepsNotices = grew && answering;
    setKept({
      skipped: [...(keepsNotices ? kept.skipped : []), ...notices.skipped],
      drawn: [...(keepsNotices ? kept.drawn : []), ...notices.drawn],
    });
  }
  const clear = useCallback(() => {
    setShown(undefined);
    setKept({ skipped: [], drawn: [] });
  }, []);
  return [{ ...kept, ...(shown && { changes: shown }) }, clear, told];
}
