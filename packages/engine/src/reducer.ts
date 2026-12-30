import { isInPlay } from './doom';
import { withoutModifiersEndingAt, withoutModifiersOn } from './lasting_modifiers';
import { currentUse } from './usage_limits';
import { takenNow } from './action_costs';
import { attackDecisionId, attackPrompt } from './forced_attacks';
import { mapValues, withoutFirst, withoutKey } from '@arkham/util';
import { sameEdge } from './board';
import {
  withoutRemindersEndingAt,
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
  ConnectionChanged,
  DeckShuffled,
  DecisionRequested,
  StepsQueued,
  DrawerChanged,
  Defeat,
  EnemyDefeated,
  EnemyDisengaged,
  EnemyEngaged,
  InvestigatorDefeated,
  Event,
  LayoutCellSet,
  EmptySpacePlaced,
  MapLayoutShifted,
  EmptySpaceRemoved,
  LocationPutInFrontOf,
  LocationExplored,
  FloodLevelChanged,
  MapAdded,
  PlayerCardAttached,
  AssetPutIntoPlay,
  AssetDefeated,
  WeaknessDrawn,
  ScenarioEnded,
  ScenarioStarted,
  TokensChanged,
  CurrentCardChanged,
} from './events';
import type { CardCode, InstanceId } from './ids';
import { sameCell, type GameMap, type GridCell } from './map';
import { seedRng } from './rng';
import { withTokenDelta } from './tokens';
import {
  emptyState,
  sameSealHolder,
  sealHolderOf,
  type CardInstance,
  type GameState,
  type Investigator,
  type PhaseStep,
  type QueuedStep,
  type SkillName,
  type StageDeckState,
} from './state';
import { zoneKey, type Zone, type ZoneKey } from './zone';
import { DECK_NUMBERS } from './commands';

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
  const applied = applyInvestigator(state, { investigatorId }, (inv) => ({ ...inv, ...left }));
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

function endTurn(state: GameState, investigatorId: Investigator['id']): GameState {
  const meta = withoutKey(state.meta, 'turn');
  return { ...state, meta: { ...meta, turnsTaken: [...meta.turnsTaken, investigatorId] } };
}

