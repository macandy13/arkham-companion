import { handleResolveIncursion } from './breaches';
import { handleGiveKeys, handleMoveKey, handleTakeKeys } from './handle_keys';
import { handleModify } from './lasting_modifiers';
import { cardStats, printsAbilityOn, type EngineContext } from './cards';
import { handleUseAbility } from './ability_uses';
import type {
  ActionCommand,
  Advance,
  Command,
  CommandType,
  DrawCard,
  DrawEncounterCards,
  Explore,
  DrawWeakness,
} from './commands';
import { cardsInZone, requireCard } from './lookup';
import { requireInvestigator } from './investigators';
import { replay } from './reducer';
import { drawnZone } from './zone';
import {
  handleBeginEnemyAttack,
  handleDealEnemyAttack,
  handleEnemyAttacks,
} from './attacks_of_opportunity';
import { handleMarginEntry, handleRequestDecision, handleResolveDecision } from './decisions';
import { agendaThresholdDecision, handleHoldAgendaAdvance } from './doom';
import { handleAddReminder, handleBlankCard, handleRemoveReminder } from './reminders';
import { engagementsOnceFactsChange, readyEnemyEngagements } from './engagement';
import { handleMarkCard } from './handle_card_marks';
import { handleResolveHauntedAbilities } from './handle_haunted';
import { handleExhaustCard, handleReadyCard } from './handle_exhaust';
import { barriersChangedEvents } from './barriers';
import { handleChangeFloodLevel, handleRaiseBottommostFloods } from './handle_flood';
import { handleCaptureInvestigator, handleFreeInvestigator } from './handle_capture';
import { handleChooseDriver, handleEnterVehicle, handleLeaveVehicle } from './vehicles';
import { handlePickAtRandom, handleResolveAtRandom, pickedOutcome } from './handle_random';
import { handleConnectFromCosmos, handleDrawFromCosmos } from './cosmos';
import {
  handleCrossOffSupply,
  handleRecordCampaignStory,
  handleRecordSupply,
  handleSufferTrauma,
  handleWriteNote,
} from './handle_story';
import { handleChangeScenarioCounter, handleRemoveScenarioCounter } from './handle_counters';
import type { Event } from './events';
import { handleAttachPlayerCard } from './player_cards';
import { handlePutAssetIntoPlay } from './assets';
import {
  handleAddConnection,
  handleConnectUntil,
  handleAddMap,
  handleFinishExploration,
  handlePutLocationIntoPlay,
  handlePutLocationsBeside,
  handlePutColumnAhead,
  handleSetAsideRoadBehind,
  handleMoveLocationOnMap,
  handleLayLocationsInLine,
  handlePlaceEmptySpace,
  handleRemoveEmptySpace,
  handleRemoveLocation,
  handleRemoveConnection,
  handleRevealLocation,
} from './handle_board';
import { handleFlipCard, handleSwapCard } from './handle_card_sides';
import {
  handleDrawWeakness,
  handleDrawCard,
  handleDrawEncounterCards,
  handleGainSurge,
  handleResolveRevelation,
  handleResolveRevelationOf,
  handleChangeDrawer,
  handleShuffleEncounterDeck,
  handleShuffleScenarioDeck,
  handleCoverLocation,
  handleExplore,
  handleUncoverLocation,
  handleShuffleEncounterDiscard,
  handleDiscardEncounterCardsUntil,
  surgeDraw,
} from './handle_encounter';
import {
  handleDefeatEnemy,
  handleDisengageEnemy,
  handleEngageEnemy,
  handleEvadeEnemy,
  handleRetreatEnemy,
  handleMoveEnemy,
} from './handle_enemy';
import {
  handleAdjustInvestigator,
  deferToPlayers,
  handleDrawCards,
  handleSpendCluesAsGroup,
  handleGainResources,
  handleSpendResources,
  handleDefeatInvestigator,
  handleDiscoverClues,
  handleMoveInvestigator,
  handleSwapPlaces,
  handlePlayCard,
  handleRestrictInvestigator,
  handleSetLeadInvestigator,
  handleTakeDamageAndHorror,
  handleTakeDividedWounds,
} from './handle_investigator';
import { handleManualAdjust, handleMoveCard } from './handle_manual_adjust';
import {
  handleAdvance,
  handleBecomeActAndAgenda,
  handleReplaceStageDeck,
  handleOpenStageDeck,
  handleSkipToStage,
  handleFlipBackOver,
  handleResetDeck,
  handleEndScenario,
  handleChangeChaosBag,
  handleReleaseChaosToken,
  handleSealChaosToken,
} from './handle_scenario';
import { handleStartScenario } from './handle_start_scenario';
import { handleMoveTokens, handlePlaceDoomEvenly } from './handle_tokens';
import { handleMoveHunters } from './hunters';
import { attacksStillDue, handleNextPhase } from './phases';
import {
  handleEndSkillTest,
  handleFailedAttack,
  handleEvade,
  handleFight,
  handleInvestigate,
  handleTestSkill,
} from './skill_tests';
import { handleSpawnEnemy } from './spawn';
import type { GameState, HeldAction, QueuedStep } from './state';
import {
  handleAdjustActions,
  handleEndTurn,
  handleResign,
  handleSpendActions,
  handleStartTurn,
} from './turns';
import {
  cardActionCostSteps,
  cardActionOf,
  cardActionProvokes,
  cardActionSteps,
  handleUseCardAction,
} from './card_actions';

