import type { Key } from './keys';
import { assertNever, isPositiveInteger } from '@arkham/util';
import type { InvestigatorFate, StoryCondition } from './campaign/campaign_log';
import type { CommandType, DeckNumber, StageDeck } from './commands';
import type {
  CardCode,
  CounterName,
  DecisionId,
  InstanceId,
  InvestigatorCode,
  InvestigatorId,
  MapId,
  ReminderId,
  EncounterSetCode,
  ScenarioId,
} from './ids';
import type { ForbiddenStep, LocationRestriction } from './restrictions';
import type { GridCell } from './map';
import type { Decider, NamedAmount, Phase, TokenKind } from './state';
import { zoneKey, type ScenarioDeck, type Zone } from './zone';

/**
 * Structured reason why `handle` refused a command. The UI can switch on
 * `code` to show a translated message or highlight the offending card;
 * `CommandRejected.message` is only a developer-facing fallback.
 */
export type Rejection =
  | { code: 'invalidSeed'; seed: number }
  | { code: 'duplicateInvestigator'; investigatorId: InvestigatorId }
  | { code: 'duplicateCard'; cardId: InstanceId }
  | { code: 'unknownCard'; cardId: InstanceId }
  /** `cardCode` has no definition in the `CardDb` passed to `handle`. */
  | { code: 'unknownCardCode'; cardCode: CardCode }
  | { code: 'unknownInvestigator'; investigatorId: InvestigatorId }
  /** A seat in `SetupOptions` names a code that is not an investigator card in the `EngineContext`'s `CardDb`. */
  | { code: 'unknownInvestigatorCard'; investigatorCode: InvestigatorCode }
  /** A campaign setup for `scenarioId`, but the campaign log plays `next` (undefined once it is complete). */
  | { code: 'notNextCampaignScenario'; scenarioId: ScenarioId; next: ScenarioId | undefined }
  /** A campaign setup seats an investigator who is not on the log's team. */
  | { code: 'notOnCampaignTeam'; investigatorCode: InvestigatorCode }
  /** A campaign setup seats a killed, insane or devoured investigator, who must be replaced first. */
  | {
      code: 'investigatorNeedsReplacement';
      investigatorCode: InvestigatorCode;
      fate: Exclude<InvestigatorFate, 'alive'>;
    }
  /** A setup step or a condition on the table asks about story record `key` as a `condition`, but the log holds another kind of record there. */
  | { code: 'storyConditionMismatch'; key: string; condition: StoryCondition['kind'] }
  /** A campaign setup leaves a member of the log's team without a seat. */
  | { code: 'campaignMemberNotSeated'; investigatorCode: InvestigatorCode }
  /** A setup of a scenario played by stand-ins (`ScenarioDefinition.standIns`) seats another investigator, or one of them twice. */
  | { code: 'notAStandIn'; investigatorCode: InvestigatorCode }
  /** A campaign setup of a scenario played by stand-ins seats `seats` of them for a team of `team` players. */
  | { code: 'standInsForTeam'; seats: number; team: number }
  | { code: 'unknownMap'; mapId: MapId }
  /** `AddMap` names a map that is already on the board. */
  | { code: 'duplicateMap'; mapId: MapId }
  /** `AddMap` names a location that is already in play. */
  | { code: 'cardAlreadyInPlay'; cardId: InstanceId }
  /** Placing `cardId` on `hostId` would make the card (indirectly) host itself. */
  | { code: 'hostingCycle'; cardId: InstanceId; hostId: InstanceId }
  | { code: 'indexOutOfRange'; index: number; max: number }
  | { code: 'invalidTokenDelta'; delta: number }
  /** A starting card's token count is not a non-negative integer. */
  | { code: 'invalidStartingTokens'; cardId: InstanceId; token: TokenKind; amount: number }
  /** `cardId` is used as a location but is not one: not on a map (investigator position, reveal) or not a location card (connection). */
  | { code: 'notALocation'; cardId: InstanceId }
  /** `UncoverLocation` of a location with no location beneath it to take its place. */
  | { code: 'nothingBeneath'; cardId: InstanceId }
  /** `CoverLocation` with a chosen card that is not a location in the deck printing the covered one's symbol. */
  | { code: 'symbolMismatch'; cardId: InstanceId; locationId: InstanceId }
  /** `DrawFromCosmos` of a count that isn't a whole number from 1 to the `cards` in the deck. */
  | { code: 'invalidCosmosDraw'; count: number; cards: number }
  /** `ConnectFromCosmos` of a card that isn't in the Cosmos deck it names. */
  | { code: 'notInCosmos'; cardId: InstanceId; deck: ScenarioDeck }
  /** `ConnectFromCosmos` next to a location or into a cell the card's "Cosmos –" instruction doesn't allow. */
  | { code: 'cosmosPositionRefused'; cardId: InstanceId; nextTo?: InstanceId; at?: GridCell }
  /** A setup step refers to `cardCode`, but no earlier step created an instance of it. */
  | { code: 'setupTargetNotFound'; cardCode: CardCode }
  /** A setup step names cell `at` of map `mapId`, but no earlier step drew a location there. */
  | { code: 'setupCellEmpty'; mapId: MapId; at: GridCell }
  /** A setup step refers to `cardCode`, but several instances of it exist. */
  | { code: 'setupTargetAmbiguous'; cardCode: CardCode }
  /** A `dealBeneath` setup step deals `cards` cards beneath `locations` locations, one each. */
  | { code: 'setupDealMismatch'; cards: number; locations: number }
  | { code: 'setupSpawnMismatch'; count: number; cards: number; locations: number }
  /** A `moveInvestigators` setup step seats more investigators in `cardCode` than its `limit`. */
  | { code: 'setupVehicleFull'; cardCode: CardCode; limit: number }
  /** The players picked none of `options` for the setup question `question` (`ChooseStep`). */
  | { code: 'setupChoiceMissing'; question: string; options: readonly string[] }
  /** An `addMap` setup step puts `needed` cards from the top of `deck` into play, which holds only `cards`. */
  | { code: 'setupDeckTooSmall'; deck: ScenarioDeck; needed: number; cards: number }
  /** An `addMap` setup step lays empty space in cell `at`, which one of its locations takes. */
  | { code: 'setupCellTaken'; at: GridCell }
  /** A `dealInFront` setup step deals `count` locations, but names only `cards` to pick from. */
  | { code: 'setupDealInFrontMismatch'; count: number; cards: number }
  /** No card in the `CardDb` belongs to `encounterCode` (usually a typo in scenario data). */
  | { code: 'unknownEncounterSet'; encounterCode: EncounterSetCode }
  /** A map's `layout` names a card that is not one of that map's locations. */
  | { code: 'layoutNotOnMap'; cardId: InstanceId; mapId: MapId }
  /** A map's `layout` gives a cell that is not two non-negative integers. */
  | { code: 'invalidGridCell'; cardId: InstanceId; column: number; row: number }
  /** A location or empty space put where a location of the map already is (`PutLocationIntoPlay`, `PlaceEmptySpace`), or empty space where empty space is. */
  | { code: 'cellOccupied'; mapId: MapId; column: number; row: number }
  /** `PlaceEmptySpace` in a cell that is not two non-negative integers. */
  | { code: 'invalidEmptySpaceCell'; mapId: MapId; column: number; row: number }
  /** `RemoveEmptySpace` where the map has none. */
  | { code: 'noEmptySpace'; mapId: MapId; column: number; row: number }
  /** `AddConnection` for an edge that already exists. */
  | { code: 'duplicateConnection'; from: InstanceId; to: InstanceId }
  /** `RemoveConnection` for an edge no map declares and the cards don't print (or that is cut). */
  | { code: 'connectionNotFound'; from: InstanceId; to: InstanceId }
  /** A connection from a location to itself. */
  | { code: 'selfConnection'; cardId: InstanceId }
  /** `RevealLocation` for a location that is already face up. */
  | { code: 'alreadyRevealed'; cardId: InstanceId }
  /** `FlipCard` for a card without a back of its own that isn't an unrevealed location. */
  | { code: 'noOtherSide'; cardId: InstanceId }
  /** The investigator has resigned or been defeated and can no longer act. */
  | { code: 'investigatorNotActive'; investigatorId: InvestigatorId }
  /** `MoveInvestigator` to a location that is not a neighbour of the current one. */
  | { code: 'notConnected'; from: InstanceId; to: InstanceId }
  /** `MoveInvestigator` along a path with one or more barriers on it (`Board.barriers`). */
  | { code: 'barred'; from: InstanceId; to: InstanceId }
  /** `EnterVehicle` of a card that is no vehicle (`CardStats.vehicle`) at a location. */
  | { code: 'notAVehicle'; cardId: InstanceId }
  /** `EnterVehicle` of a vehicle at another location than the investigator's. */
  | { code: 'vehicleElsewhere'; investigatorId: InvestigatorId; vehicleId: InstanceId }
  /** `EnterVehicle` of a vehicle that holds its limit of investigators already. */
  | { code: 'vehicleFull'; vehicleId: InstanceId; limit: number }
  /** `EnterVehicle` of the vehicle the investigator is in already. */
  | { code: 'alreadyInVehicle'; investigatorId: InvestigatorId; vehicleId: InstanceId }
  /** `EnterVehicle` by the [fast] ability for an investigator in another vehicle, who leaves it first. */
  | { code: 'inAnotherVehicle'; investigatorId: InvestigatorId; vehicleId: InstanceId }
  /** `LeaveVehicle` by the [fast] ability for an investigator in no vehicle. */
  | { code: 'notInVehicle'; investigatorId: InvestigatorId }
  /** The Vehicles rule's [fast] ability a second time in one round (`Investigator.vehicleAbilityRound`). */
  | { code: 'vehicleAbilityUsed'; investigatorId: InvestigatorId }
  /** `MoveInvestigator` that the vehicle the investigator is in doesn't make. */
  | { code: 'movesInVehicle'; investigatorId: InvestigatorId; vehicleId: InstanceId }
  /** `EnterVehicle` or `LeaveVehicle` of a running vehicle ("Investigators cannot enter or leave it"). */
  | { code: 'vehicleRunning'; vehicleId: InstanceId }
  /** `ChooseDriver` of a vehicle without drivers (`CardStats.vehicle.driven`). */
  | { code: 'notDriven'; vehicleId: InstanceId }
  /** `ChooseDriver` of an investigator who is not in that vehicle. */
  | { code: 'notInThatVehicle'; investigatorId: InvestigatorId; vehicleId: InstanceId }
  /**
   * A move into or an investigation of a location a card in play forbids it at (`isRestricted`),
   * with that card (`cardId`, `restrictingCard`) where the handler names it, so the screen can say
   * which card it is.
   */
  | { code: 'restricted'; cannot: LocationRestriction; locationId: InstanceId; cardId?: InstanceId }
  /**
   * A move, clue discovery or spend, or a card played, that a card in play forbids the investigator
   * (`isRestrictedFor`), with that card (`cardId`, `restrictingCardFor`) where it is known; none for
   * an effect lasting this round, whose card may have left play.
   */
  | ({
      code: 'restrictedFor';
      investigatorId: InvestigatorId;
      cardId?: InstanceId;
    } & ForbiddenStep)
  /** `MoveInvestigator` to the location the investigator is already at. */
  | { code: 'alreadyAtLocation'; investigatorId: InvestigatorId; locationId: InstanceId }
  /** A removed location's investigators and enemies would move onto that same location. */
  | { code: 'removedLocationIsDestination'; locationId: InstanceId }
  /** The investigator is not at the location they would take clues from. */
  | { code: 'investigatorNotAtLocation'; investigatorId: InvestigatorId; locationId: InstanceId }
  /** A payer of a group clue spend whose location the objective leaves out ("non-[[Campsite]] locations"). */
  | { code: 'cannotPayCluesFromHere'; investigatorId: InvestigatorId }
  /** `DiscoverClues` for more clues than the location has. */
  | { code: 'notEnoughClues'; cardId: InstanceId; available: number; requested: number }
  /** An investigator would hold fewer than no tokens of a kind: they pay more than they have. */
  | {
      code: 'tooFewTokens';
      investigatorId: InvestigatorId;
      token: TokenKind;
      held: number;
      delta: number;
    }
  /** `MoveTokens` from the pool to the pool, or `'all'` from the pool, which holds no count. */
  | { code: 'invalidTokenMove' }
  /** `Advance` while that deck has no current card. */
  | { code: 'noCurrentCard'; deck: StageDeck }
  /** `BecomeActAndAgenda` with `next` while no agenda follows the current one. */
  | { code: 'noNextAgenda' }
  /**
   * `Advance` to a card that is not an agenda or act of that deck still to come or set aside, or
   * `OpenStageDeck` with a card that is not a set-aside card of the deck's type.
   */
  | { code: 'notAnAdvanceTarget'; deck: StageDeck; cardId: InstanceId }
  /** `OpenStageDeck` on a further deck that already holds cards. */
  | { code: 'stageDeckInPlay'; deck: StageDeck; number: DeckNumber }
  /** `FlipBackOver` on a card that is not a current agenda or act. */
  | { code: 'notCurrentStageCard'; cardId: InstanceId }
  /** `ResetDeck` to a card that is neither the deck's current card nor one of its cards out of the game. */
  | { code: 'notAResetTarget'; deck: StageDeck; cardId: InstanceId }
  /** The last card of a deck advances, but neither its reverse side nor the command names a resolution. */
  | { code: 'resolutionRequired'; deck: StageDeck }
  /** A command after the scenario ended (`GameMeta.ended`); only `ManualAdjust` is still accepted. */
  | { code: 'scenarioEnded'; command: CommandType }
  /**
   * A command whose effects would change nothing (`CommandSpec.mustChangeState`): an ability
   * can't be initiated then (Rules Reference, "Triggered Abilities"), e.g. "Heal 3 damage" with
   * no damage.
   */
  | { code: 'changesNothing'; command: CommandType }
  /** `Advance` names a fallback resolution although further cards follow. */
  | { code: 'unexpectedResolution'; deck: StageDeck }
  /** The clues paid as a group (a `groupClues` cost, `UseCardAction.spend`) do not add up to it. */
  | { code: 'wrongClueTotal'; required: number; spent: number }
  /**
   * The forced effects a command triggered kept triggering each other beyond
   * `MAX_TRIGGERED_COMMANDS` follow-up commands; usually card abilities that re-trigger each other.
   */
  /** `DrawCard` with the encounter deck and its discard both empty. */
  | { code: 'encounterDeckEmpty' }
  /** `UseCardAction.spend` for an action whose cost is not paid as a group. */
  | { code: 'noGroupCost' }
  /** `DrawCard` from a zone with no card in it (an empty Cultist deck, nothing beneath). */
  | { code: 'nothingToDraw'; zone: Zone }
  /** `DrawCard` brought an enemy for an investigator who is not at a location. */
  | { code: 'investigatorHasNoLocation'; investigatorId: InvestigatorId }
  /** No card with code `match` is set aside. */
  | { code: 'cardNotInZone'; zone: 'setAside'; match: string }
  /** `PickAtRandom` from an empty set. */
  | { code: 'nothingToPick' }
  /** A key command names a key the scenario has none of, or one not where it must be. */
  | { code: 'keyNotThere'; key: Key }
  /** `TakeKeys` at a location that still has clues, or with no key on it. */
  | { code: 'noKeysToTake'; investigatorId: InvestigatorId }
  /** `TakeKeys` at a location whose keys only its own abilities claim (`keysOnlyByItsAbilities`). */
  | { code: 'keysOnlyByItsAbilities'; locationId: InstanceId }
  /** `GiveKeys` of no keys, or to the giver themself rather than another investigator. */
  | { code: 'noKeysToGive'; investigatorId: InvestigatorId }
  /** `GiveKeys` to an investigator not at the giver's location. */
  | { code: 'notAtSameLocation'; investigatorId: InvestigatorId }
  /** `RecordCampaignStory` in a standalone game, which keeps no campaign log. */
  | { code: 'noCampaign' }
  /** `RecordCampaignStory` of a record the campaign log refuses (blank key, bad value, other kind). */
  | { code: 'invalidStoryRecord'; key: string }
  /** `WriteNote` with text that is empty once trimmed. */
  | { code: 'blankNote' }
  /** `ChangeScenarioCounter` with a name that is empty once trimmed. */
  | { code: 'blankCounterName' }
  /** `ChangeScenarioCounter` that would take the counter `name` below 0. */
  | { code: 'counterBelowZero'; name: CounterName }
  /** `RemoveScenarioCounter` of a counter the game doesn't keep. */
  | { code: 'unknownCounter'; name: CounterName }
  /** An enemy command names a card whose type is not `enemy`. */
  | { code: 'notAnEnemy'; cardId: InstanceId }
  /** `SpawnEnemy` for an enemy that is already in play. */
  | { code: 'enemyAlreadyInPlay'; cardId: InstanceId }
  /** `AttachPlayerCard` to a card that is no enemy or location in play. */
  | { code: 'invalidAttachmentHost'; cardId: InstanceId }
  /** `AttachPlayerCard` of a card that is no player asset or event (`isPlayerCard`). */
  | { code: 'notAPlayerCard'; cardCode: CardCode }
  /** `DrawWeakness` of a card that is no enemy or treachery. */
  | { code: 'notAWeaknessToDraw'; cardCode: CardCode }
  /** An enemy command (engage, damage, exhaust, …) for an enemy that is not in play. */
  | { code: 'enemyNotInPlay'; cardId: InstanceId }
  /** `MoveEnemy` for an engaged enemy, which moves only with its investigator, unless `forced`. */
  | { code: 'enemyEngaged'; cardId: InstanceId; investigatorId: InvestigatorId }
  /** `SpawnEnemy` without `at`, a unique `spawn` location or a drawing investigator. */
  | { code: 'noSpawnLocation'; cardId: InstanceId }
  /** `EngageEnemy` for the investigator the enemy is already engaged with. */
  | { code: 'alreadyEngaged'; cardId: InstanceId; investigatorId: InvestigatorId }
  /** `DisengageEnemy` for an enemy that is not engaged. */
  | { code: 'notEngaged'; cardId: InstanceId }
  /** `GainSurge` for a card that is not a drawn card resolving. */
  | { code: 'notResolving'; cardId: InstanceId }
  /** `ResolveRevelationOf` for a drawn card resolving, whose revelation `ResolveRevelation` answers. */
  | { code: 'resolvingRevelation'; cardId: InstanceId }
  /** `ChangeDrawer` of a drawn card with peril: the cards that hand a draw over take non-peril ones. */
  | { code: 'perilDraw'; cardId: InstanceId }
  /** `ChangeDrawer` of a weakness drawn from a player deck, which is no encounter card yet. */
  | { code: 'weaknessDraw'; cardId: InstanceId }
  /** `ChangeDrawer` to the investigator who drew the card already. */
  | { code: 'alreadyDrawer'; cardId: InstanceId; investigatorId: InvestigatorId }
  /**
   * `BlankCard` for a card that is not in play, whose text box has nothing to blank, or
   * `ExhaustCard`/`ReadyCard` for one out of play, or `AddReminder` on one, where the reminder
   * would end at once.
   */
  | { code: 'cardNotInPlay'; cardId: InstanceId }
  /** `AddReminder` without words, which would remind of nothing. */
  | { code: 'emptyReminder' }
  /** `AddReminder` until the end of the turn while no turn is in progress. */
  | { code: 'noTurnToRemindOf' }
  /** `RemoveReminder` for a reminder that has ended or was never added. */
  | { code: 'unknownReminder'; reminderId: ReminderId }
  /**
   * `Fight` against an aloof enemy nobody is engaged with (Rules Reference,
   * "Aloof"); it has to be engaged first, e.g. with the Engage action.
   */
  | { code: 'aloofNotEngaged'; cardId: InstanceId }
  /**
   * `Investigate` of another location that is still unrevealed: a card investigates only a
   * revealed one (In the Know).
   */
  | { code: 'locationUnrevealed'; cardId: InstanceId }
  /**
   * `EngageEnemy` for a massive enemy: it is never placed in a threat area but
   * counts as engaged with every investigator at its location (Rules
   * Reference, "Massive"), so there is nothing to engage.
   */
  | { code: 'massiveNotEngageable'; cardId: InstanceId }
  /** `EngageEnemy` for an enemy a card says cannot be engaged (Heretic at a non-Spectral location). */
  | { code: 'enemyCannotBeEngaged'; cardId: InstanceId }
  /** `Fight` against an enemy a card says cannot be attacked (Eztli Guardians, Search for the Ruins). */
  | { code: 'enemyCannotBeAttacked'; cardId: InstanceId }
  /** `Evade` of an enemy a card says cannot be evaded (Yog-Sothoth). */
  | { code: 'enemyCannotBeEvaded'; cardId: InstanceId }
  /** `MoveEnemy` to a `to` that is no first step of its way `toward`. */
  | { code: 'enemyCannotMove'; cardId: InstanceId; to: InstanceId }
  /** A command no decision waits for (`CommandSpec.allowedWhilePending`) while `decisionId` is pending. */
  | { code: 'decisionPending'; decisionId: DecisionId }
  /**
   * A payment accepted while `decisionId` is pending (`CommandSpec.paysWhilePending`, an
   * `AdjustInvestigator`) that would defeat `investigatorId`: the players answer first.
   */
  | { code: 'defeatWhileDecisionPending'; investigatorId: InvestigatorId; decisionId: DecisionId }
  /** `RequestDecision` with an id that is already pending. */
  | { code: 'duplicateDecision'; decisionId: DecisionId }
  /** `RequestDecision` without options, or with two options of the same id. */
  | { code: 'invalidDecisionOptions'; decisionId: DecisionId }
  /** `ResolveDecision` for a decision that is not pending. */
  | { code: 'unknownDecision'; decisionId: DecisionId }
  /** An answer to "the open decision" (the app's decision dialog) when none is open. */
  | { code: 'noPendingDecision' }
  /** `ResolveDecision` with an option the decision does not have. */
  | { code: 'unknownOption'; decisionId: DecisionId; optionId: string }
  /** `ResolveDecision` by an investigator the decision's `decider` does not name. */
  | { code: 'notTheDecider'; decisionId: DecisionId; answeredBy: InvestigatorId; decider: Decider }
  /** A skill test modifier that is not a whole number. */
  | { code: 'invalidModifierAmount'; amount: number }
  /** An enemy phase `DealEnemyAttack` for an attack that is not an outstanding, due step. */
  | { code: 'attackNotDue'; enemyId: InstanceId; investigatorId: InvestigatorId }
  /** `DealEnemyAttack` with damage or horror that is not a non-negative integer. */
  | { code: 'invalidAttackAmount'; amount: number }
  /** `TakeDamageAndHorror` with an amount that is not a non-negative integer, or nothing to take. */
  | { code: 'invalidWounds'; damage: number; horror: number }
  /** `UseCardAction` with an index the card prints no action for. */
  | { code: 'unknownCardAction'; cardId: InstanceId; action: number }
  /** `UseCardAction` on a card that offers its actions elsewhere or to someone else. */
  | { code: 'cardActionUnavailable'; cardId: InstanceId; investigatorId: InvestigatorId }
  /** `UseCardAction` on an action its limit allows no more of now ("Limit once per game."). */
  | {
      code: 'cardActionLimitReached';
      cardId: InstanceId;
      action: number;
      investigatorId: InvestigatorId;
    }
  /** `Modify` that no card asked for: a lasting modifier names the card whose effect it is. */
  | { code: 'modifierWithoutCard' }
  /** `UseAbility` on a reaction its limit allows no more of now ("(Limit once per round.)"). */
  | {
      code: 'abilityLimitReached';
      cardId: InstanceId;
      ability: number;
      investigatorId?: InvestigatorId;
    }
  /** `UseCardAction` on an action whose cost the investigator can't pay ("Spend 5 resources:"). */
  | {
      code: 'cardActionCostUnpaid';
      cardId: InstanceId;
      action: number;
      investigatorId: InvestigatorId;
    }
  /**
   * `MoveInvestigator` into a location whose cost to enter (`CardStats.enterCost`) the group
   * can't pay: they hold fewer clues than it asks.
   */
  | { code: 'enterCostUnpaid'; locationId: InstanceId; required: number }
  /** `UseCardAction` on an action whose condition doesn't hold for the investigator ("If you control Lita Chantler:"). */
  | {
      code: 'cardActionConditionUnmet';
      cardId: InstanceId;
      action: number;
      investigatorId: InvestigatorId;
    }
  /** A command that belongs to another phase (e.g. `EndTurn` outside investigation). */
  | { code: 'wrongPhase'; expected: Phase; actual: Phase }
  /** `EndTurn` for an investigator who has already taken their turn this round. */
  | { code: 'turnAlreadyTaken'; investigatorId: InvestigatorId }
  /** `SetLeadInvestigator` for the investigator who already is the lead. */
  | { code: 'alreadyLeadInvestigator'; investigatorId: InvestigatorId }
  /** `StartTurn` while another turn is in progress, or `NextPhase` before it ended. */
  | { code: 'turnInProgress'; investigatorId: InvestigatorId }
  /**
   * `EndTurn` for an investigator whose turn is not in progress
   * (`activeInvestigatorId`: whose is, if any).
   */
  | {
      code: 'turnNotInProgress';
      investigatorId: InvestigatorId;
      activeInvestigatorId?: InvestigatorId;
    }
  /** An action for "whoever's turn it is" (the app's action buttons) when no turn is in progress. */
  | { code: 'noTurnInProgress' }
  /** `AdjustActions` with a delta that is zero, fractional or takes the remaining actions below zero. */
  | {
      code: 'invalidActionAdjustment';
      investigatorId: InvestigatorId;
      delta: number;
      actionsRemaining: number;
    }
  /** `NextPhase` out of investigation while these active investigators have not taken their turn. */
  | { code: 'turnsNotTaken'; investigatorIds: InvestigatorId[] }
  /**
   * `ResolveDecision` with a count in `amounts` (`name`, left out for the option's one count
   * `amount`) for an option that has no such adjustable count.
   */
  | {
      code: 'amountNotAdjustable';
      decisionId: DecisionId;
      optionId: string;
      name?: Exclude<NamedAmount, 'amount'>;
    }
  /** `ResolveDecision` with a `margin` for a decision that is not a skill test. */
  | { code: 'marginNotApplicable'; decisionId: DecisionId }
  /** `ResolveDecision.spend` for an option whose clues are not split (`DecisionOption.splitsClues`). */
  | { code: 'clueSplitNotAsked'; decisionId: DecisionId; optionId: string }
  /** `ResolveDecision.assets` for an option whose wounds can't be assigned (`DecisionOption.assignsWounds`). */
  | { code: 'woundsNotAssigned'; decisionId: DecisionId; optionId: string }
  /**
   * Damage or horror assigned to `cardId` (`AssetWounds`) that it can't take: not an asset with
   * that limit in the investigator's play area, more than defeats it, or not a whole number of 0 or more.
   */
  | { code: 'invalidAssetWounds'; cardId: InstanceId; damage: number; horror: number }
  /** `ResolveDecision` with a `margin` that is not a whole number of 0 or more. */
  | { code: 'invalidMargin'; decisionId: DecisionId; margin: number }
  /** `ForEachPoint` or `ByMargin` outside a skill test's outcome, where no answer gives a margin. */
  | { code: 'marginOutsideTest' }
  /** `ResolveDecision` with a count in `amounts` (`name`, left out for `amount`) outside the option's range. */
  | {
      code: 'amountOutOfRange';
      decisionId: DecisionId;
      optionId: string;
      name?: Exclude<NamedAmount, 'amount'>;
      amount: number;
      min: number;
      max?: number;
    }
  /** `TakeDividedWounds` with a total that is not a whole number of 0 or more. */
  | { code: 'invalidWoundsTotal'; total: number }
  /**
   * `ResolveDecision` whose named counts add up to more than the option allows
   * (`DecisionOption.amountsAtMost`): damage and horror divided from a total.
   */
  | {
      code: 'amountsAboveTotal';
      decisionId: DecisionId;
      optionId: string;
      total: number;
      max: number;
    }
  | { code: 'triggerLoop'; limit: number }
  /** A follow-up command (a card effect, an answer's command) was rejected for `reason`. */
  | { code: 'triggeredCommandRejected'; command: CommandType; reason: Rejection }
  | {
      code: 'negativeTokens';
      cardId: InstanceId;
      token: TokenKind;
      current: number;
      delta: number;
    }
  /**
   * A `ManualAdjust` would move the current agenda or act out of its place
   * (the top of its deck); only advancing changes it.
   */
  | { code: 'currentStageCard'; cardId: InstanceId; deck: StageDeck };

