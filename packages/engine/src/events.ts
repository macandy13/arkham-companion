import type { FloodLevel } from './flood';
import type { Key, KeyPlace } from './keys';
import type { LastingModifier } from './lasting_modifiers';
import type { CampaignLog, StoryValue, TraumaKind } from './campaign/campaign_log';
import type { AbilityCommand } from './abilities';
import type { ActionPaidFor, DeckNumber, PlayerCardCommand, StageDeck } from './commands';
import type {
  CardCode,
  CardMark,
  CounterName,
  DecisionId,
  InstanceId,
  InvestigatorId,
  MapId,
  ReminderId,
  ResolutionId,
  ScenarioId,
  SupplyId,
} from './ids';
import type { Edge, GameMap, GridCell, LastingConnection } from './map';
import type { Rejection } from './rejection';
import type { Reminder } from './reminders';
import type { InvestigatorRestriction } from './restrictions';
import type { RngState } from './rng';
import type {
  HeldAction,
  QueuedStep,
  CardInstance,
  ChaosBagChangeKind,
  ChaosBagChangeLasts,
  ChaosToken,
  Decision,
  Difficulty,
  Investigator,
  Phase,
  PhaseStep,
  RandomPick,
  SealHolder,
  SkillName,
  SkillTest,
  SkillTestOutcome,
  TokenKind,
  TestedAction,
} from './state';
import type { Zone } from './zone';

/**
 * Events are facts: they carry everything needed to apply them, so the
 * reducer never needs to validate, generate IDs or draw random numbers.
 */
export type Event =
  | ScenarioStarted
  | DeckShuffled
  | PickedAtRandom
  | IncursionResolved
  | ScenarioCounterChanged
  | KeyMoved
  | CampaignStoryRecorded
  | SupplyRecorded
  | SupplyCrossedOff
  | TraumaSuffered
  | NoteWritten
  | CardMoved
  | TokensChanged
  | FloodLevelChanged
  | VehicleEntered
  | VehicleLeft
  | InvestigatorCaptured
  | InvestigatorFreed
  | DriverChosen
  | BarriersChanged
  | ChaosBagChanged
  | ChaosTokenSealed
  | PlayerCardAttached
  | AssetPutIntoPlay
  | AssetDefeated
  | WeaknessDrawn
  | ChaosTokenReleased
  | CardFlipped
  | CardCodeChanged
  | ConnectionChanged
  | ConnectedUntil
  | MapAdded
  | LayoutCellSet
  | EmptySpacePlaced
  | MapLayoutShifted
  | EmptySpaceRemoved
  | LocationPutInFrontOf
  | ExplorationBegan
  | LocationExplored
  | ExplorationEnded
  | LocationCovered
  | InvestigatorMoved
  | InvestigatorDefeated
  | InvestigatorResigned
  | LeadInvestigatorChanged
  | DecisionRequested
  | DecisionResolved
  | DecisionWithdrawn
  | AgendaAdvanced
  | AgendaAdvanceHeld
  | StageCardFlippedBack
  | ReminderAdded
  | ReminderRemoved
  | CardBlanked
  | ActAdvanced
  | CurrentCardChanged
  | ScenarioEnded
  | EncounterCardDrawn
  | EnemySpawnBlocked
  | SurgeGained
  | DrawerChanged
  | RevelationResolved
  | CardActionUsed
  | AbilityUsed
  | CommandDeferred
  | AbilityEffectSkipped
  | CluesDiscovered
  | SkillTestResolved
  | SkillTestEnded
  | EnemyEngaged
  | EnemyAttackBegan
  | HauntedResolved
  | EnemyAttacked
  | EnemyDisengaged
  | EnemyEvaded
  | EnemyDefeated
  | ExhaustChanged
  | CardMarked
  | PhaseChanged
  | PhaseStepsChanged
  | RoundEnded
  | TurnStarted
  | ActionsAdjusted
  | InvestigatorRestricted
  | ModifierAdded
  | ActionsSpent
  | SkillBoostChanged
  | HandSizeChanged
  | ActionsReset
  | TurnEnded
  | StepsQueued
  | StepResumed
  | ActionDropped;

/** A scenario was set up; replaces the whole state. Produced by `StartScenario`. */
export interface ScenarioStarted {
  type: 'ScenarioStarted';
  scenarioId: ScenarioId;
  difficulty: Difficulty;
  seed: number;
  /** With `actionsRemaining` set to `BASE_ACTIONS_PER_TURN`, so round 1 starts like every other. */
  investigators: Investigator[];
  /** Every map with its connections, written to `board.maps` as one unit. */
  maps: Record<MapId, GameMap>;
  /** All card instances in their initial zones; list order = order within each zone. */
  cards: CardInstance[];
  chaosBag: ChaosToken[];
  campaign?: CampaignLog;
  /** Sets `GameMeta.atTable`. */
  atTable?: true;
  /** Sets `GameMeta.withoutSupplies`. */
  withoutSupplies?: true;
}

/** A zone (usually the encounter deck) was shuffled using the state's RNG. */
export interface DeckShuffled {
  type: 'DeckShuffled';
  zone: Zone;
  /** New order of the zone, top first. */
  order: InstanceId[];
  /** RNG state after the shuffle. */
  rngState: RngState;
}

/**
 * One card, investigator or set-aside key picked at random with the state's RNG. Produced by
 * `PickAtRandom`, `ResolveAtRandom` (once for each pick) and a `MoveKey` of a `RandomKey`; the
 * screen shows the pick and the log names it.
 */
export interface PickedAtRandom {
  type: 'PickedAtRandom';
  picked: RandomPick;
  /** RNG state after the pick. */
  rngState: RngState;
}

/**
 * An incursion resolves at `locationId` (`GameMeta.incursions`): the `TokensChanged` after this
 * event take its breaches off, put 1 doom on it and place 1 breach on each connecting location. Produced by `ResolveIncursion` and by a breach placed on a
 * location that already has 3 (`breaches.ts`).
 */