/**
 * Everything `handle` needs to know about one kind of command, in one place:
 * its handler and the policies the pipeline applies to it. Only `handle` is
 * required; every other field is off when absent, which is the case for most
 * commands.
 */
export interface CommandSpec<C extends Command> {
  /**
   * The command's own events, without the forced effects they trigger. Throws `CommandRejected`.
   * `strict` is false when a card asked for the command (`AskedByCard.source`): a handler that
   * refuses the players' command with nothing to do then does what it can instead.
   */
  handle(ctx: EngineContext, state: GameState, command: C, strict: boolean): Event[];
  /**
   * Set for corrections and setup, which are not game events: a location
   * set up revealed has no revelation to resolve, and fixing the board must
   * not resolve a card's forced effect again. Its `followUps` still run, as commands of their
   * own that do (a location setup reveals in play, `StartScenario.revealInPlay`).
   */
  firesNoTriggers?: true;
  /**
   * Accepted from outside while a decision is pending: corrections, and the
   * answer itself. Every other command would act on a state the pending
   * decision is about to change. Follow-ups always run, because they belong
   * to the chain that is allowed.
   */
  allowedWhilePending?: true;
  /**
   * A change to an investigator's own counters that a card's cost or effect asks for in a player
   * window while the game asks something (a resource spent on Hyperawareness during a skill test,
   * horror taken as a cost): accepted from outside while any decision is pending, unless it would
   * defeat an investigator then (`handle`), as their leaving would strand the open question; the
   * players answer it first. A by-hand step (`byHand`) may still defeat while a `byHand` decision
   * waits, as that decision waits for exactly such steps.
   */
  paysWhilePending?: true;
  /**
   * Accepted from outside once the scenario has ended (`GameMeta.ended`):
   * the players may still correct the final board, since a miscounted clue
   * changes what goes to the victory display. Undo works on the log, outside
   * `handle`.
   */
  allowedAfterEnd?: true;
  /**
   * A step the players take by hand on the board (move a card, put a reminder, place tokens, put a
   * location into play, spawn an enemy): accepted from outside while a `byHand` or `reverseSide`
   * decision is pending, since that decision waits for exactly these (a drawn card the game runs
   * no rules of, MH.8b; an advancing agenda's or act's reverse side, `reverseSideDecision`). Steps
   * that draw or explore are left out, as a draw's revelation belongs to the drawer's turn.
   */
  byHand?: true;
  /**
   * What a fast card, a free ability or a reaction does besides the by-hand steps (a fight, an
   * evasion, a card played or used): accepted from outside, like those, while the pending decision
   * stands at a player window (`opensPlayerWindow`), as long as it costs no action.
   */
  inPlayerWindow?: true;
  /**
   * The command as an action that provokes attacks of opportunity, if it is
   * one (`ActionCommand.asAction`); `handle` asks only for a player command
   * in that investigator's own turn (`isOwnTurnAction`). `Fight` and `Evade`
   * never provoke: the rules exempt them, and neither does a free action (`asAction: 'free'`).
   * `SpendActions` does not either: the engine plays one to pay each action command
   * (`actionPayment`), so treating it as an action would ask twice for the same action. The
   * actions on player cards are commands of their own taken `asAction`
   * (`GainResources`, `DrawCards`, `PlayCard`), so they provoke once.
   */
  provokes?(command: C, ctx: EngineContext, state: GameState): HeldAction | undefined;
  /**
   * Set when `handle` checks the action and pays the card's own costs, and its effects are all in
   * `continueWith`. Attacks of opportunity are made once all costs are paid (Rules Reference,
   * "Attack of Opportunity"), so these events come before them, and only the effects wait. The
   * payment's events must open no windows, as nothing but `costSteps` resolves between it and the
   * attacks, and `continueWith` must not read them: the resumed action passes it none.
   */
  paysBeforeAttacks?: true;
  /**
   * What the command still costs after its own events, as card effects that can ask something
   * ("Take 1 horror:"): resolved before `continueWith` and, for an action that provokes, before
   * the attacks of opportunity (`QueuedStep`'s `attacksOfOpportunity`). Needs
   * `paysBeforeAttacks`: the held action goes on as paid.
   */
  costSteps?(command: C, ctx: EngineContext, state: GameState): Continuation[];
  /**
   * The steps of a command that may only be taken when they change the game state: an ability
   * can't be initiated when its effect can't (Rules Reference, "Triggered Abilities"). `handle`
   * dry-runs them on the state the command is handled in and rejects the command
   * (`changesNothing`) when they emit no event, so "Heal 3 damage" isn't taken, and its limit
   * isn't used up, with no damage to heal.
   */
  mustChangeState?(command: C, ctx: EngineContext, state: GameState): Continuation[];
  /**
   * Commands the command's own events (`own`) call for, run as follow-ups once those events'
   * forced effects have: the options a random pick took (`ResolveAtRandom`), the rest of an exploration that began (`Explore`).
   */
  followUps?(command: C, own: readonly Event[]): readonly Command[];
  /**
   * The rest of a command whose rules continue only after the forced effects
   * of its own events (`own`) have resolved. `handle` runs these steps after
   * those effects, and stores them while one of the effects asks the players
   * something. `state` is the state the command was handled in.
   */
  continueWith?(
    command: C,
    own: readonly Event[],
    ctx: EngineContext,
    state: GameState,
  ): Continuation[];
}

