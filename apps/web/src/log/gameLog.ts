import { keyWord } from '../tokens/keyName';
import type { TFunction } from 'i18next';
import type {
  CardCode,
  CardMoved,
  ChangeCause,
  DecisionId,
  EngineContext,
  Event,
  GameState,
  InstanceId,
  InvestigatorId,
  InvestigatorRestricted,
  ModifierAdded,
  LoggedEvent,
  EventType,
  Phase,
  PhaseStepId,
  PlayerCardCommand,
  Reliance,
  SealHolder,
  SkillTestResolved,
  TokenKind,
  Zone,
} from '@arkham/engine';
import {
  campaign,
  DEFAULT_RELIANCE,
  isInPlay,
  noticeKindOf,
  PHASE_OF_STEP,
  showsNotice,
  shownName,
  type StoryValue,
  weaknessTraits,
} from '@arkham/engine';
import { assertNever, runsBy } from '@arkham/util';
import { plainCardText } from '../catalog/cardText';
import type { GameLogSource } from '../state/appStore';
import { reminderWords } from '../screens/reminder_words';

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
        : eventLine(t, names, state, event);
    if (text === undefined) return [];
    const actor = actorOf(names, event);
    const told =
      cause === undefined || (cause.kind === 'rule' && PHASE_OF_STEP[cause.step] === headingPhase);
    const why = told ? undefined : causeOf(t, names, cause);
    return [
      {
        event: event.type,
        ...(actor === undefined ? {} : { actor }),
        text,
        ...(why === undefined ? {} : { cause: why }),
        ...(cause?.kind === 'rule' && { step: cause.step }),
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

/** The names of the cards (as the table sees them now, `shownName`) and investigators of `state`. */
function namesIn(ctx: EngineContext, state: GameState): Names {
  return {
    card: (id) => {
      const card = state.cards[id];
      const stats = card && ctx.cards.get(card.code);
      // A card the state doesn't know (a log from other data) has no name; its id is all there is.
      return card && stats ? shownName(stats, card) : id;
    },
    printed: (code) => ctx.cards.get(code)?.name ?? code,
    investigator: (id) => state.investigators.find((inv) => inv.id === id)?.name ?? id,
  };
}

/** Printed names of the cards and investigators an event refers to. */
interface Names {
  card(id: InstanceId): string;
  /** The printed name of the card `code`, for an event that names a card by its code. */
  printed(code: CardCode): string;
  investigator(id: InvestigatorId): string;
}

/** The line for one event, or none for bookkeeping. */
function eventLine(t: TFunction, names: Names, state: GameState, event: Event): string | undefined {
  switch (event.type) {
    case 'ScenarioStarted':
      return t('log.scenarioStarted');
    case 'ScenarioEnded':
      return event.resolution === undefined
        ? t('log.scenarioEndedUnresolved')
        : t('log.scenarioEnded', { resolution: event.resolution });
    case 'DeckShuffled':
      return shuffledLine(t, event.zone);
    case 'CardMoved':
      return cardMovedLine(t, names, event);
    case 'CardFlipped':
      // Agendas and acts turn over as they advance, which their own line says.
      return event.faceUp && state.cards[event.cardId]?.zone.kind === 'location'
        ? t('log.revealed', { card: names.card(event.cardId) })
        : undefined;
    case 'CardCodeChanged': {
      // A swap's other half is the replaced card going out of play, which needs no line of its own.
      const card = state.cards[event.cardId];
      return card && isInPlay(state, card)
        ? t('log.becomes', { card: names.printed(event.code) })
        : undefined;
    }
    case 'TokensChanged':
      if ('investigatorId' in event)
        return t(`log.investigator.${event.token}.${event.delta > 0 ? 'up' : 'down'}`, {
          investigator: names.investigator(event.investigatorId),
          amount: amount(t, event.token, event.delta),
        });
      return t(event.delta > 0 ? 'log.tokensPlaced' : 'log.tokensRemoved', {
        amount: amount(t, event.token, event.delta),
        card: names.card(event.cardId),
      });
    case 'ChaosBagChanged':
      return t(`log.chaosBag.${event.change}.${event.lasts}`, {
        token: t(`chaosToken.${event.token}`),
      });
    case 'ChaosTokenSealed':
      return t('log.chaosBag.sealed', {
        token: t(`chaosToken.${event.token}`),
        holder: holderName(names, event),
      });
    case 'PlayerCardAttached':
      return t('log.playerCardAttached', {
        card: names.card(event.cardId),
        host: names.card(event.hostId),
      });
    case 'AssetPutIntoPlay':
      return t('log.assetPutIntoPlay', {
        card: names.card(event.cardId),
        investigator: names.investigator(event.investigatorId),
      });
    case 'AssetDefeated':
      return t(`log.assetDefeated.${event.by}`, { card: names.card(event.cardId) });
    case 'ChaosTokenReleased':
      return t('log.chaosBag.released', {
        token: t(`chaosToken.${event.token}`),
        holder: holderName(names, event),
      });
    case 'InvestigatorMoved':
      return t(event.from === undefined ? 'log.placedAt' : 'log.moved', {
        investigator: names.investigator(event.investigatorId),
        location: names.card(event.to),
      });
    case 'InvestigatorDefeated':
      return t('log.defeated', { investigator: names.investigator(event.investigatorId) });
    case 'InvestigatorResigned':
      return t('log.resigned', { investigator: names.investigator(event.investigatorId) });
    case 'LeadInvestigatorChanged':
      return t('log.lead', { investigator: names.investigator(event.investigatorId) });
    case 'AgendaAdvanced':
      return t('log.agendaAdvanced', { card: names.card(event.cardId) });
    case 'AgendaAdvanceHeld':
      return t('log.agendaHeld');
    case 'ActAdvanced':
      return t('log.actAdvanced', { card: names.card(event.cardId) });
    case 'StageCardFlippedBack':
      return t('log.flippedBack', { card: names.card(event.cardId) });
    case 'EncounterCardDrawn':
      return t('log.drawn', {
        investigator: names.investigator(event.investigatorId),
        card: names.card(event.cardId),
      });
    case 'LocationExplored':
      return t('log.explored', {
        investigator: names.investigator(event.investigatorId),
        card: names.card(event.cardId),
      });
    case 'SurgeGained':
      return t('log.surge', { card: names.card(event.cardId) });
    case 'CardMarked':
      return t('log.cardMarked', {
        card: names.card(event.cardId),
        mark: t(`cardMarks.${event.mark}`),
      });
    case 'HauntedResolved':
      return t('log.haunted', {
        investigator: names.investigator(event.investigatorId),
        location: names.card(event.locationId),
      });
    case 'DrawerChanged':
      return t('log.drawerChanged', {
        investigator: names.investigator(event.investigatorId),
        card: names.card(event.cardId),
      });
    case 'EnemySpawnBlocked':
      if (event.locationId === undefined)
        return t('log.noEmptyLocation', { enemy: names.card(event.enemyId) });
      return t('log.spawnBlocked', {
        enemy: names.card(event.enemyId),
        location: names.card(event.locationId),
      });
    case 'CardBlanked':
      return t('log.blanked', { card: names.card(event.cardId) });
    case 'FloodLevelChanged':
      return t(`log.flooded.${event.to}`, { card: names.card(event.locationId) });
    case 'ReminderAdded': {
      const { on, blank } = event.reminder;
      const text = plainCardText(
        reminderWords(t, { ...event.reminder, text: event.reminder.text ?? '' }),
      );
      if (blank && typeof on !== 'string' && 'card' in on)
        return t('log.blanked', { card: names.card(on.card) });
      if (on === 'table') return t('log.reminderOnTable', { text });
      const holder = 'card' in on ? names.card(on.card) : names.investigator(on.investigator);
      return t('log.reminderAdded', { holder, text });
    }
    case 'ReminderRemoved':
      return t('log.reminderRemoved', {
        text:
          event.text === undefined
            ? t('log.blankReminder')
            : plainCardText(reminderWords(t, { ...event, text: event.text })),
      });
    case 'PickedAtRandom':
      return t('log.pickedAtRandom', {
        name:
          'card' in event.picked
            ? names.card(event.picked.card)
            : 'key' in event.picked
              ? keyWord(event.picked.key, t)
              : names.investigator(event.picked.investigator),
      });
    case 'IncursionResolved':
      return t('log.incursion', { location: names.card(event.locationId) });
    case 'ScenarioCounterChanged':
      if (event.from === undefined)
        return t('log.counterAdded', { name: event.name, to: event.to });
      if (event.to === undefined) return t('log.counterRemoved', { name: event.name });
      return t('log.counterChanged', { name: event.name, from: event.from, to: event.to });
    case 'KeyMoved': {
      const key = keyWord(event.key, t);
      switch (event.to.kind) {
        case 'setAside':
          return event.faceDown ? t('log.faceDownKeySetAside') : t('log.keySetAside', { key });
        case 'card':
          return event.faceDown
            ? t('log.faceDownKeyPlaced', { card: names.card(event.to.cardId) })
            : t('log.keyPlaced', { key, card: names.card(event.to.cardId) });
        case 'investigator':
          return t('log.keyTaken', {
            key,
            investigator: names.investigator(event.to.investigatorId),
          });
      }
      return assertNever(event.to);
    }
    case 'CampaignStoryRecorded':
      return storyLine(t, event.key, event.value);
    case 'NoteWritten':
      return t('log.note', { text: event.text });
    case 'RevelationResolved':
      // Resolving is the usual answer, which the revelation's own effects already show.
      if (!event.cancelled) return undefined;
      return t('log.revelationCancelled', {
        investigator: names.investigator(event.investigatorId),
        card: names.card(event.cardId),
      });
    case 'CardActionUsed':
      return t('log.cardAction', {
        investigator: names.investigator(event.investigatorId),
        card: names.card(event.cardId),
      });
    case 'AbilityUsed':
      // A limited forced ability records its firing too; its effects tell the log what it did.
      return event.reaction && event.investigatorId
        ? t('log.reaction', {
            investigator: names.investigator(event.investigatorId),
            card: names.card(event.cardId),
          })
        : undefined;
    case 'CommandDeferred':
      return playerCardLine(t, names, event.command);
    case 'CluesDiscovered':
      return t('log.discovered', {
        investigator: names.investigator(event.investigatorId),
        amount: amount(t, 'clue', event.amount),
        location: names.card(event.locationId),
      });
    case 'SkillTestResolved':
      return testLine(t, names, event);
    case 'EnemyEngaged':
      return t('log.engaged', {
        enemy: names.card(event.enemyId),
        investigator: names.investigator(event.investigatorId),
      });
    case 'EnemyAttacked':
      return t('log.attacked', {
        enemy: names.card(event.enemyId),
        investigator: names.investigator(event.investigatorId),
      });
    case 'EnemyEvaded':
      return t('log.evaded', {
        enemy: names.card(event.enemyId),
        investigator: names.investigator(event.investigatorId),
      });
    case 'EnemyDefeated':
      return t('log.enemyDefeated', { enemy: names.card(event.enemyId) });
    case 'PhaseChanged':
      // The round and phase head the steps in it (`LogStep`); the line says only that one began.
      return t('log.phaseBegins', { phase: t(`games.phases.${event.phase}`) });
    case 'RoundEnded':
      return t('log.roundEnded', { round: event.round });
    case 'EmptySpacePlaced':
      return t('log.emptySpacePlaced');
    case 'EmptySpaceRemoved':
      return t('log.emptySpaceRemoved');
    case 'TurnStarted':
      return t('log.turnStarted', { investigator: names.investigator(event.investigatorId) });
    case 'TurnEnded':
      return t('log.turnEnded', { investigator: names.investigator(event.investigatorId) });
    case 'InvestigatorRestricted':
      return restrictedLine(t, names, event);
    case 'ModifierAdded':
      return modifiedLine(t, names, event);
    // The players see the question in the decision dialog and its answer in the lines that follow;
    // the rest is the engine's own bookkeeping, or a notice the play screen shows by itself.
    case 'MapAdded':
    case 'LayoutCellSet':
    case 'MapLayoutShifted':
    case 'LocationCovered':
    case 'ExplorationEnded':
    case 'LocationPutInFrontOf':
    case 'ConnectionChanged':
    case 'DecisionRequested':
    case 'DecisionResolved':
    case 'DecisionWithdrawn':
    case 'CurrentCardChanged':
    case 'AbilityEffectSkipped':
    case 'EnemyDisengaged':
    case 'ExhaustChanged':
    case 'PhaseStepsChanged':
    case 'ActionsAdjusted':
    case 'ActionsSpent':
    case 'SkillBoostChanged':
    case 'HandSizeChanged':
    case 'ActionsReset':
    case 'SkillTestEnded':
    case 'StepsQueued':
    case 'StepResumed':
    case 'ActionDropped':
    case 'WeaknessDrawn': // the `EncounterCardDrawn` that follows says who drew it
    case 'EnemyAttackBegan': // the `EnemyAttacked` that follows names the attack
      return undefined;
    default:
      return assertNever(event);
  }
}

/**
 * "The ghoul gets -2 fight until the end of the round (Dark Ritual)" for a lasting modifier,
 * "Valusia has 0 shroud for the rest of the game (Valusia)" for a value an effect set.
 */
function modifiedLine(t: TFunction, names: Names, { modifier }: ModifierAdded): string {
  if ('setTo' in modifier)
    return t('log.valueSet', {
      target: names.card(modifier.cardId),
      setTo: modifier.setTo,
      value: t(`log.modifiedValue.${modifier.value}`),
      card: names.card(modifier.sourceId),
    });
  const target =
    'cardId' in modifier
      ? names.card(modifier.cardId)
      : names.investigator(modifier.investigatorId);
  return t(`log.modified.${modifier.until}`, {
    target,
    by: modifier.by > 0 ? `+${modifier.by}` : `${modifier.by}`,
    value: t(`log.modifiedValue.${modifier.value}`),
    card: names.card(modifier.sourceId),
  });
}

/**
 * The encounter deck (a second one by its name, The Wages of Sin's Spectral deck) or a scenario deck
 * shuffled; other zones shuffle only as part of a setup.
 */
function shuffledLine(t: TFunction, zone: Zone): string | undefined {
  if (zone.kind === 'encounterDeck')
    return zone.deck === undefined
      ? t('log.encounterDeckShuffled')
      : t(`encounterDecks.${zone.deck}.shuffled`);
  if (zone.kind === 'scenarioDeck')
    return t('log.scenarioDeckShuffled', { deck: t(`scenarioDecks.${zone.deck}`) });
  return undefined;
}

/**
 * A location put into play, or an enemy spawning at or moving to a location; other moves (a card
 * discarded, set aside, attached) follow from a line of their own, such as the draw or the defeat.
 */
function cardMovedLine(t: TFunction, names: Names, { cardId, from, to }: CardMoved) {
  if (to.kind === 'location') return t('log.entersPlay', { card: names.card(cardId) });
  if (to.kind === 'pursuit') return t('log.intoPursuit', { card: names.card(cardId) });
  if (to.kind !== 'atLocation') return undefined;
  const fromPlay = from.kind === 'atLocation' || from.kind === 'engaged';
  return t(fromPlay ? 'log.enemyMoved' : 'log.spawned', {
    enemy: names.card(cardId),
    location: names.card(to.locationId),
  });
}

/** The order the verbs of a restriction take in its log key, whatever order the card lists them. */
const VERB_ORDER = ['play', 'commit', 'discover', 'spend', 'draw', 'parley'] as const;

/**
 * "Alice cannot play or commit skills this round": the verbs name the key, the cards a list of
 * their types, or all cards when the restriction names none.
 */
function restrictedLine(t: TFunction, names: Names, event: InvestigatorRestricted): string {
  const investigator = names.investigator(event.investigatorId);
  const { restriction } = event;
  const verbs = VERB_ORDER.filter((verb) => restriction.cannot.some((cannot) => cannot === verb));
  const key = `log.restricted.${restriction.what}.${verbs.join('_')}`;
  if (restriction.what !== 'cards') return t(key, { investigator });
  const types = restriction.cards?.types ?? [];
  const cards =
    types.length === 0
      ? t('log.restricted.anyCards')
      : types.map((type) => t(`log.restricted.cardTypes.${type}`)).join(t('log.restricted.or'));
  return t(key, { investigator, cards });
}

/** What an investigator does with their own cards, which the players carry out at the table. */
function playerCardLine(t: TFunction, names: Names, command: PlayerCardCommand): string {
  const investigator = names.investigator(command.investigatorId);
  switch (command.type) {
    case 'DrawCards':
      return t('log.playerCards.draw', { investigator, count: command.amount });
    case 'DiscardFromHand':
      return t(command.atRandom ? 'log.playerCards.discardAtRandom' : 'log.playerCards.discard', {
        investigator,
        count: command.amount,
      });
    case 'DiscardHandDownTo':
      return command.keep === 'testedSkillValue'
        ? t('log.playerCards.discardHandDownToSkillValue', { investigator })
        : t('log.playerCards.discardHandDownTo', { investigator, count: command.keep });
    case 'DiscardFromDeck':
      return t(
        command.removedFromGame === true
          ? 'log.playerCards.removeFromDeck'
          : 'log.playerCards.discardFromDeck',
        { investigator, count: command.amount },
      );
    case 'DigForWeakness':
      return t('log.playerCards.digForWeakness', { investigator });
    case 'ShuffleWeaknessIntoDeck':
      return t('log.playerCards.shuffleWeakness', { investigator });
    case 'DiscardAsset':
      return t('log.playerCards.discardAsset', { investigator });
    case 'PlayCard':
      return t('log.playerCards.play', { investigator });
    case 'SearchDeck':
      return t('log.playerCards.search', { investigator });
    case 'HealAsset':
      return t('log.playerCards.healAsset', { investigator });
    case 'DamageAsset':
      return t('log.playerCards.damageAsset', { investigator });
    case 'ShuffleAssetIntoDeck':
      return t(
        command.damagedNow === true
          ? 'log.playerCards.shuffleDamagedAssets'
          : 'log.playerCards.shuffleAsset',
        { investigator },
      );
    case 'ReadCodexEntry':
      return t('log.playerCards.codex', { investigator, entry: command.entry });
    case 'TakeRandomBasicWeakness':
      return t(
        command.into === 'deck'
          ? 'log.playerCards.randomWeaknessIntoDeck'
          : 'log.playerCards.randomWeakness',
        { investigator, trait: weaknessTraits(command).join(t('skipped.deferred.or')) },
      );
    default:
      return assertNever(command);
  }
}

/** "2 doom", "1 clue": `delta` tokens of `token`, whichever way they went. */
function amount(t: TFunction, token: TokenKind, delta: number): string {
  return t(`log.amount.${token}`, { count: Math.abs(delta) });
}

/** "Roland Banks: Willpower test (4) failed by 2", without a name when no one investigator tested. */
function testLine(t: TFunction, names: Names, event: SkillTestResolved): string {
  const { skill, difficulty } = event.skillTest;
  const key = event.margin === undefined ? event.outcome : `${event.outcome}By`;
  const line = t(`log.test.${key}`, {
    skill: t(`skill.${skill}`),
    difficulty,
    margin: event.margin,
  });
  return event.investigatorId === undefined
    ? line
    : t('log.by', { investigator: names.investigator(event.investigatorId), line });
}

/**
 * A story record written during the game in the log's words: a hand-written line or tally in the
 * players' own words (`campaign.handWrittenText`), any other record by its key.
 */
function storyLine(t: TFunction, key: string, value: StoryValue): string {
  const text = campaign.handWrittenText(key) ?? key;
  switch (value.kind) {
    case 'count':
      return t('log.storyCount', { text, count: value.value });
    case 'flag':
      return t(value.value ? 'log.storyRecorded' : 'log.storyStruck', { text });
    case 'list':
    case 'crossableList':
      return t('log.storyRecorded', { text });
    default:
      return assertNever(value);
  }
}

/** The name of what a sealed token sits on: its investigator, or the card in play holding it. */
function holderName(names: Names, holder: SealHolder): string {
  return 'cardId' in holder ? names.card(holder.cardId) : names.investigator(holder.investigatorId);
}