export interface IncursionResolved {
  type: 'IncursionResolved';
  locationId: InstanceId;
}

/**
 * A named counter on the scenario card changed (`GameState.counters`): added without `from`,
 * removed without `to`. Produced by `ChangeScenarioCounter` and `RemoveScenarioCounter`.
 */
export type ScenarioCounterChanged = { type: 'ScenarioCounterChanged'; name: CounterName } & (
  { from?: undefined; to: number } | { from: number; to: number } | { from: number; to?: undefined }
);

/**
 * A key went to `to` (`GameState.keys`): set aside at setup, placed on a card, taken or given by
 * an investigator. Produced by `MoveKey`, `TakeKeys` and `GiveKeys`; a random key's
 * `PickedAtRandom` comes first. `faceDown` says it lies face down at `to`
 * (`GameState.faceDownKeys`); without it the key lies face up, as one an investigator takes
 * control of is flipped (`keyMoved`).
 */
export interface KeyMoved {
  type: 'KeyMoved';
  key: Key;
  to: KeyPlace;
  faceDown?: true;
}

/** A story record written during a campaign game. Produced by `RecordCampaignStory`. */
export interface CampaignStoryRecorded {
  type: 'CampaignStoryRecorded';
  key: string;
  value: StoryValue;
}

/** An investigator recorded one more `supply` during a campaign game. Produced by `RecordSupply`. */
export interface SupplyRecorded {
  type: 'SupplyRecorded';
  investigatorId: InvestigatorId;
  supply: SupplyId;
}

/** An investigator crossed off one `supply` during a campaign game. Produced by `CrossOffSupply`. */
export interface SupplyCrossedOff {
  type: 'SupplyCrossedOff';
  investigatorId: InvestigatorId;
  supply: SupplyId;
}

/** An investigator suffered 1 trauma during a campaign game, without a defeat. Produced by `SufferTrauma`. */
export interface TraumaSuffered {
  type: 'TraumaSuffered';
  investigatorId: InvestigatorId;
  trauma: TraumaKind;
}

/** The players' own note in the game log, trimmed. Produced by `WriteNote`; changes no state. */
export interface NoteWritten {
  type: 'NoteWritten';
  text: string;
}

/** A card instance changed zone or position within its zone. */
export interface CardMoved {
  type: 'CardMoved';
  cardId: InstanceId;
  from: Zone;
  to: Zone;
  /** Position in the destination zone (0 = top). Omitted = bottom/end. */
  index?: number;
  /**
   * The investigator who put it into play, when one did: the drawer of an enemy that spawns from
   * their encounter draw ("after you spawn …", Disciple of the Devourer), or the explorer of a
   * location put into play from exploring (Burial Pit). The `enteredPlay` window names them.
   */
  by?: InvestigatorId;
}

/** A token was added to the chaos bag or one copy removed from it. Produced by `ChangeChaosBag`. */
export interface ChaosBagChanged {
  type: 'ChaosBagChanged';
  token: ChaosToken;
  change: ChaosBagChangeKind;
  lasts: ChaosBagChangeLasts;
}

/**
 * The player card `code` came into play as the card `cardId`, attached to `hostId`. Produced by
 * `AttachPlayerCard`.
 */
export interface PlayerCardAttached {
  type: 'PlayerCardAttached';
  cardId: InstanceId;
  code: CardCode;
  hostId: InstanceId;
}

/**
 * The player asset `code` came into `investigatorId`'s play area as the new card `cardId`, faceup,
 * owned by them (`CardInstance.owner`). Produced by `PutAssetIntoPlay`.
 */
export interface AssetPutIntoPlay {
  type: 'AssetPutIntoPlay';
  cardId: InstanceId;
  code: CardCode;
  investigatorId: InvestigatorId;
}

/**
 * The asset `cardId` in a play area was defeated: its damage reached its health or its horror its
 * sanity (`by`, damage when both did). It moves to `to` (its owner's discard, out of the scenario
 * for a player card, `discardPileOf`); the reducer also removes its tokens and exhaustion.
 * Produced after any event that leaves it so (`assetDefeatEvents`), as defeat is checked constantly.
 */
export interface AssetDefeated {
  type: 'AssetDefeated';
  cardId: InstanceId;
  to: Zone;
  by: 'damage' | 'horror';
}

/**
 * `investigatorId` drew the weakness `code` from their deck: the new card `cardId`, owned by them
 * (`CardInstance.owner`) and still facedown out of the scenario, until the `EncounterCardDrawn`
 * that follows reveals it. Produced by `DrawWeakness`.
 */
export interface WeaknessDrawn {
  type: 'WeaknessDrawn';
  cardId: InstanceId;
  code: CardCode;
  investigatorId: InvestigatorId;
}

/** One copy of `token` left the chaos bag, sealed on its holder. Produced by `SealChaosToken`. */
export type ChaosTokenSealed = { type: 'ChaosTokenSealed'; token: ChaosToken } & SealHolder;

/**
 * One copy of `token` sealed on its holder went back into the chaos bag. Produced by
 * `ReleaseChaosToken`, by the investigator leaving the scenario and by a card leaving play
 * (`releasedFromCardsOutOfPlay`).
 */
export type ChaosTokenReleased = { type: 'ChaosTokenReleased'; token: ChaosToken } & SealHolder;

/**
 * Tokens of one kind were added to (`delta` > 0) or removed from a card or an investigator
 * (`Investigator.tokens`: their damage, horror, clues, resources and the doom on their player
 * cards). The one event for every token that changes holder or count, whichever command did it;
 * the reducer adds `delta` as is, since the handlers already kept counts from going below 0.
 */
export type TokensChanged = {
  type: 'TokensChanged';
  token: TokenKind;
  delta: number;
  /**
   * Placed in addition by an ability that heard another placement (`MoveTokens.additional`): the
   * card itself and the objectives count it, the cards at its location do not hear it again.
   */
  additional?: true;
} & TokenHolderRef;