/**
 * One step of a resolution (`handle`): a `QueuedStep`, or the next of the
 * outstanding phase steps after `NextPhase`. A phase step is never stored:
 * once one waits for the players, they go on with the next "Next".
 */
export type Step = QueuedStep | { kind: 'phaseStep'; origin?: CommandType };

/** The steps a command's spec continues with (`CommandSpec.continueWith`). */
export type Continuation = Exclude<Step, { kind: 'command' | 'action' }>;

/**
 * `Advance`, continued: the advanced card is replaced
 * once its reverse side has resolved (`completeAdvance`).
 */
function finishAdvance(command: Advance, own: readonly Event[]): Continuation[] {
  const advanced = own.find(
    (event) => event.type === 'AgendaAdvanced' || event.type === 'ActAdvanced',
  );
  return advanced ? [{ kind: 'finishAdvance', command, cardId: advanced.cardId }] : [];
}

/**
 * `DrawCard`, `DrawWeakness` and the last card of `DrawEncounterCards`, continued: the drawn card
 * is placed once its revelation has resolved, then a surge draws the next card, and once that is
 * resolved too the abilities "after you draw" it follow (`drawResolved`).
 */
function placeDrawnCard(
  _command: DrawCard | DrawWeakness | DrawEncounterCards | Explore,
  own: readonly Event[],
): Continuation[] {
  const drawn = own.find((event) => event.type === 'EncounterCardDrawn');
  const surge = surgeDraw(own);
  return [
    ...(drawn ? [{ kind: 'placeDrawnCard' as const, drawn }] : []),
    ...(surge ? [{ kind: 'surge' as const, draw: surge }] : []),
    ...(drawn ? [{ kind: 'drawResolved' as const, drawn }] : []),
  ];
}

