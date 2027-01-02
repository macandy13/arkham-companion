import { assertNever } from '@arkham/util';
import type { Event } from './events';
import type { InstanceId, InvestigatorId, MapId } from './ids';
import type { KeyPlace } from './keys';
import type { Zone } from './zone';

/**
 * Where on the table a change happened, so the screen can pin its notice beside it (MT.1, the
 * pinned notifications): the card it changed, wherever that card lies now (a location, an enemy,
 * the agenda, a treachery in a threat area); the investigator; a pile or deck a card went to out of
 * sight (the victory display, a discard pile, the cards set aside); the chaos bag; the line between
 * two locations; the scenario card, which holds the scenario's counters and what the campaign log
 * records; or a map as a whole. The engine says only what the change is about; the screen finds
 * where that lies (`BoardView`), as only it knows what shows where.
 */
export type NoticePlace =
  | { readonly kind: 'card'; readonly cardId: InstanceId }
  | { readonly kind: 'investigator'; readonly investigatorId: InvestigatorId }
  | { readonly kind: 'zone'; readonly zone: Zone }
  | { readonly kind: 'chaosBag' }
  | { readonly kind: 'between'; readonly ids: readonly [InstanceId, InstanceId] }
  | { readonly kind: 'scenario' }
  | { readonly kind: 'map'; readonly mapId: MapId };

function card(cardId: InstanceId): NoticePlace {
  return { kind: 'card', cardId };
}

function investigator(investigatorId: InvestigatorId): NoticePlace {
  return { kind: 'investigator', investigatorId };
}

/**
 * Where a card moved to `to` shows: itself where it lies in sight on the table, its host when it
 * went beneath another card, else the pile or deck it went to (the agenda and act decks too, as a
 * card put into one may lie facedown or below the current card).
 */
function placeOfMove(cardId: InstanceId, to: Zone): NoticePlace {
  switch (to.kind) {
    case 'beneath':
      return card(to.hostId);
    case 'location':
    case 'atLocation':
    case 'engaged':
    case 'threatArea':
    case 'playArea':
    case 'attachedTo':
    case 'nextToDeck':
      return card(cardId);
    case 'agendaDeck':
    case 'actDeck':
    case 'encounterDeck':
    case 'encounterDiscard':
    case 'victoryDisplay':
    case 'setAside':
    case 'pursuit':
    case 'scenarioDeck':
    case 'outOfGame':
    case 'resolving':
    case 'drawn':
      return { kind: 'zone', zone: to };
    default:
      return assertNever(to);
  }
}

function placeOfKey(to: KeyPlace): NoticePlace {
  switch (to.kind) {
    case 'setAside':
      return { kind: 'zone', zone: { kind: 'setAside' } };
    case 'card':
      return card(to.cardId);
    case 'investigator':
      return investigator(to.investigatorId);
    // A spent key lies on the scenario reference card, which the scenario's own place stands for.
    case 'spent':
      return { kind: 'scenario' };
    default:
      return assertNever(to);
  }
}

/**
 * The place a change `event` is about, where its notice is pinned (`NoticePlace`); `undefined`
 * for events the screen tells another way or doesn't tell as a change (`noticeKindOf` leaves
 * those out too): phases and turns, decisions, a card drawn (its own page), effects left to the
 * players (their jobs), the scenario's end (its resolution).
 */