/** The holder a `TokensChanged` names: a card instance or an investigator. */
export type TokenHolderRef = { cardId: InstanceId } | { investigatorId: InvestigatorId };

/**
 * A card was turned over (location revealed, later agenda/act advanced).
 * Produced by `RevealLocation`, which follows it with a `TokensChanged` for the clues.
 */
export interface CardFlipped {
  type: 'CardFlipped';
  cardId: InstanceId;
  /** The side that is showing afterwards. */
  faceUp: boolean;
}

/**
 * The card `cardId` is now the card `code`: its back side of its own (`FlipCard`, `CardStats.back`)
 * or the version it traded places with (`SwapCard`). It keeps its zone, tokens and what refers
 * to it; the uses of its abilities start afresh, since they counted another card's abilities.
 */
export interface CardCodeChanged {
  type: 'CardCodeChanged';
  cardId: InstanceId;
  code: CardCode;
}

/**
 * A new map with its connections joined the board (`Board.maps`); its
 * locations follow as `CardMoved` events. Produced by `AddMap`.
 */
export interface MapAdded {
  type: 'MapAdded';
  mapId: MapId;
  map: GameMap;
}

/**
 * The location `cardId` is drawn in cell `at` of map `mapId` (`GameMap.layout`).
 * Produced by `PutLocationIntoPlay`, after the location's `CardMoved`, and by `MoveLocationOnMap`
 * and `LayLocationsInLine`.
 */
export interface LayoutCellSet {
  type: 'LayoutCellSet';
  mapId: MapId;
  cardId: InstanceId;
  at: GridCell;
}

/**
 * Every cell of map `mapId`'s layout and empty space moves `by` columns rightwards and rows
 * downwards, both 0 or more, so a location can enter left of the first column or above the first
 * row (the Cosmos grows every way). Only the drawing moves: adjacency stays as it was. Produced by
 * `ConnectFromCosmos` before the location's `LayoutCellSet`.
 */
export interface MapLayoutShifted {
  type: 'MapLayoutShifted';
  mapId: MapId;
  by: GridCell;
}

/** Empty space now lies in cell `at` of map `mapId` (`GameMap.emptySpace`). Produced by `PlaceEmptySpace`. */
export interface EmptySpacePlaced {
  type: 'EmptySpacePlaced';
  mapId: MapId;
  at: GridCell;
}

/**
 * The empty space in cell `at` of map `mapId` is gone, its card back in its owner's deck.
 * Produced by `RemoveEmptySpace`, and by `PutLocationIntoPlay` before the location takes the cell.
 */
export interface EmptySpaceRemoved {
  type: 'EmptySpaceRemoved';
  mapId: MapId;
  at: GridCell;
}

/**
 * The location `cardId` lies in front of `investigatorId` (`CardInstance.inFrontOf`). Produced by
 * `PutLocationIntoPlay` with `inFrontOf`, after the location's `CardMoved`.
 */
export interface LocationPutInFrontOf {
  type: 'LocationPutInFrontOf';
  cardId: InstanceId;
  investigatorId: InvestigatorId;
}

/**
 * `investigatorId` begins to explore from the location `locationId`, before any card is drawn. It
 * changes nothing itself: it opens the location's `explores` window ("When you explore while at
 * Broken Passage"). Produced by `Explore`, only from a location with such an ability.
 */
export interface ExplorationBegan {
  type: 'ExplorationBegan';
  locationId: InstanceId;
  investigatorId: InvestigatorId;
}

/**
 * `investigatorId`'s Explore found the location `cardId` (`CardInstance.exploredBy`). Produced by
 * `Explore` after the location's `CardMoved` to set aside.
 */
export interface LocationExplored {
  type: 'LocationExplored';
  cardId: InstanceId;
  investigatorId: InvestigatorId;
  /** The other location the same Explore found (`CardInstance.exploredAlongside`). */
  alongside?: InstanceId;
}

/**
 * `investigatorId`'s successful exploration ended: the location `cardId` their Explore found is in
 * play and they moved to it (or had left the game). Produced last by `PutLocationIntoPlay` of an
 * explored card, and by an `Explore` seeking a matching symbol after it placed the found location on
 * top of the explorer's (`cardId` then is that place); it changes nothing itself and only opens the `explored` window ("After a successful
 * exploration ends", the Return to The Forgotten Age scenario cards) and, with `from`, the `exploredFrom` one.
 */
export interface ExplorationEnded {
  type: 'ExplorationEnded';
  cardId: InstanceId;
  investigatorId: InvestigatorId;
  /**
   * The location the explorer was at as the found one was put into play; opens its `exploredFrom`
   * window. Absent when what they found lies on top of it, and for one out of the game.
   */
  from?: InstanceId;
}

/**
 * A location was placed on top of the location `locationId`, which now is that card, and the
 * card `coveredId` it was lies beneath it (`CoverLocation`, or an `Explore` seeking a matching
 * symbol, `explorer` then naming who explored). Opens the `enteredPlay` window of the location on
 * top ("After Templo Mayor enters play"). Produced after the cards' `CardCodeChanged`, the covered
 * card's `CardMoved` beneath and the clues; the state is already up to date.
 */
export interface LocationCovered {
  type: 'LocationCovered';
  locationId: InstanceId;
  coveredId: InstanceId;
  explorer?: InvestigatorId;
}

/** An effect connected two locations for a while (`GameMeta.lastingConnections`). Produced by `ConnectUntil`. */
export interface ConnectedUntil {
  type: 'ConnectedUntil';
  connection: LastingConnection;
}

/**
 * A connection of map `mapId` changed. Produced by `AddConnection`/`RemoveConnection`: `added`
 * and `removed` change `GameMap.connections`, and `edge` is the stored edge, so removal matches
 * exactly what was added; `cut` adds `edge` to `GameMap.cutConnections`, for a printed connection.
 */
