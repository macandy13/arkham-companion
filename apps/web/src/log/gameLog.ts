import type { TFunction } from 'i18next';
import type {
  ChangeCause,
  DecisionId,
  EngineContext,
  Event,
  GameState,
  InvestigatorId,
  LoggedEvent,
  EventType,
  NoticePlace,
  Phase,
  PhaseStepId,
  Reliance,
} from '@arkham/engine';
import {
  DEFAULT_RELIANCE,
  noticeKindOf,
  noticeOriginOf,
  noticePlaceOf,
  PHASE_OF_STEP,
  pursuitAreaOf,
  showsNotice,
} from '@arkham/engine';
import { assertNever, runsBy } from '@arkham/util';
import type { GameLogSource } from '../state/app_state';

import { eventLine, namesIn, type Names } from './event_lines';

/**
 * One line of the log: what one event did, in words, with the event it tells and who did it (the
 * investigator it names, or the enemy that engaged or attacked), for a reader that sorts or marks
 * lines by kind or actor.
 */
export interface LogLine {
  readonly event: EventType;
  /** The printed name of who did it; absent for what the game does by itself (doom, shuffles). */
  readonly actor?: string;
  readonly text: string;
  /**
   * Why the game did it by itself, in words: the card whose forced ability it was ("Rotting
   * Remains") or the step of the round ("mythos phase"). Absent for what the players did.
   */
  readonly cause?: string;
  /**
   * The step of the round that did it by itself (`ChangeCause` of kind `rule`), so the step's
   * dialog can tell a step's changes where the rules put them (the upkeep's resources after its
   * draw, MO.3c) and names a page of one step's moves after that step (MO.3b: Enemies move).
   */
  readonly step?: PhaseStepId;
  /**
   * Where on the table the change happened (`noticePlaceOf`), so the play screen can pin it
   * beside that place (MT.1); absent for what has no place there.
   */
  readonly place?: NoticePlace;
  /**
   * Where what it moved came from (`noticeOriginOf`), for a trail from there to the note (MT.3);
   * absent for a change that moved nothing in sight.
   */
  readonly origin?: NoticePlace;
}

/**
 * One step of the game as the log shows it: the events of one undo group (`LoggedEvent.commandId`,
 * the unit `GameSession.undo` takes back) as readable lines, in the order they happened, with the
 * round and phase it ended in, whose turn it was and when it was stored.
 */
export interface LogStep {
  /** The `LoggedEvent.commandId` of the step's undo group, which a jump back names. */
  readonly id: string;
  /** The round and phase the game is in after the step; a step that starts a phase belongs to it. */
  readonly round: number;
  readonly phase: Phase;
  /** The investigator whose turn the step was taken in (or began); absent outside turns. */
  readonly actor?: string;
  /** When the step was stored (epoch ms, `StoredEvent.timestamp`); absent until it is. */
  readonly timestamp?: number;
  readonly lines: readonly LogLine[];
  /**
   * How many undo groups came after it, the ones without a line included: what going back to it
   * takes back (`GameSession.undoTo`).
   */
  readonly later: number;
}

/**
 * The game log `entries` as steps (`LogStep`), oldest first. A step whose events are all
 * bookkeeping has no line and is left out. `state` is the game after `entries`; it names the cards
 * and investigators, which stay in the state once set up. `stepTimes` holds when each stored step
 * was stored, by its `commandId`.
 */
export function gameLog(
  t: TFunction,
  ctx: EngineContext,
  state: GameState,
  { entries, stepTimes }: Pick<GameLogSource, 'entries' | 'stepTimes'>,
): LogStep[] {
  let round = 0;
  let phase: Phase = 'setup';
  let turn: InvestigatorId | undefined;
  const names = namesIn(ctx, state);
  const runs = runsBy(entries, (entry) => entry.commandId);
  return runs.flatMap(({ key, items }, index) => {
    const turnAtStart = turn;
    for (const { event } of items) {
      if (event.type === 'PhaseChanged') ({ round, phase } = event);
      if (event.type === 'TurnStarted') turn = event.investigatorId;
      if (event.type === 'TurnEnded') turn = undefined;
    }
    // The heading names the phase, so a phase step's cause would only repeat it.
    const lines = eventLines(t, ctx, state, items, phase);
    if (lines.length === 0) return [];
    const actor = turnAtStart ?? turn;
    const timestamp = stepTimes.get(key);
    return [
      {
        id: key,
        round,
        phase,
        ...(actor === undefined ? {} : { actor: names.investigator(actor) }),
        ...(timestamp === undefined ? {} : { timestamp }),
        lines,
        later: runs.length - 1 - index,
      },
    ];
  });
}

