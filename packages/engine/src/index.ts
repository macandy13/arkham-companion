export const PACKAGE_NAME = '@arkham/engine';

export * from './ids';
export * from './zone';
export * from './rng';
export * from './state';
export * from './map';
export * from './spawn';
export type * from './scenario';
export * from './cards';
export * from './modifiers';
export * from './scopes';
export * from './restrictions';
export type { Reminder, ReminderEnd, ReminderHolder, WordedReminder } from './reminders';
export type { ReminderTrigger } from './reminders_due';
export * from './action_costs';
export * from './enter_costs';
export * from './blank_cards';
export * from './game_builder';
export * from './investigator_cards';
export * from './keywords';
export * from './commands';
export * from './player_effects';
export * from './events';
export { apply, replay } from './reducer';
export { handle, type CausedEvents } from './handle';
export { type ChangeCause } from './change_cause';
export { DEFAULT_RELIANCE, RELIANCES, showsNotice, type Reliance } from './reliance';
export { changeNotices, noticeKindOf, type ChangeNotice, type NoticeKind } from './change_notices';
export { locationsMatching, neighbours, openConnections, shortestPaths } from './board';
export {
  cardsInZones,
  currentCard,
  locationOfCard,
  matchesStats,
  shownName,
  zoneOf,
  type CardFilter,
} from './lookup';
export {
  byAny,
  byCode,
  byId,
  byName,
  cardMatcher,
  describeMatcher,
  enemyMatcher,
  enemyMatching,
  investigatorMatcher,
  matchingCards,
  matchingInvestigators,
  type AnyIdentifierMatcher,
  type CardMatcher,
  type CardRef,
  type CodeMatcher,
  type EnemyMatcher,
  type EnemyNarrowingMatcher,
  type EnemyRef,
  type InstanceIdMatcher,
  type InvestigatorIdMatcher,
  type InvestigatorMatcher,
  type InvestigatorRef,
  type NameMatcher,
} from './card_matchers';
export {
  BoardView,
  boardView,
  TableError,
  type ActAdvance,
  type AdvanceTarget,
  type ActView,
  type AgendaView,
  type CardActionView,
  type CluePayerView,
  type PrintedActionView,
  type CardFaceView,
  type HostChange,
  cannotGainResources,
  type CardPlaceView,
  type CardTokens,
  type DecisionCounts,
  type ChoiceView,
  type DecisionView,
  type DueAttackView,
  type KeyView,
  type EncounterCardView,
  type EncounterPilesView,
  type ExploredLocationView,
  type ScenarioDeckView,
  type SecondEncounterPilesView,
  type EnemyAction,
  type EnemyCardEffectsView,
  type CosmosCardView,
  type EnemyStatsView,
  type EnemyView,
  type InvestigatorView,
  type LocationView,
  type MapEnemyView,
  type MapView,
  type ProvokingActionView,
  type ReferenceRowView,
  type ReferenceView,
  type ResolvingCardView,
} from './board_view';
export type { AssetLimits } from './assets';
export {
  isKeyColour,
  keyPlace,
  keysControlledBy,
  keysOnCard,
  sameKeyPlace,
  setAsideKey,
  setAsideKeys,
  type Key,
  type KeyColour,
  type KeyPlace,
} from './keys';
export {
  InvariantBroken,
  PlayTable,
  TableRejected,
  type LoggedEvent,
  type PhaseStop,
  type SkillTestResult,
} from './play_table';
export { FLOOD_LEVELS } from './flood';
export type { FloodChange, FloodLevel, FloodedFilter } from './flood';
export { CommandRejected, type Rejection, type RejectionCode } from './rejection';
export { execute, type ExecuteResult } from './execute';
export type * from './setup';
// Scenario functions are reached as `scenario.compileSetup` and so on, like
// the `campaign` namespace below.
export * as scenario from './scenario_api';
export * from './investigators';
export * from './tokens';
export { enemyAttackList, type EnemyAttack } from './enemies';
export { describeDecision, optionName, optionNamed } from './describe_decision';
export { isSetupByHandStep } from './handle_start_scenario';
export { ATTACK_SKIP_OPTION, isEnemyAttackDecision } from './forced_attacks';
export { confirmOptions, skillTestDecision, type SkillTestOutcomes } from './decisions';
export {
  continueDraw,
  drawFinished,
  drawTokens,
  revealTokens,
  redrawToken,
  replaceToken,
  resolvedTokens,
  answeredTokens,
  revealAnother,
  revealedTokens,
  withTokenState,
  type DrawnToken,
  type DrawnTokenState,
  type TestDraw,
} from './draw_tokens';
export {
  isPoolToken,
  poolTokensLeft,
  tokenCounts,
  type PoolToken,
  type TokenCount,
} from './chaos_bag';
export { skillTestOdds, type SkillTestOdds } from './skill_test_odds';
export { suggestSkillTest } from './revealed_board';
export {
  revealsAnotherToken,
  skillTestSuggestion,
  tokenModifier,
  type RevealRules,
  type SkillTestContext,
  type SkillTestInput,
} from './skill_modifiers';
export { enemiesAt, enemiesMatching, type EnemyFilter, enemiesOnTable } from './enemies';
export {
  CANCEL_REVELATION_OPTION,
  encounterDraw,
  isDrawnEnemyDecision,
  isRevelationDecision,
} from './handle_encounter';
export { doomInPlay, doomTowards, isInPlay } from './doom';
export { exhausts } from './exhaustion';
export { checkInvariants } from './invariants';
export { isUpkeepDraw, PHASE_OF_STEP, PHASE_STEP_TITLES } from './phases';
export { BASE_ACTIONS_PER_TURN } from './turns';
export { formatBoard } from './format_board';
export { victoryPoints } from './victory';
export {
  advanceAct,
  advanceActByYou,
  advanceAgenda,
  removeConnection,
  shuffleSetAsideIntoEncounterDeck,
  afterDiscoveringClues,
  afterTheLastClueIsDiscovered,
  cluesToDiscoverAt,
  thisIsReady,
  afterSuccessfulExploration,
  afterYouExploreSuccessfully,
  afterAttacking,
  afterAttackOfOpportunity,
  afterDealingAttackDamage,
  haunted,
  resolveHauntedAbilities,
  whenTheAgendaAdvances,
  whenAttacking,
  afterEvaded,
  afterEvadingSuccessfully,
  afterAnEnemyHereLeavesPlay,
  afterSucceedingHere,
  afterYouFail,
  whenInvestigatedWithoutSucceedingBy,
  flipCluesToDoom,
  flipYourCluesToDoom,
  afterEnemyDefeatedHere,
  afterYouDefeatOrEvadeHere,
  afterYouDraw,
  becomeActAndAgenda,
  replaceStageDeck,
  resetStageDeck,
  flipBackOver,
  playingInCampaignMode,
  nextAgendaBecomesActAndAgenda,
  afterEngaging,
  afterEntering,
  afterRevealing,
  afterRevealingAt,
  afterTokensPlacedHere,
  afterTokensPlacedOn,
  placeAdditionalDoomOn,
  afterYouMoveBetweenThisAnd,
  amountForEach,
  afterTest,
  afterTokensPlaced,
  atEndOfPhase,
  atEndOfEachTurn,
  atEndOfRound,
  whenEnemiesAttack,
  shuffleEncounterTopInto,
  whenTurnBegins,
  drawDiscardingUntil,
  duringPhase,
  discardEncounterTop,
  shuffleEncounterDiscard,
  refillEncounterDeck,
  discardEncounterCardsUntil,
  attachTo,
  attachToLocation,
  atEndOfTurn,
  defeatEachInvestigator,
  killInvestigator,
  eachInvestigatorResigns,
  discardEachEnemy,
  eachEnemy,
  moveEnemyTowards,
  discard,
  discardSelf,
  duringAct,
  duringAgenda,
  atStage,
  ifCondition,
  not,
  left,
  endScenario,
  leadDecides,
  askedOnce,
  youMustEither,
  move,
  setAsideKeeping,
  onlyCopy,
  placeDoomOnAgenda,
  addChaosToken,
  removeChaosToken,
  placeDoomOn,
  placeTokens,
  removeTokens,
  placeDoomOnSelf,
  placeDoomOnYourAsset,
  moveTokens,
  takeCluesFrom,
  removeDoomFrom,
  placeCluesOn,
  connectedToOneAnother,
  placeCluesOnSelf,
  placeCluesOnSelfUpTo,
  nearestEnemy,
  investigatorNearestTo,
  farthestEnemy,
  enemyFarthestFromAllInvestigators,
  enemyWithHighest,
  locationFarthestFromAllInvestigators,
  host,
  nearestLocation,
  leftmostLocation,
  putIntoPlayConnectedToYourLocation,
  putTopLocationsBeside,
  afterALocationIsRevealed,
  randomCard,
  removeLocationOutright,
  nearestToIt,
  thisLocation,
  gainSurge,
  ifYouHave,
  ifValue,
  atLeast,
  statOf,
  tokensOn,
  keysControlled,
  keyIsSetAside,
  counterOf,
  chaosTokensInBagOrSealed,
  vengeancePoints,
  rememberedOf,
  actDecksInPlay,
  drawnThisRound,
  enemyValueOf,
  changeCounter,
  ifThereAre,
  thereAre,
  ifNoCandidate,
  alsoIf,
  afterNthTokenPlaced,
  attachAtRandom,
  enemyWithMost,
  placeBreachesForEach,
  takeDividedWounds,
  forEachEnemy,
  forEachInvestigator,
  searchAndDraw,
  drawTopEncounterCards,
  searchAndDrawCopies,
  reaction,
  limited,
  modify,
  setForTheGame,
  shuffleEncounterDeck,
  placeRandomKey,
  placeRandomFaceDownKey,
  changeFloodLevel,
  placeBreachesOn,
  placeBreachesAtRandom,
  resolveIncursion,
  resolveRevelationOf,
  disengageFromEachEnemy,
  engageReadyEnemies,
  locationWith,
  locationWithMost,
  readyCard,
  remember,
  healEnemy,
  disengageEnemy,
  dealDamageTo,
  discoverClues,
  loseActions,
  youCannotThisRound,
  loseClues,
  loseResources,
  endYourTurn,
  exhaustCard,
  exhaustThroughUpkeep,
  defeatEnemy,
  enemyAttacks,
  engagesYou,
  putIntoThreatArea,
  addToAnyThreatArea,
  takeControl,
  putMapIntoPlay,
  putLocationIntoPlay,
  fromSetAside,
  setAsideCopy,
  locationOf,
  anyLocation,
  aLocation,
  onChosen,
  eachInZone,
  eachInPlay,
  revealLocation,
  turnOver,
  swapFor,
  skillTest,
  investigateInstead,
  plusDifficultyPer,
  plusDifficultyIf,
  forEachPoint,
  byMargin,
  skillTestOfEither,
  cardsInYourHand,
  spawnEnemyAt,
  spawnEnemyEngagedWith,
  placeYourClues,
  direct,
  takeDamage,
  takeDamageAndHorror,
  takeHorror,
  heal,
  gainResources,
  gainClues,
  checkDoomThreshold,
  discardAsset,
  healAsset,
  damageAsset,
  rememberThat,
  shuffleAssetIntoDeck,
  removeTopOfDeckFromGame,
  codex,
  readFlashback,
  takeRandomBasicWeakness,
  shuffleRandomBasicWeaknessIntoDeck,
  discardAtRandom,
  discardFromHand,
  discardHandDownTo,
  discardTopOfDeck,
  drawCard,
  drawCards,
  searchDeck,
  spendClues,
  moveTo,
  eachInvestigator,
  anInvestigator,
  digForWeakness,
  shuffleWeaknessIntoDeck,
  whoeverResolvesIt,
  anyInvestigator,
  anEnemy,
  itsLocation,
  you,
  yourLocation,
  lead,
  self,
  thatCard,
  whenAdvanced,
  whenDefeated,
  whenEnemyDefeated,
  whenAnInvestigatorEnters,
  whenEachInvestigatorIsAt,
  whenEachUndefeatedInvestigatorResigned,
  whenVictoryDisplayHolds,
  whenTokensOnSelf,
  whenTokensOn,
  whenRevealed,
  whenEntersLocation,
  whenEntersPlay,
  forEachCard,
  timesValueOf,
  placeResourcesOnSelf,
  removeResourcesFromSelf,
} from './abilities';
export type {
  Ability,
  AbilityChoice,
  AbilityCondition,
  LeftCondition,
  CountedToken,
  TokenX,
  DifficultyChange,
  AbilityCommand,
  AbilityEffect,
  AbilityOption,
  ChoiceOption,
  AbilityTest,
  AbilitySkillTest,
  AskedCount,
  TestOutcomes,
  AbilityForEachPoint,
  AbilityByMargin,
  RelativeCard,
  RelativeInvestigator,
  Templated,
  TimingWindow,
  WindowEvent,
  ListenerScope,
  EndingPhase,
  TriggerResult,
  TriggerSummary,
  TriggerWhen,
} from './abilities';
export { MAX_TRIGGERED_COMMANDS } from './triggers';
export {
  cosmosPositions,
  type CosmosInstruction,
  type CosmosPrice,
  type CosmosPlacement,
  type CosmosPosition,
} from './cosmos';
export {
  withAdvance,
  parleyAction,
  resignAction,
  exploreAction,
  explores,
  drawFromCosmosAction,
  type ActionCost,
  type GroupClueCost,
  type CardAction,
} from './card_actions';
export * from './store';
export * from './log_migrations';
export { type AbilityUse, type UsageLimit, type UsagePeriod } from './usage_limits';
export {
  type LastingChange,
  type LastingModifier,
  type LastingSetValue,
  type ModifiedTarget,
  type ModifierDuration,
} from './lasting_modifiers';
export { undoLastGroup } from './undo';
// Campaign functions are reached as `campaign.handleCommand` and so on, so
// their names don't repeat "campaign" (Andy on #64); the types stay flat.
export * as campaign from './campaign';
// Scenario authoring vocabulary for setup, resolution and interlude steps, flat like the card
// vocabulary, as scenarios write them beside card data.
export { byHand, logSays, no, record, victoryXp, yes } from './campaign/story_steps';
export type * from './campaign/campaign_commands';
export type * from './campaign/campaign_events';
export type {
  CampaignInvestigator,
  CampaignLog,
  CrossableEntry,
  HandWrittenRecord,
  InvestigatorFate,
  LogCondition,
  LogSection,
  LogFacts,
  PlayedScenario,
  ScenarioOutcome,
  StoryCondition,
  StoryKind,
  StoryValue,
  StoryWrite,
  TraumaKind,
  XpAccount,
} from './campaign/campaign_log';
export type {
  CampaignDefinition,
  CampaignLogLayout,
  CampaignOptions,
  LogSheet,
} from './campaign/campaign_definition';
export type { InterludeDefinition, InterludeStep } from './campaign/interlude';
export type { SupplyOffer, SupplyPicks, SupplyShop } from './campaign/supply_shop';
export type { InvestigatorTotals } from './campaign/investigator_corrections';
export type {
  CampaignStep,
  ProposedChange,
  StepProposal,
  StepQuestion,
  StepSource,
  StepTarget,
  SupplyTarget,
} from './campaign/campaign_step';
export type { CampaignContext, CampaignExecuteResult } from './campaign/handle_campaign';
export type {
  CampaignChangeCause,
  CampaignNotice,
  CampaignNoticeKind,
  CausedCampaignEvents,
} from './campaign/campaign_notices';
export type { ResolutionStep, ScenarioResolutions } from './campaign/resolution';
export {
  CampaignCommandRejected,
  type CampaignRejection,
  type CampaignRejectionCode,
} from './campaign/campaign_rejection';