export interface ConnectionChanged {
  type: 'ConnectionChanged';
  change: 'added' | 'removed' | 'cut';
  /** The map that owns the edge. */
  mapId: MapId;
  edge: Edge;
}

/**
 * An investigator is now at location `to`. Produced by `MoveInvestigator`.
 * `from` is the location they left; absent when they had none and were
 * placed on the map, which is no entering ("after you enter" stays shut).
 */
export interface InvestigatorMoved {
  type: 'InvestigatorMoved';
  investigatorId: InvestigatorId;
  from?: InstanceId;
  to: InstanceId;
  /** The move an Explore made onto the location it found (`MoveInvestigator.explored`). */
  explored?: true;
  /** The vehicle that carried them along, which they are still in (`MoveInvestigator.inVehicle`). */
  inVehicle?: InstanceId;
  /**
   * Their half of a swap with an enemy (`SwapPlaces`): they left and entered, but did not move for
   * card effects (RR "Switch" and "Swap" Abilities), so "after you move" stays shut.
   */
  swapped?: true;
}

/**
 * An investigator ran out of health (`damage`) or sanity (`horror`), or a
 * card effect defeated them (`cardEffect`, `DefeatInvestigator`); their status
 * becomes `defeated`, and a turn in progress ends with them. Produced by
 * `AdjustInvestigator` and `DealEnemyAttack` right after the
 * `TokensChanged` that caused it, and by `DefeatInvestigator`, followed
 * by the clean-up events (`investigatorLeavesEvents`). The defeat matters to
 * the campaign: a defeat by damage or horror earns trauma by itself, one by a
 * card effect only the trauma the card names.
 */
export type InvestigatorDefeated = {
  type: 'InvestigatorDefeated';
  investigatorId: InvestigatorId;
} & Defeat;

/**
 * Why an investigator was defeated (`InvestigatorDefeated`, kept as
 * `Investigator.defeat`). Only a card effect names its trauma, as in "is
 * defeated and suffers 1 physical trauma"; damage and horror imply theirs,
 * and `damageAndHorror` (health and sanity both ran out at once, as from an
 * attack) leaves the choice to the player (Rules Reference, "Trauma").
 */
export type Defeat =
  | { readonly cause: 'damage' | 'horror' | 'damageAndHorror' }
  | {
      readonly cause: 'cardEffect';
      /** The 1 trauma the card names; absent when it names none. */
      readonly trauma?: TraumaKind;
      /**
       * "… is killed" (Umôrdhoth's Hunger): the investigator is out of the campaign, which the
       * resolution writes to the log (`MarkKilled`) in place of defeat trauma.
       */
      readonly killed?: true;
    };

/** Why an investigator was defeated. */
export type DefeatCause = Defeat['cause'];

/**
 * The investigator left the scenario by resigning; their status becomes
 * `resigned`, and their turn ends with it. Produced by `Resign`, followed by
 * the same clean-up events as a defeat (`investigatorLeavesEvents`).
 */
export interface InvestigatorResigned {
  type: 'InvestigatorResigned';
  investigatorId: InvestigatorId;
}

/**
 * `investigatorId` is now the lead investigator (`GameMeta.leadInvestigator`).
 * Produced by `SetLeadInvestigator`, and directly when the lead leaves the
 * scenario and only one investigator remains (nothing to choose).
 */
export interface LeadInvestigatorChanged {
  type: 'LeadInvestigatorChanged';
  investigatorId: InvestigatorId;
}

/**
 * The players have to answer `decision`; it is added to `GameState.pending`.
 * Produced by rules that need an answer (doom threshold, engagement and hunter
 * ties) and by `RequestDecision`.
 */
export interface DecisionRequested {
  type: 'DecisionRequested';
  decision: Decision;
  /**
   * The pending decision this one is asked before: a question raised while others wait belongs to
   * what resolves now (an attack being dealt, a fight during the enemy phase's attacks), so the
   * players answer it first. Absent, or naming a decision no longer pending, it is asked last.
   */
  before?: DecisionId;
}

/**
 * The players answered a pending decision; removes it from `GameState.pending`.
 * Produced by `ResolveDecision`, which follows it with the events of the
 * chosen option's commands.
 */
export interface DecisionResolved {
  type: 'DecisionResolved';
  decisionId: DecisionId;
  optionId: string;
}

/**
 * A pending decision no longer fits the board and is taken back unanswered; removes it from
 * `GameState.pending`. Produced when an investigator leaves while the group still chooses a new
 * lead (`investigatorLeavesEvents`), which then asks again among those left, and for every question
 * still open once the scenario has ended (`handle`), as nobody can answer it any more.
 */
export interface DecisionWithdrawn {
  type: 'DecisionWithdrawn';
  decisionId: DecisionId;
}

/**
 * The current agenda `cardId` advanced and its reverse side resolves now: it
 * opens the `advanced` window while the agenda is still current. Follows
 * the `CardFlipped` that turns it over; drops decisions about the agenda.
 * Produced by `Advance` of the agenda, which follows it with `CurrentCardChanged` once
 * the reverse side has resolved.
 */
export interface AgendaAdvanced {
  type: 'AgendaAdvanced';
  cardId: InstanceId;
  /** Whose doing it was, the "you" of its reverse side (`Advance.by`). */
  investigatorId?: InvestigatorId;
}

/**
 * The agenda cannot advance by reaching its doom threshold until the phase ends
 * (`GameMeta.agendaAdvanceHeld`). Produced by `HoldAgendaAdvance`.
 */
export interface AgendaAdvanceHeld {
  type: 'AgendaAdvanceHeld';
  until: 'phase';
}

/**
 * Only in game logs stored before blanks became reminders (MH.4b): the text box of `cardId`
 * counts as blank until the turn ends. Replayed as the blank reminder `BlankCard` now adds, so
 * those games still load; nothing produces it any more.
 */