/** Steps of one round and phase, for a heading over them. */
export interface LogSection {
  readonly round: number;
  readonly phase: Phase;
  readonly steps: readonly LogStep[];
}

/**
 * `steps` (oldest first, as `gameLog` lists them) cut into the runs of one round and phase, in the
 * same order, so the log reads down like the game was played.
 */
export function logSections(steps: readonly LogStep[]): LogSection[] {
  return runsBy(steps, (step) => `${step.round}:${step.phase}`).map(({ items }) => ({
    round: items[0]?.round ?? 0,
    phase: items[0]?.phase ?? 'setup',
    steps: items,
  }));
}

/**
 * What `entries` (one step's) did, one line per event the players care about, with its cause when
 * the game did it by itself, unless the cause is a step of `headingPhase`, which the reader sees
 * named already. Bookkeeping that only the engine reads (phase steps, queues, decisions
 * asked, map layout, exhaustion) has no line, and neither have the counters a clue discovery
 * moves, since its own line says it all.
 */
function eventLines(
  t: TFunction,
  ctx: EngineContext,
  state: GameState,
  entries: readonly LoggedEvent[],
  headingPhase?: Phase,
): LogLine[] {
  const discoveries = entries.flatMap(({ event }) =>
    event.type === 'CluesDiscovered' ? [event] : [],
  );
  const names = namesIn(ctx, state);
  // A random face-down key keeps its colour hidden in its pick's line too; the step's own
  // `KeyMoved` says so, while today's state may show it face up since an investigator took it.
  const faceDownPlaced = entries.flatMap(({ event }) =>
    event.type === 'KeyMoved' && event.faceDown ? [event.key] : [],
  );
  return entries.flatMap(({ event, cause }) => {
    // A discovery is the only clue change of its step: no rule moves clues while a test resolves.
    const isDiscovery =
      event.type === 'TokensChanged' &&
      event.token === 'clue' &&
      discoveries.some((found) =>
        'cardId' in event
          ? found.locationId === event.cardId
          : found.investigatorId === event.investigatorId,
      );
    if (isDiscovery) return [];
    const text =
      event.type === 'PickedAtRandom' &&
      'key' in event.picked &&
      faceDownPlaced.includes(event.picked.key)
        ? t('log.pickedAtRandom', { name: t('keys.faceDownName') })
        : eventLine(t, names, state, event, pursuitAreaOf(ctx.scenario));
    if (text === undefined) return [];
    const actor = actorOf(names, event);
    const told =
      cause === undefined || (cause.kind === 'rule' && PHASE_OF_STEP[cause.step] === headingPhase);
    const why = told ? undefined : causeOf(t, names, cause);
    const place = noticePlaceOf(event);
    const origin = noticeOriginOf(event);
    return [
      {
        event: event.type,
        ...(actor === undefined ? {} : { actor }),
        text,
        ...(why === undefined ? {} : { cause: why }),
        ...(cause?.kind === 'rule' && { step: cause.step }),
        ...(place && { place }),
        ...(origin && { origin }),
      },
    ];
  });
}

/** The words for why the game did something by itself; none for what the players did. */
function causeOf(t: TFunction, names: Names, cause: ChangeCause): string | undefined {
  switch (cause.kind) {
    case 'player':
      return undefined;
    case 'card':
      return names.card(cause.cardId);
    case 'rule':
      return t(`log.cause.${cause.step}`);
    default:
      return assertNever(cause);
  }
}

