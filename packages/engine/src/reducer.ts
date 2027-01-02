import { applyEvent as applyCampaignEvent } from './campaign/campaign_reducer';
import { isInPlay } from './doom';
import { withoutModifiersEndingAt, withoutModifiersOn } from './lasting_modifiers';
import { currentUse } from './usage_limits';
import { attackPrompt } from './forced_attacks';
import { withoutFirst, withoutKey } from '@arkham/util';
import {
  withoutRemindersOn,
  withoutRemindersOnCardOutOfPlay,
  withReminderAdded,
  withReminderRemoved,
  nextReminderId,
} from './reminders';
import type {
  CardFlipped,
  ChaosBagChanged,
  ChaosTokenReleased,
  ChaosTokenSealed,
  CardMoved,
  DeckShuffled,
  DecisionRequested,
  DrawerChanged,
  Defeat,
  EnemyDefeated,
  ExhaustChanged,
  EnemyDisengaged,
  EnemyEngaged,
  InvestigatorDefeated,
  Event,
  PlayerCardAttached,
  AssetPutIntoPlay,
  AssetDefeated,
  WeaknessDrawn,
  ScenarioEnded,
  ScenarioStarted,
  TokensChanged,
  CurrentCardChanged,
  CampaignStoryRecorded,
  SupplyCrossedOff,
  SupplyRecorded,
  TraumaSuffered,
  InvestigatorRestricted,
  KeyMoved,
  ModifierAdded,
  PickedAtRandom,
  ScenarioCounterChanged,
} from './events';
import type { CardCode, InstanceId, InvestigatorId } from './ids';
import { activeInvestigators } from './investigators';
import { seedRng } from './rng';
import { withoutConnectionsEndingAt } from './map';
import { withTokenDelta } from './tokens';
import {
  emptyState,
  sameSealHolder,
  sealHolderOf,
  type CardInstance,
  type GameState,
  type Investigator,
  type SkillName,
  type StageDeckState,
} from './state';
import { withoutBarriersAround } from './barriers';
import { zoneKey, type Zone, type ZoneKey } from './zone';
import { DECK_NUMBERS } from './commands';
import {
  applyActionsSpent,
  applyPhaseChanged,
  applyPhaseSteps,
  applyRoundEnded,
  applyStepsQueued,
  applyTurnEnded,
  applyTurnStarted,
  endTurn,
  withoutFirstQueuedStep,
} from './reducer_rounds';
import { applyInvestigator, updateCard } from './reducer_updates';
import {
  applyConnectionChanged,
  applyEmptySpace,
  applyFloodLevelChanged,
  applyBarriersChanged,
  applyLayoutCellSet,
  applyLocationExplored,
  applyLocationPutInFrontOf,
  applyMapAdded,
  applyMapLayoutShifted,
} from './reducer_map';

/**
 * A defeated or resigned investigator is out of the scenario; if it happens
 * during their turn, the turn ends with them (it counts as taken), so the
 * group can go on with the next investigator.
 */
function applyInvestigatorLeft(
  state: GameState,
  investigatorId: Investigator['id'],
  left: Pick<Investigator, 'status' | 'defeat'>,
): GameState {
  // Out of the game, they are in no vehicle any more (`passengersOf`).
  const applied = applyInvestigator(state, { investigatorId }, (inv) => ({
    ...withoutKey(inv, 'vehicle'),
    ...left,
  }));
  // Their engaged enemies leave them, so the enemy phase attacks still asked of them go too.
  const after = {
    ...applied,
    meta: withoutModifiersOn(withoutRemindersOn(applied.meta, { investigator: investigatorId }), {
      investigatorId,
    }),
    pending: applied.pending.filter(
      (d) =>
        d.prompt !== attackPrompt('enemyPhase') ||
        d.decider.kind !== 'investigator' ||
        d.decider.investigatorId !== investigatorId,
    ),
  };
  return state.meta.turn?.investigatorId === investigatorId
    ? endTurn(after, investigatorId)
    : after;
}

function defeatOf(event: InvestigatorDefeated): Defeat {
  if (event.cause !== 'cardEffect') return { cause: event.cause };
  return {
    cause: 'cardEffect',
    ...(event.trauma === undefined ? {} : { trauma: event.trauma }),
    ...(event.killed === undefined ? {} : { killed: event.killed }),
  };
}