export interface CardBlanked {
  type: 'CardBlanked';
  cardId: InstanceId;
  until: 'turn';
}

/** A reminder joins `GameMeta.reminders`. Produced by `AddReminder` and `BlankCard`. */
export interface ReminderAdded {
  type: 'ReminderAdded';
  reminder: Reminder;
}

/**
 * The reminder `reminderId` leaves `GameMeta.reminders`; `text` only names it in the log, an i18n
 * key with `textIsKey` (`Reminder.textIsKey`). Produced by `RemoveReminder`.
 */
export interface ReminderRemoved {
  type: 'ReminderRemoved';
  reminderId: ReminderId;
  text?: string;
  textIsKey?: true;
}

/** Like `AgendaAdvanced`, for the act deck. Produced by `Advance` of the act. */
export interface ActAdvanced {
  type: 'ActAdvanced';
  cardId: InstanceId;
  /** Whose doing it was, the "you" of its reverse side (`Advance.by`). */
  investigatorId?: InvestigatorId;
}

/**
 * The advancing agenda or act `cardId` turns back over as its reverse side says
 * (`GameMeta.flippingBack`), so the advance keeps it current (`completeAdvance`). Produced by
 * `FlipBackOver`.
 */
export interface StageCardFlippedBack {
  type: 'StageCardFlippedBack';
  cardId: InstanceId;
}

/**
 * `cardId` is now the current card of `deck` (absent once the deck is used
 * up). Produced by `Advance` after the reverse side of the
 * old card has resolved and a `CardMoved` has taken it out of the game.
 */
export interface CurrentCardChanged {
  type: 'CurrentCardChanged';
  deck: StageDeck;
  cardId?: InstanceId;
  /** Which deck of that kind, when there are several; absent for the first. */
  number?: DeckNumber;
}

/**
 * The scenario is over with the given resolution (`GameMeta.resolution`), which
 * the campaign records. Produced by `EndScenario` (typically a reverse side's
 * `endScenario`) and by `Advance` when the last card of
 * a deck advances without its reverse side ending the scenario.
 *
 * Without a `resolution` no resolution was reached because every investigator
 * resigned or was defeated (`investigatorLeavesEvents`); the scenario's own
 * rules say what follows, which the engine cannot know, so `GameMeta.resolution`
 * stays absent. `GameMeta.ended` is set either way.
 */
export interface ScenarioEnded {
  type: 'ScenarioEnded';
  resolution?: ResolutionId;
}

/** String literal of every event type. */
export type EventType = Event['type'];

/**
 * An investigator revealed `cardId` from the encounter deck. Only a record for
 * the log and the UI: the card's moves are the `CardMoved` (to `resolving`)
 * and `CardFlipped` that follow, and its placement once its revelation has
 * resolved (`placeDrawnCard`); the reducer only records a draw from an encounter deck for
 * the round (`GameMeta.encounterDraws`). `peril` is carried here
 * because the app cannot hide information; the UI uses it to warn the players
 * not to discuss the card. `surge` tells that another draw follows. Produced
 * by `DrawCard`, and by `DrawWeakness` for a weakness from a player deck, which resolves as
 * if it were an encounter card.
 */
export interface EncounterCardDrawn {
  type: 'EncounterCardDrawn';
  investigatorId: InvestigatorId;
  cardId: InstanceId;
  peril: boolean;
  surge: boolean;
  /**
   * Set when the card came out of an encounter deck (its top, or a card a search found there), not a discard pile, a scenario deck
   * or a player's deck: "the first treachery you draw from the encounter deck each round" counts
   * only these (`GameMeta.encounterDraws`).
   */
  fromEncounterDeck?: true;
  /**
   * Set for a treachery: its revelation waits for the players' answer
   * (`revelationDecision`) rather than resolving as it is turned face up.
   */
  asksRevelation?: true;
}

/**
 * The enemy `enemyId` was to spawn at `locationId`, a set-aside location its spawn instruction
 * names, or without one at an empty location while none in play is empty, so it is discarded
 * instead (Rules Reference, "Spawn"). Only a record for the `spawnBlocked` window ("When an enemy
 * attempts to spawn at a location that is not in play", the Study of Return to the Gathering), the
 * `noEmptyLocation` window (Shattered Aeons' Worlds Beyond) and the log; the reducer ignores it. Produced by `SpawnEnemy`
 * and encounter draws (`spawnEvents`) right before the enemy's discard, naming the drawer, if any.
 */
export interface EnemySpawnBlocked {
  type: 'EnemySpawnBlocked';
  enemyId: InstanceId;
  locationId?: InstanceId;
  investigatorId?: InvestigatorId;
}

/**
 * The players answered whether the drawn treachery `cardId` resolves its
 * revelation (`ResolveRevelation`), or an effect resolves the revelation of a card nobody is
 * drawing (`ResolveRevelationOf`, Toil and Trouble): its `revealed` window opens for
 * `investigatorId` unless it was `cancelled`. Only a record; the reducer
 * ignores it.
 */
export interface RevelationResolved {
  type: 'RevelationResolved';
  cardId: InstanceId;
  investigatorId: InvestigatorId;
  cancelled?: true;
}

/**
 * The drawn card `cardId` is drawn by `investigatorId` from now on, instead of `from`
 * (`ChangeDrawer`): `decision`, its question (a treachery's revelation, an enemy's page before it
 * spawns) or by-hand page asked of them, replaces the pending one of the same id, and the queued
 * placement of the card, its printed surge draw and what follows its draw are theirs
 * (`GameMeta.queue`). The `EncounterCardDrawn` before it still names who turned it over.
 */
export interface DrawerChanged {
  type: 'DrawerChanged';
  cardId: InstanceId;
  from: InvestigatorId;
  investigatorId: InvestigatorId;
  decision: Decision;
}