/**
 * `Explore`, continued: a treachery is placed like any draw (`placeDrawnCard`), and an exploration
 * that found no location is over then (`explorationOver`). One that only began goes on as a
 * follow-up of its own (`exploreOnceBegun`), one that asks about its cost once that is answered, and one that found a location ends as it is placed.
 */
function continueExploration(
  command: Explore,
  own: readonly Event[],
  ctx: EngineContext,
  state: GameState,
): Continuation[] {
  const placed = placeDrawnCard(command, own);
  const { investigatorId } = command;
  const { locationId } = requireInvestigator(state, investigatorId);
  // Only the question about a cost comes before any card (`costWhileHere`).
  const asksFirst = own[0]?.type === 'DecisionRequested';
  const goesOn = own.some(
    ({ type }) =>
      type === 'ExplorationBegan' || type === 'LocationExplored' || type === 'ExplorationEnded',
  );
  if (asksFirst || goesOn || locationId === undefined) return placed;
  const { code } = requireCard(state.cards, locationId);
  return printsAbilityOn(cardStats(ctx.cards, code), 'exploredFrom')
    ? [...placed, { kind: 'explorationOver', locationId, investigatorId }]
    : placed;
}

/** The Explore that draws its cards after the abilities `ExplorationBegan` opened (`Explore.begun`). */
function exploreOnceBegun(command: Explore, own: readonly Event[]): Explore[] {
  return own.some(({ type }) => type === 'ExplorationBegan') ? [{ ...command, begun: true }] : [];
}

/**
 * `DrawEncounterCards`, continued: its last card is placed like any draw (`placeDrawnCard`), and
 * once no drawn card waits any more, its "Then" effects follow (`thenAfterDraw`), before what
 * comes "after you draw" that last card (Rules Reference, "Then").
 */
function continueDrawnTogether(
  command: DrawEncounterCards,
  own: readonly Event[],
  _ctx: EngineContext,
  state: GameState,
): Continuation[] {
  const placed = placeDrawnCard(command, own);
  // Rules Reference, "Then": a draw short of its count did not resolve in full, so no "Then".
  const drawnNow = own.filter((event) => event.type === 'CardMoved' && event.to.kind === 'drawn');
  const short = command.count !== undefined && drawnNow.length < command.count;
  const then = short ? [] : (command.then ?? []);
  const stillWaiting = cardsInZone(replay(own, state), drawnZone).length > 0;
  if (then.length === 0 || stillWaiting) return placed;
  const thenAfterDraw = {
    kind: 'thenAfterDraw' as const,
    investigatorId: command.investigatorId,
    then,
  };
  return [
    ...placed.filter(({ kind }) => kind !== 'drawResolved'),
    thenAfterDraw,
    ...placed.filter(({ kind }) => kind === 'drawResolved'),
  ];
}

/** `provokes` of the action commands: the command when the players took it as an action. */
function asAction<C extends HeldAction & ActionCommand>(command: C): C | undefined {
  return command.asAction === true ? command : undefined;
}

/** One spec per command type; the mapped type makes a missing or mistyped entry a type error. */
type CommandSpecs = { readonly [K in Command['type']]: CommandSpec<Extract<Command, { type: K }>> };