/** Pure reducer: applies one event and returns the next state. Never mutates `state`. */
export function apply(state: GameState, event: Event): GameState {
  switch (event.type) {
    case 'ScenarioStarted':
      return applyScenarioStarted(event);
    case 'DeckShuffled':
      return applyDeckShuffled(state, event);
    case 'PickedAtRandom':
      return applyPickedAtRandom(state, event);
    case 'IncursionResolved':
      return {
        ...state,
        meta: { ...state.meta, incursions: [...(state.meta.incursions ?? []), event.locationId] },
      };
    case 'ScenarioCounterChanged':
      return applyScenarioCounterChanged(state, event);
    case 'KeyMoved':
      return applyKeyMoved(state, event);
    case 'CampaignStoryRecorded':
      return applyCampaignStoryRecorded(state, event);
    case 'TraumaSuffered':
      return applyTraumaSuffered(state, event);
    case 'SupplyRecorded':
    case 'SupplyCrossedOff':
      return applySupplyChanged(state, event);
    case 'NoteWritten':
      // A note only speaks in the game log, which reads it from the stored events.
      return state;
    case 'CardMoved':
      return applyCardMoved(state, event);
    case 'SurgeGained':
      return updateCard(state, event.cardId, (card) => ({ ...card, gainedSurge: true }));
    case 'DrawerChanged':
      return applyDrawerChanged(state, event);
    case 'CardActionUsed': {
      const use = { action: event.action, ...currentUse(state, event.investigatorId) };
      return updateCard(state, event.cardId, (card) => ({
        ...card,
        actionUses: [...(card.actionUses ?? []), use],
      }));
    }
    case 'AbilityUsed': {
      const use = {
        ability: event.ability,
        ...(event.max && { max: true as const }),
        ...currentUse(state, event.investigatorId),
      };
      return updateCard(state, event.cardId, (card) => ({
        ...card,
        abilityUses: [...(card.abilityUses ?? []), use],
      }));
    }
    case 'TokensChanged':
      return applyTokensChanged(state, event);
    case 'ChaosBagChanged':
      return applyChaosBagChanged(state, event);
    case 'ChaosTokenSealed':
      return applyChaosTokenSealed(state, event);
    case 'PlayerCardAttached':
      return applyPlayerCardAttached(state, event);
    case 'AssetPutIntoPlay':
      return applyAssetPutIntoPlay(state, event);
    case 'AssetDefeated':
      return applyAssetDefeated(state, event);
    case 'WeaknessDrawn':
      return applyWeaknessDrawn(state, event);
    case 'ChaosTokenReleased':
      return applyChaosTokenReleased(state, event);
    case 'CardFlipped':
      return applyCardFlipped(state, event);
    case 'CardCodeChanged':
      return updateCard(state, event.cardId, (card) => ({
        ...withoutKey(withoutKey(card, 'actionUses'), 'abilityUses'),
        code: event.code,
      }));
    case 'ConnectionChanged':
      return applyConnectionChanged(state, event);
    case 'ConnectedUntil':
      return {
        ...state,
        meta: {
          ...state.meta,
          lastingConnections: [...(state.meta.lastingConnections ?? []), event.connection],
        },
      };
    case 'MapAdded':
      return applyMapAdded(state, event);
    case 'LayoutCellSet':
      return applyLayoutCellSet(state, event);
    case 'EmptySpacePlaced':
    case 'EmptySpaceRemoved':
      return applyEmptySpace(state, event);
    case 'MapLayoutShifted':
      return applyMapLayoutShifted(state, event);
    case 'LocationPutInFrontOf':
      return applyLocationPutInFrontOf(state, event);
    case 'LocationExplored':
      return applyLocationExplored(state, event);
    case 'FloodLevelChanged':
      return applyFloodLevelChanged(state, event);
    case 'BarriersChanged':
      return applyBarriersChanged(state, event);
    case 'ExplorationEnded':
      // The location's move and its explorer's already changed the state; the event is a timing point.
      return state;
    case 'LocationCovered':
      // The codes, the move beneath and the clues before it already changed the state.
      return state;
    case 'InvestigatorMoved':
      return applyInvestigator(state, event, (inv) => ({
        ...withoutKey(inv, 'vehicle'),
        locationId: event.to,
        ...(event.inVehicle !== undefined && { vehicle: event.inVehicle }),
      }));
    case 'VehicleEntered':
      return applyInvestigator(state, event, (inv) => ({
        ...inv,
        vehicle: event.vehicleId,
        ...(event.ability && { vehicleAbilityRound: state.meta.round }),
      }));
    case 'VehicleLeft':
      return applyInvestigator(handingOverTheWheel(state, event.investigatorId), event, (inv) => ({
        ...withoutKey(inv, 'vehicle'),
        ...(event.ability && { vehicleAbilityRound: state.meta.round }),
      }));
    case 'InvestigatorCaptured':
      return applyInvestigator(state, event, (inv) => ({
        ...inv,
        locationId: event.locationId,
        captured: true,
      }));
    case 'InvestigatorFreed':
      return applyInvestigator(state, event, (inv) => withoutKey(inv, 'captured'));
    case 'DriverChosen':
      return withCard(state, event.vehicleId, (card) => ({
        ...card,
        driver: event.investigatorId,
      }));
    case 'InvestigatorDefeated':
      return applyInvestigatorLeft(
        handingOverTheWheel(state, event.investigatorId),
        event.investigatorId,
        {
          status: 'defeated',
          defeat: defeatOf(event),
        },
      );
    case 'InvestigatorResigned':
      return applyInvestigatorLeft(
        handingOverTheWheel(state, event.investigatorId),
        event.investigatorId,
        {
          status: 'resigned',
        },
      );
    case 'LeadInvestigatorChanged':
      return { ...state, meta: { ...state.meta, leadInvestigator: event.investigatorId } };
    case 'DecisionRequested':
      return applyDecisionRequested(state, event);
    case 'DecisionResolved':
    case 'DecisionWithdrawn':
      return { ...state, pending: state.pending.filter((d) => d.id !== event.decisionId) };
    case 'AgendaAdvanced':
    case 'ActAdvanced': {
      const cleared = withoutDecisionsAbout(state, event.cardId);
      return { ...cleared, meta: withoutKey(cleared.meta, 'flippingBack') };
    }
    case 'StageCardFlippedBack':
      return { ...state, meta: { ...state.meta, flippingBack: event.cardId } };
    case 'AgendaAdvanceHeld':
      return { ...state, meta: { ...state.meta, agendaAdvanceHeld: event.until } };
    case 'CurrentCardChanged': {
      const meta =
        state.meta.flippingBack === event.cardId
          ? withoutKey(state.meta, 'flippingBack')
          : state.meta;
      return {
        ...state,
        meta: event.deck === 'act' ? withoutConnectionsEndingAt(meta, 'act') : meta,
        [event.deck]: withCurrentCard(state[event.deck], event),
      };
    }
    case 'ScenarioEnded':
      return applyScenarioEnded(state, event);
    case 'EncounterCardDrawn': {
      if (event.fromEncounterDeck !== true) return state;
      const { investigatorId, cardId } = event;
      const encounterDraws = [
        ...(state.meta.encounterDraws ?? []),
        { investigatorId, cardId, phase: state.meta.phase },
      ];
      return { ...state, meta: { ...state.meta, encounterDraws } };
    }
    case 'EnemySpawnBlocked':
    case 'RevelationResolved':
    case 'AbilityEffectSkipped':
    case 'CommandDeferred':
    case 'SkillTestResolved':
    case 'EnemyAttackBegan':
    case 'ExplorationBegan':
    case 'HauntedResolved':
    case 'EnemyAttacked':
    case 'EnemyEvaded':
      return state;
    case 'EnemyEngaged':
      return applyEnemyMoved(state, event, {
        kind: 'engaged',
        investigatorId: event.investigatorId,
      });
    case 'EnemyDisengaged':
      return applyEnemyMoved(state, event, { kind: 'atLocation', locationId: event.locationId });
    case 'EnemyDefeated':
      return applyEnemyDefeated(state, event);
    case 'ExhaustChanged':
      return applyExhaustChanged(state, event);
    case 'CardMarked':
      return updateCard(state, event.cardId, (card) => ({
        ...card,
        flags: { ...card.flags, [event.mark]: true },
      }));
    case 'PhaseChanged':
      return applyPhaseChanged(state, event);
    case 'CluesDiscovered': {
      const { investigatorId, locationId, amount } = event;
      const discovered = [
        ...(state.meta.cluesDiscovered ?? []),
        { investigatorId, locationId, amount },
      ];
      return { ...state, meta: { ...state.meta, cluesDiscovered: discovered } };
    }
    case 'PhaseStepsChanged':
      return applyPhaseSteps(state, event.steps);
    case 'RoundEnded':
      return applyRoundEnded(state);
    case 'ModifierAdded':
      return applyModifierAdded(state, event);
    case 'SkillTestEnded':
      return { ...state, meta: withoutModifiersEndingAt(state.meta, 'test') };
    case 'InvestigatorRestricted':
      return applyInvestigatorRestricted(state, event);
    case 'ReminderAdded':
      return { ...state, meta: withReminderAdded(state.meta, event.reminder) };
    case 'ReminderRemoved':
      return { ...state, meta: withReminderRemoved(state.meta, event.reminderId) };
    case 'CardBlanked': {
      const on = { card: event.cardId };
      const blank = { id: nextReminderId(state), on, blank: true as const, ends: event.until };
      return { ...state, meta: withReminderAdded(state.meta, blank) };
    }
    case 'TurnStarted':
      return applyTurnStarted(state, event);
    case 'ActionsAdjusted':
      return applyInvestigator(state, event, (inv) => ({
        ...inv,
        actionsRemaining: inv.actionsRemaining + event.delta,
      }));
    case 'ActionsSpent':
      return applyActionsSpent(state, event);
    case 'SkillBoostChanged':
      return applyInvestigator(state, event, (inv) =>
        withSkillBoost(inv, event.skill, event.delta),
      );
    case 'HandSizeChanged':
      return applyInvestigator(state, event, (inv) => {
        const change = (inv.handSizeChange ?? 0) + event.delta;
        return change === 0
          ? withoutKey(inv, 'handSizeChange')
          : { ...inv, handSizeChange: change };
      });
    case 'ActionsReset':
      return applyInvestigator(state, event, (inv) => ({
        ...inv,
        actionsRemaining: event.actions,
      }));
    case 'TurnEnded':
      return applyTurnEnded(state, event);
    case 'StepsQueued':
      return applyStepsQueued(state, event);
    case 'StepResumed':
    case 'ActionDropped':
      return withoutFirstQueuedStep(state);
  }
}