/**
 * The drawn card `cardId` gained surge while it resolved
 * (`CardInstance.gainedSurge`). Produced by `GainSurge`, and by the spawn of a drawn enemy whose
 * instruction finds no location and gives it surge instead.
 */
export interface SurgeGained {
  type: 'SurgeGained';
  cardId: InstanceId;
}

/**
 * The investigator took action number `action` of the card `cardId`; the reducer records the use
 * with its round, phase and turn (`currentUse`, `CardInstance.actionUses`) for the action's limit. Produced by
 * `UseCardAction`.
 */
export interface CardActionUsed {
  type: 'CardActionUsed';
  cardId: InstanceId;
  action: number;
  investigatorId: InvestigatorId;
}

/**
 * Triggered ability number `ability` (its index among the card's abilities) of the card `cardId`
 * fired: a `reaction` the investigator used, or a limited forced ability, for the investigator its
 * window names if any. The reducer records the use (`CardInstance.abilityUses`) for the ability's
 * limit; with `max`, a limit for all copies of the card (`UsageLimit.max`). Produced by `UseAbility`.
 */
export interface AbilityUsed {
  type: 'AbilityUsed';
  cardId: InstanceId;
  ability: number;
  investigatorId?: InvestigatorId;
  reaction?: true;
  max?: true;
}

/**
 * The engine can't carry out `command` (it holds no player cards), so the players do it by hand.
 * Only a notice: the reducer ignores it. Produced by `DrawCards` and `SearchDeck`.
 */
export interface CommandDeferred {
  type: 'CommandDeferred';
  command: PlayerCardCommand;
}

/**
 * An ability effect of `cardId` was skipped because cards it names by code
 * (`{ ref: 'onlyCopy' }`) are not in the game exactly once: `missing` lists
 * them, in the order the effect names them. That is a mistake in the scenario
 * data or a table set up without the card, not a rule, so the players are
 * told and resolve `effect` by hand. Only a record for the log and the UI;
 * the reducer ignores this event. Produced by an `ability` step.
 */
export interface AbilityEffectSkipped {
  type: 'AbilityEffectSkipped';
  cardId: InstanceId;
  effect: AbilityCommand['type'];
  missing: readonly CardCode[];
}

/**
 * The investigator discovered `amount` clues at `locationId`, for the log and for "after you
 * discover clues" abilities: the clues move with the `TokensChanged` before it. The reducer only
 * records it in `GameMeta.cluesDiscovered` for the round (Deep Dark's clue each round), cleared as
 * the round ends. Produced by `DiscoverClues`.
 */
export interface CluesDiscovered {
  type: 'CluesDiscovered';
  investigatorId: InvestigatorId;
  locationId: InstanceId;
  amount: number;
}

/**
 * The players determined the outcome of a skill test (ST.6) by answering
 * its `skillTestResult` decision. Only a record for the log and for "after
 * you succeed / fail" abilities; the reducer ignores it. It comes right
 * after the `DecisionResolved`, ahead of the events of the answer's
 * commands, which apply the test's results (ST.7), "if this test succeeds"
 * effects included. Commands triggered by this event run before those
 * results, because `handle` queues the forced effects of an answer's own
 * events ahead of its option commands: a basic action's test opens `tested`
 * at ST.6. Produced by `ResolveDecision`.
 */
export interface SkillTestResolved {
  type: 'SkillTestResolved';
  decisionId: DecisionId;
  /** Absent when the decision is not one investigator's (`Decider`). */
  investigatorId?: InvestigatorId;
  /** The decision's subject: the location, enemy or card the test is about. */
  subject?: InstanceId;
  /** The test, with the skill the players switched to as they answered (`ResolveDecision.skill`). */
  skillTest: SkillTest;
  /** The basic action the test belongs to (`SkillTest.action`); absent for a card's test. */
  action?: TestedAction;
  outcome: SkillTestOutcome;
  /**
   * How much the test succeeded or failed by, when the answer says: its
   * `margin`, or, for an outcome that depends on it (`ForEachPoint`,
   * `ByMargin`), the least the outcome means (a fail by 1, a pass by 0).
   */
  margin?: number;
  /**
   * The chaos tokens the test revealed, when the app drew them, each as the token it resolves as
   * (`ResolveDecision.resolved`, else `revealed`), so "after you reveal a [skull] … while
   * investigating" (Bathroom) hears them, an elder sign treated as a skull included.
   */
  revealed?: readonly ChaosToken[];
}

/**
 * A skill test ended (ST.8), after all its results (ST.7): it ends the modifiers given "for this
 * test" (`LastingModifier`) and marks the end for `windowsOpenedBy` (`testEnded`), where "after
 * applying all results" keywords act (retaliate, alert, elusive). Produced by `EndSkillTest`.
 */
export interface SkillTestEnded {
  type: 'SkillTestEnded';
  investigatorId: InvestigatorId;
  /** The location investigated, the enemy attacked or evaded, or the card whose test it was. */
  subject: InstanceId;
  /** The basic action the test belonged to; absent for a card's test. */
  action?: TestedAction;
  outcome: SkillTestOutcome;
}

/**
 * Enemy `enemyId` is now engaged with the investigator (zone `engaged`),
 * from an unengaged position or another investigator. Drops decisions about
 * the enemy (the pending engagement question is answered). Produced by
 * `SpawnEnemy`, `DrawCard`, `EngageEnemy`, `ReadyCard`, `MoveHunters`
 * and `StartScenario` (enemies starting at a location with investigators).
 */
export interface EnemyEngaged {
  type: 'EnemyEngaged';
  enemyId: InstanceId;
  investigatorId: InvestigatorId;
}

/**
 * The investigator resolves each haunted ability on the location (`ResolveHauntedAbilities`).
 * Changes no state: it opens the location's `haunted` window.
 */
export interface HauntedResolved {
  type: 'HauntedResolved';
  locationId: InstanceId;
  investigatorId: InvestigatorId;
}

