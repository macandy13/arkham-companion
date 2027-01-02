import type { Rejection, RejectionCode } from '@arkham/engine';

/**
 * How the tester judges a refused step (product.md "Continuous play tester", check 2):
 * `expected` when players at the table could try it and be told no (a move to a location that
 * isn't connected, an action in the wrong phase), `never` when it means the engine or the bot
 * offered something the engine then refuses (an unknown card, a decision's own option refused).
 * A `never` refusal is a finding; expected ones are only counted.
 */
export type RefusalKind = 'expected' | 'never';

/**
 * The kind of every rejection code. A record over all codes, so a new code fails typecheck until
 * it is marked here.
 */
const REFUSAL_KINDS: Readonly<Record<RejectionCode, RefusalKind>> = {
  // Moves and actions the board forbids right now.
  investigatorNotActive: 'expected',
  investigatorHasNoLocation: 'expected',
  notConnected: 'expected',
  barred: 'expected',
  notAVehicle: 'expected',
  vehicleElsewhere: 'expected',
  vehicleFull: 'expected',
  alreadyInVehicle: 'expected',
  notInVehicle: 'expected',
  vehicleAbilityUsed: 'expected',
  inAnotherVehicle: 'expected',
  movesInVehicle: 'expected',
  vehicleRunning: 'expected',
  notDriven: 'expected',
  notInThatVehicle: 'expected',
  restricted: 'expected',
  restrictedFor: 'expected',
  enemyCannotBeEvaded: 'expected',
  alreadyAtLocation: 'expected',
  investigatorNotAtLocation: 'expected',
  cannotPayCluesFromHere: 'expected',
  notEnoughClues: 'expected',
  wrongClueTotal: 'expected',
  tooFewTokens: 'expected',
  changesNothing: 'expected',
  scenarioEnded: 'expected',
  resolutionRequired: 'expected',
  encounterDeckEmpty: 'expected',
  // Enemies the action does not reach.
  enemyEngaged: 'expected',
  alreadyEngaged: 'expected',
  notEngaged: 'expected',
  aloofNotEngaged: 'expected',
  locationUnrevealed: 'expected',
  massiveNotEngageable: 'expected',
  enemyCannotBeEngaged: 'expected',
  enemyCannotBeAttacked: 'expected',
  attackNotDue: 'expected',
  // Card actions whose limit, cost or condition the board does not meet.
  cardActionUnavailable: 'expected',
  cardActionLimitReached: 'expected',
  cardActionCostUnpaid: 'expected',
  cardActionConditionUnmet: 'expected',
  enterCostUnpaid: 'expected',
  // A second offer of a limited reaction queued before the first was used; the players pass it.
  abilityLimitReached: 'expected',
  // Steps out of the round's order.
  decisionPending: 'expected',
  defeatWhileDecisionPending: 'expected',
  wrongPhase: 'expected',
  turnAlreadyTaken: 'expected',
  turnInProgress: 'expected',
  turnNotInProgress: 'expected',
  noTurnInProgress: 'expected',
  invalidActionAdjustment: 'expected',
  turnsNotTaken: 'expected',
  noCurrentCard: 'expected',
  // Setup and card data: the scenario itself is broken.
  invalidSeed: 'never',
  modifierWithoutCard: 'never',
  removedLocationIsDestination: 'never',
  noNextAgenda: 'never',
  notAnAdvanceTarget: 'never',
  notAResetTarget: 'never',
  notCurrentStageCard: 'never',
  stageDeckInPlay: 'never',
  duplicateInvestigator: 'never',
  duplicateCard: 'never',
  unknownCard: 'never',
  unknownCardCode: 'never',
  unknownInvestigator: 'never',
  unknownInvestigatorCard: 'never',
  notNextCampaignScenario: 'never',
  notOnCampaignTeam: 'never',
  investigatorNeedsReplacement: 'never',
  storyConditionMismatch: 'never',
  campaignMemberNotSeated: 'never',
  notAStandIn: 'never',
  standInsForTeam: 'never',
  unknownMap: 'never',
  duplicateMap: 'never',
  layoutNotOnMap: 'never',
  invalidGridCell: 'never',
  cellOccupied: 'never',
  invalidEmptySpaceCell: 'never',
  noEmptySpace: 'expected',
  duplicateConnection: 'never',
  connectionNotFound: 'never',
  selfConnection: 'never',
  setupTargetNotFound: 'never',
  setupTargetAmbiguous: 'never',
  setupDealMismatch: 'never',
  setupSpawnMismatch: 'never',
  setupVehicleFull: 'never',
  setupChoiceMissing: 'never',
  setupDeckTooSmall: 'never',
  setupCellTaken: 'never',
  setupCellEmpty: 'never',
  setupDealInFrontMismatch: 'never',
  unknownEncounterSet: 'never',
  invalidStartingTokens: 'never',
  // Cards the engine itself moves: a refusal means a rule sent a wrong command.
  cardAlreadyInPlay: 'never',
  invalidTokenMove: 'never',
  cardNotInZone: 'never',
  hostingCycle: 'never',
  indexOutOfRange: 'never',
  invalidTokenDelta: 'never',
  negativeTokens: 'never',
  notALocation: 'never',
  alreadyRevealed: 'never',
  noOtherSide: 'never',
  unexpectedResolution: 'never',
  noGroupCost: 'never',
  // The act's action is offered wherever the investigator is; a location with nothing beneath refuses it.
  nothingToDraw: 'expected',
  nothingBeneath: 'expected',
  symbolMismatch: 'never',
  invalidCosmosDraw: 'never',
  notInCosmos: 'never',
  cosmosPositionRefused: 'never',
  currentStageCard: 'never',
  notAnEnemy: 'never',
  enemyAlreadyInPlay: 'never',
  enemyNotInPlay: 'never',
  invalidAttachmentHost: 'never',
  notAPlayerCard: 'never',
  notAWeaknessToDraw: 'never',
  noSpawnLocation: 'never',
  notResolving: 'never',
  resolvingRevelation: 'never',
  perilDraw: 'never',
  weaknessDraw: 'never',
  alreadyDrawer: 'never',
  cardNotInPlay: 'never',
  emptyReminder: 'never',
  noTurnToRemindOf: 'never',
  unknownReminder: 'never',
  nothingToPick: 'never',
  keyNotThere: 'expected',
  noKeysToTake: 'expected',
  keysOnlyByItsAbilities: 'expected',
  noKeysToGive: 'expected',
  notAtSameLocation: 'expected',
  blankNote: 'never',
  blankCounterName: 'never',
  noCampaign: 'never',
  invalidStoryRecord: 'never',
  counterBelowZero: 'never',
  unknownCounter: 'never',
  enemyCannotMove: 'never',
  triggerLoop: 'never',
  triggeredCommandRejected: 'never',
  alreadyLeadInvestigator: 'never',
  // Decisions: an option the board offers must be accepted.
  duplicateDecision: 'never',
  invalidDecisionOptions: 'never',
  unknownDecision: 'never',
  noPendingDecision: 'never',
  unknownOption: 'never',
  notTheDecider: 'never',
  unknownCardAction: 'never',
  invalidModifierAmount: 'never',
  invalidAttackAmount: 'never',
  invalidWounds: 'never',
  amountNotAdjustable: 'never',
  marginNotApplicable: 'never',
  clueSplitNotAsked: 'never',
  woundsNotAssigned: 'never',
  invalidAssetWounds: 'never',
  invalidMargin: 'never',
  marginOutsideTest: 'never',
  amountOutOfRange: 'never',
  amountsAboveTotal: 'never',
  invalidWoundsTotal: 'never',
};

/** How the tester judges a step the engine refused with `code`. */
export function refusalKind(code: RejectionCode): RefusalKind {
  return REFUSAL_KINDS[code];
}

/**
 * Why the engine refused a card action, its effects' rejections unwrapped: the players took the
 * action, so an effect refused for a reason they could be told at the table (Augurs of Flame's
 * draw at a location with nothing beneath) is judged by that reason, not as a rule's broken
 * command (`triggeredCommandRejected`).
 */
export function cardActionRefusal(rejection: Rejection): Rejection {
  return rejection.code === 'triggeredCommandRejected'
    ? cardActionRefusal(rejection.reason)
    : rejection;
}