/** `PickedAtRandom`: the state after it (`apply`). */
function applyPickedAtRandom(state: GameState, event: PickedAtRandom): GameState {
  return {
    ...state,
    meta: {
      ...state.meta,
      rngState: event.rngState,
      lastRandomPick: {
        pick: event.picked,
        sequence: (state.meta.lastRandomPick?.sequence ?? 0) + 1,
      },
    },
  };
}

/** `ScenarioCounterChanged`: the state after it (`apply`). */
function applyScenarioCounterChanged(state: GameState, event: ScenarioCounterChanged): GameState {
  const others = (state.counters ?? []).filter(({ name }) => name !== event.name);
  const counters =
    event.to === undefined
      ? others
      : event.from === undefined
        ? [...others, { name: event.name, value: event.to }]
        : (state.counters ?? []).map((counter) =>
            counter.name === event.name ? { ...counter, value: event.to } : counter,
          );
  return { ...state, counters };
}

/** `KeyMoved`: the state after it (`apply`). */
function applyKeyMoved(state: GameState, event: KeyMoved): GameState {
  const others = (state.faceDownKeys ?? []).filter((key) => key !== event.key);
  const faceDownKeys = event.faceDown ? [...others, event.key] : others;
  return {
    ...state,
    keys: { ...state.keys, [event.key]: event.to },
    ...(faceDownKeys.length > 0 || state.faceDownKeys !== undefined ? { faceDownKeys } : {}),
  };
}