/**
 * Enemy `enemyId` begins its attack on the investigator, before the damage and horror. Changes no
 * state: it opens the enemy's "when it attacks you" window (`attacks`). Produced by
 * `BeginEnemyAttack`, only for an enemy with such an ability.
 */
export interface EnemyAttackBegan {
  type: 'EnemyAttackBegan';
  enemyId: InstanceId;
  investigatorId: InvestigatorId;
}

/**
 * Enemy `enemyId` attacked the investigator; follows the attack's damage and
 * horror (`TokensChanged`). Changes no state: it marks the attack for
 * `windowsOpenedBy` (`attacked`), since the damage alone names no enemy.
 * Produced by `DealEnemyAttack` (`enemyAttackEvents`).
 */
export interface EnemyAttacked {
  type: 'EnemyAttacked';
  enemyId: InstanceId;
  investigatorId: InvestigatorId;
  /** The attack dealt at least 1 damage, to the investigator or to assets that took it for them. */
  damaged?: true;
  /** It was an attack of opportunity. */
  opportunity?: true;
}

/**
 * The investigator evaded the enemy, after its exhaustion and disengagement.
 * Changes no state: it marks the evasion for `windowsOpenedBy` (`evaded`),
 * since an evasion may produce neither `ExhaustChanged` nor `EnemyDisengaged`
 * (an exhausted massive enemy).
 * Produced by `EvadeEnemy`.
 */
export interface EnemyEvaded {
  type: 'EnemyEvaded';
  enemyId: InstanceId;
  investigatorId: InvestigatorId;
  /** From a passed evasion test (`EvadeEnemy.successful`), not an automatic evade. */
  successful?: true;
}

/** The enemy is no longer engaged and stays at `locationId`. Produced by `DisengageEnemy`. */
export interface EnemyDisengaged {
  type: 'EnemyDisengaged';
  enemyId: InstanceId;
  locationId: InstanceId;
}

/**
 * The enemy was defeated and moves to `to` (victory display or encounter
 * discard). The reducer also removes its tokens and exhaustion and drops
 * decisions about it. Produced by `DefeatEnemy` and by `MoveTokens` that brings its damage to its health.
 */
export interface EnemyDefeated {
  type: 'EnemyDefeated';
  enemyId: InstanceId;
  to: Zone;
  /**
   * Where it was (an engaged enemy is at its investigator's location): once
   * it has moved away, the only record of "its location" for a "when [this
   * enemy] is defeated" ability.
   */
  locationId: InstanceId;
  /**
   * The investigator who defeated it in a fight (`MoveTokens.by`), for "after you defeat …"; absent
   * when the app doesn't know whose damage or effect it was.
   */
  by?: InvestigatorId;
  /**
   * The tokens it carried, which go back to the pool as it leaves play (Rules Reference, "Leaves
   * Play"): the only record of them for an ability on its defeat that takes them ("take control
   * of each clue on that enemy", the `carried` quantity). Absent when it carried none.
   */
  carried?: Partial<Record<TokenKind, number>>;
}

/** The players are to remember `mark` about a card (`MarkCard`). */
export interface CardMarked {
  type: 'CardMarked';
  cardId: InstanceId;
  mark: CardMark;
}

/**
 * The barriers between the two locations `between` went from `from` to `to` (`Board.barriers`).
 * Produced by `ChangeBarriers` and, for those the setup places, `StartScenario`.
 */
export interface BarriersChanged {
  type: 'BarriersChanged';
  between: readonly [InstanceId, InstanceId];
  from: number;
  to: number;
}

/**
 * The location `locationId`'s flood level went from `from` to `to` (`CardInstance.flood`).
 * Produced by `ChangeFloodLevel`.
 */
export interface FloodLevelChanged {
  type: 'FloodLevelChanged';
  locationId: InstanceId;
  from: FloodLevel;
  to: FloodLevel;
}

/**
 * The investigator got into the vehicle `vehicleId` (`Investigator.vehicle`). Produced by
 * `EnterVehicle`; `ability` marks the once-a-round [fast] ability (`Investigator.vehicleAbilityRound`).
 */
export interface VehicleEntered {
  type: 'VehicleEntered';
  investigatorId: InvestigatorId;
  vehicleId: InstanceId;
  ability?: true;
}

/**
 * The investigator got out of the vehicle `vehicleId` onto its location. Produced by `LeaveVehicle`
 * (`ability` as for `VehicleEntered`), by `EnterVehicle` into another vehicle, and by a move that
 * takes the vehicle out of play (`MoveCard`).
 */
export interface VehicleLeft {
  type: 'VehicleLeft';
  investigatorId: InvestigatorId;
  vehicleId: InstanceId;
  ability?: true;
}

/**
 * The investigator was captured and placed at `locationId` (`Investigator.captured`). Produced by
 * `CaptureInvestigator`.
 */
export interface InvestigatorCaptured {
  type: 'InvestigatorCaptured';
  investigatorId: InvestigatorId;
  locationId: InstanceId;
}

/** The investigator was freed and is no longer captured. Produced by `FreeInvestigator`. */
export interface InvestigatorFreed {
  type: 'InvestigatorFreed';
  investigatorId: InvestigatorId;
}

/**
 * The investigator drives the car `vehicleId` (`CardInstance.driver`). Produced by `ChooseDriver`
 * and by `EnterVehicle` into an empty car.
 */
export interface DriverChosen {
  type: 'DriverChosen';
  vehicleId: InstanceId;
  investigatorId: InvestigatorId;
}

/** A card was exhausted or readied. Produced by `ExhaustCard` and `ReadyCard`. */
export interface ExhaustChanged {
  type: 'ExhaustChanged';
  cardId: InstanceId;
  exhausted: boolean;
  /** The upkeep phase of this round doesn't ready it (`ExhaustCard.throughUpkeep`). */
  throughUpkeep?: true;
  /**
   * Nothing readies it for the rest of this round, the upkeep phase included ("It cannot ready for
   * the remainder of the round", The Terror of Devil Reef; `CardStats.defeatAverted`).
   */
  throughRound?: true;
}