/** Pure reducer: applies one event and returns the next state. Never mutates `state`. */
export function apply(state: GameState, event: Event): GameState {
  switch (event.type) {
    case 'ScenarioStarted':
      return applyScenarioStarted(event);
    case 'DeckShuffled':
      return applyDeckShuffled(state, event);
    case 'PickedAtRandom':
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
    case 'IncursionResolved':
      return {
        ...state,
        meta: { ...state.meta, incursions: [...(state.meta.incursions ?? []), event.locationId] },
      };
    case 'ScenarioCounterChanged': {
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
    case 'KeyMoved': {
      const others = (state.faceDownKeys ?? []).filter((key) => key !== event.key);
      const faceDownKeys = event.faceDown ? [...others, event.key] : others;
      return {
        ...state,
        keys: { ...state.keys, [event.key]: event.to },
        ...(faceDownKeys.length > 0 || state.faceDownKeys !== undefined ? { faceDownKeys } : {}),
      };
    }
    case 'CampaignStoryRecorded': {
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
      const use = { ability: event.ability, ...currentUse(state, event.investigatorId) };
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
    case 'ExplorationEnded':
      // The location's move and its explorer's already changed the state; the event is a timing point.
      return state;
    case 'LocationCovered':
      // The codes, the move beneath and the clues before it already changed the state.
      return state;
    case 'InvestigatorMoved':
      return applyInvestigator(state, event, (inv) => ({ ...inv, locationId: event.to }));
    case 'InvestigatorDefeated':
      return applyInvestigatorLeft(state, event.investigatorId, {
        status: 'defeated',
        defeat: defeatOf(event),
      });
    case 'InvestigatorResigned':
      return applyInvestigatorLeft(state, event.investigatorId, { status: 'resigned' });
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
      return { ...state, meta, [event.deck]: withCurrentCard(state[event.deck], event) };
    }
    case 'ScenarioEnded':
      return applyScenarioEnded(state, event);
    case 'EncounterCardDrawn': {
      if (event.fromEncounterDeck !== true) return state;
      const { investigatorId, cardId } = event;
      const encounterDraws = [...(state.meta.encounterDraws ?? []), { investigatorId, cardId }];
      return { ...state, meta: { ...state.meta, encounterDraws } };
    }
    case 'EnemySpawnBlocked':
    case 'RevelationResolved':
    case 'AbilityEffectSkipped':
    case 'CommandDeferred':
    case 'SkillTestResolved':
    case 'EnemyAttackBegan':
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
      return updateCard(state, event.cardId, (card) => ({ ...card, exhausted: event.exhausted }));
    case 'CardMarked':
      return updateCard(state, event.cardId, (card) => ({
        ...card,
        flags: { ...card.flags, [event.mark]: true },
      }));
    case 'PhaseChanged':
      return {
        ...state,
        meta: {
          ...withoutRemindersEndingAt(
            withoutKey(withoutKey(state.meta, 'agendaAdvanceHeld'), 'incursions'),
            'phase',
          ),
          phase: event.phase,
          round: event.round,
          steps: event.steps,
        },
      };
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
      return {
        ...state,
        meta: {
          ...withoutModifiersEndingAt(
            withoutRemindersEndingAt(
              withoutKey(
                withoutKey(
                  withoutKey(withoutKey(state.meta, 'actionsTaken'), 'lastingRestrictions'),
                  'cluesDiscovered',
                ),
                'encounterDraws',
              ),
              'round',
            ),
            'round',
          ),
          turnsTaken: [],
        },
      };
    case 'ModifierAdded':
      return {
        ...state,
        meta: {
          ...state.meta,
          lastingModifiers: [...(state.meta.lastingModifiers ?? []), event.modifier],
        },
      };
    case 'SkillTestEnded':
      return { ...state, meta: withoutModifiersEndingAt(state.meta, 'test') };
    case 'InvestigatorRestricted': {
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
      return {
        ...state,
        meta: {
          ...state.meta,
          turn: { investigatorId: event.investigatorId },
        },
      };
    case 'ActionsAdjusted':
      return applyInvestigator(state, event, (inv) => ({
        ...inv,
        actionsRemaining: inv.actionsRemaining + event.delta,
      }));
    case 'ActionsSpent': {
      const spent = applyInvestigator(state, event, (inv) => ({
        ...inv,
        actionsRemaining: inv.actionsRemaining - event.amount,
      }));
      if (event.for.kind !== 'basic') return spent;
      const taken = takenNow(state, event.investigatorId, event.for.action);
      return {
        ...spent,
        meta: { ...spent.meta, actionsTaken: [...(spent.meta.actionsTaken ?? []), taken] },
      };
    }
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
      // RR "Lasting Effects": an effect "until the end of the turn" expires at that timing point,
      // before an "at the end of your turn" ability may initiate.
      return endTurn(
        {
          ...state,
          meta: withoutModifiersEndingAt(withoutRemindersEndingAt(state.meta, 'turn'), 'turn'),
        },
        event.investigatorId,
      );
    case 'StepsQueued':
      return {
        ...state,
        meta: {
          ...state.meta,
          queue: [...storedSteps(event), ...(state.meta.queue ?? [])],
        },
      };
    case 'StepResumed':
    case 'ActionDropped':
      return withoutFirstQueuedStep(state);
  }
}

/** Takes the step that resolves now off `GameMeta.queue`, dropping the queue once it is empty. */
function withoutFirstQueuedStep(state: GameState): GameState {
  const rest = state.meta.queue?.slice(1) ?? [];
  const meta = withoutKey(state.meta, 'queue');
  return { ...state, meta: rest.length > 0 ? { ...meta, queue: rest } : meta };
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
 * `state` without the lasting effects on the card `cardId` once it is out of play, its reminders
 * and its lasting modifiers (RR "Leaves Play"), whichever way it left: moved or defeated.
 */
function withoutLastingOnCardOutOfPlay(state: GameState, cardId: InstanceId): GameState {
  const reminded = withoutRemindersOnCardOutOfPlay(state, cardId);
  const card = reminded.cards[cardId];
  if (card === undefined || isInPlay(reminded, card)) return reminded;
  return { ...reminded, meta: withoutModifiersOn(reminded.meta, { cardId }) };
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
  // A location leaving play is in front of no one any more, wherever it comes back.
  const placed = to.kind === 'location' ? drawn : withoutKey(drawn, 'inFrontOf');
  // An explored location waits for the players to place it; once it moves, it has been.
  const kept = withoutKey(placed, 'exploredBy');
  // A location leaving play loses its flood token with its other tokens.
  const dried = to.kind === 'location' ? kept : withoutKey(kept, 'flood');
  return { ...state, cards: { ...state.cards, [cardId]: { ...dried, zone: to } }, order };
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

/** The phase's outstanding steps change: an enemy phase attack no longer listed is no longer asked. */
function applyPhaseSteps(state: GameState, steps: PhaseStep[]): GameState {
  const [step] = steps;
  const listed = step?.id === 'enemiesAttack' ? (step.attacks ?? []) : [];
  const ids = listed.map(({ enemyId, investigatorId }) =>
    attackDecisionId('enemyPhase', enemyId, investigatorId),
  );
  const pending = state.pending.filter(
    (d) => d.prompt !== attackPrompt('enemyPhase') || ids.includes(d.id),
  );
  return { ...state, pending, meta: { ...state.meta, steps } };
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

/** Replaces one card with `update(card)`; unknown cards leave the state as is. */
function updateCard(
  state: GameState,
  cardId: InstanceId,
  update: (card: CardInstance) => CardInstance,
): GameState {
  const card = state.cards[cardId];
  if (!card) return state;
  return { ...state, cards: { ...state.cards, [cardId]: update(card) } };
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

function applyConnectionChanged(state: GameState, e: ConnectionChanged): GameState {
  const map = state.board.maps[e.mapId];
  if (!map) return state;
  let changed: GameMap;
  switch (e.change) {
    case 'added':
      changed = { ...map, connections: [...map.connections, e.edge] };
      break;
    case 'removed':
      changed = { ...map, connections: map.connections.filter((edge) => !sameEdge(edge, e.edge)) };
      break;
    case 'cut':
      changed = { ...map, cutConnections: [...(map.cutConnections ?? []), e.edge] };
      break;
  }
  return {
    ...state,
    board: { ...state.board, maps: { ...state.board.maps, [e.mapId]: changed } },
  };
}

function applyDecisionRequested(state: GameState, e: DecisionRequested): GameState {
  const at = e.before === undefined ? -1 : state.pending.findIndex((d) => d.id === e.before);
  if (at === -1) return { ...state, pending: [...state.pending, e.decision] };
  return {
    ...state,
    pending: [...state.pending.slice(0, at), e.decision, ...state.pending.slice(at)],
  };
}

/** The steps of `e` as they are stored, each knowing the decisions it does not wait for. */
function storedSteps(e: StepsQueued): QueuedStep[] {
  const { over } = e;
  return over === undefined ? e.steps : e.steps.map((step) => ({ ...step, over }));
}

function applyMapAdded(state: GameState, e: MapAdded): GameState {
  return { ...state, board: { ...state.board, maps: { ...state.board.maps, [e.mapId]: e.map } } };
}

function applyLayoutCellSet(state: GameState, e: LayoutCellSet): GameState {
  const map = state.board.maps[e.mapId];
  if (!map) return state;
  const layout = { ...map.layout, [e.cardId]: e.at };
  return {
    ...state,
    board: { ...state.board, maps: { ...state.board.maps, [e.mapId]: { ...map, layout } } },
  };
}

function applyEmptySpace(state: GameState, e: EmptySpacePlaced | EmptySpaceRemoved): GameState {
  const map = state.board.maps[e.mapId];
  if (!map) return state;
  const others = (map.emptySpace ?? []).filter((cell) => !sameCell(cell, e.at));
  const emptySpace = e.type === 'EmptySpacePlaced' ? [...others, e.at] : others;
  return {
    ...state,
    board: { ...state.board, maps: { ...state.board.maps, [e.mapId]: { ...map, emptySpace } } },
  };
}

function applyMapLayoutShifted(state: GameState, e: MapLayoutShifted): GameState {
  const map = state.board.maps[e.mapId];
  if (!map) return state;
  const shifted = (cell: GridCell): GridCell => ({
    column: cell.column + e.by.column,
    row: cell.row + e.by.row,
  });
  const layout = mapValues(map.layout, shifted);
  return {
    ...state,
    board: {
      ...state.board,
      maps: {
        ...state.board.maps,
        [e.mapId]: {
          ...map,
          layout,
          ...(map.emptySpace === undefined ? {} : { emptySpace: map.emptySpace.map(shifted) }),
        },
      },
    },
  };
}

function applyFloodLevelChanged(state: GameState, e: FloodLevelChanged): GameState {
  return updateCard(state, e.locationId, (card) =>
    e.to === 'unflooded' ? withoutKey(card, 'flood') : { ...card, flood: e.to },
  );
}

function applyLocationExplored(state: GameState, e: LocationExplored): GameState {
  return updateCard(state, e.cardId, (card) => ({ ...card, exploredBy: e.investigatorId }));
}

function applyLocationPutInFrontOf(state: GameState, e: LocationPutInFrontOf): GameState {
  return updateCard(state, e.cardId, (card) => ({ ...card, inFrontOf: e.investigatorId }));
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

/** Replaces the event's investigator with `update(investigator)`; unknown IDs leave the state as is. */
function applyInvestigator(
  state: GameState,
  event: { investigatorId: Investigator['id'] },
  update: (investigator: Investigator) => Investigator,
): GameState {
  return {
    ...state,
    investigators: state.investigators.map((inv) =>
      inv.id === event.investigatorId ? update(inv) : inv,
    ),
  };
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
