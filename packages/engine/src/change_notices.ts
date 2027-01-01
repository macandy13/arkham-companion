import { assertNever, shallowEqual } from '@arkham/util';
import type { ChangeCause } from './change_cause';
import type { Event } from './events';
import type { CausedEvents } from './handle';

/**
 * What part of the game a notice is about, so the screens can filter or group notices (M1C.2):
 * tokens on cards (doom, clues, damage on an enemy), the chaos bag, the board (cards moving, turning over,
 * the agenda or act advancing), an investigator (health, sanity, resources, moving, defeat),
 * enemies (engaging, attacking, readying), the encounter deck, and effects the players carry out
 * by hand because the app could not.
 */
export type NoticeKind =
  'tokens' | 'chaosBag' | 'board' | 'investigator' | 'enemy' | 'encounter' | 'byHand';

/**
 * One thing the engine did by itself in a step (M1C.2): consecutive events of one kind with the
 * same cause, which is never the players' own command (they know what they did). `events` are in
 * the order they happened; the screens word them (the web app's game log).
 */
export interface ChangeNotice {
  readonly kind: NoticeKind;
  readonly cause: Exclude<ChangeCause, { kind: 'player' }>;
  readonly events: readonly Event[];
}

/**
 * The automatic changes among `events` as notices: each event the players didn't cause and that
 * shows at the table (`noticeKindOf`), grouped while kind and cause stay the same. Bookkeeping
 * events in between (a phase step done, a decision asked) don't split a group.
 */
export function changeNotices({ events, causes }: CausedEvents): ChangeNotice[] {
  return groupNotices(events, causes, noticeKindOf, sameCause);
}

/**
 * The events the players didn't cause themselves, grouped into notices while their kind
 * (`kindOf`) and cause (`sameCause`) stay the same; an event of no kind is left out. Shared by
 * the game's `changeNotices` and the campaign's `campaignNotices`.
 */
export function groupNotices<E, C extends { readonly kind: string }, K>(
  events: readonly E[],
  causes: readonly (C | undefined)[],
  kindOf: (event: E) => K | undefined,
  sameCause: (a: Exclude<C, { kind: 'player' }>, b: Exclude<C, { kind: 'player' }>) => boolean,
): { kind: K; cause: Exclude<C, { kind: 'player' }>; events: E[] }[] {
  const notices: { kind: K; cause: Exclude<C, { kind: 'player' }>; events: E[] }[] = [];
  events.forEach((event, index) => {
    const cause = causes[index];
    const kind = kindOf(event);
    if (cause === undefined || !byTheGame(cause) || kind === undefined) return;
    const last = notices.at(-1);
    if (last && last.kind === kind && sameCause(last.cause, cause)) last.events.push(event);
    else notices.push({ kind, cause, events: [event] });
  });
  return notices;
}

function byTheGame<C extends { readonly kind: string }>(
  cause: C,
): cause is Exclude<C, { kind: 'player' }> {
  return cause.kind !== 'player';
}

function sameCause(a: ChangeNotice['cause'], b: ChangeNotice['cause']): boolean {
  switch (a.kind) {
    case 'card':
      return b.kind === 'card' && a.cardId === b.cardId && shallowEqual(a.window, b.window);
    case 'rule':
      return b.kind === 'rule' && a.step === b.step;
    default:
      return assertNever(a);
  }
}

/**
 * The kind of notice `event` belongs to, or `undefined` for bookkeeping the table doesn't see
 * as a change: phases and turns moving on (the screen shows them), decisions asked and answered
 * (the decision is its own notice), the engine's queue, the players' own notes (the game log shows
 * them).
 */
export function noticeKindOf(event: Event): NoticeKind | undefined {
  switch (event.type) {
    case 'ModifierAdded':
      return 'cardId' in event.modifier ? 'board' : 'investigator';
    case 'TokensChanged':
      return 'cardId' in event ? 'tokens' : 'investigator';
    case 'CluesDiscovered':
      return 'tokens';
    case 'ChaosBagChanged':
    case 'ChaosTokenSealed':
    case 'ChaosTokenReleased':
      return 'chaosBag';
    case 'CardMoved':
    case 'CardFlipped':
    case 'CardCodeChanged':
    case 'ConnectionChanged':
    case 'ConnectedUntil':
    case 'MapAdded':
    case 'LayoutCellSet':
    case 'EmptySpacePlaced':
    case 'MapLayoutShifted':
    case 'EmptySpaceRemoved':
    case 'LocationPutInFrontOf':
    case 'LocationExplored':
    case 'FloodLevelChanged':
    case 'BarriersChanged':
    case 'ExplorationBegan':
    case 'ExplorationEnded':
    case 'LocationCovered':
    case 'HauntedResolved':
    case 'AgendaAdvanced':
    case 'AgendaAdvanceHeld':
    case 'StageCardFlippedBack':
    case 'ActAdvanced':
    case 'CurrentCardChanged':
    case 'ScenarioEnded':
    case 'PlayerCardAttached':
    case 'AssetPutIntoPlay':
    case 'AssetDefeated':
    case 'ReminderAdded':
    case 'CardBlanked':
    case 'ReminderRemoved':
    case 'ScenarioCounterChanged':
    case 'KeyMoved':
    case 'IncursionResolved':
    case 'CampaignStoryRecorded':
    case 'SupplyRecorded':
    case 'SupplyCrossedOff':
    case 'TraumaSuffered':
      return 'board';
    case 'InvestigatorMoved':
    case 'DriverChosen':
    case 'VehicleEntered':
    case 'VehicleLeft':
    case 'InvestigatorCaptured':
    case 'InvestigatorFreed':
    case 'InvestigatorDefeated':
    case 'InvestigatorResigned':
    case 'LeadInvestigatorChanged':
    case 'ActionsAdjusted':
    case 'InvestigatorRestricted':
    case 'ActionsSpent':
    case 'ActionsReset':
    case 'SkillBoostChanged':
    case 'HandSizeChanged':
      return 'investigator';
    case 'EnemyEngaged':
    case 'EnemyAttackBegan':
    case 'EnemyAttacked':
    case 'EnemyDisengaged':
    case 'EnemyEvaded':
    case 'EnemyDefeated':
    case 'ExhaustChanged':
      return 'enemy';
    case 'DeckShuffled':
    case 'WeaknessDrawn':
    case 'EncounterCardDrawn':
    case 'EnemySpawnBlocked':
    case 'RevelationResolved':
    case 'SurgeGained':
    case 'CardMarked':
    case 'DrawerChanged':
      return 'encounter';
    case 'CommandDeferred':
    case 'AbilityEffectSkipped':
      return 'byHand';
    case 'ScenarioStarted':
    case 'PickedAtRandom':
    case 'DecisionRequested':
    case 'DecisionResolved':
    case 'DecisionWithdrawn':
    case 'CardActionUsed':
    case 'AbilityUsed':
    case 'SkillTestResolved':
    case 'SkillTestEnded':
    case 'PhaseChanged':
    case 'PhaseStepsChanged':
    case 'RoundEnded':
    case 'TurnStarted':
    case 'TurnEnded':
    case 'StepsQueued':
    case 'StepResumed':
    case 'ActionDropped':
    case 'NoteWritten':
      return undefined;
    default:
      return assertNever(event);
  }
}