/** `CampaignStoryRecorded`: the state after it (`apply`). */
function applyCampaignStoryRecorded(state: GameState, event: CampaignStoryRecorded): GameState {
  if (state.campaign === undefined) return state;
  const written = state.storyRecordedInGame ?? [];
  return {
    ...state,
    campaign: {
      ...state.campaign,
      story: { ...state.campaign.story, [event.key]: event.value },
    },
    storyRecordedInGame: written.includes(event.key) ? written : [...written, event.key],
  };
}

/** `SupplyRecorded` and `SupplyCrossedOff`: the state after it (`apply`). */
function applySupplyChanged(
  state: GameState,
  { type, investigatorId, supply }: SupplyRecorded | SupplyCrossedOff,
): GameState {
  const code = state.investigators.find(({ id }) => id === investigatorId)?.code;
  if (state.campaign === undefined || code === undefined) return state;
  const crossedOff = type === 'SupplyCrossedOff';
  return {
    ...state,
    campaign: applyCampaignEvent(state.campaign, {
      type: 'SuppliesChanged',
      code,
      supply,
      delta: crossedOff ? -1 : 1,
    }),
    supplyChangesInGame: [
      ...(state.supplyChangesInGame ?? []),
      { code, supply, ...(crossedOff && { crossedOff }) },
    ],
  };
}

/** `TraumaSuffered`: the state after it (`apply`). */
function applyTraumaSuffered(
  state: GameState,
  { investigatorId, trauma }: TraumaSuffered,
): GameState {
  const code = state.investigators.find(({ id }) => id === investigatorId)?.code;
  if (code === undefined) return state;
  return {
    ...state,
    traumaSufferedInGame: [...(state.traumaSufferedInGame ?? []), { code, trauma }],
  };
}