/**
 * The game is now in `phase` of `round` with `steps` outstanding (`GameMeta`).
 * Produced by `NextPhase` when the previous phase, `ended`, has no steps
 * left; it opens `phaseEnds` for `ended`, then `phaseBegins` for `phase`.
 */
export interface PhaseChanged {
  type: 'PhaseChanged';
  ended: Phase;
  phase: Phase;
  round: number;
  steps: PhaseStep[];
}

/**
 * The outstanding steps of the current phase are now `steps`. Produced by
 * `NextPhase` before it runs a step (so a decision raised by the step resumes
 * after it) or expands the enemy attacks, and by an enemy phase `DealEnemyAttack`.
 */
export interface PhaseStepsChanged {
  type: 'PhaseStepsChanged';
  steps: PhaseStep[];
}

/**
 * Round `round` is over (the last step of upkeep): opens `roundEnds` and
 * clears the per-round flags (`GameMeta.turnsTaken`, `GameMeta.actionsTaken`). Produced by
 * `NextPhase`.
 */
export interface RoundEnded {
  type: 'RoundEnded';
  round: number;
}

/** The investigator's turn begins (`GameMeta.turn`). Produced by `StartTurn`. */
export interface TurnStarted {
  type: 'TurnStarted';
  investigatorId: InvestigatorId;
}

/**
 * An effect changes a value for a while (`GameMeta.lastingModifiers`) until its duration ends.
 * Produced by `Modify`.
 */
export interface ModifierAdded {
  type: 'ModifierAdded';
  modifier: LastingModifier;
}

/**
 * An effect forbids the investigator something until the round ends
 * (`GameMeta.lastingRestrictions`). Produced by `RestrictInvestigator`.
 */
export interface InvestigatorRestricted {
  type: 'InvestigatorRestricted';
  investigatorId: InvestigatorId;
  restriction: InvestigatorRestriction;
  until: 'round';
}

/**
 * An investigator's remaining actions (`Investigator.actionsRemaining`)
 * changed by `delta`: a correction or a card's grant or loss. Produced by `AdjustActions` and by
 * a `ManualAdjust` of kind `actions`; an action's payment is `ActionsSpent`.
 */
export interface ActionsAdjusted {
  type: 'ActionsAdjusted';
  investigatorId: InvestigatorId;
  delta: number;
}

/**
 * The investigator spent `amount` actions (`Investigator.actionsRemaining`) on the action `for`
 * names; a basic action joins `GameMeta.actionsTaken`, even a free one (`amount` 0). Produced by
 * `SpendActions`, which `handle` plays as the payment of a command taken as an action.
 */
export interface ActionsSpent {
  type: 'ActionsSpent';
  investigatorId: InvestigatorId;
  amount: number;
  for: ActionPaidFor;
}

/**
 * An investigator's hand size changed by `delta` (`Investigator.handSizeChange`). Produced by a
 * `ManualAdjust` of kind `handSize`.
 */
export interface HandSizeChanged {
  type: 'HandSizeChanged';
  investigatorId: InvestigatorId;
  delta: number;
}

/**
 * The lasting boost of an investigator's `skill` (`Investigator.skillBoosts`)
 * changed by `delta`. Produced by a `ManualAdjust` of kind `skillBoost`.
 */
export interface SkillBoostChanged {
  type: 'SkillBoostChanged';
  investigatorId: InvestigatorId;
  skill: SkillName;
  delta: number;
}

/**
 * An investigator's remaining actions were set to `actions`
 * (`BASE_ACTIONS_PER_TURN`). Produced by upkeep step 4.2 ("reset actions"); an
 * absolute value rather than a delta, since a reset ignores what was left.
 */
export interface ActionsReset {
  type: 'ActionsReset';
  investigatorId: InvestigatorId;
  actions: number;
}

/** The investigator has taken their turn this round (`GameMeta.turnsTaken`). Produced by `EndTurn`; opens `turnEnds`. */
export interface TurnEnded {
  type: 'TurnEnded';
  investigatorId: InvestigatorId;
  /**
   * The unused actions they forfeit with it (`Investigator.actionsRemaining`), absent when none are
   * left. The event names them, as a game saved before the engine forfeited them may take actions
   * away later that round: its turns must replay with the actions they left then.
   */
  forfeitedActions?: number;
}

/**
 * Steps wait until the pending decisions are answered; they go in front of
 * whatever already waits (`GameMeta.queue`), so the newest resolution
 * finishes first. An action that provokes attacks of opportunity: the
 * attacks come after the action is paid for but before its effect
 * (produced by `handle` together with the attack decisions,
 * `attackOfOpportunityDecisions`). A surge draw: the next card is drawn only
 * after the surging card's decisions are answered (`resolveSurge`).
 */
export interface StepsQueued {
  type: 'StepsQueued';
  steps: QueuedStep[];
  /**
   * The decisions that were pending before the chain that stores these steps began, which the
   * steps do not wait for (`QueuedStep.over`): the rest of a fight made while the enemy phase's
   * attacks are asked resolves with the fight's answer, not after the last attack.
   */
  over?: readonly DecisionId[];
}

/**
 * The first queued step resolves now; its own events follow. Produced by
 * `handle` once no decision it waits for is pending any more (`resumeStored`).
 */
export interface StepResumed {
  type: 'StepResumed';
}

/**
 * The first queued step, a held action, does not resolve: an attack of
 * opportunity or the surging card defeated the investigator, or the command
 * is no longer legal (`reason`, e.g. no encounter card left). Produced by
 * `handle` where `StepResumed` would be, and takes the step off the queue
 * just as that does.
 */
export interface ActionDropped {
  type: 'ActionDropped';
  command: HeldAction;
  reason: Rejection;
}
