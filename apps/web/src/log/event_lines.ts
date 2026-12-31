import { keyWord } from '../tokens/keyName';
import type { TFunction } from 'i18next';
import type {
  PursuitArea,
  CardCode,
  CardMoved,
  EngineContext,
  Event,
  GameState,
  InstanceId,
  InvestigatorId,
  InvestigatorRestricted,
  ModifierAdded,
  EventType,
  PlayerCardCommand,
  SealHolder,
  SkillTestResolved,
  TokenKind,
  Zone,
} from '@arkham/engine';
import { campaign, isInPlay, shownName, type StoryValue, weaknessTraits } from '@arkham/engine';
import { assertNever, romanNumeral } from '@arkham/util';
import { plainCardText } from '../catalog/cardText';
import { cardTypeList } from '../catalog/card_type_list';
import { reminderWords } from '../screens/reminder_words';

/** Printed names of the cards and investigators an event refers to. */
export interface Names {
  card(id: InstanceId): string;
  /** The printed name of the card `code`, for an event that names a card by its code. */
  printed(code: CardCode): string;
  investigator(id: InvestigatorId): string;
}

/** The names of the cards (as the table sees them now, `shownName`) and investigators of `state`. */
export function namesIn(ctx: EngineContext, state: GameState): Names {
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

/** The events of the types `T`. */
type EventOf<T extends EventType> = Extract<Event, { type: T }>;

/** The events about the scenario, its agenda, act and encounter deck, and the round, told by `scenarioLine`. */
const SCENARIO_EVENTS = [
  'ScenarioStarted',
  'ScenarioEnded',
  'AgendaAdvanced',
  'AgendaAdvanceHeld',
  'ActAdvanced',
  'StageCardFlippedBack',
  'EncounterCardDrawn',
  'LocationExplored',
  'SurgeGained',
  'DrawerChanged',
  'EnemySpawnBlocked',
  'IncursionResolved',
  'ScenarioCounterChanged',
  'CampaignStoryRecorded',
  'SupplyRecorded',
  'SupplyCrossedOff',
  'TraumaSuffered',
  'NoteWritten',
  'RevelationResolved',
  'PhaseChanged',
  'RoundEnded',
  'EmptySpacePlaced',
  'EmptySpaceRemoved',
  'TurnStarted',
  'TurnEnded',
] as const satisfies readonly EventType[];

/** The events about cards, tokens, keys and reminders on the table, told by `cardLine`. */
const CARD_EVENTS = [
  'DeckShuffled',
  'CardMoved',
  'CardFlipped',
  'CardCodeChanged',
  'TokensChanged',
  'ChaosBagChanged',
  'ChaosTokenSealed',
  'PlayerCardAttached',
  'AssetPutIntoPlay',
  'AssetDefeated',
  'ChaosTokenReleased',
  'CardMarked',
  'CardBlanked',
  'FloodLevelChanged',
  'BarriersChanged',
  'ConnectedUntil',
  'ReminderAdded',
  'ReminderRemoved',
  'PickedAtRandom',
  'KeyMoved',
  'ModifierAdded',
] as const satisfies readonly EventType[];

/** The events about what an investigator did or an enemy did to them, told by `investigatorOrEnemyLine`. */
const INVESTIGATOR_OR_ENEMY_EVENTS = [
  'InvestigatorMoved',
  'VehicleEntered',
  'DriverChosen',
  'VehicleLeft',
  'InvestigatorDefeated',
  'InvestigatorResigned',
  'LeadInvestigatorChanged',
  'HauntedResolved',
  'CardActionUsed',
  'AbilityUsed',
  'CommandDeferred',
  'CluesDiscovered',
  'SkillTestResolved',
  'EnemyEngaged',
  'EnemyAttacked',
  'EnemyEvaded',
  'EnemyDefeated',
  'InvestigatorRestricted',
] as const satisfies readonly EventType[];

/** Whether `event` is one of `types`, narrowing it to them. */
function isOneOf<T extends EventType>(event: Event, types: readonly T[]): event is EventOf<T> {
  return (types as readonly EventType[]).includes(event.type);
}

/**
 * The line for one event, or none for bookkeeping; `area` names the scenario's pursuit zone, The
 * Depths of Yoth's pursuit area or Innsmouth's depths.
 */
export function eventLine(
  t: TFunction,
  names: Names,
  state: GameState,
  event: Event,
  area: PursuitArea,
): string | undefined {
  if (isOneOf(event, SCENARIO_EVENTS)) return scenarioLine(t, names, event);
  if (isOneOf(event, CARD_EVENTS)) return cardLine(t, names, state, event, area);
  if (isOneOf(event, INVESTIGATOR_OR_ENEMY_EVENTS)) return investigatorOrEnemyLine(t, names, event);
  switch (event.type) {
    // The players see the question in the decision dialog and its answer in the lines that follow;
    // the rest is the engine's own bookkeeping, or a notice the play screen shows by itself.
    case 'MapAdded':
    case 'LayoutCellSet':
    case 'MapLayoutShifted':
    case 'LocationCovered':
    case 'ExplorationBegan':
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

/** The line for one of the events about the scenario, its agenda, act and encounter deck, and the round. */
function scenarioLine(
  t: TFunction,
  names: Names,
  event: EventOf<(typeof SCENARIO_EVENTS)[number]>,
): string | undefined {
  switch (event.type) {
    case 'ScenarioStarted':
      return t('log.scenarioStarted');
    case 'ScenarioEnded':
      return event.resolution === undefined
        ? t('log.scenarioEndedUnresolved')
        : t('log.scenarioEnded', { resolution: event.resolution });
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
    case 'IncursionResolved':
      return t('log.incursion', { location: names.card(event.locationId) });
    case 'ScenarioCounterChanged':
      if (event.from === undefined)
        return t('log.counterAdded', { name: event.name, to: event.to });
      if (event.to === undefined) return t('log.counterRemoved', { name: event.name });
      return t('log.counterChanged', { name: event.name, from: event.from, to: event.to });
    case 'CampaignStoryRecorded':
      return storyLine(t, event.key, event.value);
    case 'SupplyRecorded':
      return t('log.supplyRecorded', {
        investigator: names.investigator(event.investigatorId),
        supply: t(`supplies.${event.supply}`),
      });
    case 'SupplyCrossedOff':
      return t('log.supplyCrossedOff', {
        investigator: names.investigator(event.investigatorId),
        supply: t(`supplies.${event.supply}`),
      });
    case 'TraumaSuffered':
      return t(`log.traumaSuffered.${event.trauma}`, {
        investigator: names.investigator(event.investigatorId),
      });
    case 'NoteWritten':
      return t('log.note', { text: event.text });
    case 'RevelationResolved':
      // Resolving is the usual answer, which the revelation's own effects already show.
      if (!event.cancelled) return undefined;
      return t('log.revelationCancelled', {
        investigator: names.investigator(event.investigatorId),
        card: names.card(event.cardId),
      });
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
    default:
      return assertNever(event);
  }
}

/** The line for one of the events about cards, tokens, keys and reminders on the table. */
function cardLine(
  t: TFunction,
  names: Names,
  state: GameState,
  event: EventOf<(typeof CARD_EVENTS)[number]>,
  area: PursuitArea,
): string | undefined {
  switch (event.type) {
    case 'DeckShuffled':
      return shuffledLine(t, event.zone);
    case 'CardMoved':
      return cardMovedLine(t, names, event, area);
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
    case 'CardMarked':
      return t('log.cardMarked', {
        card: names.card(event.cardId),
        mark: t(`cardMarks.${event.mark}`),
      });
    case 'CardBlanked':
      return t('log.blanked', { card: names.card(event.cardId) });
    case 'FloodLevelChanged':
      return t(`log.flooded.${event.to}`, { card: names.card(event.locationId) });
    case 'BarriersChanged': {
      const [one, other] = event.between.map((location) => names.card(location));
      return event.to === 0
        ? t('log.barriersCleared', { one, other })
        : t('log.barriers', { count: event.to, one, other });
    }
    case 'ConnectedUntil':
      return t(`log.connectedUntil.${event.connection.until}`, {
        one: names.card(event.connection.from),
        other: names.card(event.connection.to),
      });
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
    case 'ModifierAdded':
      return modifiedLine(t, names, event);
    default:
      return assertNever(event);
  }
}

/** The line for one of the events about what an investigator did or an enemy did to them. */
function investigatorOrEnemyLine(
  t: TFunction,
  names: Names,
  event: EventOf<(typeof INVESTIGATOR_OR_ENEMY_EVENTS)[number]>,
): string | undefined {
  switch (event.type) {
    case 'InvestigatorMoved':
      return t(event.from === undefined ? 'log.placedAt' : 'log.moved', {
        investigator: names.investigator(event.investigatorId),
        location: names.card(event.to),
      });
    case 'VehicleEntered':
    case 'VehicleLeft':
      return t(event.type === 'VehicleEntered' ? 'log.vehicleEntered' : 'log.vehicleLeft', {
        investigator: names.investigator(event.investigatorId),
        vehicle: names.card(event.vehicleId),
      });
    case 'DriverChosen':
      return t('log.driverChosen', {
        investigator: names.investigator(event.investigatorId),
        vehicle: names.card(event.vehicleId),
      });
    case 'InvestigatorDefeated':
      return t('log.defeated', { investigator: names.investigator(event.investigatorId) });
    case 'InvestigatorResigned':
      return t('log.resigned', { investigator: names.investigator(event.investigatorId) });
    case 'LeadInvestigatorChanged':
      return t('log.lead', { investigator: names.investigator(event.investigatorId) });
    case 'HauntedResolved':
      return t('log.haunted', {
        investigator: names.investigator(event.investigatorId),
        location: names.card(event.locationId),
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
    case 'InvestigatorRestricted':
      return restrictedLine(t, names, event);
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
function cardMovedLine(
  t: TFunction,
  names: Names,
  { cardId, from, to }: CardMoved,
  area: PursuitArea,
) {
  if (to.kind === 'location') return t('log.entersPlay', { card: names.card(cardId) });
  if (to.kind === 'pursuit') return t(`log.into.${area}`, { card: names.card(cardId) });
  if (to.kind !== 'atLocation') return undefined;
  const fromPlay = from.kind === 'atLocation' || from.kind === 'engaged';
  return t(fromPlay ? 'log.enemyMoved' : 'log.spawned', {
    enemy: names.card(cardId),
    location: names.card(to.locationId),
  });
}

/** The order the verbs of a restriction take in its log key, whatever order the card lists them. */
const VERB_ORDER = ['play', 'commit', 'discover', 'spend', 'draw', 'resource', 'parley'] as const;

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
    case 'DiscardHandWorth':
      return t(`log.playerCards.discardHandWorth.${command.of}`, {
        investigator,
        total: command.atLeast,
      });
    case 'DiscardEachCardOfType':
      return t('log.playerCards.discardEachOfType', {
        investigator,
        cards: cardTypeList(t, command.types),
      });
    case 'DiscardEachNonWeakness':
      return t('log.playerCards.discardEachNonWeakness', { investigator });
    case 'DiscardAndRedraw':
      return t('log.playerCards.discardAndRedraw', { investigator, count: command.extra });
    case 'DrawHandUpTo':
      return t('log.playerCards.drawHandUpTo', { investigator, count: command.cards });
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
    case 'ReadFlashback':
      return t('log.playerCards.flashback', {
        investigator,
        flashback: romanNumeral(command.flashback),
      });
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