/** The commands, in the order of the `Command` union; see `CommandSpec` for what each field means. */
const COMMAND_SPECS: CommandSpecs = {
  StartScenario: {
    handle: handleStartScenario,
    firesNoTriggers: true,
    // Revealed as in play, so the location's "when revealed" effects resolve.
    followUps: (command) =>
      (command.revealInPlay ?? []).map((locationId) => ({ type: 'RevealLocation', locationId })),
  },
  ManualAdjust: {
    handle: handleManualAdjust,
    firesNoTriggers: true,
    allowedWhilePending: true,
    allowedAfterEnd: true,
  },
  MoveCard: { handle: (ctx, state, command) => handleMoveCard(ctx, state, command), byHand: true },
  AddMap: { handle: handleAddMap },
  PutLocationIntoPlay: { handle: handlePutLocationIntoPlay, byHand: true },
  FinishExploration: { handle: handleFinishExploration },
  PutLocationsBeside: { handle: handlePutLocationsBeside },
  PutColumnAhead: { handle: handlePutColumnAhead },
  SetAsideRoadBehind: { handle: (ctx, state) => handleSetAsideRoadBehind(ctx, state) },
  // The map's layout and connections are the players' to fix whenever they are wrong, as a card
  // says or a misread one needs, also while the game asks them something (an enemy phase attack).
  MoveLocationOnMap: {
    handle: (_ctx, state, command) => handleMoveLocationOnMap(state, command),
    byHand: true,
    allowedWhilePending: true,
  },
  LayLocationsInLine: { handle: handleLayLocationsInLine },
  PlaceEmptySpace: { handle: (_ctx, state, command) => handlePlaceEmptySpace(state, command) },
  RemoveEmptySpace: { handle: (_ctx, state, command) => handleRemoveEmptySpace(state, command) },
  RemoveLocation: { handle: handleRemoveLocation, byHand: true },
  AddConnection: { handle: handleAddConnection, byHand: true, allowedWhilePending: true },
  ConnectUntil: { handle: (_ctx, state, command) => handleConnectUntil(state, command) },
  RemoveConnection: { handle: handleRemoveConnection, byHand: true, allowedWhilePending: true },
  RevealLocation: { handle: handleRevealLocation, byHand: true },
  FlipCard: { handle: handleFlipCard, byHand: true },
  SwapCard: { handle: handleSwapCard, byHand: true },
  MoveInvestigator: {
    byHand: true,
    handle: handleMoveInvestigator,
    provokes: asAction,
  },
  GainResources: {
    handle: handleGainResources,
    inPlayerWindow: true,
    provokes: asAction,
  },
  SpendResources: {
    handle: (_ctx, state, command) => handleSpendResources(state, command),
    allowedWhilePending: true,
  },
  DrawCards: { handle: handleDrawCards, inPlayerWindow: true, provokes: asAction },
  SearchDeck: { handle: deferToPlayers },
  DiscardFromHand: { handle: deferToPlayers },
  DiscardFromDeck: { handle: deferToPlayers },
  DigForWeakness: { handle: deferToPlayers },
  ShuffleWeaknessIntoDeck: { handle: deferToPlayers },
  DiscardHandDownTo: { handle: deferToPlayers },
  DiscardHandWorth: { handle: deferToPlayers },
  DiscardEachNonWeakness: { handle: deferToPlayers },
  DiscardAndRedraw: { handle: deferToPlayers },
  DrawHandUpTo: { handle: deferToPlayers },
  DiscardEachCardOfType: { handle: deferToPlayers },
  DiscardAsset: { handle: deferToPlayers },
  HealAsset: { handle: deferToPlayers },
  DamageAsset: { handle: deferToPlayers },
  ShuffleAssetIntoDeck: { handle: deferToPlayers },
  ReadCodexEntry: { handle: deferToPlayers },
  ReadFlashback: { handle: deferToPlayers },
  TakeRandomBasicWeakness: { handle: deferToPlayers },
  SpendCluesAsGroup: { handle: handleSpendCluesAsGroup },
  PlayCard: {
    handle: handlePlayCard,
    inPlayerWindow: true,
    provokes: asAction,
    paysBeforeAttacks: true,
    continueWith: (command) => [{ kind: 'playByHand', command }],
  },
  AdjustInvestigator: {
    byHand: true,
    paysWhilePending: true,
    handle: handleAdjustInvestigator,
  },
  // The by-hand page's one-tap wounds of a drawn card (`CardStats.revelationWounds`).
  TakeDamageAndHorror: { handle: handleTakeDamageAndHorror, byHand: true },
  TakeDividedWounds: { handle: (_ctx, state, command) => handleTakeDividedWounds(state, command) },
  DefeatInvestigator: {
    handle: handleDefeatInvestigator,
  },
  DiscoverClues: { handle: handleDiscoverClues, byHand: true },
  ChangeChaosBag: {
    handle: (_ctx, state, command) => handleChangeChaosBag(state, command),
    byHand: true,
  },
  SealChaosToken: {
    handle: (_ctx, state, command) => handleSealChaosToken(state, command),
    byHand: true,
  },
  AttachPlayerCard: { handle: handleAttachPlayerCard, byHand: true },
  // An asset the players put into play at the table and forgot to add is a fix to the board, needed
  // whenever it comes up, also while the game asks something (a treachery's choice, an attack whose
  // wounds the ally should soak).
  PutAssetIntoPlay: { handle: handlePutAssetIntoPlay, byHand: true, allowedWhilePending: true },
  DrawWeakness: {
    handle: handleDrawWeakness,
    // As for an encounter draw, the revelation resolves before the card is placed.
    continueWith: placeDrawnCard,
  },
  ReleaseChaosToken: {
    byHand: true,
    handle: (_ctx, state, command) => handleReleaseChaosToken(state, command),
  },
  MoveTokens: { handle: handleMoveTokens, byHand: true },
  PlaceDoomEvenly: { handle: handlePlaceDoomEvenly },
  Advance: {
    handle: handleAdvance,
    // The reverse side resolves before the next card becomes current.
    continueWith: finishAdvance,
  },
  ResetDeck: { handle: handleResetDeck },
  BecomeActAndAgenda: { handle: (_ctx, state, cmd) => handleBecomeActAndAgenda(state, cmd) },
  ReplaceStageDeck: { handle: handleReplaceStageDeck },
  OpenStageDeck: { handle: handleOpenStageDeck },
  SkipToStage: { handle: handleSkipToStage },
  FlipBackOver: { handle: (_ctx, state, command) => handleFlipBackOver(state, command) },
  EndScenario: { handle: (_ctx, _state, command) => handleEndScenario(command) },
  GainSurge: { handle: (_ctx, state, command) => handleGainSurge(state, command) },
  BlankCard: { handle: (_ctx, state, command) => handleBlankCard(state, command), byHand: true },
  PickAtRandom: {
    handle: (_ctx, state, command) => handlePickAtRandom(state, command),
    byHand: true,
  },
  ResolveAtRandom: {
    handle: (_ctx, state, command) => handleResolveAtRandom(command, state),
    followUps: pickedOutcome,
  },
  ChangeScenarioCounter: {
    byHand: true,
    handle: (_ctx, state, command) => handleChangeScenarioCounter(state, command),
  },
  RecordCampaignStory: {
    byHand: true,
    handle: (_ctx, state, command) => handleRecordCampaignStory(state, command),
  },
  SufferTrauma: { handle: (_ctx, state, command) => handleSufferTrauma(state, command) },
  RecordSupply: { handle: (_ctx, state, command) => handleRecordSupply(state, command) },
  CrossOffSupply: { handle: (_ctx, state, command) => handleCrossOffSupply(state, command) },
  WriteNote: {
    handle: (_ctx, _state, command) => handleWriteNote(command),
    // A note records what the players see, often a question on screen or the end of the game.
    allowedWhilePending: true,
    allowedAfterEnd: true,
  },
  RemoveScenarioCounter: {
    byHand: true,
    handle: (_ctx, state, command) => handleRemoveScenarioCounter(state, command),
  },
  UseAbility: { handle: handleUseAbility },
  ResolveRevelation: {
    handle: (ctx, state, command) => handleResolveRevelation(ctx, state, command),
  },
  ResolveRevelationOf: { handle: handleResolveRevelationOf },
  ChangeDrawer: { handle: handleChangeDrawer, allowedWhilePending: true },
  ShuffleEncounterDiscard: {
    handle: (ctx, state, cmd) => handleShuffleEncounterDiscard(ctx, state, cmd),
  },
  DiscardEncounterCardsUntil: { handle: handleDiscardEncounterCardsUntil },
  ShuffleEncounterDeck: {
    handle: (_ctx, state, cmd) => handleShuffleEncounterDeck(state, cmd),
    byHand: true,
  },
  ShuffleScenarioDeck: {
    handle: (_ctx, state, cmd) => handleShuffleScenarioDeck(state, cmd),
    byHand: true,
  },
  MoveKey: { handle: (_ctx, state, cmd) => handleMoveKey(state, cmd), byHand: true },
  ResolveIncursion: { handle: handleResolveIncursion },
  TakeKeys: { handle: (ctx, state, cmd) => handleTakeKeys(ctx, state, cmd), byHand: true },
  GiveKeys: {
    handle: (_ctx, state, cmd) => handleGiveKeys(state, cmd),
    provokes: asAction,
    byHand: true,
  },
  EngageReadyEnemies: { handle: readyEnemyEngagements },
  // `handle` turns it into an `ability` step before any handler would see it.
  ResolveEffect: { handle: () => [] },
  SpawnEnemy: { handle: handleSpawnEnemy, byHand: true },
  // The card's revelation resolves before the card is placed.
  DrawCard: { handle: handleDrawCard, continueWith: placeDrawnCard },
  // A treachery an exploration draws is placed like any drawn card once its revelation resolved.
  Explore: {
    handle: handleExplore,
    followUps: exploreOnceBegun,
    continueWith: continueExploration,
  },
  DrawFromCosmos: { handle: handleDrawFromCosmos },
  ConnectFromCosmos: { handle: handleConnectFromCosmos },
  CoverLocation: { handle: handleCoverLocation },
  UncoverLocation: { handle: handleUncoverLocation },
  DrawEncounterCards: { handle: handleDrawEncounterCards, continueWith: continueDrawnTogether },
  EngageEnemy: {
    handle: handleEngageEnemy,
    inPlayerWindow: true,
    // The other engaged enemies attack: the one being engaged is not engaged yet, and a massive
    // one cannot be engaged (`massiveNotEngageable`). An engagement by rule (entering a location
    // with a ready enemy) is part of the move, not an `EngageEnemy`.
    provokes: asAction,
  },
  DisengageEnemy: { handle: handleDisengageEnemy, byHand: true },
  DefeatEnemy: { handle: handleDefeatEnemy, byHand: true },
  ExhaustCard: { handle: handleExhaustCard, byHand: true },
  ChangeFloodLevel: {
    handle: (ctx, state, cmd) => handleChangeFloodLevel(ctx, state, cmd),
    byHand: true,
  },
  RaiseBottommostFloods: { handle: handleRaiseBottommostFloods },
  ChangeBarriers: { handle: barriersChangedEvents, byHand: true },
  CaptureInvestigator: { handle: handleCaptureInvestigator, byHand: true },
  FreeInvestigator: {
    handle: (_ctx, state, cmd) => handleFreeInvestigator(state, cmd),
    byHand: true,
  },
  // The Vehicles rule's [fast] ability, which an investigator may use in any player window.
  EnterVehicle: { handle: handleEnterVehicle, inPlayerWindow: true },
  LeaveVehicle: { handle: handleLeaveVehicle, inPlayerWindow: true },
  ChooseDriver: { handle: handleChooseDriver, byHand: true },
  MarkCard: { handle: handleMarkCard },
  ResolveHauntedAbilities: { handle: handleResolveHauntedAbilities },
  RetreatEnemy: { handle: handleRetreatEnemy },
  EvadeEnemy: { handle: handleEvadeEnemy, byHand: true },
  SwapPlaces: { handle: handleSwapPlaces, byHand: true },
  ReadyCard: { handle: handleReadyCard, byHand: true },
  MoveEnemy: { handle: handleMoveEnemy, byHand: true },
  MoveHunters: { handle: handleMoveHunters },
  RequestDecision: { handle: handleRequestDecision },
  TestSkill: { handle: handleTestSkill },
  ForEachPoint: { handle: handleMarginEntry },
  ByMargin: { handle: handleMarginEntry },
  ResolveDecision: {
    handle: (_ctx, state, command) => handleResolveDecision(state, command),
    allowedWhilePending: true,
  },
  CheckDoomThreshold: { handle: (ctx, state) => agendaThresholdDecision(ctx, state) },
  HoldAgendaAdvance: { handle: (_ctx, _state, command) => handleHoldAgendaAdvance(command) },
  AddReminder: {
    handle: (ctx, state, command) => {
      const added = handleAddReminder(state, command);
      return [...added, ...engagementsOnceFactsChange(ctx, state, added)];
    },
    byHand: true,
  },
  RemoveReminder: {
    handle: (ctx, state, command) => {
      const removed = handleRemoveReminder(state, command);
      return [...removed, ...engagementsOnceFactsChange(ctx, state, removed)];
    },
    byHand: true,
  },
  NextPhase: {
    handle: (ctx, state) => handleNextPhase(ctx, state),
    continueWith: () => [{ kind: 'phaseStep' }],
  },
  StartTurn: { handle: (_ctx, state, command) => handleStartTurn(state, command) },
  EndTurn: { handle: (_ctx, state, command, strict) => handleEndTurn(state, command, strict) },
  Resign: { handle: handleResign },
  UseCardAction: {
    handle: handleUseCardAction,
    inPlayerWindow: true,
    provokes: (command, ctx, state) =>
      cardActionProvokes(cardActionOf(ctx, state, command)) ? command : undefined,
    paysBeforeAttacks: true,
    mustChangeState: (command, ctx, state) => cardActionSteps(ctx, state, command),
    costSteps: (command, ctx, state) => cardActionCostSteps(ctx, state, command),
    continueWith: (command, _own, ctx, state) => cardActionSteps(ctx, state, command),
  },
  SetLeadInvestigator: {
    handle: (_ctx, state, command) => handleSetLeadInvestigator(state, command),
  },
  AdjustActions: {
    handle: (_ctx, state, command, strict) => handleAdjustActions(state, command, strict),
  },
  Modify: { handle: handleModify },
  RestrictInvestigator: {
    handle: (_ctx, state, command) => handleRestrictInvestigator(state, command),
  },
  SpendActions: { handle: (_ctx, state, command) => handleSpendActions(state, command) },
  BeginEnemyAttack: { handle: handleBeginEnemyAttack },
  DealEnemyAttack: {
    handle: handleDealEnemyAttack,
    // An enemy phase attack exhausts its enemy once the abilities the attack triggered have
    // resolved; one that was no longer due when answered was never made, so nothing exhausts.
    continueWith: (command, _own, ctx, handledIn) =>
      command.kind === 'enemyPhase' &&
      attacksStillDue(ctx, handledIn).some(
        (due) => due.enemyId === command.enemyId && due.investigatorId === command.investigatorId,
      )
        ? [{ kind: 'exhaustAfterAttack', enemyId: command.enemyId }]
        : [],
  },
  EnemyAttacks: { handle: handleEnemyAttacks },
  Investigate: { handle: handleInvestigate, inPlayerWindow: true, provokes: asAction },
  Fight: { handle: handleFight, inPlayerWindow: true },
  Evade: { handle: handleEvade, inPlayerWindow: true },
  FailedAttack: { handle: handleFailedAttack },
  EndSkillTest: { handle: handleEndSkillTest },
};

/** The spec of `command`'s type (`CommandSpec`). */
export function commandSpec<C extends Command>(command: C): CommandSpec<C> {
  // TypeScript cannot correlate `command.type` with the mapped entry; `CommandSpecs` guarantees it.
  return COMMAND_SPECS[command.type] as unknown as CommandSpec<C>;
}