export function noticePlaceOf(event: Event): NoticePlace | undefined {
  switch (event.type) {
    case 'ModifierAdded':
      return 'cardId' in event.modifier
        ? card(event.modifier.cardId)
        : investigator(event.modifier.investigatorId);
    case 'TokensChanged':
      return 'cardId' in event ? card(event.cardId) : investigator(event.investigatorId);
    case 'CluesDiscovered':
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
    case 'SupplyRecorded':
    case 'SupplyCrossedOff':
    case 'TraumaSuffered':
    case 'AssetPutIntoPlay':
    case 'WeaknessDrawn':
    case 'DrawerChanged':
      return investigator(event.investigatorId);
    case 'ChaosBagChanged':
    case 'ChaosTokenSealed':
    case 'ChaosTokenReleased':
      return { kind: 'chaosBag' };
    case 'CardMoved':
      return placeOfMove(event.cardId, event.to);
    case 'AssetDefeated':
      return placeOfMove(event.cardId, event.to);
    case 'EnemyDefeated':
      return placeOfMove(event.enemyId, event.to);
    case 'DeckShuffled':
      return { kind: 'zone', zone: event.zone };
    case 'CardFlipped':
    case 'CardCodeChanged':
    case 'LocationPutInFrontOf':
    case 'LocationExplored':
    case 'ExplorationEnded':
    case 'AgendaAdvanced':
    case 'ActAdvanced':
    case 'StageCardFlippedBack':
    case 'PlayerCardAttached':
    case 'CardBlanked':
    case 'ExhaustChanged':
    case 'RevelationResolved':
    case 'SurgeGained':
    case 'CardMarked':
      return card(event.cardId);
    case 'CurrentCardChanged':
      return event.cardId === undefined
        ? { kind: 'zone', zone: { kind: event.deck === 'agenda' ? 'agendaDeck' : 'actDeck' } }
        : card(event.cardId);
    case 'AgendaAdvanceHeld':
      return { kind: 'zone', zone: { kind: 'agendaDeck' } };
    case 'IncursionResolved':
    case 'ExplorationBegan':
    case 'LocationCovered':
    case 'HauntedResolved':
    case 'FloodLevelChanged':
      return card(event.locationId);
    case 'EnemyEngaged':
    case 'EnemyAttackBegan':
    case 'EnemyAttacked':
    case 'EnemyEvaded':
    case 'EnemyDisengaged':
    case 'EnemySpawnBlocked':
      return card(event.enemyId);
    case 'ConnectionChanged':
      return { kind: 'between', ids: [event.edge.from, event.edge.to] };
    case 'ConnectedUntil':
      return { kind: 'between', ids: [event.connection.from, event.connection.to] };
    case 'BarriersChanged':
      return { kind: 'between', ids: event.between };
    case 'MapAdded':
    case 'LayoutCellSet':
    case 'MapLayoutShifted':
    case 'EmptySpacePlaced':
    case 'EmptySpaceRemoved':
      return { kind: 'map', mapId: event.mapId };
    case 'KeyMoved':
      return placeOfKey(event.to);
    case 'ReminderAdded': {
      const holder = event.reminder.on;
      if (holder === 'table') return { kind: 'scenario' };
      return 'card' in holder ? card(holder.card) : investigator(holder.investigator);
    }
    case 'ScenarioCounterChanged':
    case 'CampaignStoryRecorded':
    case 'ReminderRemoved':
      return { kind: 'scenario' };
    case 'ScenarioEnded':
    case 'EncounterCardDrawn':
    case 'CommandDeferred':
    case 'AbilityEffectSkipped':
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

/**
 * Where a change that moved something came from, for the screen to draw a trail from there to
 * its notice and outline the spot it left (MT.3): the location an enemy or card was at, the
 * investigator whose threat area, engagement or play area it left, the card it was attached to or
 * lay beneath, the location whose clues an investigator discovered. `undefined` for a change that
 * moved nothing, a card that came from out of sight (a deck, a pile), or one that stays where it
 * was (a card turned over in place).
 */
export function noticeOriginOf(event: Event): NoticePlace | undefined {
  switch (event.type) {
    case 'CardMoved': {
      const origin = originOf(event.from);
      return origin && !samePlace(origin, originOf(event.to)) ? origin : undefined;
    }
    case 'EnemyDefeated':
      return card(event.locationId);
    case 'CluesDiscovered':
      return card(event.locationId);
    default:
      return undefined;
  }
}

/** The place on the table a card lies at while in `zone`; none while it is out of sight. */
function originOf(zone: Zone): NoticePlace | undefined {
  switch (zone.kind) {
    case 'atLocation':
      return card(zone.locationId);
    case 'engaged':
    case 'threatArea':
    case 'playArea':
      return investigator(zone.investigatorId);
    case 'attachedTo':
    case 'beneath':
      return card(zone.hostId);
    case 'location':
    case 'nextToDeck':
    case 'agendaDeck':
    case 'actDeck':
    case 'encounterDeck':
    case 'encounterDiscard':
    case 'victoryDisplay':
    case 'setAside':
    case 'pursuit':
    case 'scenarioDeck':
    case 'outOfGame':
    case 'resolving':
    case 'drawn':
      return undefined;
    default:
      return assertNever(zone);
  }
}

/** Whether `a` and `b` name the same place: plain data, so equal when written the same. */
function samePlace(a: NoticePlace, b: NoticePlace | undefined): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}