export type RejectionCode = Rejection['code'];

/** Thrown by `handle` when a command is not valid in the current state. */
export class CommandRejected extends Error {
  /** Machine-readable reason, see `Rejection`. */
  readonly rejection: Rejection;

  constructor(rejection: Rejection) {
    super(describe(rejection));
    this.name = 'CommandRejected';
    this.rejection = rejection;
  }
}

/**
 * Rejects an amount a command takes, gains, pays or deals that is not a positive whole number
 * (`invalidTokenDelta`): zero or a fraction in a fixed amount is a mistake in the caller or the card data (only an
 * "up to" move may come to nothing, which `handleMoveTokens` checks first).
 */
export function requirePositiveAmount(amount: number): void {
  if (!isPositiveInteger(amount))
    throw new CommandRejected({ code: 'invalidTokenDelta', delta: amount });
}

/**
 * Rejects a signed token change that is not a whole, non-zero number (`invalidTokenDelta`); the
 * by-hand adjustments take both signs, so only zero and fractions are mistakes.
 */
export function requireTokenDelta(delta: number): void {
  if (!Number.isInteger(delta) || delta === 0)
    throw new CommandRejected({ code: 'invalidTokenDelta', delta });
}

function describe(r: Rejection): string {
  switch (r.code) {
    case 'invalidSeed':
      return `seed must be an integer, got ${r.seed}`;
    case 'duplicateInvestigator':
      return `duplicate investigator ${r.investigatorId}`;
    case 'duplicateCard':
      return `duplicate card id ${r.cardId}`;
    case 'unknownCard':
      return `unknown card ${r.cardId}`;
    case 'unknownCardCode':
      return `no card definition for code ${r.cardCode}`;
    case 'unknownInvestigator':
      return `unknown investigator ${r.investigatorId}`;
    case 'unknownInvestigatorCard':
      return `no investigator card ${r.investigatorCode}`;
    case 'notNextCampaignScenario':
      return `the campaign plays ${r.next ?? 'no more scenarios'}, not ${r.scenarioId}`;
    case 'notOnCampaignTeam':
      return `investigator ${r.investigatorCode} is not on the campaign's team`;
    case 'investigatorNeedsReplacement':
      return `investigator ${r.investigatorCode} is ${r.fate} and must be replaced first`;
    case 'storyConditionMismatch':
      return `a condition asks story record ${r.key} as a ${r.condition}, but the log holds another kind`;
    case 'campaignMemberNotSeated':
      return `investigator ${r.investigatorCode} of the campaign's team has no seat`;
    case 'notAStandIn':
      return `investigator ${r.investigatorCode} is not one of the scenario's stand-ins, or is seated twice`;
    case 'standInsForTeam':
      return `${r.seats} stand-ins seated for a team of ${r.team}`;
    case 'unknownMap':
      return `unknown map ${r.mapId}`;
    case 'duplicateMap':
      return `map ${r.mapId} is already on the board`;
    case 'cardAlreadyInPlay':
      return `${r.cardId} is already in play`;
    case 'hostingCycle':
      return `${r.cardId} cannot be placed on ${r.hostId}: it would host itself`;
    case 'indexOutOfRange':
      return `index ${r.index} out of range 0..${r.max}`;
    case 'invalidTokenDelta':
      return `token delta must be a non-zero integer, got ${r.delta}`;
    case 'invalidStartingTokens':
      return `${r.token} on ${r.cardId} must be a non-negative integer, got ${r.amount}`;
    case 'notALocation':
      return `${r.cardId} is not a location on a map`;
    case 'nothingBeneath':
      return `no location lies beneath ${r.cardId}`;
    case 'symbolMismatch':
      return `${r.cardId} is no location in the deck with the symbol of ${r.locationId}`;
    case 'invalidCosmosDraw':
      return `the Cosmos draws 1 to ${r.cards} cards, not ${r.count}`;
    case 'notInCosmos':
      return `${r.cardId} is not in the ${r.deck} deck`;
    case 'cosmosPositionRefused':
      return `the Cosmos instruction of ${r.cardId} doesn't allow ${
        r.at === undefined
          ? `connecting to ${r.nextTo ?? 'any location'}`
          : `cell ${r.at.column}, ${r.at.row}`
      }`;
    case 'setupTargetNotFound':
      return `setup refers to ${r.cardCode}, but no such card is available`;
    case 'setupCellEmpty':
      return `setup names cell ${r.at.column}, ${r.at.row} of map ${r.mapId}, where no location is`;
    case 'setupTargetAmbiguous':
      return `setup refers to ${r.cardCode}, which exists more than once`;
    case 'setupDeckTooSmall':
      return `setup puts ${r.needed} cards from the ${r.deck} deck into play, which holds ${r.cards}`;
    case 'setupCellTaken':
      return `setup lays empty space in cell ${r.at.column}, ${r.at.row}, where a location is`;
    case 'setupDealMismatch':
      return `setup deals ${r.cards} cards beneath ${r.locations} locations, one each`;
    case 'setupVehicleFull':
      return `setup seats more than ${r.limit} investigators in ${r.cardCode}`;
    case 'setupSpawnMismatch':
      return `setup spawns ${r.count} of ${r.cards} cards, each at a different one of ${r.locations} locations`;
    case 'setupDealInFrontMismatch':
      return `setup deals ${r.count} locations in front of the investigators, but names only ${r.cards}`;
    case 'setupChoiceMissing':
      return `setup asks ${r.question}: pick one of ${r.options.join(', ')}`;
    case 'unknownEncounterSet':
      return `no cards in encounter set ${r.encounterCode}`;
    case 'layoutNotOnMap':
      return `the layout of map ${r.mapId} places ${r.cardId}, which is not one of its locations`;
    case 'invalidGridCell':
      return `${r.cardId} needs a cell of non-negative integers, got column ${r.column}, row ${r.row}`;
    case 'cellOccupied':
      return `cell ${r.column}, ${r.row} of map ${r.mapId} is already taken`;
    case 'invalidEmptySpaceCell':
      return `empty space on map ${r.mapId} needs a cell of non-negative integers, got column ${r.column}, row ${r.row}`;
    case 'noEmptySpace':
      return `cell ${r.column}, ${r.row} of map ${r.mapId} holds no empty space`;
    case 'duplicateConnection':
      return `${r.from} and ${r.to} are already connected`;
    case 'connectionNotFound':
      return `no connection between ${r.from} and ${r.to}`;
    case 'selfConnection':
      return `${r.cardId} cannot connect to itself`;
    case 'alreadyRevealed':
      return `${r.cardId} is already revealed`;
    case 'noOtherSide':
      return `${r.cardId} has no other side to turn over to`;
    case 'investigatorNotActive':
      return `investigator ${r.investigatorId} is no longer in the scenario`;
    case 'notConnected':
      return `${r.from} is not connected to ${r.to}`;
    case 'barred':
      return `a barrier stands between ${r.from} and ${r.to}`;
    case 'notAVehicle':
      return `${r.cardId} is no vehicle at a location`;
    case 'vehicleElsewhere':
      return `${r.vehicleId} is not at ${r.investigatorId}'s location`;
    case 'vehicleFull':
      return `${r.vehicleId} holds ${r.limit} investigators already`;
    case 'alreadyInVehicle':
      return `${r.investigatorId} is in ${r.vehicleId} already`;
    case 'inAnotherVehicle':
      return `${r.investigatorId} must leave ${r.vehicleId} first`;
    case 'notInVehicle':
      return `${r.investigatorId} is in no vehicle`;
    case 'vehicleAbilityUsed':
      return `${r.investigatorId} entered or left a vehicle this round already`;
    case 'movesInVehicle':
      return `${r.investigatorId} must leave ${r.vehicleId} before moving`;
    case 'vehicleRunning':
      return `${r.vehicleId} is running: nobody can enter or leave it`;
    case 'notDriven':
      return `${r.vehicleId} has no driver`;
    case 'notInThatVehicle':
      return `${r.investigatorId} is not in ${r.vehicleId}`;
    case 'restricted':
      return `a card forbids ${locationRestrictionText(r.cannot)} ${r.locationId}`;
    case 'restrictedFor':
      if (r.what === 'actions')
        return `a card forbids ${r.investigatorId} to take ${r.cannot} actions`;
      if (r.what === 'self') return `a card forbids ${r.investigatorId} to ${r.cannot}`;
      return `a card forbids ${r.investigatorId} to ${r.cannot} ${r.what}`;
    case 'alreadyAtLocation':
      return `investigator ${r.investigatorId} is already at ${r.locationId}`;
    case 'removedLocationIsDestination':
      return `${r.locationId} cannot take in what is on it as it is removed`;
    case 'enemyEngaged':
      return `${r.cardId} is engaged with ${r.investigatorId} and moves only with them`;
    case 'investigatorNotAtLocation':
      return `investigator ${r.investigatorId} is not at ${r.locationId}`;
    case 'cannotPayCluesFromHere':
      return `${r.investigatorId} may not pay clues for this from their location`;
    case 'notEnoughClues':
      return `${r.cardId} has ${r.available} clues, ${r.requested} requested`;
    case 'tooFewTokens':
      return `${r.investigatorId} holds ${r.held} ${r.token} tokens, ${-r.delta} wanted`;
    case 'invalidTokenMove':
      return 'tokens move between the pool and a card or investigator, and never all of the pool';
    case 'noCurrentCard':
      return `there is no current ${r.deck}`;
    case 'noNextAgenda':
      return 'no agenda follows the current one';
    case 'notAnAdvanceTarget':
      return `the ${r.deck} cannot advance to ${r.cardId}`;
    case 'stageDeckInPlay':
      return `${r.deck} deck ${r.number} is already in play`;
    case 'notCurrentStageCard':
      return `${r.cardId} is not a current agenda or act`;
    case 'notAResetTarget':
      return `the ${r.deck} deck cannot be reset to ${r.cardId}`;
    case 'resolutionRequired':
      return `the last ${r.deck} needs a resolution`;
    case 'scenarioEnded':
      return `the scenario has ended, ${r.command} is not possible any more`;
    case 'changesNothing':
      return `${r.command} would change nothing now`;
    case 'unexpectedResolution':
      return `a resolution is only allowed for the last ${r.deck}`;
    case 'wrongClueTotal':
      return `${r.required} clues are required, ${r.spent} spent`;
    case 'encounterDeckEmpty':
      return 'the encounter deck and its discard are empty';
    case 'noGroupCost':
      return 'only a cost paid as a group names its payers';
    case 'nothingToDraw':
      return `there is no card to draw in ${zoneKey(r.zone)}`;
    case 'investigatorHasNoLocation':
      return `investigator ${r.investigatorId} is not at a location`;
    case 'cardNotInZone':
      return `no ${r.match} in ${r.zone}`;
    case 'nothingToPick':
      return 'there is nothing to pick from';
    case 'keyNotThere':
      return `the ${r.key} key is not there`;
    case 'noKeysToTake':
      return `${r.investigatorId} has no keys to take here`;
    case 'keysOnlyByItsAbilities':
      return `the keys on ${r.locationId} are only taken by its own abilities`;
    case 'noKeysToGive':
      return `${r.investigatorId} gives no keys to another investigator`;
    case 'notAtSameLocation':
      return `${r.investigatorId} is not at the same location`;
    case 'noCampaign':
      return 'a standalone game keeps no campaign log';
    case 'invalidStoryRecord':
      return `the campaign log refuses this value for ${r.key}`;
    case 'blankNote':
      return 'a note needs words';
    case 'blankCounterName':
      return 'a counter needs a name';
    case 'counterBelowZero':
      return `the ${r.name} counter cannot go below 0`;
    case 'unknownCounter':
      return `there is no ${r.name} counter`;
    case 'notAnEnemy':
      return `${r.cardId} is not an enemy`;
    case 'enemyAlreadyInPlay':
      return `${r.cardId} is already in play`;
    case 'invalidAttachmentHost':
      return `a player card attaches only to an enemy or a location in play, not ${r.cardId}`;
    case 'notAPlayerCard':
      return `${r.cardCode} is no player card to attach`;
    case 'notAWeaknessToDraw':
      return `${r.cardCode} is no enemy or treachery weakness to draw`;
    case 'enemyNotInPlay':
    case 'cardNotInPlay':
      return `${r.cardId} is not in play`;
    case 'emptyReminder':
      return 'a reminder needs words';
    case 'noTurnToRemindOf':
      return 'no turn is in progress for a reminder until its end';
    case 'unknownReminder':
      return `no reminder ${r.reminderId}`;
    case 'noSpawnLocation':
      return `no spawn location for ${r.cardId}`;
    case 'alreadyEngaged':
      return `${r.cardId} is already engaged with ${r.investigatorId}`;
    case 'notEngaged':
      return `${r.cardId} is not engaged`;
    case 'notResolving':
      return `${r.cardId} is not a drawn card resolving`;
    case 'resolvingRevelation':
      return `${r.cardId} is a drawn card resolving; answer its own revelation`;
    case 'perilDraw':
      return `${r.cardId} has peril; nobody else can resolve it`;
    case 'weaknessDraw':
      return `${r.cardId} is a weakness; nobody else can resolve it`;
    case 'alreadyDrawer':
      return `${r.investigatorId} drew ${r.cardId} already`;
    case 'aloofNotEngaged':
      return `${r.cardId} is aloof and must be engaged before it can be attacked`;
    case 'locationUnrevealed':
      return `${r.cardId} is not revealed`;
    case 'massiveNotEngageable':
      return `${r.cardId} is massive and already engaged with everyone at its location`;
    case 'enemyCannotBeEngaged':
      return `${r.cardId} cannot be engaged`;
    case 'enemyCannotBeAttacked':
      return `${r.cardId} cannot be attacked`;
    case 'enemyCannotBeEvaded':
      return `${r.cardId} cannot be evaded`;
    case 'enemyCannotMove':
      return `${r.cardId} cannot move to ${r.to}`;
    case 'decisionPending':
      return `decision ${r.decisionId} must be resolved first`;
    case 'defeatWhileDecisionPending':
      return `${r.investigatorId} would be defeated while decision ${r.decisionId} is pending`;
    case 'duplicateDecision':
      return `decision ${r.decisionId} is already pending`;
    case 'invalidDecisionOptions':
      return `decision ${r.decisionId} needs at least one option, each with a unique id`;
    case 'unknownDecision':
      return `no pending decision ${r.decisionId}`;
    case 'noPendingDecision':
      return 'no decision is open';
    case 'unknownOption':
      return `decision ${r.decisionId} has no option ${r.optionId}`;
    case 'notTheDecider':
      return `${r.answeredBy} may not answer decision ${r.decisionId}`;
    case 'invalidModifierAmount':
      return `skill test modifier ${r.amount} is not allowed here`;
    case 'attackNotDue':
      return `${r.enemyId} has no attack on ${r.investigatorId} to resolve`;
    case 'invalidAttackAmount':
      return `attack damage and horror must be non-negative integers, got ${r.amount}`;
    case 'invalidWounds':
      return `damage and horror must be non-negative integers, not both 0, got ${r.damage} and ${r.horror}`;
    case 'unknownCardAction':
      return `${r.cardId} has no action ${r.action}`;
    case 'cardActionUnavailable':
      return `${r.investigatorId} cannot take the actions of ${r.cardId} now`;
    case 'cardActionLimitReached':
      return `${r.investigatorId} has used action ${r.action} of ${r.cardId} as often as its limit allows`;
    case 'modifierWithoutCard':
      return 'a lasting modifier needs the card whose effect it is';
    case 'abilityLimitReached':
      return `${r.investigatorId ?? 'nobody'} has used ability ${r.ability} of ${r.cardId} as often as its limit allows`;
    case 'cardActionCostUnpaid':
      return `${r.investigatorId} cannot pay the cost of action ${r.action} of ${r.cardId}`;
    case 'enterCostUnpaid':
      return `entering ${r.locationId} costs ${r.required} clues, more than the group holds`;
    case 'cardActionConditionUnmet':
      return `the condition of action ${r.action} of ${r.cardId} does not hold for ${r.investigatorId}`;
    case 'wrongPhase':
      return `only allowed in the ${r.expected} phase, not in ${r.actual}`;
    case 'turnAlreadyTaken':
      return `investigator ${r.investigatorId} has already taken their turn this round`;
    case 'alreadyLeadInvestigator':
      return `investigator ${r.investigatorId} is already the lead investigator`;
    case 'turnInProgress':
      return `the turn of ${r.investigatorId} is still in progress`;
    case 'turnNotInProgress':
      return r.activeInvestigatorId === undefined
        ? `no turn is in progress, so ${r.investigatorId} cannot end one`
        : `it is the turn of ${r.activeInvestigatorId}, not ${r.investigatorId}`;
    case 'noTurnInProgress':
      return 'no investigator is taking their turn';
    case 'invalidActionAdjustment':
      return `cannot change the ${r.actionsRemaining} remaining actions of ${r.investigatorId} by ${r.delta}`;
    case 'turnsNotTaken':
      return `the investigation phase ends after each turn; still to go: ${r.investigatorIds.join(', ')}`;
    case 'amountNotAdjustable':
      return `option ${r.optionId} of decision ${r.decisionId} has no adjustable ${r.name ?? 'amount'}`;
    case 'amountOutOfRange':
      return `${r.name ?? 'amount'} of option ${r.optionId} of decision ${r.decisionId} takes ${r.min}${r.max === undefined ? ' or more' : `–${r.max}`}, got ${r.amount}`;
    case 'invalidWoundsTotal':
      return `damage and horror to divide must be a whole number of 0 or more, got ${r.total}`;
    case 'amountsAboveTotal':
      return `the counts of option ${r.optionId} of decision ${r.decisionId} add up to ${r.total}, more than ${r.max}`;
    case 'woundsNotAssigned':
      return `option ${r.optionId} of decision ${r.decisionId} deals no wounds to assign to assets`;
    case 'invalidAssetWounds':
      return `${r.cardId} can't take ${r.damage} damage and ${r.horror} horror`;
    case 'clueSplitNotAsked':
      return `option ${r.optionId} of decision ${r.decisionId} spends no clues as a group and takes no split`;
    case 'marginNotApplicable':
      return `decision ${r.decisionId} is not a skill test and takes no margin`;
    case 'invalidMargin':
      return `the margin of decision ${r.decisionId} must be a whole number of 0 or more, got ${r.margin}`;
    case 'marginOutsideTest':
      return 'only the outcome of a skill test can depend on how much it passed or failed by';
    case 'triggerLoop':
      return `forced effects triggered more than ${r.limit} follow-up commands`;
    case 'triggeredCommandRejected':
      return `forced effect ${r.command} rejected: ${describe(r.reason)}`;
    case 'negativeTokens':
      return `${r.token} on ${r.cardId} would become ${r.current + r.delta}`;
    case 'currentStageCard':
      return `${r.cardId} is the current ${r.deck}; advance it instead of moving it`;
  }
}

function locationRestrictionText(cannot: LocationRestriction): string {
  switch (cannot) {
    case 'moveInto':
      return 'moving into';
    case 'leave':
      return 'leaving';
    case 'investigate':
      return 'investigating';
    case 'discoverClues':
      return 'discovering clues at';
    case 'explore':
      return 'exploring at';
    case 'placeClues':
      return 'placing clues on';
    default:
      return assertNever(cannot);
  }
}