/** `ModifierAdded`: the state after it (`apply`). */
function applyModifierAdded(state: GameState, event: ModifierAdded): GameState {
  return {
    ...state,
    meta: {
      ...state.meta,
      lastingModifiers: [...(state.meta.lastingModifiers ?? []), event.modifier],
    },
  };
}

/** `InvestigatorRestricted`: the state after it (`apply`). */
function applyInvestigatorRestricted(state: GameState, event: InvestigatorRestricted): GameState {
  const { investigatorId, restriction, until } = event;
  const lasting = { investigatorId, restriction, until };
  return {
    ...state,
    meta: {
      ...state.meta,
      lastingRestrictions: [...(state.meta.lastingRestrictions ?? []), lasting],
    },
  };
}

/** Folds a list of events over an initial state (default: empty state). */
export function replay(events: readonly Event[], initial: GameState = emptyState()): GameState {
  return events.reduce(apply, initial);
}

function applyScenarioStarted(e: ScenarioStarted): GameState {
  const base = emptyState();
  const cards: Record<InstanceId, CardInstance> = {};
  const order: Record<ZoneKey, InstanceId[]> = {};
  for (const card of e.cards) {
    cards[card.id] = card;
    const key = zoneKey(card.zone);
    (order[key] ??= []).push(card.id);
  }
  return {
    ...base,
    meta: {
      ...base.meta,
      scenarioId: e.scenarioId,
      difficulty: e.difficulty,
      playerCount: e.investigators.length,
      seed: e.seed,
      rngState: seedRng(e.seed),
      leadInvestigator: e.investigators[0]?.id,
      ...(e.atTable && { atTable: true }),
      ...(e.withoutSupplies && { withoutSupplies: true }),
    },
    ...(e.campaign ? { campaign: e.campaign } : {}),
    investigators: e.investigators,
    cards,
    order,
    agenda: startingDecks(order, 'agendaDeck'),
    act: startingDecks(order, 'actDeck'),
    board: { ...base.board, maps: e.maps },
    chaosBag: e.chaosBag,
  };
}

function applyDeckShuffled(state: GameState, e: DeckShuffled): GameState {
  return {
    ...state,
    meta: { ...state.meta, rngState: e.rngState },
    order: withZoneOrder(state.order, zoneKey(e.zone), e.order),
  };
}

/**
 * `state` without the lasting effects on the card `cardId` once it is out of play: its
 * reminders, its lasting modifiers and the connections made for a while (RR "Leaves Play"),
 * whichever way it left, moved or defeated. Should it come back, it readies in the upkeep phase again this round and its limited abilities start afresh,
 * as they are new instances (RR "Limits and Maximums").
 */
function withoutLastingOnCardOutOfPlay(state: GameState, cardId: InstanceId): GameState {
  const reminded = withoutRemindersOnCardOutOfPlay(state, cardId);
  const card = reminded.cards[cardId];
  if (card === undefined || isInPlay(reminded, card)) return reminded;
  const { exhaustedThroughUpkeep, cannotReadyThisRound, lastingConnections, ...meta } =
    withoutModifiersOn(reminded.meta, { cardId });
  const connections = (lastingConnections ?? []).filter(
    ({ from, to }) => from !== cardId && to !== cardId,
  );
  const kept = without(exhaustedThroughUpkeep ?? [], cardId);
  const stillKept = without(cannotReadyThisRound ?? [], cardId);
  return {
    ...updateCard(reminded, cardId, withFreshUses),
    meta: {
      ...meta,
      ...(connections.length > 0 ? { lastingConnections: connections } : {}),
      ...(kept.length > 0 ? { exhaustedThroughUpkeep: kept } : {}),
      ...(stillKept.length > 0 ? { cannotReadyThisRound: stillKept } : {}),
    },
  };
}

/** `card` without the uses of its limited abilities, but those of a "Max", which count for every copy. */
function withFreshUses(card: CardInstance): CardInstance {
  const max = (card.abilityUses ?? []).filter((use) => use.max);
  const fresh = withoutKey(withoutKey(card, 'actionUses'), 'abilityUses');
  return max.length > 0 ? { ...fresh, abilityUses: max } : fresh;
}