/**
 * Events the screen already tells another way: where the game is (the phase tracker, the turn
 * controls), the encounter cards drawn (`DrawnCardPage`) and what the players do with their own
 * cards (`TableTaskGroups`), each on its own page of the step's dialog (`StepPages`).
 */
const TOLD_ELSEWHERE: ReadonlySet<EventType> = new Set<EventType>([
  'PhaseChanged',
  'RoundEnded',
  'TurnStarted',
  'TurnEnded',
  'EncounterCardDrawn',
  'CommandDeferred',
  'AbilityEffectSkipped',
]);

/**
 * What the game changed by itself in a step: its id (`LoggedEvent.commandId`) and what it did, in
 * the log's words (`eventLines`).
 */
export interface AutomaticChanges {
  readonly step: string;
  readonly lines: readonly LogLine[];
}

/**
 * What the game did by itself in the last step of `entries` (M3.13a, M1C.2): the lines of the
 * events a rule or a card's forced ability caused (`LoggedEvent.cause`), but those the screen tells
 * another way (`TOLD_ELSEWHERE`): the doom of the mythos phase, the resources of the upkeep, the
 * horror a treachery deals, of the kinds the players' `reliance` on the helpers shows
 * (`showsNotice`). `undefined` when the players did all of the step themselves.
 */
export function automaticChanges(
  t: TFunction,
  ctx: EngineContext,
  state: GameState,
  entries: readonly LoggedEvent[],
  reliance: Reliance = DEFAULT_RELIANCE,
): AutomaticChanges | undefined {
  const last = runsBy(entries, (entry) => entry.commandId).at(-1);
  if (last === undefined) return undefined;
  const automatic = last.items.filter(({ event, cause }) => {
    const kind = noticeKindOf(event);
    return cause !== undefined && (kind === undefined || showsNotice(reliance, kind));
  });
  const lines = eventLines(t, ctx, state, automatic).filter(
    (line) => !TOLD_ELSEWHERE.has(line.event),
  );
  return lines.length === 0 ? undefined : { step: last.key, lines };
}

/**
 * Which asking of the decision `decision` is open: its id and where `entries` last requested it,
 * so a question whose id comes back (a revelation's, as its card is drawn again) counts as a new
 * one. `undefined` while the log holds no such request.
 */
export function askingOf(
  entries: readonly LoggedEvent[],
  decision: DecisionId,
): string | undefined {
  const at = entries.findLastIndex(
    ({ event }) => event.type === 'DecisionRequested' && event.decision.id === decision,
  );
  return at < 0 ? undefined : `${decision}@${at}`;
}

/**
 * What the game did by itself in the step that asked the decision `decision` (an advancing card's
 * reverse side, `ReverseSidePage`; the page before a drawn card's question, `StepPages` `before`), however many
 * by-hand steps the players took since while it waits: `automaticChanges` of the log up to the
 * event that requested it, of the kinds `reliance` shows; by default every kind, as the reverse
 * side tells the players what is left for them to do, not which notices they want. `undefined`
 * when the step changed nothing by itself, or the log holds no such request.
 */
export function changesAsking(
  t: TFunction,
  ctx: EngineContext,
  state: GameState,
  entries: readonly LoggedEvent[],
  decision: DecisionId,
  reliance: Reliance = 'display',
): AutomaticChanges | undefined {
  for (let index = entries.length - 1; index >= 0; index--) {
    const event = entries[index]?.event;
    if (event?.type === 'DecisionRequested' && event.decision.id === decision) {
      return automaticChanges(t, ctx, state, entries.slice(0, index + 1), reliance);
    }
  }
  return undefined;
}

/** Who did what `event` tells: the enemy that engaged or attacked, else the investigator it names. */
function actorOf(names: Names, event: Event): string | undefined {
  if (event.type === 'EnemyEngaged' || event.type === 'EnemyAttacked') {
    return names.card(event.enemyId);
  }
  return 'investigatorId' in event && event.investigatorId !== undefined
    ? names.investigator(event.investigatorId)
    : undefined;
}