function applyExhaustChanged(state: GameState, e: ExhaustChanged): GameState {
  const changed = updateCard(state, e.cardId, (card) => ({ ...card, exhausted: e.exhausted }));
  if (e.throughRound) {
    const cannotReadyThisRound = [...(state.meta.cannotReadyThisRound ?? []), e.cardId];
    return { ...changed, meta: { ...changed.meta, cannotReadyThisRound } };
  }
  if (!e.throughUpkeep) return changed;
  const exhaustedThroughUpkeep = [...(state.meta.exhaustedThroughUpkeep ?? []), e.cardId];
  return { ...changed, meta: { ...changed.meta, exhaustedThroughUpkeep } };
}

function applyCardMoved(state: GameState, e: CardMoved): GameState {
  return withoutLastingOnCardOutOfPlay(moveCard(state, e.cardId, e.to, e.index), e.cardId);
}

/** Moves a card to `to` (position `index`, default the end); unknown cards leave the state as is. */
function moveCard(state: GameState, cardId: InstanceId, to: Zone, index?: number): GameState {
  const card = state.cards[cardId];
  if (!card) return state;
  // Remove from the card's actual zone; the event's `from` is informational.
  const fromKey = zoneKey(card.zone);
  const toKey = zoneKey(to);
  let order = withZoneOrder(state.order, fromKey, without(state.order[fromKey] ?? [], cardId));
  order = withZoneOrder(order, toKey, insertedAt(order[toKey] ?? [], cardId, index));
  // A gained surge belongs to one draw of the card, wherever its revelation puts it; drawing it again starts afresh.
  const drawn = to.kind === 'resolving' ? withoutKey(card, 'gainedSurge') : card;
  const sourced: CardInstance =
    to.kind === 'resolving' && card.zone.kind === 'scenarioDeck'
      ? { ...drawn, drawnFrom: card.zone.deck }
      : withoutKey(drawn, 'drawnFrom');
  // A location leaving play is in front of no one any more, wherever it comes back.
  const placed = to.kind === 'location' ? sourced : withoutKey(sourced, 'inFrontOf');
  // An explored location waits for the players to place it; once it moves, it has been.
  const kept = withoutKey(withoutKey(placed, 'exploredBy'), 'exploredAlongside');
  // A location leaving play loses its flood token with its other tokens.
  const dried = to.kind === 'location' ? kept : withoutKey(kept, 'flood');
  // Barriers stand between two locations in play, so one leaving play takes those around it away.
  const board =
    card.zone.kind === 'location' && to.kind !== 'location'
      ? withoutBarriersAround(state.board, cardId)
      : state.board;
  return { ...state, board, cards: { ...state.cards, [cardId]: { ...dried, zone: to } }, order };
}

function applyPlayerCardAttached(state: GameState, e: PlayerCardAttached): GameState {
  return withNewCard(state, {
    ...newCard(e.cardId, e.code, { kind: 'attachedTo', hostId: e.hostId }),
    faceUp: true,
  });
}

function applyAssetPutIntoPlay(state: GameState, e: AssetPutIntoPlay): GameState {
  return withNewCard(state, {
    ...newCard(e.cardId, e.code, { kind: 'playArea', investigatorId: e.investigatorId }),
    faceUp: true,
    owner: e.investigatorId,
  });
}

function applyAssetDefeated(state: GameState, e: AssetDefeated): GameState {
  // A defeated asset keeps nothing it carried, as a defeated enemy.
  const moved = moveCard(state, e.cardId, e.to);
  const cleared = updateCard(moved, e.cardId, (card) => ({
    ...card,
    exhausted: false,
    tokens: {},
  }));
  return withoutLastingOnCardOutOfPlay(withoutDecisionsAbout(cleared, e.cardId), e.cardId);
}

function applyWeaknessDrawn(state: GameState, e: WeaknessDrawn): GameState {
  return withNewCard(state, {
    ...newCard(e.cardId, e.code, { kind: 'outOfGame' }),
    owner: e.investigatorId,
  });
}

/** A card that comes into the game: facedown, ready and with no tokens, as one fresh from a deck. */
function newCard(id: InstanceId, code: CardCode, zone: Zone): CardInstance {
  return { id, code, zone, faceUp: false, exhausted: false, tokens: {}, flags: {} };
}

/** `state` with `card` added at the end of its zone. */
function withNewCard(state: GameState, card: CardInstance): GameState {
  const key = zoneKey(card.zone);
  return {
    ...state,
    cards: { ...state.cards, [card.id]: card },
    order: withZoneOrder(state.order, key, [...(state.order[key] ?? []), card.id]),
  };
}

/**
 * Engagement changes: the enemy moves and any open question about it is answered, but a skill test
 * against it, which a card may interrupt in its player windows, still gets its result.
 */
function applyEnemyMoved(state: GameState, e: EnemyEngaged | EnemyDisengaged, to: Zone): GameState {
  const pending = state.pending.filter(
    (d) => d.subject !== e.enemyId || d.kind === 'skillTestResult',
  );
  return { ...moveCard(state, e.enemyId, to), pending };
}

function applyEnemyDefeated(state: GameState, e: EnemyDefeated): GameState {
  // The top of the discard is where "topmost" effects look; a defeated enemy keeps nothing it carried.
  const moved = moveCard(state, e.enemyId, e.to, e.to.kind === 'encounterDiscard' ? 0 : undefined);
  const cleared = updateCard(moved, e.enemyId, (card) => ({
    ...card,
    exhausted: false,
    tokens: {},
  }));
  return withoutLastingOnCardOutOfPlay(withoutDecisionsAbout(cleared, e.enemyId), e.enemyId);
}

function applyChaosBagChanged(state: GameState, e: ChaosBagChanged): GameState {
  const chaosBag =
    e.change === 'add' ? [...state.chaosBag, e.token] : withoutFirst(state.chaosBag, e.token);
  const chaosBagChanges =
    e.lasts === 'campaign'
      ? [...state.chaosBagChanges, { token: e.token, change: e.change }]
      : state.chaosBagChanges;
  return { ...state, chaosBag, chaosBagChanges };
}

function applyChaosTokenSealed(state: GameState, e: ChaosTokenSealed): GameState {
  if (!state.chaosBag.includes(e.token)) return state;
  return {
    ...state,
    chaosBag: withoutFirst(state.chaosBag, e.token),
    sealedTokens: [...state.sealedTokens, { token: e.token, ...sealHolderOf(e) }],
  };
}

function applyChaosTokenReleased(state: GameState, e: ChaosTokenReleased): GameState {
  const sealed = state.sealedTokens.find(
    (each) => each.token === e.token && sameSealHolder(each, e),
  );
  if (!sealed) return state;
  return {
    ...state,
    chaosBag: [...state.chaosBag, e.token],
    sealedTokens: withoutFirst(state.sealedTokens, sealed),
  };
}

function applyTokensChanged(state: GameState, e: TokensChanged): GameState {
  if ('investigatorId' in e)
    return applyInvestigator(state, e, (inv) => withTokenDelta(inv, e.token, e.delta));
  const card = state.cards[e.cardId];
  if (!card) return state;
  return {
    ...state,
    cards: { ...state.cards, [e.cardId]: withTokenDelta(card, e.token, e.delta) },
  };
}

function applyCardFlipped(state: GameState, e: CardFlipped): GameState {
  const card = state.cards[e.cardId];
  if (!card) return state;
  return { ...state, cards: { ...state.cards, [e.cardId]: { ...card, faceUp: e.faceUp } } };
}

function applyDecisionRequested(state: GameState, e: DecisionRequested): GameState {
  const at = e.before === undefined ? -1 : state.pending.findIndex((d) => d.id === e.before);
  if (at === -1) return { ...state, pending: [...state.pending, e.decision] };
  return {
    ...state,
    pending: [...state.pending.slice(0, at), e.decision, ...state.pending.slice(at)],
  };
}

function applyScenarioEnded(state: GameState, e: ScenarioEnded): GameState {
  const resolution = e.resolution === undefined ? {} : { resolution: e.resolution };
  return { ...state, meta: { ...state.meta, ended: true, ...resolution } };
}

/**
 * The new drawer's question replaces the old one, and the card's queued placement, the printed
 * surge queued right after it and what follows its draw (`placeDrawnCard`'s continuations) are
 * theirs.
 */
function applyDrawerChanged(state: GameState, e: DrawerChanged): GameState {
  const pending = state.pending.map((d) => (d.id === e.decision.id ? e.decision : d));
  const queue = state.meta.queue ?? [];
  const placing = queue.findIndex(
    (step) => step.kind === 'placeDrawnCard' && step.drawn.cardId === e.cardId,
  );
  if (placing === -1) return { ...state, pending };
  const following = queue.findIndex(
    (step, index) =>
      index > placing && step.kind === 'drawResolved' && step.drawn.cardId === e.cardId,
  );
  const changed = queue.map((step, index) => {
    if (
      (index === placing && step.kind === 'placeDrawnCard') ||
      (index === following && step.kind === 'drawResolved')
    )
      return { ...step, drawn: { ...step.drawn, investigatorId: e.investigatorId } };
    if (index === placing + 1 && step.kind === 'surge' && step.draw.investigatorId === e.from)
      return { ...step, draw: { ...step.draw, investigatorId: e.investigatorId } };
    return step;
  });
  return { ...state, pending, meta: { ...state.meta, queue: changed } };
}

/** Drops pending decisions about a card that has advanced or left play, so none outlives its subject. */
function withoutDecisionsAbout(state: GameState, cardId: InstanceId): GameState {
  const pending = state.pending.filter((d) => d.subject !== cardId);
  // A test dropped with its card gets no result, so what lasts "for this test" ends here.
  const meta = state.pending.some((d) => d.subject === cardId && d.kind === 'skillTestResult')
    ? withoutModifiersEndingAt(state.meta, 'test')
    : state.meta;
  return { ...state, pending, meta };
}

/** Sets a zone's order; empty zones are removed so the state has one canonical form. */
function withZoneOrder(
  order: Record<ZoneKey, InstanceId[]>,
  key: ZoneKey,
  ids: InstanceId[],
): Record<ZoneKey, InstanceId[]> {
  const next = { ...order };
  if (ids.length === 0) delete next[key];
  else next[key] = ids;
  return next;
}

/** Copy of `ids` without `id`. */
function without(ids: readonly InstanceId[], id: InstanceId): InstanceId[] {
  return ids.filter((other) => other !== id);
}

/** Copy of `ids` with `id` inserted at `index` (0 = top); appended when `index` is omitted. */
function insertedAt(ids: readonly InstanceId[], id: InstanceId, index?: number): InstanceId[] {
  const next = ids.slice();
  next.splice(index ?? next.length, 0, id);
  return next;
}

/** `inv` with the boost of `skill` changed by `delta`; a boost back at 0 is left out. */
function withSkillBoost(inv: Investigator, skill: SkillName, delta: number): Investigator {
  const boost = (inv.skillBoosts?.[skill] ?? 0) + delta;
  const others = withoutKey(inv.skillBoosts ?? {}, skill);
  const skillBoosts = boost === 0 ? others : { ...others, [skill]: boost };
  if (Object.keys(skillBoosts).length > 0) return { ...inv, skillBoosts };
  return withoutKey(inv, 'skillBoosts');
}

/** The deck state after `event` changed the current card of one of its decks. */
function withCurrentCard(decks: StageDeckState, event: CurrentCardChanged): StageDeckState {
  const { number, cardId } = event;
  if (number === undefined)
    return cardId === undefined ? withoutKey(decks, 'current') : { ...decks, current: cardId };
  const others = withoutKey(decks.more ?? {}, number);
  const more = cardId === undefined ? others : { ...others, [number]: cardId };
  return Object.keys(more).length === 0 ? withoutKey(decks, 'more') : { ...decks, more };
}

/** Each deck's top card as the scenario starts: the first deck's and any further deck's. */
function startingDecks(order: GameState['order'], kind: 'agendaDeck' | 'actDeck'): StageDeckState {
  const current = order[zoneKey({ kind })]?.[0];
  const more = Object.fromEntries(
    DECK_NUMBERS.flatMap((number) => {
      const top = order[zoneKey({ kind, number })]?.[0];
      return top === undefined ? [] : [[number, top]];
    }),
  );
  return {
    ...(current === undefined ? {} : { current }),
    ...(Object.keys(more).length === 0 ? {} : { more }),
  };
}

/**
 * A driver who leaves their car or the game hands it to the one left in it: "If the driver leaves
 * the vehicle or is eliminated, choose another investigator in that vehicle to become the new
 * driver". With the cars' limit of 2 that is the only choice, and recording it keeps them at the
 * wheel when the old driver gets back in (`driverOf`).
 */
function handingOverTheWheel(state: GameState, investigatorId: InvestigatorId): GameState {
  const vehicleId = state.investigators.find(({ id }) => id === investigatorId)?.vehicle;
  const vehicle = vehicleId === undefined ? undefined : state.cards[vehicleId];
  if (vehicle?.driver !== investigatorId) return state;
  const next = activeInvestigators(state).find(
    (inv) => inv.vehicle === vehicle.id && inv.id !== investigatorId,
  );
  const handed = next ? { ...vehicle, driver: next.id } : withoutKey(vehicle, 'driver');
  return { ...state, cards: { ...state.cards, [vehicle.id]: handed } };
}

/** `state` with the card `id` changed by `change`; unchanged for a card it doesn't hold. */
function withCard(
  state: GameState,
  id: InstanceId,
  change: (card: CardInstance) => CardInstance,
): GameState {
  const card = state.cards[id];
  return card ? { ...state, cards: { ...state.cards, [id]: change(card) } } : state;
}
