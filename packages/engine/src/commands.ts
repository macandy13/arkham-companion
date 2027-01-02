import type { Key, KeyColour, KeyPlace } from './keys';
import type { Barriers } from './barriers';
import type { FloodChange, FloodLevel } from './flood';
import type { KeyOnLocation, SetupRecord } from './setup_steps';
import type { LastingChange, LastingSetValue } from './lasting_modifiers';
import type { BasicAction } from './action_costs';
import type { AbilityEffect, DifficultyChange, OpenedWindow, TimingWindow } from './abilities';
import type { AttackKind, KeywordAttackKind } from './forced_attacks';
import type { CampaignLog, StoryValue, TraumaKind } from './campaign/campaign_log';
import type { ScaledValue, TokenAmount, Trait } from './cards';
import type { CardFilter } from './lookup';
import type {
  CardCode,
  CardMark,
  CodexEntry,
  FlashbackNumber,
  CounterName,
  DecisionId,
  InstanceId,
  InvestigatorId,
  MapId,
  ReminderId,
  ResolutionId,
  ScenarioId,
  OptionId,
  SupplyId,
} from './ids';
import type { GridCell, LastingConnection, MapPlacement, MapSide, MapSpec } from './map';
import type { ReminderEnd, ReminderHolder } from './reminders';
import type { ReminderTrigger } from './reminders_due';
import type { InvestigatorRestriction, PlayerCardType } from './restrictions';
import type {
  Decision,
  ChaosBagChangeKind,
  ChaosBagChangeLasts,
  ChaosToken,
  Difficulty,
  Investigator,
  NamedAmount,
  RandomPick,
  ScenarioCounter,
  SealHolder,
  SkillName,
  SkillTest,
  SkillTestOutcome,
  TokenKind,
  WoundKind,
  TestedAction,
} from './state';
import type { EncounterDeckName, ScenarioDeck, Zone, ZoneOf } from './zone';

/**
 * Commands are intents from the UI; `handle` validates them and produces events. Any of them may
 * name the card that asked for it (`AskedByCard`).
 */
export type Command = AskedByCard &
  (
    | StartScenario
    | ManualAdjust
    | MoveCard
    | AddMap
    | PutLocationIntoPlay
    | FinishExploration
    | PutLocationsBeside
    | PutColumnAhead
    | SetAsideRoadBehind
    | MoveLocationOnMap
    | LayLocationsInLine
    | PlaceEmptySpace
    | RemoveEmptySpace
    | RemoveLocation
    | AddConnection
    | RemoveConnection
    | ConnectUntil
    | RevealLocation
    | FlipCard
    | SwapCard
    | MoveInvestigator
    | AdjustInvestigator
    | GainResources
    | SpendResources
    | PlayerCardCommand
    | SpendCluesAsGroup
    | TakeDamageAndHorror
    | TakeDividedWounds
    | PlaceDoomEvenly
    | DefeatInvestigator
    | DiscoverClues
    | MoveTokens
    | ChangeChaosBag
    | SealChaosToken
    | AttachPlayerCard
    | PutAssetIntoPlay
    | DrawWeakness
    | ReleaseChaosToken
    | Advance
    | BecomeActAndAgenda
    | ReplaceStageDeck
    | OpenStageDeck
    | SkipToStage
    | FlipBackOver
    | ResetDeck
    | EndScenario
    | ShuffleEncounterDiscard
    | ShuffleEncounterDeck
    | ShuffleScenarioDeck
    | MoveKey
    | ResolveIncursion
    | TakeKeys
    | GiveKeys
    | Explore
    | DrawFromCosmos
    | ConnectFromCosmos
    | CoverLocation
    | UncoverLocation
    | DiscardEncounterCardsUntil
    | EngageReadyEnemies
    | SpawnEnemy
    | DrawCard
    | DrawEncounterCards
    | EngageEnemy
    | CaptureInvestigator
    | FreeInvestigator
    | DisengageEnemy
    | GainSurge
    | BlankCard
    | PickAtRandom
    | ResolveAtRandom
    | ChangeScenarioCounter
    | RecordCampaignStory
    | RecordSupply
    | SufferTrauma
    | CrossOffSupply
    | WriteNote
    | RemoveScenarioCounter
    | UseAbility
    | ResolveRevelation
    | ResolveRevelationOf
    | ChangeDrawer
    | DefeatEnemy
    | ExhaustCard
    | ChangeFloodLevel
    | RaiseBottommostFloods
    | ChangeBarriers
    | EnterVehicle
    | LeaveVehicle
    | ChooseDriver
    | MarkCard
    | ResolveHauntedAbilities
    | RetreatEnemy
    | EvadeEnemy
    | SwapPlaces
    | ReadyCard
    | MoveEnemy
    | MoveHunters
    | RequestDecision
    | TestSkill
    | ForEachPoint
    | ByMargin
    | ResolveEffect
    | ResolveDecision
    | CheckDoomThreshold
    | HoldAgendaAdvance
    | AddReminder
    | RemoveReminder
    | NextPhase
    | StartTurn
    | EndTurn
    | Resign
    | UseCardAction
    | SetLeadInvestigator
    | AdjustActions
    | RestrictInvestigator
    | Modify
    | SpendActions
    | BeginEnemyAttack
    | DealEnemyAttack
    | EnemyAttacks
    | Investigate
    | Fight
    | Evade
    | FailedAttack
    | EndSkillTest
  );

/** A card instance to create when the scenario starts. */
export interface StartingCard {
  /** Explicit instance ID, so other starting cards can reference it. Defaults to `c<index>`. */
  id?: InstanceId;
  code: CardCode;
  zone: Zone;
  faceUp?: boolean;
  /** Tokens the card starts with (doom placed by setup, clues on a revealed location, …). */
  tokens?: Partial<Record<TokenKind, number>>;
  /** The investigator whose deck the card came from (`CardInstance.owner`), a player weakness; none for an encounter card. */
  owner?: InvestigatorId;
  /** The investigator a location starts in front of (`CardInstance.inFrontOf`), dealt by setup's `dealInFront`. */
  inFrontOf?: InvestigatorId;
  /** The flood token a location starts with (`CardInstance.flood`), placed by setup's `flood`. */
  flood?: Exclude<FloodLevel, 'unflooded'>;
}

/**
 * An investigator as the scenario starts with them. `actionsRemaining` is
 * left out because the start sets it (`BASE_ACTIONS_PER_TURN`), like upkeep step 4.2
 * does every round.
 */
export type StartingInvestigator = Omit<Investigator, 'actionsRemaining'>;

/**
 * Sets up a scenario from scratch: investigators, maps and every card instance
 * in its initial zone. Produces `ScenarioStarted` and, unless disabled, a
 * `DeckShuffled` for the encounter deck. `compileSetup` builds this command
 * from a `ScenarioDefinition`. An investigator's `locationId` must name a
 * starting card in a `location` zone.
 */
export interface StartScenario {
  type: 'StartScenario';
  scenarioId: ScenarioId;
  difficulty: Difficulty;
  seed: number;
  investigators: StartingInvestigator[];
  /** Maps with their connections; each edge must join two starting locations of that map. */
  maps?: Record<MapId, MapSpec>;
  cards: StartingCard[];
  chaosBag?: ChaosToken[];
  campaign?: CampaignLog;
  /** Shuffle the encounter deck after setup (default true). */
  shuffleEncounterDeck?: boolean;
  /**
   * The translation keys of setup instructions the players carry out themselves (`ByHandStep`),
   * each asked as a decision once the game has started (`setupByHandDecision`).
   */
  byHand?: readonly string[];
  /**
   * Locations revealed once everything else has started, each by a `RevealLocation` that
   * follows the command, so their "when revealed" effects resolve
   * (`MoveInvestigatorsStep.revealsInPlay`).
   */
  revealInPlay?: readonly InstanceId[];
  /**
   * Tokens the setup adds for the rest of the campaign (`AddChaosTokensStep.lasts`), each added
   * as a change that lasts for the campaign in a campaign game; a standalone game adds none.
   */
  campaignChaosTokens?: readonly ChaosToken[];
  /**
   * Kinds of tokens the setup takes out of the bag for the rest of the campaign
   * (`RemoveChaosTokensStep`): in a campaign game each such token in the bag leaves as a change
   * that lasts for the campaign, before `campaignChaosTokens` join; a standalone game removes none.
   */
  campaignChaosTokensRemoved?: readonly ChaosToken[];
  /**
   * Story records the setup writes (`RecordStep`): in a campaign game recorded like
   * `RecordCampaignStory`, for the resolution to write into the campaign log; ignored in a
   * standalone game.
   */
  records?: readonly SetupRecord[];
  /** The scenario's keys, set aside as the game starts (`SetAsideKeysStep`). */
  keys?: readonly Key[];
  /** Those of `keys` set aside face down (`SetAsideKeysStep.faceDown`). */
  faceDownKeys?: readonly Key[];
  /**
   * The keys that start on a location in play instead: face down those of `faceDownKeys`
   * (`SetAsideKeysStep.oneOn`), face up the others (`SetAsideKeysStep.on`).
   */
  keysOn?: readonly KeyOnLocation[];
  /**
   * Those of `keys` an investigator of the players' choice takes as the game starts
   * (`SetAsideKeysStep.takenByChoice`): the game opens with a question to the group per key.
   */
  keysTakenByChoice?: readonly KeyColour[];
  /** The barriers between locations in play as the game starts (`PlaceBarriersStep`). */
  barriers?: readonly Barriers[];
  /** The counters the scenario card starts with (`StartCounterStep`), in setup order. */
  counters?: readonly ScenarioCounter[];
  /** Whether players play it at the app's table (`SetupOptions.atTable`). */
  atTable?: true;
  /** A standalone game without supplies (`ScenarioDefinition.standaloneWithoutSupplies`). */
  withoutSupplies?: true;
}

/** Manual correction by the players ("assistant, not referee"). */
export interface ManualAdjust {
  type: 'ManualAdjust';
  adjustment: Adjustment;
}

/**
 * A card effect or reverse side moves a card to another zone ("remove the
 * Study from the game", "discard each enemy there"). Validated like a
 * `ManualAdjust` move, but it is a game event, so forced effects fire.
 * Produces `CardMoved`; a card leaving play first loses its attachments and tokens and is readied
 * (`handleMoveCard`), and a player card sent to the encounter discard goes out of the game.
 */
export interface MoveCard {
  type: 'MoveCard';
  cardId: InstanceId;
  to: Zone;
  /** Position in the destination, 0 = top (e.g. the top of the encounter discard); default the bottom. */
  index?: number;
  /**
   * "Shuffle it into the encounter deck": the destination, a deck, is shuffled once the card is in.
   * Asked by a card (`source`), a single card is not shuffled into an empty encounter deck: it stays
   * where it is (Rules Reference, "Discard Piles", which names only the player and encounter decks,
   * so an empty scenario deck such as the exploration deck takes it).
   */
  shuffled?: true;
  /**
   * "Set it aside, out of play. It keeps all damage tokens" (Harbinger of Valusia): the tokens a
   * card leaving play keeps, where every other token leaves it (RR "Leaves Play"). Without it,
   * the card keeps none.
   */
  keeps?: readonly TokenKind[];
}

/**
 * Puts a new map into play mid-scenario (a second board, see architecture "Game
 * state" and "Scenarios"), declared as one unit like setup's `addMap` step
 * (`putMapIntoPlay` writes it from such a step). The `locations` are cards
 * outside play (typically set aside) that move onto the map in the given
 * order, as they are (set-aside locations stay unrevealed), each in its
 * layout cell if it has one. The cells go with the locations rather than in
 * a layout keyed by ID, so card data can name the locations by reference.
 * The map's connections may also end on other maps. Produces `MapAdded`,
 * then one `CardMoved` per location.
 */
export interface AddMap {
  type: 'AddMap';
  mapId: MapId;
  map: Omit<MapSpec, 'layout'>;
  locations: readonly MapPlacement[];
}

/**
 * The concrete corrections a `ManualAdjust` can make. `actions` changes an
 * investigator's remaining actions, like `AdjustActions`; `skillBoost` changes
 * the lasting boost of one of their skills (`Investigator.skillBoosts`); `handSize` changes their
 * hand size by a card the app doesn't know (`Investigator.handSizeChange`).
 */
export type Adjustment =
  | { kind: 'moveCard'; cardId: InstanceId; to: Zone; index?: number }
  | { kind: 'tokens'; cardId: InstanceId; token: TokenKind; delta: number }
  | { kind: 'actions'; investigatorId: InvestigatorId; delta: number }
  | { kind: 'skillBoost'; investigatorId: InvestigatorId; skill: SkillName; delta: number }
  | { kind: 'handSize'; investigatorId: InvestigatorId; delta: number };

/**
 * Puts one location that is out of play (typically set aside) onto the map
 * `mapId` that is already on the board, unrevealed, in layout cell `at` when
 * given ("put the set-aside Ritual Site into play"). `AddMap` adds a whole
 * new map instead; connections follow as `AddConnection`. Produces
 * `CardMoved`, then `LayoutCellSet` with a cell and `LocationPutInFrontOf` with `inFrontOf`. A cell
 * another location of the map holds is refused ("a new location cannot enter play in a position
 * already occupied by a location"); one holding empty space loses it first (`EmptySpaceRemoved`).
 * A location an Explore found (`CardInstance.exploredBy`) is revealed, its explorer moves to it
 * unless a card keeps them where they are (No Turning Back),
 * and `ExplorationEnded` comes last. One whose explorer moves later (`CardStats.explorerMovesLater`)
 * leaves both to `FinishExploration`. Of two found together (`CardInstance.exploredAlongside`), the
 * first placed moves nobody, and placing the second asks the explorer which one they move to, whose
 * answer is a `FinishExploration`.
 */
export interface PutLocationIntoPlay {
  type: 'PutLocationIntoPlay';
  locationId: InstanceId;
  mapId: MapId;
  at?: GridCell;
  /**
   * The investigator in whose lane it enters ("put it into play in front of you", The Witching
   * Hour), who must be in the game; `CardInstance.inFrontOf`.
   */
  inFrontOf?: InvestigatorId;
  /**
   * A single-sided location a card puts into play from the encounter deck as it is drawn ("Revelation
   * – Put Tear Through Space into play", Lost in Time and Space): it enters revealed, and its printed
   * clues are placed on it then (`TokensChanged`), as on any revealed location. Drawn, it is already
   * face up; one an effect discarded first and then resolved (the agendas' "discard cards until a
   * location … resolve its revelation") still lies face down and is only turned face up
   * (`CardFlipped`): revealing it as a location would set off its revelation again.
   */
  withClues?: true;
}

/**
 * The end of a successful exploration whose location held its explorer back
 * (`CardStats.explorerMovesLater`, Snake Pit): `investigatorId` moves to `locationId` as
 * `PutLocationIntoPlay` moves the explorer of any other location, or stays where they are with
 * `stays`. Produces the move's events, then `ExplorationEnded`.
 */
export interface FinishExploration {
  type: 'FinishExploration';
  locationId: InstanceId;
  investigatorId: InvestigatorId;
  stays?: true;
}

/**
 * "Put locations from the top of the Tidal Tunnel deck into play below, to the left, and to the
 * right of that location" (The Pit of Despair): for each of `sides`, the top card of
 * `from` goes into play on the place one card step that way from `locationId` on its map, as
 * `PutLocationIntoPlay` puts it, unrevealed. A place another location holds takes none, and its
 * card stays on the deck ("You cannot put a location into play where an existing location already
 * is … the new location does not enter play"). A place left of the first column or above the first
 * row shifts the map first (`MapLayoutShifted`), as the Tidal Tunnels have no edge.
 * With fewer cards in `from` than free places, the lead picks the place for each card in turn
 * (`placeBeside:<location>`), as the card names places and no order. Nothing once the deck is
 * empty. Rejected for a location not on a map's layout
 * (`notALocation`), such as one in front of an investigator.
 */
export interface PutLocationsBeside {
  type: 'PutLocationsBeside';
  from: ZoneOf<'scenarioDeck'>;
  locationId: InstanceId;
  sides: readonly MapSide[];
  /**
   * Turns `sides` away from this location first (`sideAwayFrom`), for a card that says only
   * "adjacent" and leaves the map to choose: Devil Reef's islands grow away from Churning Waters.
   */
  awayFrom?: InstanceId;
}

/**
 * "Road X. Each time a location with the Road X keyword is revealed, if there are no locations
 * ahead of the just revealed location, put X new locations into play in a new column in front of
 * it … The first of these locations must be the top location of the Road deck. Each of the
 * remaining locations … are taken from among the set-aside Long Way Around locations (if there are
 * not enough …, use as many as you can). Shuffle each of those locations so that the players do not
 * know which is which" (Horror in High Gear): while no location of `locationId`'s map lies in a
 * column right of it, the top card of `first` and up to `count` − 1 set-aside copies of
 * `fillWith` go into play unrevealed, one card step right of it, stacked one above the other
 * around its row; an empty `first` leaves its place out (our reading: the card names no
 * replacement for "the top location of the Road deck"). Which card takes which place is picked at
 * random, one `PickedAtRandom` per place. Nothing with a location ahead already, for a `count` below 1 or with no card to put; rejected for a location not
 * on a map's layout (`notALocation`).
 */
export interface PutColumnAhead {
  type: 'PutColumnAhead';
  locationId: InstanceId;
  /** The X of "Road X": how many places the new column has; below 1 puts none. */
  count: number;
  first: ZoneOf<'scenarioDeck'>;
  fillWith: CardCode;
}

/**
 * "Starting with the rearmost location, set each location with no vehicles, enemies, or
 * investigators aside, out of play (or add it to the victory display if it has Victory X and has no
 * clues on it). Stop when you reach a location with at least 1 vehicle, enemy, or investigator; or
 * the location behind the rearmost investigator" (Horror in High Gear's agendas, at the end of the
 * round): on each map, column by column from the left, each location of a column with none of
 * those goes as a `RemoveLocation` with `victory` would, set aside otherwise. A column with one
 * such location stops it, whole (our reading: its locations share a place on the road, and one
 * location on its own would leave the column half gone), and so does the column next behind the
 * rearmost investigator's.
 */
export interface SetAsideRoadBehind {
  type: 'SetAsideRoadBehind';
}

/**
 * Moves the location `locationId`, in play on a map, to the free layout cell `at` of the same map
 * by hand (a card that moves them all does it with `LayLocationsInLine`): only
 * where the map draws it changes, so its tokens, attachments and the pieces there go with it.
 * Connections follow the printed symbols and the declared edges, not the layout, so they stay
 * unless a card connects adjacent locations (`ConnectionRule` `adjacent`). A cell another location
 * holds is refused, and so is one holding empty space, which a location put into play would cover
 * but nothing can enter (`handleMoveLocationOnMap`). Produces `LayoutCellSet`.
 */
export interface MoveLocationOnMap {
  type: 'MoveLocationOnMap';
  locationId: InstanceId;
  at: GridCell;
}

/**
 * "Move the placement of each location to form a straight line, with the Chamber of Time on the
 * left and the Entryway on the right. Each other location is placed from left to right in between
 * these two locations, in order of how much doom is on them, from lowest to highest (in the event
 * of a tie, you may decide the order)" (The Doom of Eztli's act 2): every location of `left`'s map
 * goes into one row, `left` first, `right` last, and the others between them, those with the
 * fewest `fewestFirst` tokens leftmost. The lead picks the next one among equally many, one at a
 * time. Like `MoveLocationOnMap`, only where the map draws them changes. Produces a
 * `LayoutCellSet` per location once the order is settled. Nothing unless `left` and `right` are
 * in play on one map, so an act the players advance without one of them still advances.
 */
export interface LayLocationsInLine {
  type: 'LayLocationsInLine';
  left: InstanceId;
  right: InstanceId;
  fewestFirst: TokenKind;
  /** The locations between the two whose places are settled, from the left; set by the lead's picks. */
  settled?: readonly InstanceId[];
}

/**
 * "Place empty space" in cell `at` of map `mapId` (Before the Black Throne): the players lay the
 * top card of the active investigator's deck there facedown, and the map records the cell
 * (`GameMap.emptySpace`). Refused where a location or empty space already is. Produces
 * `EmptySpacePlaced`.
 */
export interface PlaceEmptySpace {
  type: 'PlaceEmptySpace';
  mapId: MapId;
  at: GridCell;
}

/**
 * Takes the empty space in cell `at` of map `mapId` away, its card going back to its owner's deck
 * at the table ("shuffle each empty space into its owner's deck"). Refused where there is none.
 * Produces `EmptySpaceRemoved`.
 */
export interface RemoveEmptySpace {
  type: 'RemoveEmptySpace';
  mapId: MapId;
  at: GridCell;
}

/**
 * Takes a location off the map as a card says, moving what stands there to another location
 * first, since investigators and enemies are never at no location (RR "Being at No Location"): the
 * active investigators there move to the location `moveTo` as a card effect moves them, ignoring
 * connections and any card that keeps them out, and without paying a cost to enter, the enemies there follow the same way, every other card there
 * is discarded, and the location goes to `to` (out of the game unless given; set aside for one a
 * scenario brings back; beneath a card that collects locations, as Shattered Aeons' act 4 does),
 * losing its tokens and attachments as any card leaving play does. Enemies
 * that end next to an investigator engage them. `moveTo` must be another location in play.
 * Without `moveTo`, the card leaves nobody anywhere to go: each investigator there is defeated
 * and each enemy there discarded with the other cards ("Each investigator at that location is
 * defeated. Each enemy and asset at that location is discarded", The Essex County Express). With
 * `victory`, a cleared location (`isCleared`) goes to the victory display instead ("or place it
 * in the victory display if it has Victory X and no clues on it"; like the scenario's end, `isCleared`
 * also counts Vengeance, which no location removed this way prints). Produces the investigators'
 * moves or defeats, a `CardMoved` per card there, the location's `CardMoved` with what leaving
 * play brings, then any engagement.
 */
export interface RemoveLocation {
  type: 'RemoveLocation';
  locationId: InstanceId;
  moveTo?: InstanceId;
  /**
   * Where the location goes: out of the game by default. The encounter discard pile ("discard it")
   * and the encounter deck, which is then shuffled ("shuffle it into the encounter deck"), take a
   * location that came from the encounter deck (Lost in Time and Space), so drawing it again
   * resolves its revelation anew; the deck takes it face down. A scenario deck takes one that came
   * from it the same way, shuffled ("shuffle that location back into the exploration deck", Heart
   * of the Elders, Part 2).
   */
  to?:
    | ZoneOf<'outOfGame'>
    | ZoneOf<'setAside'>
    | ZoneOf<'beneath'>
    | ZoneOf<'encounterDiscard'>
    | ZoneOf<'encounterDeck'>
    | ZoneOf<'scenarioDeck'>;
  victory?: true;
}

/**
 * Connects two location cards (a card effect or scenario step). The cards may
 * still be set aside: the edge only takes part in movement while both are on a
 * map. Produces `ConnectionChanged`.
 *
 * An edge is stored on exactly one map (`GameMap.connections`), the one named
 * by `mapId`; its ends may be on any map. For an edge between two maps, pick
 * the map the edge is drawn on or conceptually belongs to (setup uses the map
 * of the `addMap` step that declares it). Movement ignores the owner.
 */
export interface AddConnection {
  type: 'AddConnection';
  /** The map that stores the edge. */
  mapId: MapId;
  from: InstanceId;
  to: InstanceId;
  /** One-way edges only allow movement from `from` to `to`. Default false. */
  oneWay?: boolean;
}

/**
 * "Until the end of the round, [this] is considered to be connected to that location, and vice
 * versa" (Tomb of the Ancients): a two-way connection that goes by itself (`LastingConnection`).
 * Nothing unless both are different locations in play. Produces `ConnectedUntil`.
 */
export interface ConnectUntil extends LastingConnection {
  type: 'ConnectUntil';
}

/**
 * Removes an existing declared edge (`GameMap.connections`) from whichever map owns
 * it (no `mapId` needed, an edge exists once on the board). A connection the cards
 * print (`printedConnections`) has no stored edge, so it is cut instead. An undirected edge
 * matches in either direction; a
 * one-way edge must match `from` and `to` exactly. Asked by a card (`source`), a connection
 * that is already gone is no error: nothing changes. Produces `ConnectionChanged`.
 */
export interface RemoveConnection {
  type: 'RemoveConnection';
  from: InstanceId;
  to: InstanceId;
  oneWay?: boolean;
}

/**
 * Turns an unrevealed location face up and places its clues (per investigator
 * unless the card says otherwise). The single place that puts clues on a
 * location mid-scenario. Produces `CardFlipped` and `TokensChanged`.
 */
export interface RevealLocation {
  type: 'RevealLocation';
  locationId: InstanceId;
}

/**
 * Turns a card over, as a card says ("flip it to its story side") or the players do by hand. A
 * card whose back is a card of its own (`CardStats.back`) becomes that card where it is, with its
 * tokens and whatever is attached to it, at it or in it (`CardCodeChanged`). Any other card shows
 * its other side: an unrevealed location is revealed as by `RevealLocation`. A revealed location
 * without a back of its own, an act or agenda (which turns over by advancing, `Advance`) and a card
 * with nothing else on its back are refused (`noOtherSide`).
 */
export interface FlipCard {
  type: 'FlipCard';
  cardId: InstanceId;
}

/**
 * Replaces a location on the map with another version of it out of play, typically set aside
 * ("replace it with its Spectral version"). The version takes its place with whatever is attached
 * to it or at it and the investigators in it, and enters unrevealed; the replaced location is out
 * of play where the version was. Only locations swap (`notALocation` otherwise), as on every card
 * that swaps. Produces two `CardCodeChanged` (the two cards trade codes, so everything that refers
 * to the place stays as it is), then `CardFlipped` for a revealed location and a `TokensChanged`
 * per kind of token the replaced location takes with it.
 */
export interface SwapCard {
  type: 'SwapCard';
  cardId: InstanceId;
  /** The version out of play that takes `cardId`'s place. */
  versionId: InstanceId;
  /**
   * What happens to the replaced card's tokens. By the rules each card keeps its own (RR "Switch
   * and Swap"), so they leave play with it, as Carcosa's copies of Dim Carcosa have it; `move` gives
   * them to the version, as The Circle Undone's Spectral locations say ("all tokens and cards at
   * the former location are now at the new location"). Default `leave`.
   */
  tokens?: 'leave' | 'move';
}

/**
 * A command that can be taken as a basic action. With `asAction` the engine counts the action off
 * before the command resolves (`actionPayment`: what it costs now, `actionCost`, named so a cost
 * raised for the first one each round is paid once), and the action provokes attacks of
 * opportunity. The same command from an effect that spends none (a treachery moving someone, a
 * scenario step, a fast ability) leaves it out. `CommandSpec.provokes` reads it.
 */
export interface ActionCommand {
  /**
   * Taken as the investigator's action; `'free'` when a card lets them take it without spending
   * one, which still pays what cards add to its cost and provokes nothing. Default: a card effect.
   */
  asAction?: true | 'free';
}

/**
 * Moves an active investigator to a location on a map. Normally the destination
 * must be a `neighbours` of the current location. Card effects that move an
 * investigator "to any location" set `ignoreConnections`; the destination must
 * still be in play. An unrevealed destination is revealed through the same path
 * as `RevealLocation`. Produces `InvestigatorMoved`, then `CardFlipped` and
 * `TokensChanged` if the destination was unrevealed, then `EnemyEngaged` (or
 * a `chooseInvestigator` decision) for each ready enemy waiting there, unless
 * `avoidEngagement` is set.
 */
export interface MoveInvestigator extends ActionCommand, AskedByCard {
  type: 'MoveInvestigator';
  investigatorId: InvestigatorId;
  to: InstanceId;
  /**
   * Skip the connection check (card effects). Default false. Barriers still stop the move: they
   * block "even if they are connected", whatever moves the investigator.
   */
  ignoreConnections?: boolean;
  /**
   * The move goes past barriers between the two locations (`Board.barriers`), as an effect says
   * ("move to the connecting location to the east, ignoring all barriers", In Too Deep).
   */
  ignoreBarriers?: true;
  /**
   * The enemies at the destination do not engage (card effects that move
   * "without being engaged"; they stay unengaged there until a rule engages
   * them again, e.g. readying, or the engage action). Default false.
   */
  avoidEngagement?: boolean;
  /**
   * Who pays the destination's cost to enter (`CardStats.enterCost`), and how many; omitted, the
   * mover pays what they can and the others the rest (`defaultCluePayments`).
   */
  spend?: ClueSpend[];
  /**
   * The move charges no cost to enter: the card effect that makes it moves the investigator
   * without one (an explorer onto the location they found, investigators off a removed location).
   */
  paidAtTable?: true;
  /**
   * The investigator passed the test of the location they move out of (`CardStats.leaveTest`):
   * the move that test's pass resumes, which asks no second time.
   */
  leaveTested?: true;
  /**
   * The cards whose test the investigator already took as a cost of this move
   * (`CardStats.moveCostTest`, Arcane Barrier): the move that test's answer resumes asks none of
   * them again.
   */
  costsTested?: readonly InstanceId[];
  /**
   * The move is the one an Explore makes onto the location it found (`explorerMoves`): marked on
   * its `InvestigatorMoved`, for a location's "do not take horror … when moving via this effect".
   */
  explored?: true;
  /**
   * The vehicle that makes the move, carrying the investigator in it (`passengerMoves`): they stay
   * in it. Any other move of an investigator in a vehicle is refused ("cannot move independently
   * of the vehicle"), unless their location leaves play.
   */
  inVehicle?: InstanceId;
}

/**
 * Changes one of an active investigator's counters by `delta` (non-zero; a
 * negative delta heals or spends). Produces `TokensChanged`, followed by
 * `InvestigatorDefeated` if damage reached health or horror reached sanity.
 */
export interface AdjustInvestigator {
  type: 'AdjustInvestigator';
  investigatorId: InvestigatorId;
  token: TokenKind;
  delta: number;
}

/**
 * An effect changes a value for a while (`LastingModifier`): "it gets -2 fight until the end of
 * the round" on a card in play, "you get +2 [willpower] for this test" on an investigator's skill.
 * Card data writes it `modify(target, value, by, until)`, and "set Valusia's shroud to 0 for the
 * remainder of the game" `setForTheGame(target, value, setTo)`. Produces `ModifierAdded`, or
 * nothing for a card out of play or an investigator out of the game.
 */
export type Modify = { type: 'Modify' } & (LastingChange | LastingSetValue);

/**
 * An effect forbids the investigator something until the round ends (`LastingRestriction`):
 * Languor's "you cannot play or commit cards of that type this round". Nothing for an
 * investigator no longer active. Produces `InvestigatorRestricted`.
 */
export interface RestrictInvestigator {
  type: 'RestrictInvestigator';
  investigatorId: InvestigatorId;
  restriction: InvestigatorRestriction;
  until: 'round';
}

/**
 * The investigator gains `amount` resources (a positive integer): the basic resource action, taken
 * `asAction` for 1. A card's "gain N resources" is a `MoveTokens` from the pool (`gainResources`).
 * Produces `TokensChanged`.
 */
export interface GainResources extends ActionCommand {
  type: 'GainResources';
  investigatorId: InvestigatorId;
  amount: number;
}

/**
 * The investigator pays `amount` resources (a positive integer) for a player card: its cost, or
 * what a card asks to spend ("spend 1 resource: +1 skill"). Allowed while a decision is pending, as
 * a fast card is paid for in the window the decision opens (Dodge against an attack, Lucky! on a
 * test) before its effect. Produces `TokensChanged`; rejected when they have too few.
 */
export interface SpendResources {
  type: 'SpendResources';
  investigatorId: InvestigatorId;
  amount: number;
}

/**
 * The card whose ability asked for a command on the players' own cards, and the timing window it
 * resolved in (`action` for a card action and its cost), so the notice can name the card. Absent
 * on a command the players issued themselves, such as the draw action.
 */
export interface CommandSource {
  readonly cardId: InstanceId;
  readonly window: TimingWindow['on'];
}

/**
 * The card that asked for a command, if one did. The ability step that resolves an effect stamps
 * its `source` on every command it produces (`withSource`), as does an action's hand card cost.
 * Without one it is the players' own or a rule step's (the upkeep draw); the play screen relies on
 * that to leave it out of the "Do this by hand" notice (`skippedEffects`). With one, a command
 * that the players' version refuses for having nothing to do does as much as it can instead
 * (Rules Reference, "Effects"; its handler is not `strict`), so a card's "lose 1 action" with none
 * left doesn't fail the whole revelation; the players' buttons keep refusing it.
 */
export interface AskedByCard {
  source?: CommandSource;
}

/**
 * "Draw N cards": the investigator draws from their own deck, as a card effect or `asAction` as
 * the basic draw action. The game holds no player cards, so `deferToPlayers` leaves it to the
 * players (`CommandDeferred`).
 */
export interface DrawCards extends ActionCommand {
  type: 'DrawCards';
  investigatorId: InvestigatorId;
  amount: number;
}

/**
 * "Search (the top `top` cards of) your deck for a card with one of `traits`, add it to your hand
 * and shuffle your deck", or "… and play it (paying its cost)" with `play` (Easttown), or "for up
 * to 2 [[Item]] assets and draws them" with `upToAssets` (City of the Great Race). Left to the
 * players like `DrawCards`.
 */
export interface SearchDeck {
  type: 'SearchDeck';
  investigatorId: InvestigatorId;
  traits: readonly Trait[];
  top?: number;
  play?: true;
  /** The most assets with one of `traits` to find and draw, instead of one card; only with `top`. */
  upToAssets?: number;
}

/**
 * The investigator plays a card from their hand: the basic play action when `asAction`, which
 * provokes attacks of opportunity even though the engine never sees the card. The game holds no
 * player cards, so the card is left to the players like `DrawCards`; its `cost`, when the players
 * name it, is spent from the investigator's resources before those attacks, and the card is left to
 * the players after them.
 */
export interface PlayCard extends ActionCommand {
  type: 'PlayCard';
  investigatorId: InvestigatorId;
  /** The resources paid for the card, a whole number up to what they hold. Unset: paid by hand. */
  cost?: number;
}

/**
 * "Choose and discard N cards from your hand" (Herman Collins' Parley cost): the investigator
 * discards from their own hand, or `atRandom` ("discards 1 card at random from their hand", What's
 * Going On?!). Left to the players like `DrawCards`.
 */
export interface DiscardFromHand {
  type: 'DiscardFromHand';
  investigatorId: InvestigatorId;
  amount: number;
  atRandom?: true;
}

/**
 * "Discard the top N cards of your deck" (Harlan Earnstone's Parley cost): the investigator's own
 * deck, which the game doesn't hold, so it is left to the players like `DrawCards`. With
 * `removedFromGame` the cards leave the game instead of going to the discard pile: "remove the top card
 * of your deck from the game" (Lost Humanity).
 */
export interface DiscardFromDeck {
  type: 'DiscardFromDeck';
  investigatorId: InvestigatorId;
  amount: number;
  removedFromGame?: true;
}

/**
 * "Each player must discard each card in his or her hand that is of the chosen cardtype" (Terror
 * from Beyond): the investigator discards every card of `types` from their hand. The game holds no
 * hands, so the players do it, like `DiscardFromHand`.
 */
export interface DiscardEachCardOfType {
  type: 'DiscardEachCardOfType';
  investigatorId: InvestigatorId;
  types: readonly PlayerCardType[];
}

/**
 * "Discard each non-weakness card in your hand" (Cyclopean Vaults): the investigator keeps only
 * the weaknesses they hold. The game holds no hands, so the players do it, like
 * `DiscardFromHand`.
 */
export interface DiscardEachNonWeakness {
  type: 'DiscardEachNonWeakness';
  investigatorId: InvestigatorId;
}

/**
 * "Discard any number of cards from your hand. Shuffle your discard pile into your deck and draw
 * cards equal to 1 more than the number of cards you discarded" (Towers of Pnakotus): one task,
 * since only the players know how many cards they chose to discard, which the draw counts.
 */
export interface DiscardAndRedraw {
  type: 'DiscardAndRedraw';
  investigatorId: InvestigatorId;
  /** How many cards are drawn beyond one for each discarded. */
  extra: number;
}

/**
 * "If you have fewer than 5 cards in your hand: Draw cards until you have exactly 5 cards in your
 * hand" (Cyclopean Vaults): the investigator draws up to `cards` in hand. The game doesn't know how
 * many they hold, so the players check and draw, like `DiscardHandDownTo` the other way round.
 */
export interface DrawHandUpTo {
  type: 'DrawHandUpTo';
  investigatorId: InvestigatorId;
  cards: number;
}

/**
 * "If you have 4 or more cards in your hand: Choose and discard cards from your hand until you have
 * 3 cards in your hand" (Town Hall): the investigator keeps `keep` cards. The game doesn't know how
 * many they hold, so the players check and discard, like `DiscardFromHand`.
 */
export interface DiscardHandDownTo {
  type: 'DiscardHandDownTo';
  investigatorId: InvestigatorId;
  /**
   * How many cards stay. `testedSkillValue` is "all but X cards, X is your modified skill value
   * for this test" (Captive Mind): the game hears a test's outcome, not the value it was made
   * with, so the players, who just worked it out, count X themselves.
   */
  keep: number | 'testedSkillValue';
}

/**
 * "Discard cards with a total combined cost of at least 5 from your hand" (Zócalo) or "with a
 * combined total of at least 4 skill icons" (its Return version): the investigator picks as many
 * cards as it takes to reach `atLeast`. The game holds no hands, so the players add up what the
 * cards print and discard them, like `DiscardFromHand`.
 */
export interface DiscardHandWorth {
  type: 'DiscardHandWorth';
  investigatorId: InvestigatorId;
  atLeast: number;
  /** What is added up on the discarded cards. */
  of: 'cost' | 'skillIcons';
}

/**
 * "Choose and discard 1 asset you control" (Crypt Chill): the investigator discards one of their
 * own assets. The game holds no player cards, so it is left to the players like `DrawCards`.
 */
export interface DiscardAsset {
  type: 'DiscardAsset';
  investigatorId: InvestigatorId;
}

/**
 * "Heal N horror from an [[Ally]] asset at this location" (Arkham Sanatorium): the investigator
 * heals `amount` of `stat` from an asset with `trait` at their location. Assets are player cards,
 * so it is left to the players like `DrawCards`.
 */
export interface HealAsset {
  type: 'HealAsset';
  investigatorId: InvestigatorId;
  stat: WoundKind;
  amount: number;
  trait: Trait;
}

/**
 * "Choose and shuffle a non-story asset you control into your deck" (Pushed into the Beyond): the
 * investigator does it with their own cards, so it is left to the players like `DiscardAsset`. The
 * asset's tokens go back to the pool as it leaves play (RR Leaves Play); with `movingTokens` they
 * move onto the investigator instead, "moving all damage and horror from that asset to your
 * investigator" (Lost in Time).
 *
 * With `damagedNow` it is Wracked by Time's "Each asset assigned damage by this effect that is not
 * defeated is shuffled into its owner's deck" instead: every asset of the investigator that took
 * part of the damage just dealt and survived it, which may be none. The players assign damage to
 * assets the game may not hold, so they know which those are.
 */
export interface ShuffleAssetIntoDeck {
  type: 'ShuffleAssetIntoDeck';
  investigatorId: InvestigatorId;
  damagedNow?: true;
  movingTokens?: true;
}

/**
 * "Shuffle your discard pile into your deck. Discard cards from the top of your deck until a
 * weakness is discarded. Draw that weakness" (Templo Mayor): the investigator does it with their
 * own deck, so it is left to the players like `DiscardFromDeck`. The weakness they draw comes into
 * the game as any other (`DrawWeakness`).
 */
export interface DigForWeakness {
  type: 'DigForWeakness';
  investigatorId: InvestigatorId;
}

/**
 * "Shuffle a weakness from your discard pile into your deck" (Templo Mayor's cost), left to the
 * players like `DiscardFromDeck`, who also check that their discard pile holds one.
 */
export interface ShuffleWeaknessIntoDeck {
  type: 'ShuffleWeaknessIntoDeck';
  investigatorId: InvestigatorId;
}

/**
 * "Deal 5 damage to an [[Ally]] asset you control" (Snake Bite): the investigator deals `amount`
 * of `stat` to an asset with `trait` they control. Assets are player cards, so it is left to the
 * players like `HealAsset`.
 */
export interface DamageAsset {
  type: 'DamageAsset';
  investigatorId: InvestigatorId;
  stat: WoundKind;
  amount: number;
  trait: Trait;
  /**
   * To each such asset rather than to one: "deal 1 damage to each of your [[Ally]] assets"
   * (Passage into the Veil).
   */
  each?: true;
}

/**
 * "Search the collection for a random basic [[Madness]] weakness and add it to your hand" (The
 * Ritual Begins): the investigator takes a random basic weakness with `trait` from the players'
 * collection into hand, or with `into` shuffles it into their deck ("a random basic [[Madness]] or
 * [[Injury]] weakness and shuffle it into his or her deck", Crossing the Threshold). The collection
 * is the players', so it is left to them like `DrawCards`.
 */
export interface TakeRandomBasicWeakness {
  type: 'TakeRandomBasicWeakness';
  investigatorId: InvestigatorId;
  trait: Trait;
  /** "[[Madness]] or [[Injury]]": the weakness may have this trait instead. */
  orTrait?: Trait;
  /** Where it goes; absent for the hand. */
  into?: 'deck';
}

/** The traits a `TakeRandomBasicWeakness` allows, one of which the weakness has. */
export function weaknessTraits({ trait, orTrait }: TakeRandomBasicWeakness): readonly Trait[] {
  return orTrait === undefined ? [trait] : [trait, orTrait];
}

/**
 * "([codex] N)" (the Smoke and Mirrors suspects): the investigator reads entry `entry` of the
 * scenario's codex in the campaign guide. The guide's text is not in the app, so it is left to the
 * players like `DrawCards`.
 */
export interface ReadCodexEntry {
  type: 'ReadCodexEntry';
  investigatorId: InvestigatorId;
  entry: CodexEntry;
}

/**
 * "Read Flashback II in the Campaign Guide" (The Innsmouth Conspiracy): the investigator reads
 * flashback `flashback` in the campaign guide. Its text is not in the app, so it is left to the
 * players like `ReadCodexEntry`; what the flashback records or changes in the bag are effects of
 * their own beside it (`RecordCampaignStory`, `ChangeChaosBag`).
 */
export interface ReadFlashback {
  type: 'ReadFlashback';
  investigatorId: InvestigatorId;
  flashback: FlashbackNumber;
}

/**
 * The commands the engine defers to the players (`CommandDeferred`): those on player cards, reading
 * a codex entry or a flashback in the campaign guide and taking a random basic weakness from the
 * collection. This is their one list: `Command` includes it, and card data may use every one but
 * `PlayCard` (`AbilityCommand`).
 */
export type PlayerCardCommand = AskedByCard &
  (
    | DrawCards
    | SearchDeck
    | PlayCard
    | DiscardFromHand
    | DiscardFromDeck
    | DigForWeakness
    | ShuffleWeaknessIntoDeck
    | DiscardHandDownTo
    | DiscardHandWorth
    | DiscardEachCardOfType
    | DiscardEachNonWeakness
    | DiscardAndRedraw
    | DrawHandUpTo
    | DiscardAsset
    | HealAsset
    | DamageAsset
    | ShuffleAssetIntoDeck
    | ReadCodexEntry
    | ReadFlashback
    | TakeRandomBasicWeakness
  );

/**
 * Whether `command` is taken as an action (`ActionCommand.asAction`), rather than asked by a card
 * effect or made by hand. One a card makes free is taken as an action too: it is still that turn's
 * action, which a "first action" cost counts.
 */
export function takenAsAction(command: Command): boolean {
  return 'asAction' in command && command.asAction !== undefined;
}

/**
 * An active investigator takes `damage` and `horror` from one effect ("take 1
 * horror and 1 damage"), placed at once like an attack's: neither is lost to a
 * defeat the other causes. Amounts are whole numbers, at least one above 0.
 * Produces an `TokensChanged` per amount above 0, then
 * `InvestigatorDefeated` if damage reached health or horror reached sanity.
 *
 * Asked by a card (`source`) and not `direct`, it first asks the investigator (`woundsDecision`):
 * the rules let them assign the damage and horror to their assets with health and sanity
 * (Rules Reference, "Damage/Horror"), which the game doesn't hold, so they lower the amounts by
 * what their assets take, as for an attack. Direct damage and horror ("1 direct damage") can't
 * be assigned to assets, so it goes on the investigator at once.
 */
export interface TakeDamageAndHorror extends AskedByCard {
  type: 'TakeDamageAndHorror';
  investigatorId: InvestigatorId;
  damage: number;
  horror: number;
  /** Direct damage and horror, or the part the players left on the investigator once asked. */
  direct?: true;
  /**
   * The part the players assigned to the investigator's assets once asked (`ResolveDecision.assets`),
   * placed on them at the same time as `damage` and `horror` on the investigator (`assetWoundEvents`).
   */
  assets?: readonly AssetWounds[];
}

/**
 * Damage and horror assigned to one asset with health or sanity in the wounded investigator's play
 * area (Rules Reference, "Dealing Damage/Horror"): never more than defeats it, damage only to an
 * asset with health and horror only to one with sanity (`assetWoundEvents`). The engine defeats an
 * asset its wounds bring to its limit (`AssetDefeated`).
 */
export interface AssetWounds {
  cardId: InstanceId;
  damage: number;
  horror: number;
}

/**
 * "You must take X damage or horror, divided as you wish" (Terror Unleashed): an active
 * investigator takes `total` damage and horror between them, split as they choose. It asks them
 * once (`dividedWoundsDecision`) for the damage and horror they keep, which add up to at most
 * `total`: any split, less what their assets take (Rules Reference, "Damage/Horror"), leaves
 * them such a pair, so one question covers both. Then a direct `TakeDamageAndHorror` places
 * them. A `total` of 0 takes nothing. Card data may write the total as an X read from the table
 * as the ability resolves (`AbilityDividedWounds`).
 */
export interface TakeDividedWounds extends AskedByCard {
  type: 'TakeDividedWounds';
  investigatorId: InvestigatorId;
  total: number;
}

/**
 * "Place X doom on [[Cultist]] enemies in play, divided as evenly as possible" (From Another Time):
 * `amount` doom from the pool on the enemies in play that `match`, each getting the same number and
 * the rest 1 more. Who gets that 1 more the lead picks, one at a time (Rules Reference, "Choices"):
 * `more` are the ones picked so far, each answer sending the command again with one added. Each
 * enemy's doom is placed at once, so an ability "after doom is placed" on it is heard once. Nothing
 * while no enemy matches.
 */
export interface PlaceDoomEvenly extends AskedByCard {
  type: 'PlaceDoomEvenly';
  amount: number;
  match: CardFilter;
  more?: readonly InstanceId[];
}

/**
 * A card effect defeats an active investigator outright ("each investigator
 * that has not resigned is defeated"), without damage or horror. Produces
 * `InvestigatorDefeated` with cause `cardEffect` and the same clean-up as any
 * defeat (`investigatorLeavesEvents`), ending the scenario if nobody is left.
 */
export interface DefeatInvestigator {
  type: 'DefeatInvestigator';
  investigatorId: InvestigatorId;
  /** The 1 trauma the card adds, as in "is defeated and suffers 1 physical trauma". */
  trauma?: TraumaKind;
  /** "… is killed": defeated, and killed in the campaign once the scenario ends (`Defeat.killed`). */
  killed?: true;
}

/**
 * An active investigator takes `amount` clues from the location they are at.
 * Asked by a card (`source`, "discover 1 clue at a location") or as the pass of an investigation
 * (`investigation`), the location may be any, as many clues as it has are taken, and an
 * investigator who may not discover clues (The Masked Hunter) takes none. Produces
 * `TokensChanged` twice (clues leave the location and arrive on the investigator).
 */
export interface DiscoverClues {
  type: 'DiscoverClues';
  investigatorId: InvestigatorId;
  locationId: InstanceId;
  amount: number;
  /**
   * The pass of an investigation (`Investigate`), of the investigator's location or another one
   * (In the Know): it finds what the location holds as the answer arrives, a correction having
   * perhaps taken clues off since the test began, and nothing for an investigator who may not
   * discover clues, as the investigation still succeeds.
   */
  investigation?: true;
}

/**
 * Adds `token` to the chaos bag, or removes one copy of it, during a scenario. Produces
 * `ChaosBagChanged`. A change `lasts: 'campaign'` is also kept in `GameState.chaosBagChanges`,
 * so that `proposeResolution` writes it into the campaign log. Removing a token the bag does not
 * hold changes nothing. Between scenarios the campaign's `AddChaosToken` and
 * `RemoveChaosToken` change the bag instead.
 */
export interface ChangeChaosBag {
  type: 'ChangeChaosBag';
  token: ChaosToken;
  change: ChaosBagChangeKind;
  lasts: ChaosBagChangeLasts;
}

/**
 * The players put the player asset `code` into `investigatorId`'s play area (an ally such as the
 * Guard Dog, an armor such as the Bulletproof Vest), so the game tracks the damage and horror it
 * soaks. The game holds no player decks, so this is only how the card reaches the table, never a
 * play: no cost, no action. Produces `AssetPutIntoPlay`, a new card owned by the investigator;
 * rejects an investigator out of the scenario and a card that is no player asset (`notAPlayerCard`).
 * Its damage reaching its health or its horror its sanity defeats it (`AssetDefeated`).
 */
export interface PutAssetIntoPlay {
  type: 'PutAssetIntoPlay';
  investigatorId: InvestigatorId;
  code: CardCode;
}

/**
 * The players attach the player card `code` to an enemy or a location (`hostId`, a card in
 * play): Barricade, Handcuffs. Its card data names what it does to its host, such as Barricade's
 * restriction (`enemiesMoveInto` but for Elite enemies). Produces `PlayerCardAttached`, a new card
 * attached to the host; rejects a host that is no enemy or location in play, or not the one the
 * card attaches to (`CardStats.attachesTo`, `invalidAttachmentHost`), and a card that is no player asset or event (`notAPlayerCard`). It leaves
 * play with its host, and `discard` sends it out of the game (`isPlayerCard`).
 */
export interface AttachPlayerCard {
  type: 'AttachPlayerCard';
  hostId: InstanceId;
  code: CardCode;
}

/**
 * `investigatorId` draws the weakness `code` (an enemy or a treachery in the card DB) from their
 * deck: Mob Enforcer, The Thing That Follows. Rules Reference, "Weakness": it resolves as if it
 * were an encounter card, so it is drawn the way `DrawCard` draws one (revelation, peril,
 * surge; an enemy spawns engaged with them unless it has a spawn instruction). Produces
 * `WeaknessDrawn`, a new card they own (`CardInstance.owner`), then `DrawCard`'s events.
 * Rejects a card of another type (`notAWeaknessToDraw`): an asset or event weakness stays in the
 * players' hands, which the app doesn't track.
 */
export interface DrawWeakness {
  type: 'DrawWeakness';
  investigatorId: InvestigatorId;
  code: CardCode;
}

/**
 * Seals one copy of `token` from the chaos bag on its holder: a card `investigatorId` controls,
 * or them, or the scenario card `cardId` in play (`GameState.sealedTokens`). Produces
 * `ChaosTokenSealed`; a token the bag does not hold seals nothing, like `ChangeChaosBag`'s
 * remove. `ReleaseChaosToken` puts it back.
 */
export type SealChaosToken = { type: 'SealChaosToken'; token: ChaosToken } & SealHolder;

/**
 * Releases one copy of `token` sealed on the holder back into the chaos bag. Produces
 * `ChaosTokenReleased`; nothing when no such token is sealed there. A holder leaving play
 * releases its own (`investigatorLeavesEvents`, `releasedFromCardsOutOfPlay`).
 */
export type ReleaseChaosToken = { type: 'ReleaseChaosToken'; token: ChaosToken } & SealHolder;

/**
 * Where `MoveTokens` takes tokens from or puts them: the token pool, the current agenda, a card,
 * an investigator (any of their tokens: damage, horror, clues, resources, doom on their player
 * cards), or the location an investigator is at ("place 1
 * of your clues on your location"). The pool holds any number; a card holds tokens only while in
 * play (Rules Reference, "Leaves Play": its tokens return to the pool), and an investigator only
 * while in the scenario.
 */
export type TokenHolder =
  | 'pool'
  | 'currentAgenda'
  | 'currentAct'
  | { card: InstanceId }
  | { investigator: InvestigatorId }
  | { locationOf: InvestigatorId };

/**
 * How many tokens `MoveTokens` moves: a number or one per investigator, `'all'` that `from`
 * holds, as many as bring `to` up to `upTo` ("add clues to it until it has 2 clues per
 * investigator on it", Ritual Site), none when it holds that many already, or as many as there
 * are `countOf` tokens on the card `on` ("for each doom on that enemy, place 1 breach on that
 * enemy's location", Secrets of the Beyond), none when it holds none.
 */
export type TokenMoveAmount =
  TokenAmount | 'all' | { upTo: TokenAmount } | { countOf: TokenKind; on: InstanceId };

/**
 * The one command for tokens changing holder by a card's effect: "place 1 doom on the current
 * agenda" (from the pool), "remove all doom from it" (to the pool), "move all doom from each
 * [[Cultist]] enemy to the current agenda", "move all damage on that enemy to Mother", "take
 * control of 1 of the clues on Constance Dumaine", and the flip of a token to its other side
 * ("flip 1 of the clues on it to its doom side", `as`). Moves as many as `from` holds, and none from
 * or to a card out of play or an investigator out of the scenario, since a card effect does as
 * much as it can (Rules Reference, "Effects"). Damage moves only onto a card with health and
 * horror only onto one with sanity (FAQ, October 2024); no damage, dealt or moved, lands on an
 * enemy a card keeps from being damaged, and wounds on an investigator are placed by
 * `woundEvents`, so they can defeat them ("heal 1 horror" is a move back to the pool). A card counting its own tokens
 * (`whenTokensOnSelf`) sees moved ones like placed ones, and an enemy that ends up with as much
 * damage as its health is defeated. Doom on the agenda is checked at the mythos threshold step
 * only (`CheckDoomThreshold`). A card's forced abilities on tokens that would be placed on it or
 * on the investigator whose threat area it is in change the placement (`TokenReplacement`: The
 * Chariot · VII takes breaches instead of doom). Breaches go onto a location one at a time, an incursion instead of
 * any 4th (`breaches.ts`). The players' own corrections stay a `ManualAdjust`. Produces
 * `TokensChanged` for each card and investigator, then any
 * `EnemyDefeated`.
 */
export interface MoveTokens {
  type: 'MoveTokens';
  token: TokenKind;
  amount: TokenMoveAmount;
  from: TokenHolder;
  to: TokenHolder;
  /**
   * The kind the tokens become as they land, for a flip: "flip 1 of the clues on Ancient Hall to
   * its doom side" moves a clue from the location to the same location `as` doom. Without it they
   * stay `token`.
   */
  as?: TokenKind;
  /**
   * The tokens are placed "in addition" by an ability that heard a placement on the card ("after
   * doom is placed on a [[Cultist]] enemy here: place 1 additional doom on that enemy"): the
   * `TokensChanged` it produces is marked `additional`, so the cards at the location do not hear
   * it as a new placement and the ability cannot feed itself.
   */
  additional?: true;
  /**
   * The investigator who deals this damage, for a passed fight: an enemy it defeats is defeated by
   * them (`EnemyDefeated.by`). Absent for damage the app knows no dealer of, such as damage the
   * players put on an enemy by hand.
   */
  by?: InvestigatorId;
}
/** The two decks of stage cards a scenario advances through (`Advance`). */
export type StageDeck = 'agenda' | 'act';

/**
 * A further deck of agendas or acts in play beside the first one, numbered from 2: Black Stars
 * Rise's second agenda deck, Threads of Fate's second and third act decks. The first deck has no
 * number, so a scenario with one deck of each never names one.
 */
export type DeckNumber = 2 | 3 | 4;

/** One deck of agendas or acts: its kind and, for a further deck, its number. */
export interface DeckRef {
  deck: StageDeck;
  number?: DeckNumber;
}

/** Every `DeckNumber`, in order. */
export const DECK_NUMBERS: readonly DeckNumber[] = [2, 3, 4];

/**
 * Advances the current card of `deck`, paying nothing. Its first step clears the card's tokens:
 * an agenda removes all doom in play, an act the tokens on it, clues included (RR "Act Deck and
 * Agenda Deck"); an act's clues are the cost of its own `advanceBySpendingClues` action, whose
 * effect this is, and an objective met or another card advances it for free. The card then turns
 * to its reverse side (its `advanced` abilities), which resolves while it is still current; then
 * it leaves the game and the next card becomes current. The agenda advances by the "yes" answer
 * to its threshold question (see `ResolveDecision`) and by card effects.
 * With `to`, that card becomes current instead of the next one ("advance to act 3a", Advance
 * to… by hand): a later card of the deck or a set-aside card of the deck's type. It goes on top
 * of the deck and the cards it skips leave the game (`completeAdvance`). "Advance to act 2b" is
 * that card's reverse side: `to`, then an `Advance` of the new card.
 * Produces `TokensChanged` (the tokens), `CardFlipped`, `AgendaAdvanced`
 * or `ActAdvanced`, the reverse side's events, `CardMoved`, `CurrentCardChanged` and, for the
 * last card, `ScenarioEnded` unless the reverse side ended the scenario.
 */
export interface Advance {
  type: 'Advance';
  deck: StageDeck;
  /**
   * Fallback resolution for the last card when its reverse side does not end the scenario
   * itself; rejected while further cards follow.
   */
  resolution?: ResolutionId;
  /** The card that becomes current instead of the next one; see `advanceTargets`. */
  to?: InstanceId;
  /** Which deck of that kind advances, when there are several; absent for the first. */
  number?: DeckNumber;
  /**
   * The investigator whose doing made it advance, whom its reverse side means by "you" ("the
   * investigator who just put a [[Tenochtitlán]] location into play", Crossing the Threshold);
   * they may have left the scenario meanwhile. Absent where no objective names one.
   */
  by?: InvestigatorId;
}

/**
 * "Reset the agenda deck to agenda 1a" (Encore), "reset the act deck to act 1a" (Corner the
 * Suspect): `to`, the current card or one of the deck's that left the game, becomes current again
 * with the deck behind it as it was from there on. Nothing advances. Produces `CardMoved`,
 * `CardFlipped` and `TokensChanged` for the cards that return, then `CurrentCardChanged`.
 */
export interface ResetDeck {
  type: 'ResetDeck';
  deck: StageDeck;
  to: InstanceId;
  /** Which deck of that kind resets, when there are several; absent for the first. */
  number?: DeckNumber;
}

/**
 * "Replace the current act and agenda with this card. It is both the current act and the current
 * agenda" (The Devourer Below, agenda 3's reverse side): the current agenda, while it advances,
 * becomes the current act as well, and the act deck leaves the game, so no act follows. The
 * advance then leaves the card in play, turned to its reverse side, which prints neither a doom
 * threshold nor a clue requirement (`completeAdvance`). Produces `CardMoved` for each card of
 * the act deck, then `CurrentCardChanged`.
 * With `next`, the agenda that follows takes both places instead ("Special agenda 3a replaces
 * the current act and agenda", Queen of Ash, agenda 2's reverse side): the advance then puts the
 * advancing agenda out of the game as usual and makes that card the current agenda too.
 */
export interface BecomeActAndAgenda {
  type: 'BecomeActAndAgenda';
  next?: true;
}

/**
 * "Remove the current act deck from the game. Put the set-aside act 3a … into play as the current
 * act" (The Boundary Beyond, act and agenda 2's reverse sides): every card of `deck`, the current
 * one included, leaves the game, its tokens back to the pool, without turning to its reverse side, as
 * nothing advances, and `with` becomes the deck's current card. `with` is a card of the deck's type
 * set aside or further down that deck (`advanceTargets`), so a scenario may keep the act 3a its
 * act 2 leads to in the deck. Meant for the other deck than the one advancing. Produces
 * `TokensChanged` for the current card's tokens, `CardMoved` for each card leaving, the new card's
 * `CardMoved` onto the deck, then `CurrentCardChanged`.
 */
export interface ReplaceStageDeck {
  type: 'ReplaceStageDeck';
  deck: StageDeck;
  with: InstanceId;
  /** Which deck of that kind, when there are several; absent for the first. */
  number?: DeckNumber;
}

/**
 * "Put the set-aside City of the Deep (v.II) into play next to the current act. It provides a new
 * alternate objective" (Into the Maelstrom's Flashback XIV): `with`, a set-aside card of the deck's
 * type, becomes the current card of the further deck `number`, which holds no card yet, beside the
 * decks in play. Its abilities run like any current card's, and the scenario goes on while any deck
 * of that kind has a card (`completeAdvance`). Produces the card's `CardMoved` onto the deck, a
 * `CardFlipped` if it lay face down, then `CurrentCardChanged`.
 */
export interface OpenStageDeck {
  type: 'OpenStageDeck';
  deck: StageDeck;
  number: DeckNumber;
  with: InstanceId;
}

/**
 * "If it is act 1a, skip directly to act 2a" (Sealed Passage), "Advance the agenda directly to
 * agenda 2a (do not resolve agenda 1b)" (A Light in the Fog's act 1b): the first card of `deck`
 * with the printed stage number `stage` becomes current. The current card and any between leave the
 * game without turning to their reverse sides; the later cards stay in the deck. A skipped act's
 * tokens go back to the pool. A skipped agenda still advances, so the doom on each card in play is
 * removed as on any agenda advance (`doomRemoval`) and the agenda hands on the doom it keeps
 * (`OnAdvance.passesOn`, "Move all doom on it to the next agenda"). Changes nothing when that
 * stage is current already or lies behind it. Produces `TokensChanged` for the tokens removed or
 * handed on, `CardMoved` for each card leaving, then `CurrentCardChanged`.
 */
export interface SkipToStage {
  type: 'SkipToStage';
  deck: StageDeck;
  stage: number;
}

/**
 * "Flip this act back over" on the reverse side of a current agenda or act (Journey to the Nexus,
 * The Depths of Yoth: each level deeper sends the investigators back to act 1a): as the card
 * advances, it stays the deck's current card, turned back to its front, instead of leaving the
 * game for the next one, and no resolution is needed when it is the deck's last card
 * (`completeAdvance`). Its tokens stay as the advance left them. Rejected for a card that is not a
 * current agenda or act (`notCurrentStageCard`). Produces `StageCardFlippedBack`.
 */
export interface FlipBackOver {
  type: 'FlipBackOver';
  cardId: InstanceId;
}

/** Clues one investigator pays towards advancing the act. */
export interface ClueSpend {
  investigatorId: InvestigatorId;
  amount: number;
}

/**
 * "Investigators in the Hallway may, as a group, spend the requisite number of clues" (The
 * Barrier): the active investigators at `locationId`, or at any location `locationWith` matches
 * (Exploring the Rainforest; never sent with both), or anywhere without either, pay `amount`
 * clues together, each what `spend` lists (omitted, the lead pays what they can, then the
 * others in seat order). Rejected like a `groupClues` cost (`groupCluePayments`), and for a
 * payer elsewhere (`investigatorNotAtLocation`, `cannotPayCluesFromHere`). Produces an `TokensChanged` per payment.
 */
export interface SpendCluesAsGroup {
  type: 'SpendCluesAsGroup';
  amount: ScaledValue;
  locationId?: InstanceId;
  locationWith?: CardFilter;
  spend?: ClueSpend[];
}

/**
 * Ends the scenario with `resolution` (a resolution id of the scenario).
 * Mostly a reverse side's effect ("(→R1)", `endScenario`), which is how the last
 * agenda/act names its resolution. Produces `ScenarioEnded`.
 */
export interface EndScenario {
  type: 'EndScenario';
  resolution: ResolutionId;
}

/**
 * Shuffles the encounter discard pile into the encounter deck (a reverse
 * side such as Rise of the Ghouls, or a card effect). Produces `CardMoved` per
 * discarded card, then `DeckShuffled`; nothing at all when the discard is
 * empty, because the rules do not shuffle the deck then. With `ifDeckEmpty`, only when the deck
 * is empty: the refill the rules hold back until an effect that emptied the deck is over (the FAQ
 * on Smite the Wicked), as the last step of that effect (Into the Darkness).
 */
export interface ShuffleEncounterDiscard {
  type: 'ShuffleEncounterDiscard';
  ifDeckEmpty?: true;
  /** The scenario's second encounter deck by name, with its own discard; the standard one without. */
  deck?: EncounterDeckName;
}

/**
 * Discards cards from the top of the encounter deck, one at a time, until `count` cards that fit
 * `match` have been discarded ("Discard cards from the top of the encounter deck until 1 enemy is
 * discarded", Into the Darkness). The last card discarded ends on top of the discard, so the
 * matches are the topmost ones there for the effect that follows ("Spawn each discarded enemy").
 * Every such card shuffles the discard into the deck first, so the deck holds every match there
 * is. With fewer than `count`, the whole deck is discarded and stays empty: the FAQ on Smite the
 * Wicked, another "discard until", has the discard reshuffled only once the effect is over, which
 * its last step does (`refillEncounterDeck`). With none it discards nothing,
 * as discarding on and shuffling back would end where it started (the ruling of `DrawPick`'s
 * `discardSkipped`). Produces a `CardMoved` per card.
 */
export interface DiscardEncounterCardsUntil {
  type: 'DiscardEncounterCardsUntil';
  match: CardFilter;
  count: number;
  /** The scenario's second encounter deck by name, to discard from; the standard one without. */
  deck?: EncounterDeckName;
}

/**
 * Lets every ready, unengaged enemy at a location with an investigator
 * engage (Rules Reference, "Enemy Engagement"), after an effect that leaves
 * one there: On Wings of Darkness disengages enemies, then moves the drawer
 * away, and an enemy left with another investigator engages them. Produces
 * `EnemyEngaged`s, or a `chooseEngagement` decision per enemy with a choice.
 */
export interface EngageReadyEnemies {
  type: 'EngageReadyEnemies';
}

/**
 * Shuffles the encounter deck ("Shuffle the encounter deck" after a search,
 * Mysterious Chanting). Produces `DeckShuffled`; nothing for an empty deck.
 */
export interface ShuffleEncounterDeck {
  type: 'ShuffleEncounterDeck';
  /** The scenario's second encounter deck by name (the spectral deck); the standard one without. */
  deck?: EncounterDeckName;
}

/**
 * `investigatorId` explores (The Forgotten Age, campaign guide "Explore"): draws from the top of the
 * scenario deck `deck` until a location the explore seeks or a treachery turns up. `seeking` is a
 * location connecting to the explorer's, by its printed symbols ('connecting', the default, "if it
 * is a connecting location"), or one `CardFilter` matches. Any other location drawn is placed
 * next to the deck and shuffled back in once the exploration ends. A found location is set aside
 * for the players to put into play where they choose (`exploredBy`), and its explorer then moves
 * to it ("put it into play and move to it", `PutLocationIntoPlay`) unless a card keeps them where
 * they are (No Turning Back); a treachery is drawn and
 * resolves as an encounter card (`DrawCard`), discarded to the encounter discard pile, since the
 * exploration deck has none. A deck that runs out ends the exploration with nothing found.
 * From a location that has the explorer find 2 (`CardStats.findsTwoWhile`), the draw goes on after
 * the first; a treachery or the deck's end still ends it, and leaves the one found.
 * Rejected for an empty deck, as exploring would change nothing (`nothingToDraw`). Produces the
 * found location's `CardMoved` and `LocationExplored`, or the treachery's
 * draw events, then a `DeckShuffled` when locations were passed over. Seeking a matching symbol, the
 * found location covers the explorer's at once (`LocationCovered`), and `ExplorationEnded` follows
 * the shuffle.
 */
export interface Explore {
  type: 'Explore';
  investigatorId: InvestigatorId;
  deck: ScenarioDeck;
  seeking?: ExploreTarget;
  /**
   * The abilities of the explorer's location "when you explore while at" it have resolved. Absent,
   * an Explore from a location with one only begins (`ExplorationBegan`) and goes on as this same
   * command with it set.
   */
  begun?: true;
  /** The cost of the explorer's location for it is paid or waived (`CardStats.costWhileHere`). */
  costSettled?: true;
}

/**
 * "[action] Spend X clues: Draw the top X cards of the Cosmos. Choose one to put into play using
 * its "Cosmos –" instructions, and move to it. Shuffle the rest back into the Cosmos." (Before the
 * Black Throne's acts): `investigatorId` spends `count` clues and looks at that many cards from
 * the top of the scenario deck `deck`; the players choose one whose instruction can be followed
 * (`ConnectFromCosmos`), also one whose instruction can't be followed. Without `count` the
 * investigator is asked for it first, at least 1 and at most the clues they hold and the cards in
 * the deck. Rejected for an empty deck (`nothingToDraw`), a count that isn't a whole number from 1
 * to the cards in the deck (`invalidCosmosDraw`) and more clues than the investigator holds
 * (`tooFewTokens`). Produces their `TokensChanged`, then a decision, or the connection of the one
 * card drawn.
 */
export interface DrawFromCosmos {
  type: 'DrawFromCosmos';
  investigatorId: InvestigatorId;
  deck: ScenarioDeck;
  count?: number;
}

/**
 * The location `cardId` of the scenario deck `deck` (the Cosmos) enters play where its "Cosmos –"
 * instruction allows (`CardStats.cosmos`, `cosmosPositions`): in cell `at` beside, above or below
 * the location `nextTo` on the map of `investigatorId`'s location, and the investigator moves to
 * it; then the deck is shuffled. Without `at` the players are asked: for `nextTo` when several
 * locations are allowed, then for the side; a cell only the priced alternative allows is asked
 * about too, so its answer charges the price first (`pricePaid`). An instruction that can't be followed shuffles the
 * card back and cancels the move. Rejected for a card not in that deck (`notInCosmos`) and a
 * `nextTo` or cell the instruction doesn't allow (`cosmosPositionRefused`). Produces
 * `MapLayoutShifted` when the cell lies left of the first column or above the first row, the
 * card's `CardMoved` and `LayoutCellSet` (with `EmptySpaceRemoved` when empty space lay there),
 * the move's events and `DeckShuffled`.
 * Raised by `DrawFromCosmos`'s choice among the cards it drew; the engine keeps no record of
 * which those were, so a card from deeper in the deck is the caller's mistake.
 */
export interface ConnectFromCosmos {
  type: 'ConnectFromCosmos';
  investigatorId: InvestigatorId;
  deck: ScenarioDeck;
  cardId: InstanceId;
  nextTo?: InstanceId;
  at?: GridCell;
  /**
   * The drawer has paid the price of the card's priced alternative. Set only by the side
   * question's own option for a priced position, which charges the price first; a caller setting
   * it takes the cell for free. Without it a priced position is only ever asked about, never taken.
   */
  pricePaid?: true;
}

/**
 * The location an `Explore` looks for: one connecting to the explorer's, one a filter matches, or
 * one printing the explorer's location's own symbol in its upper-left corner, which is placed on
 * top of that location at once, taking its place (`matchingSymbol`, The Boundary Beyond: "If it is
 * a location with a matching location symbol in the upper-left corner, place it on top of this
 * location, taking its place"; `CoverLocation`).
 */
export type ExploreTarget = 'connecting' | 'matchingSymbol' | CardFilter;

/**
 * Searches the scenario deck `deck` for a location printing the same symbol as the location
 * `locationId` in play and places one on top of it, taking its place (The
 * Boundary Beyond's act and agenda 2: "for each [[Present-Day]] location in play, search the
 * exploration deck for a location with a matching location symbol in the upper-left corner and
 * place it on top of that location, taking its place"), the lead investigator choosing when
 * several different ones match. The location on top is where the covered one was, with everything at it, attached to it and on it, as the scenario says ("they have not
 * moved, the location simply changed"); the covered one lies beneath it, out of play, until
 * `UncoverLocation` brings it back. The location on top enters play revealed, as the exploration
 * locations have no other side, with its clues. The deck is shuffled after the search, also when
 * nothing matched (RR "Search"). Produces the two locations' `CardCodeChanged`, the covered card's
 * `CardMoved` beneath, the reveal and its clues, `LocationCovered`, then `DeckShuffled`; or the
 * `DecisionRequested` asking which location goes on top.
 */
export interface CoverLocation {
  type: 'CoverLocation';
  locationId: InstanceId;
  deck: ScenarioDeck;
  /**
   * The matching location the players chose from the deck. A searching player picks among what
   * matches (RR "Search"), so without it the lead investigator is asked when the deck holds
   * different locations that match; one that doesn't match is refused (`symbolMismatch`).
   */
  topId?: InstanceId;
}

/**
 * The location `locationId` in play leaves play to `to`, and the location beneath it takes its
 * place again (The Boundary Beyond: "If a location leaves play and there is another location
 * underneath it, that location takes its place"): everything at the leaving location, attached to
 * it and on it is now at the one beneath, without moving. Into a scenario deck it is shuffled in
 * ("shuffle an [[Ancient]] location back into the exploration deck"). Rejected when no location
 * lies beneath it (`nothingBeneath`). The location coming back enters play unrevealed. Produces
 * the two locations' `CardCodeChanged`, its `CardFlipped` face down, the leaving card's
 * `CardMoved`, then `DeckShuffled` into a scenario deck.
 */
export interface UncoverLocation {
  type: 'UncoverLocation';
  locationId: InstanceId;
  to: ZoneOf<'victoryDisplay'> | ZoneOf<'scenarioDeck'> | ZoneOf<'outOfGame'>;
}

/**
 * Puts `key` at `to`: set aside at setup, on a card ("place the [skull] key on …"), or under an
 * investigator's control, as a card effect or the players by hand say. With `RandomKey`, one of
 * the set-aside keys picked with the game's RNG ("place 1 random set-aside key on it"), nothing
 * when none is set aside; with `HeldKeys`, each key an investigator controls, nothing when they
 * control none. Produces `KeyMoved` (one per key), after a random pick's `PickedAtRandom`;
 * rejected for a key the scenario has none of when `to` is not set aside (`keyNotThere`), and for
 * a card not in play or an investigator out of the game.
 */
export interface MoveKey {
  type: 'MoveKey';
  key: Key | RandomKey | HeldKeys;
  to: KeyPlace;
}

/**
 * The keys `MoveKey` takes from an investigator: each one `heldBy` controls ("place each of your
 * keys on Holding Cells", A Light in the Fog), or with `only` just those of them ("if you control
 * the black or red keys, place each one you control on the current act").
 */
export interface HeldKeys {
  heldBy: InvestigatorId;
  only?: readonly Key[];
}

/**
 * A key `MoveKey` picks at random among the set-aside ones. With `faceDown`, only the face-down
 * ones are picked from, and the key stays face down ("Randomly choose 1 of the set-aside facedown
 * keys and place it on … without looking at it", The Innsmouth Conspiracy).
 */
export interface RandomKey {
  random: 'setAside';
  faceDown?: true;
}

/**
 * "Resolve an incursion at your location" (Toil and Trouble): all breaches on `locationId` come off,
 * 1 doom goes on it, then 1 breach on each connecting location, which may cause further incursions
 * (`breaches.ts`). An incursion of its own resolves even where one already did this phase; only
 * breaches from other incursions stay off such a location. Produces `IncursionResolved`, then
 * `TokensChanged` for the breaches off and the doom on, then the breaches it places; nothing for a
 * location out of play.
 */
export interface ResolveIncursion {
  type: 'ResolveIncursion';
  locationId: InstanceId;
}

/**
 * Rules Reference, "Keys": "If a location with a key on it has no clues, an investigator may take
 * control of each of the location's keys as a [free] ability." `investigatorId` takes every key on
 * their location: the rule doesn't say where the investigator must be, and the app reads it as
 * at the location, like a location's own abilities and its clues. Produces a `KeyMoved` per key; rejected while the location has clues or no key
 * (`noKeysToTake`).
 */
export interface TakeKeys {
  type: 'TakeKeys';
  investigatorId: InvestigatorId;
}

/**
 * Rules Reference, "Keys": "As an [action] ability, an investigator may give any number of their
 * keys to another investigator at the same location." `from` gives `keys` to `to`; taken as an
 * action (`asAction`) it costs one and provokes attacks of opportunity, like any action but fight,
 * evade, parley and resign (Rules Reference, "Attacks of Opportunity"). Produces a `KeyMoved` per key; rejected for a key `from`
 * doesn't control (`keyNotThere`), for no keys or `to` being `from` (`noKeysToGive`), or a `to`
 * elsewhere (`notAtSameLocation`).
 */
export interface GiveKeys extends ActionCommand {
  type: 'GiveKeys';
  from: InvestigatorId;
  to: InvestigatorId;
  keys: readonly Key[];
}

/**
 * Shuffles a deck of the scenario's own ("shuffle the exploration deck" after a search). Produces
 * `DeckShuffled`; nothing for an empty deck.
 */
export interface ShuffleScenarioDeck {
  type: 'ShuffleScenarioDeck';
  deck: ScenarioDeck;
}

/**
 * `investigatorId` draws a card: the top card of the encounter deck (the mythos draw, surge, "draw
 * the top card of the encounter deck"), of another deck ("the top card of the Cultist deck",
 * `scenarioDeck('cultist')`) or of a pile out of play ("the facedown card beneath your location",
 * `beneath(yourLocation())`), or with `pick` a card found in `from`'s zones. The card is revealed
 * into the `resolving` zone and resolves as an encounter card: its revelation first, then an enemy
 * spawns (engagement, aloof and spawn instructions are `SpawnEnemy`) and any other card goes to
 * the discard unless its revelation put it somewhere else (`putIntoThreatArea`); a card with surge
 * makes the investigator draw again from the encounter deck. As soon as the encounter deck is
 * empty its discard is shuffled back in. Rejected when there is no top card to draw
 * (`encounterDeckEmpty`, `nothingToDraw`), so an action that would draw nothing can't be taken; a
 * `pick` that finds nothing draws nothing, as far as the effect can go. Produces, per card drawn,
 * `EncounterCardDrawn`, `CardFlipped` and `CardMoved`, followed by `CardMoved`s and a
 * `DeckShuffled` when that card emptied the encounter deck and the discard was shuffled back.
 */
export interface DrawCard {
  type: 'DrawCard';
  investigatorId: InvestigatorId;
  /** The zone drawn from, or the zones a `pick` looks through in order (deck before discard). */
  from: Zone | readonly Zone[];
  /** A card other than the top card of the (first) zone; see `DrawPick`. */
  pick?: DrawPick;
}

/**
 * "Draw the top 3 cards of the encounter deck" (Alma Hill). Rules Reference, "Drawing Cards": the
 * cards one ability draws are drawn simultaneously, so the top `count` cards leave the deck
 * together for the `drawn` zone, out of reach of a surge or an effect on the deck, and the drawer
 * resolves them one at a time in the order they choose: a `chooseCard` decision (`drawOrder`)
 * whose options draw the chosen card from there (`DrawCard` with a `card` pick) and then ask again
 * about the rest (`cards`). A deck with fewer cards is reset and the draw completed from the new
 * deck. A drawer defeated meanwhile draws no more: the cards still waiting go back on top of the
 * encounter deck. Produces `CardMoved` and `DecisionRequested`, or the one draw's events.
 */
export type DrawEncounterCards = {
  type: 'DrawEncounterCards';
  investigatorId: InvestigatorId;
  /**
   * "…. Then, add Alma Hill to the victory display": what follows the draw, resolved once every
   * drawn card has, and only while the drawer is still in the scenario (Rules Reference, "Then":
   * the text before "then" must resolve in full). The engine defers them (`ResolveEffect`) as the
   * ability resolves, and queues them as a `thenAfterDraw` step after the last card.
   */
  then?: readonly ResolveEffect[];
} & (
  | {
      /** How many cards it draws from the top of the encounter deck. */
      count: number;
      cards?: never;
    }
  | {
      /**
       * The cards drawn together still waiting in the `drawn` zone, in deck order. Only the
       * `drawOrder` options issue this form; ids outside the `drawn` zone are ignored.
       */
      cards: readonly InstanceId[];
      count?: never;
    }
);

/**
 * Which card a `DrawCard` draws instead of the top one:
 * - `match`: the first card that fits, each zone top-down. With `discardSkipped`, a match in the
 *   encounter deck first discards every card above it ("discard cards from the top of the
 *   encounter deck until a Ghoul enemy is discarded. The lead investigator draws that enemy");
 *   with a match only in the discard, the whole deck is discarded and the discard shuffled back in
 *   before the search goes on, as when the deck runs out mid-discard (Infested Pipes). Without
 *   it the matching card is taken out and the rest stays where it is.
 * - `card`: this card, one copy a search found (`searchAndDrawCopies`); nothing when it has left
 *   `from`'s zones since.
 */
export type DrawPick = { match: CardFilter; discardSkipped?: true } | { card: InstanceId };

/**
 * Puts an enemy that is not in play (encounter deck, set aside, …) into play.
 * Where it appears, in this order: `at`; the location named by its `spawn`
 * keyword (several matches or unreadable text: `DecisionRequested` of kind
 * `chooseLocation`, enemy stays put; no such location in play: discarded);
 * the location of `investigatorId` (the investigator who drew it), whom it
 * engages whatever its prey. Elsewhere it engages per `engageEvents`. Produces
 * `CardMoved`, for an `exhausted` one `ExhaustChanged`, then `EnemyEngaged` or
 * `DecisionRequested` (prey tie). `DrawCard` resolves
 * a drawn enemy the same way.
 */
export interface SpawnEnemy {
  type: 'SpawnEnemy';
  enemyId: InstanceId;
  /** The drawing investigator; the fallback spawn location. */
  investigatorId?: InvestigatorId;
  /** Explicit spawn location (a card effect or scenario step); overrides the keyword. */
  at?: InstanceId;
  /**
   * The investigator the enemy spawns engaged with, at their location; overrides the keyword.
   * Set by the answer to the tie of a "Spawn - Engaged with prey" instruction. `at` wins when
   * both are set.
   */
  engagedWith?: InvestigatorId;
  /**
   * "It enters play exhausted" (the Harbinger of Valusia, Sent from Another Time): exhausted before
   * it could engage, so it engages nobody. Exhausting it after the spawn would come too late.
   */
  exhausted?: true;
}

/**
 * Engages an enemy in play with an active investigator at its location (an
 * unengaged enemy must be at the investigator's location; an engaged one
 * switches investigator). Asked by a card ("it engages you"), it takes the enemy from any
 * location and does nothing for a massive enemy or one engaged with the investigator already
 * (`AskedByCard`). Produces `EnemyEngaged`.
 */
export interface EngageEnemy extends ActionCommand {
  type: 'EngageEnemy';
  enemyId: InstanceId;
  investigatorId: InvestigatorId;
}

/**
 * Breaks an enemy's engagement; it stays at the location of the investigator
 * it was engaged with. Produces `EnemyDisengaged`.
 */
export interface DisengageEnemy {
  type: 'DisengageEnemy';
  enemyId: InstanceId;
}

/**
 * Answers the question every drawn treachery asks before its revelation
 * (`revelationDecision`): resolve it, which opens the card's `revealed`
 * window for `investigatorId`, its drawer, or with `cancelled` (a card such
 * as Ward of Protection) resolve none of it. Either way the card is then
 * placed as usual (discarded) and keywords such as surge still apply.
 * Rejected for a card that is not resolving (`notResolving`), unless `byHand`: the players' "done"
 * on a card they did by hand (`byHandDecision`), which they may have moved out of resolving
 * already, so it is not placed again. Produces `RevelationResolved`.
 */
export interface ResolveRevelation {
  type: 'ResolveRevelation';
  cardId: InstanceId;
  investigatorId: InvestigatorId;
  cancelled?: true;
  byHand?: true;
}

/**
 * Another investigator is "considered to have drawn that encounter card, instead" ("Let me handle
 * this!", "You handle this one!", Martyr's Vambrace): the drawn card that waits for its revelation
 * question (`revelationDecision`), a drawn enemy's page before it spawns (`drawnEnemyDecision`) or
 * its by-hand page (`byHandDecision`) asks `investigatorId` instead, and is placed and surges for
 * them (their threat area, their location, engaged with them). Accepted only while that question
 * or page is open, since the players' cards say "before resolving that card's effects". Rejected
 * for a card that waits for none (`notResolving`), a weakness drawn from a player deck
 * (`weaknessDraw`) or a card with peril (`perilDraw`), which those cards can't take, and the
 * investigator who drew it (`alreadyDrawer`).
 * Produces `DrawerChanged`.
 */
export interface ChangeDrawer {
  type: 'ChangeDrawer';
  cardId: InstanceId;
  investigatorId: InvestigatorId;
}

/**
 * "Resolve the revelation ability on the topmost [[Power]] treachery in the encounter discard
 * pile" (Toil and Trouble): opens the `revealed` window of a card nobody is drawing, for
 * `investigatorId` as if they had drawn it, wherever the card lies, or for a card the game runs no
 * rules of (`CardStats.byHand`) asks the players to do it by hand. The card is not placed
 * afterwards: it stays where it is unless its revelation moves it.
 * Rejected for a card that is resolving (`resolvingRevelation`), whose own revelation
 * `ResolveRevelation` answers. Produces `RevelationResolved`.
 */
export interface ResolveRevelationOf {
  type: 'ResolveRevelationOf';
  cardId: InstanceId;
  investigatorId: InvestigatorId;
}

/**
 * "This card gains surge": the drawn card that is resolving draws another
 * encounter card for its drawer once it has been placed, as a card with
 * printed surge does. Rejected for a card that is not resolving
 * (`notResolving`). Produces `SurgeGained`.
 */
export interface GainSurge {
  type: 'GainSurge';
  cardId: InstanceId;
}

/**
 * The set `PickAtRandom` picks from: cards (a set-aside location, a card in a pile, a location in
 * play) or investigators. One kind at a time, as no card picks among cards and investigators at once.
 */
export type RandomPickSet =
  { cards: readonly InstanceId[] } | { investigators: readonly InvestigatorId[] };

/**
 * "Choose a set-aside … location at random", "a random investigator" (Awakening, Locked Inside,
 * Dunwich's random locations): picks one of `among` with the game's seeded RNG, so the pick is
 * logged, replayed and undone like any step, and the players then do what the card says with it
 * (put it into play, deal it damage). Rejected for an empty set (`nothingToPick`) or a card or
 * investigator the game doesn't have. Produces `PickedAtRandom`.
 */
export interface PickAtRandom {
  type: 'PickAtRandom';
  among: RandomPickSet;
}

/**
 * "Choose one of them at random and place it underneath the agenda deck" (Blood on the Altar's
 * agendas): a card's effect on one of several candidates that nobody chooses (`Selector` with
 * `chooser: 'random'`). The game picks one of `options` with its seeded RNG, so the pick is logged,
 * replayed and undone like any step, then the picked option's commands follow. Rejected without
 * options (`nothingToPick`). With `count`, that many different options ("place 1 breach on 3
 * different random locations"), all of them when there are fewer, whose commands follow in the
 * order they were picked, so an incursion one breach causes resolves before the next breach.
 * Produces a `PickedAtRandom` for each pick.
 */
export interface ResolveAtRandom extends AskedByCard {
  type: 'ResolveAtRandom';
  options: readonly RandomOutcome[];
  /** How many different options it picks; one when absent. */
  count?: number;
}

/** One candidate of a `ResolveAtRandom`, and what the effect does to it once picked. */
export interface RandomOutcome {
  pick: RandomPick;
  commands: readonly Command[];
}

/**
 * A named counter on the scenario card goes up or down `by` (time, shelter, the strength of the
 * abyss: "place 1 resource on the scenario card as time"). A counter the game doesn't keep yet is
 * added at 0 first, so `by: 0` adds it. Rejected for a blank name (`blankCounterName`), a count
 * below 0 (`counterBelowZero`) and a change by 0 of a counter that is kept (`changesNothing`).
 * Produces `ScenarioCounterChanged`.
 */
export interface ChangeScenarioCounter {
  type: 'ChangeScenarioCounter';
  name: CounterName;
  by: number;
}

/**
 * Writes a story record during a campaign game (a card's "record in your campaign log", a tally
 * such as Doubt or supplies) into the game's copy of the campaign log (`GameState.campaign`), so the rest of the
 * game reads it, and notes its key (`GameState.storyRecordedInGame`) for the resolution to write
 * into the campaign log with its other changes (`proposeResolution`). Rejected in a standalone
 * game (`noCampaign`), for a record the campaign log would refuse (`invalidStoryRecord`: a blank
 * key, a count below 0, another kind than the record has) and for the value it holds already
 * (`changesNothing`). Produces `CampaignStoryRecorded`.
 */
export interface RecordCampaignStory {
  type: 'RecordCampaignStory';
  key: string;
  value: StoryValue;
  /**
   * For a `list` value: its names join those the record holds already, each once, instead of
   * replacing them ("under 'Memories Recovered,' record a battle with a horrifying devil", where
   * earlier memories stay). Written `addToStoryList(key, names)`.
   */
  adds?: true;
}

/**
 * "Record 'mysterious scepter' in your supplies" (Return to The Doom of Eztli's Throne Room):
 * `investigatorId` carries one more `supply` in the game's copy of the campaign log
 * (`GameState.campaign`), so the cards' supply checks read it from now on, and the resolution writes
 * it into the campaign log (`GameState.supplyChangesInGame`, `proposeResolution`). Nothing for an
 * investigator no log lists, as in a standalone game. Produces `SupplyRecorded`.
 */
export interface RecordSupply {
  type: 'RecordSupply';
  investigatorId: InvestigatorId;
  supply: SupplyId;
}

/**
 * "Cross medicine off from your supplies" (Return to Threads of Fate's The Hastings Estate): the
 * opposite of `RecordSupply`, one `supply` fewer for `investigatorId` in the game's copy of the
 * campaign log, which the resolution crosses off in the campaign log too. Nothing for an
 * investigator who carries none by that log, as in a standalone game. Produces `SupplyCrossedOff`.
 */
export interface CrossOffSupply {
  type: 'CrossOffSupply';
  investigatorId: InvestigatorId;
  supply: SupplyId;
}

/**
 * "The performing investigator … suffers 1 physical trauma" without being defeated (The Depths of
 * Yoth's Endless Caverns): 1 trauma of `trauma` for `investigatorId`, which the resolution writes
 * into the campaign log (`GameState.traumaSufferedInGame`, `proposeResolution`). It deals nothing
 * now: trauma is damage or horror at the start of each later scenario (Rules Reference,
 * "Trauma"). A defeat's own trauma is `DefeatInvestigator.trauma`. Nothing for an investigator no
 * log lists, as in a standalone game. Produces `TraumaSuffered`.
 */
export interface SufferTrauma {
  type: 'SufferTrauma';
  investigatorId: InvestigatorId;
  trauma: TraumaKind;
}

/**
 * The players write a note of their own words into the game log, between the moves: what
 * happened at the table that the app doesn't track ("Leo found the relic"). It changes nothing on
 * the board and is undone like any step, and goes into no campaign log (that is
 * `RecordCampaignStory`): the stored event keeps it with its time, so an exported game carries a
 * problem the players noted. Rejected for text that is empty once trimmed (`blankNote`). Produces
 * `NoteWritten`.
 */
export interface WriteNote {
  type: 'WriteNote';
  text: string;
}

/**
 * Takes a counter off the scenario card, one the players no longer need or named wrongly.
 * Rejected for a counter the game doesn't keep (`unknownCounter`). Produces
 * `ScenarioCounterChanged` without `to`.
 */
export interface RemoveScenarioCounter {
  type: 'RemoveScenarioCounter';
  name: CounterName;
}

/**
 * "Treat its text box as if it were blank until the end of this turn" (Roald Ellsworth): the card
 * in play keeps its name and printed values but loses its printed traits, keywords, abilities,
 * modifiers, restrictions and actions (`isBlank`) until the turn ends: a reminder marked `blank`
 * (`Reminder.blank`). Rejected for a card that is not in play (`cardNotInPlay`). Produces
 * `ReminderAdded`.
 */
export interface BlankCard {
  type: 'BlankCard';
  cardId: InstanceId;
  until: 'turn';
}

/**
 * Triggered ability number `ability` of the card `cardId` fires: the "use" option of a reaction's
 * question puts this in front of the reaction's effects, with the investigator who uses it, and a
 * forced ability with a limit (`Ability.limit`) puts it in front of its own, with the investigator
 * its window names, if any. Produces `AbilityUsed`, which counts towards the limit; the limit is
 * checked as the window opens.
 */
export interface UseAbility {
  type: 'UseAbility';
  cardId: InstanceId;
  investigatorId?: InvestigatorId;
  ability: number;
}

/**
 * Defeats an enemy in play: it goes to the victory display if the card has
 * victory, otherwise to the top of the encounter discard, and loses its
 * tokens. Produces `EnemyDefeated`.
 */
export interface DefeatEnemy {
  type: 'DefeatEnemy';
  enemyId: InstanceId;
}

/**
 * The investigator and the enemy swap places, as a card swaps them (Ethereal Slip): each moves to
 * the other's location at once, ignoring connections. The enemy leaves any engagement, the
 * investigator takes the enemies engaged with them along, and only then do ready, unengaged
 * enemies engage at either location, so the two never engage each other on the way. Produces the
 * enemy's `CardMoved`, the investigator's move (`MoveInvestigator`'s events), then `EnemyEngaged`
 * or a `chooseInvestigator` decision for the enemy at its new location. Nothing happens when they
 * already share a location; rejected where a card keeps the enemy out of the investigator's
 * location (Barricade).
 */
export interface SwapPlaces {
  type: 'SwapPlaces';
  investigatorId: InvestigatorId;
  enemyId: InstanceId;
}

/**
 * The investigator evades the enemy, as a passed evasion does: a ready enemy
 * exhausts, one engaged with them disengages (a massive enemy only
 * exhausts), and then "after [this enemy] is evaded" opens. Produces
 * `ExhaustChanged`, `EnemyDisengaged`, then `EnemyEvaded`.
 */
export interface EvadeEnemy {
  type: 'EvadeEnemy';
  enemyId: InstanceId;
  investigatorId: InvestigatorId;
  /**
   * A passed evasion test caused it, so it is a "successful" evasion. An automatic evade is
   * not (Rules Reference, "Automatic Failure/Success": no skill test is made).
   */
  successful?: true;
}

/**
 * Rules Reference, "Elusive": after a ready elusive enemy attacks or is attacked, it disengages,
 * moves to a connecting location (one without investigators if able) and exhausts. The move is
 * a `MoveEnemy` away from the investigators, so a choice between equal locations is its
 * `move:<enemy>` decision. Does nothing for an exhausted enemy or one that left the table
 * meanwhile. Produces `EnemyDisengaged`, `ExhaustChanged`, then what the move produces.
 */
export interface RetreatEnemy {
  type: 'RetreatEnemy';
  enemyId: InstanceId;
}

/**
 * Exhausts a card in play (an enemy after it attacked, a story asset to use its ability, or by a
 * card effect). Exhausting an exhausted card does nothing, as readying a
 * ready one does. Produces `ExhaustChanged`.
 */
export interface ExhaustCard {
  type: 'ExhaustCard';
  cardId: InstanceId;
  /**
   * "It does not ready during the upkeep phase this round" (`GameMeta.exhaustedThroughUpkeep`),
   * which holds for a card that was exhausted already, too.
   */
  throughUpkeep?: true;
}

/**
 * Places (`delta` above 0) or removes (below 0) barriers between two locations (In Too Deep's
 * barriers, `Board.barriers`), as a card effect or the players by hand say; moving one is a
 * removal and a placement. A barrier goes only between connected locations, so placing one
 * between two that aren't is rejected, as is a pair that isn't two locations in play, and a card
 * effect (one with a `source`) places none next to a location with `CardStats.refusesBarriers`.
 * Removing more than there are leaves none. Produces `BarriersChanged`, or nothing when the count stays.
 */
export interface ChangeBarriers {
  type: 'ChangeBarriers';
  between: readonly [InstanceId, InstanceId];
  delta: number;
}

/**
 * The investigator gets into the vehicle `vehicleId` at their location (The Innsmouth Conspiracy's
 * Vehicles rule, `CardStats.vehicle`). With `ability` it is the rule's own "[fast] ability" to
 * "enter or leave a vehicle at their location", which "each investigator may perform only once
 * each round" (`Investigator.vehicleAbilityRound`); without it a card effect or the setup puts them
 * in ("Each investigator begins play in the Fishing Vessel"). Rejected for a card that is no
 * vehicle at their location, a vehicle already holding its limit, an investigator already in it or
 * one a card forbids to enter vehicles (`vehicles: enter`, Dragged Under). A card effect takes them
 * out of another vehicle first; the ability is refused then, as it enters from the location
 * ("onto the vehicle or off of the vehicle and onto their location"). Produces `VehicleLeft`
 * (from another one), then `VehicleEntered`.
 */
export interface EnterVehicle {
  type: 'EnterVehicle';
  investigatorId: InvestigatorId;
  vehicleId: InstanceId;
  ability?: true;
}

/**
 * The investigator gets out of their vehicle onto its location; with `ability` as the Vehicles
 * rule's once-a-round [fast] ability (see `EnterVehicle`), without it as a card effect says ("If
 * you are in a vehicle, leave it", Dragged Under). Nothing for one in no vehicle, unless the
 * ability asks it, which is rejected. Produces `VehicleLeft`.
 */
export interface LeaveVehicle {
  type: 'LeaveVehicle';
  investigatorId: InvestigatorId;
  ability?: true;
}

/**
 * The players make `investigatorId`, who is in the car `vehicleId`, its driver (Horror in High
 * Gear: "One investigator in each vehicle must be designated as the driver of that vehicle"): the
 * setup's choice between two who board one car, or a correction by hand, since the rules name a
 * new driver only as the driver leaves or is eliminated, which `driverOf` follows by itself.
 * Rejected for a vehicle without drivers (`notDriven`) and an investigator not in it
 * (`notInThatVehicle`). Produces `DriverChosen`.
 */
export interface ChooseDriver {
  type: 'ChooseDriver';
  vehicleId: InstanceId;
  investigatorId: InvestigatorId;
}

/**
 * "You are captured" (A Light in the Fog: Oceiros Marsh's attack, Taken Captive, agenda 2's back):
 * the investigator is removed from their location and placed at `locationId` (Holding Cells,
 * which the scenario puts into play on the first capture), no move. Their engaged enemies stay
 * where they were, disengaged, as enemies cannot enter Holding Cells and an enemy is always at a
 * location, and engage anyone still there; they leave a vehicle they are in. Then they "cannot move, fight, or be engaged"
 * until freed (`FreeInvestigator`). Produces `EnemyDisengaged` per engaged enemy, `VehicleLeft`,
 * `InvestigatorCaptured`, then `EnemyEngaged` for those left behind; rejected for an investigator not in the game or a card that is no
 * location in play.
 */
export interface CaptureInvestigator {
  type: 'CaptureInvestigator';
  investigatorId: InvestigatorId;
  locationId: InstanceId;
}

/**
 * "Free an investigator who is captured here" (Holding Cells): the investigator is no longer
 * captured and stays where they are. Produces `InvestigatorFreed`; nothing for one who isn't
 * captured.
 */
export interface FreeInvestigator {
  type: 'FreeInvestigator';
  investigatorId: InvestigatorId;
}

/**
 * Changes the flood level of the location `locationId` (Rules Reference, "Flood Tokens"): one
 * step up or down ("increase its flood level") or to a level ("becomes fully flooded"), as a card
 * effect or the players by hand say. Produces `FloodLevelChanged`; nothing when the level stays
 * (a fully flooded location increased, an unflooded one decreased); rejected for a card that is
 * not a location in play.
 */
export interface ChangeFloodLevel {
  type: 'ChangeFloodLevel';
  locationId: InstanceId;
  change: FloodChange;
}

/**
 * "Find the 4 bottommost locations that can have their flood levels increased. Increase each of
 * their flood levels" (A Light in the Fog's agendas 3 and 4): of the locations in play on a map's
 * layout whose flood level can still rise (not fully flooded, not at `CardStats.floodsAtMost`),
 * the `count` in the lowest layout rows each go up one level, row by row from the bottom. Where a
 * row holds more of them than are left to pick, the lead investigator picks one at a time among
 * that row (Rules Reference, "Choices"); `raised` lists the locations the effect has already raised,
 * which the decision's options carry on. A location off every row (Holding Cells) is never among
 * them. Produces `FloodLevelChanged` per location, then a `DecisionRequested` for a tie; nothing
 * when no location can rise.
 */
export interface RaiseBottommostFloods {
  type: 'RaiseBottommostFloods';
  count: number;
  raised?: readonly InstanceId[];
}

/**
 * The investigator resolves each haunted ability on the location ("Haunted – …"): after failing to
 * investigate it, or as a card says ("resolve each haunted ability on your location", Shapes in the
 * Mist). Nothing for a location that prints none or an investigator no longer active.
 * Produces `HauntedResolved`, which opens the location's `haunted` window.
 */
export interface ResolveHauntedAbilities {
  type: 'ResolveHauntedAbilities';
  locationId: InstanceId;
  investigatorId: InvestigatorId;
}

/**
 * "Remember that <card> is <mark>" until the end of the scenario: the card carries `mark` wherever
 * it goes (Threads of Fate's "Ichtaca's prey"), so a later card can find it (`CardFilter.marked`).
 * Produces `CardMarked`, none when the card has the mark already.
 */
export interface MarkCard {
  type: 'MarkCard';
  cardId: InstanceId;
  mark: CardMark;
}

/**
 * Readies an exhausted card in play (upkeep step 4.3, or a card effect). A readied, unengaged
 * enemy with an investigator at its location engages, as the rules demand. Readying a ready card
 * does nothing, so "at the end of each turn: ready it" (Umôrdhoth) resolves whether or not it is
 * exhausted, and an enemy a card keeps from readying (Handcuffs, `isEnemyRestricted`) stays
 * exhausted. Produces `ExhaustChanged`, then for an enemy `EnemyEngaged` or `DecisionRequested`.
 */
export interface ReadyCard {
  type: 'ReadyCard';
  cardId: InstanceId;
}

/**
 * The destination rule of a `MoveEnemy` step (`enemyWay` in `enemy_ways.ts`):
 *
 * - a location: along a shortest path there ("each unengaged Ghoul enemy moves 1 location
 *   towards the Parlor"), staying while it is out of play;
 * - `prey`: the hunter's rule (Rules Reference, "Hunter"), towards the nearest investigator, prey
 *   breaking ties; equally near investigators whose ways part are first a `chooseInvestigator`
 *   decision (`move:<enemy>:investigator`), answered by a move toward the chosen one's location.
 *   It stays while an investigator is at its location.
 * - `awayFromInvestigators`: the elusive retreat (Rules Reference, "Elusive"), to a connecting
 *   location without investigators if there is one, else to any connecting location open to it;
 *   `RetreatEnemy` disengages and exhausts the enemy first.
 */
export type EnemyDestination = InstanceId | 'prey' | 'awayFromInvestigators';

/**
 * A card effect or a hunter's step moves an enemy in play, or the players carry such an effect
 * out by dragging the enemy on the map. With `to` alone it goes straight there ("move it to the
 * Hallway"), connected or not. With a destination rule (`toward`, `EnemyDestination`) it moves
 * one connection along its way, exhausted or not: it stays when it is there already or has no
 * way, and equally short first steps become a `chooseLocation` decision for the lead
 * investigator (`move:<enemy>`), answered by the same move with `to` naming the chosen step.
 *
 * An engaged enemy moves only with its investigator, so a plain effect is refused for it
 * (`enemyEngaged`); a forced instruction (`forced`, "each Cultist enemy moves once toward
 * Underground Cistern") is followed whatever the engagement, so the enemy disengages and moves
 * from its investigator's location. At its destination a ready enemy then engages as when it
 * spawns there (`engageEvents`); an enemy already at `to` stays as it is. An enemy entering an
 * unrevealed location does not reveal it. Produces `CardMoved`, then `EnemyEngaged` or
 * `DecisionRequested`, or only the step's `DecisionRequested`.
 */
export type MoveEnemy = {
  type: 'MoveEnemy';
  enemyId: InstanceId;
  /** A forced instruction, followed even for an engaged enemy. Default false. */
  forced?: boolean;
  /**
   * "If it engages an investigator, it makes an immediate attack" (Aerial Pursuit): the
   * `EnemyAttacks` decision follows the engagement, or each option of the players' choice of whom
   * it engages attacks the one it names. With an investigator, only an engagement with them: "Each
   * [[Criminal]] enemy that engages you as a result of this effect makes an immediate attack"
   * (Hunted Down), so an enemy that engages someone else on its way attacks nobody.
   */
  attacksIfItEngages?: true | InvestigatorId;
} & (
  | { to: InstanceId; toward?: never }
  | {
      /** Where it heads, one connection at a time. */
      toward: EnemyDestination;
      /** The first step the players chose between equally short ones; it must be one of them. */
      to?: InstanceId;
    }
);

/**
 * Moves the ready, unengaged hunter enemies one step towards the nearest
 * investigator (enemy phase; the phase assistant of M1.10 issues it), each with
 * a `MoveEnemy` toward its prey. Hunters with an investigator at their location,
 * without a route or with a pending decision stay. When two or more hunters
 * would move and their order can change the outcome, the lead investigator
 * chooses the order (`hunterOrder` decision, see `handleMoveHunters`) and
 * nothing moves yet; otherwise they move in card order. Produces
 * `CardMoved` per moving hunter, then `EnemyEngaged` or `DecisionRequested`,
 * or only the `hunterOrder` `DecisionRequested`.
 */
export interface MoveHunters {
  type: 'MoveHunters';
  /**
   * Only these hunters are considered (default: every hunter in play). The
   * answer to the `hunterOrder` decision passes the hunters that have not
   * moved yet, so a hunter that already moved is not moved again.
   */
  hunters?: InstanceId[];
}

/**
 * Raises a decision, for rule modules and card effects ("choose one: …", `leadDecides`).
 * The id must not be pending (unless `unlessOpen`), there must be at least one option and option
 * ids must be unique. Produces `DecisionRequested`.
 */
export interface RequestDecision {
  type: 'RequestDecision';
  decision: Decision;
  /** While this very question is open already, it covers this ask too and nothing happens (`askedOnce`). */
  unlessOpen?: true;
  /**
   * Every option stays, also one that would change nothing: the group names its lookout before the
   * card says what becomes of them (`onChosen` with an investigator).
   */
  offersAll?: true;
}

/**
 * A card asks an investigator for a skill test ("Test [willpower] (3). If you
 * succeed, …"): a `skillTestResult` decision about the card (`test:<card>`),
 * answered by that investigator, whose options run `onPass` or `onFail`.
 * What a card ability writes as `skillTest(…)`. The id allows one test per
 * card at a time, which is all a card asks for. Produces `DecisionRequested`.
 */
export interface TestSkill {
  type: 'TestSkill';
  investigatorId: InvestigatorId;
  /** The card that asks for the test, which the decision is about. */
  cardId: InstanceId;
  test: SkillTest;
  /**
   * Card data only: what the table adds to `test.difficulty` ("increase this skill test's
   * difficulty by 1 for each damage on you", "+2 difficulty if there is an enemy at your
   * location"). `resolveEffect` reads the table as the ability resolves, folds the changes into
   * `test.difficulty` and drops them, so a command never carries them.
   */
  difficultyChanges?: readonly DifficultyChange[];
  /** What a pass does; a `ForEachPoint` or `ByMargin` among them depends on how much it passed by. */
  onPass: readonly Command[];
  /** What a fail does; a `ForEachPoint` or `ByMargin` among them depends on how much it failed by. */
  onFail: readonly Command[];
}

/**
 * "For each point you fail by, take 1 damage" (Grasping Hands), "you must either …" for each
 * point (Umôrdhoth's Wrath): an entry of a skill test outcome (`TestSkill.onPass`, `onFail`) whose
 * `commands` run once per point of the answer's margin (`ResolveDecision.margin`). An amount
 * (damage, horror, clues, doom) becomes one effect of that many, as "for each" asks; anything else,
 * such as a choice, repeats. `answerCommands` expands it, so it only means something there: on its
 * own it is rejected (`marginOutsideTest`).
 */
export interface ForEachPoint {
  type: 'ForEachPoint';
  commands: readonly Command[];
}

/**
 * "Take 1 damage. If you fail by 2 or more, take 2 damage instead" (Blood and Rust): an entry of a
 * skill test outcome that runs the commands of the tier with the highest `atLeast` the answer's
 * margin reaches, and nothing when it reaches none (no `atLeast: 0` tier). Expanded by
 * `answerCommands` like `ForEachPoint`, and rejected on its own (`marginOutsideTest`).
 */
export interface ByMargin {
  type: 'ByMargin';
  tiers: readonly MarginTier[];
}

/** One tier of `ByMargin`: what the outcome does once its margin is `atLeast` or more. */
export interface MarginTier {
  atLeast: number;
  commands: readonly Command[];
}

/**
 * One effect of a card ability, resolved when its turn comes (`resolveEffect`)
 * against the state then: a card test's outcome, run after the answer. So an
 * effect on a drawer whom the outcome's own damage defeated names nobody and
 * is dropped, rather than rejecting the answer (Rules Reference: resolve as
 * much as possible). Produced by the engine (`abilities/resolve.ts`), never by the
 * players; it becomes an `ability` step instead of reaching a handler.
 */
export interface ResolveEffect {
  type: 'ResolveEffect';
  effect: AbilityEffect;
  opened: OpenedWindow;
  /**
   * Set when the effect picks a card or investigator as it resolves (`PickedRef`: "a [[Cultist]]
   * enemy with no doom on it"), so "for each point you fail by" repeats it, each point picking
   * anew, instead of scaling one pick's amount (`timesMargin`).
   */
  picks?: true;
}

/**
 * The players' answer to a pending decision. Produces `DecisionResolved`
 * (which removes the decision), followed by the events of the chosen option's
 * commands, each handled like a forced effect's command (validated, with
 * their own forced effects, in the same undo group). If one of them is
 * rejected the whole answer is rejected and the decision stays pending.
 */
export interface ResolveDecision {
  type: 'ResolveDecision';
  decisionId: DecisionId;
  optionId: OptionId;
  /**
   * The counts the players confirmed for an option's `amounts` (clues discovered, an attack's
   * damage and horror), filled into the option's commands where they name it (`AnsweredAmount`).
   * Counts left out keep their default. Rejected for a count the option has no range for, or
   * outside its range; the type allows no other name.
   */
  amounts?: Readonly<Partial<Record<NamedAmount, number>>>;
  /**
   * Only for a `skillTestResult` decision: how much the test succeeded or
   * failed by, a whole number of 0 or more (the suggestion's `margin`, or
   * what the players worked out). A per-point fail deals that much
   * (`ForEachPoint`), it picks the tier of a `ByMargin`, and
   * `SkillTestResolved.margin` records it.
   */
  margin?: number;
  /**
   * Only for a `skillTestResult` decision: the chaos tokens the players revealed, when the app
   * drew them. The bless and curse tokens among them go back to their pool after the test
   * (`ChaosBagChanged`) instead of into the bag, and the symbol tokens among them resolve their
   * reference card effects (`tokenEffectCommands`) unless `resolved` lists them otherwise; an
   * answer without them resolves none. Ignored for any other decision.
   */
  revealed?: readonly ChaosToken[];
  /**
   * The same tokens as they resolve (`resolvedTokens`), when one is treated as another (an elder
   * sign treated as a skull): the reference card effects and the "after you reveal" abilities
   * (`SkillTestResolved.revealed`) follow these, while the bless and curse tokens go back to their
   * pool by what `revealed` says they are (no card treats one as another). Absent when each
   * resolves as itself.
   */
  resolved?: readonly ChaosToken[];
  /**
   * Only for a `skillTestResult` decision: the skill the players tested when a card has them use
   * another one than the decision names (Shrivelling's [willpower] instead of [combat]), so the
   * test counts as one of that skill (`SkillTestResolved.skillTest`, "after you fail a [willpower]
   * test"; Rules Reference, ST.1). Absent when they tested the decision's own. Ignored for any
   * other decision.
   */
  skill?: SkillName;
  /**
   * The players' split of an option's group clue spend (`DecisionOption.splitsClues`): who pays
   * how many, filled into its `SpendCluesAsGroup` commands, which reject a split that doesn't pay
   * exactly their clues. Rejected for an option that spends no clues as a group
   * (`clueSplitNotAsked`).
   */
  spend?: readonly ClueSpend[];
  /**
   * The damage and horror the players assigned to the investigator's assets, for an option that
   * deals wounds the rules let them assign (`DecisionOption.assignsWounds`: an attack, a card's
   * damage and horror), filled into its `DealEnemyAttack` or `TakeDamageAndHorror`. Together with
   * what stays on the investigator they come to at most the option's damage and horror (the rest
   * is prevented). Rejected for any other option (`woundsNotAssigned`).
   */
  assets?: readonly AssetWounds[];
  /**
   * The investigator giving the answer, when the app knows who it is (one
   * device per player). The answer is then rejected unless they may give it
   * (`Decision.decider`). Omitted when the table shares one device, which is
   * why it is optional: the group then answers for whoever decides.
   */
  answeredBy?: InvestigatorId;
}

/**
 * Checks the doom threshold: if the doom in play has reached the current
 * agenda's threshold, the players are asked to confirm advancing it
 * (`DecisionRequested` of kind `confirm`, "no" overrides the count at the
 * table and is asked again at the next check). The mythos phase runs it
 * after placing its doom; card effects that say "check the doom threshold"
 * return it. Doom placed at other times never advances the agenda by itself
 * (Rules Reference, "Agenda Deck"). Produces nothing below the threshold.
 */
export interface CheckDoomThreshold {
  type: 'CheckDoomThreshold';
}

/**
 * "Until the end of the phase, the agenda cannot advance by reaching its doom threshold"
 * (Mystifying Song): the threshold check asks nothing until the phase ends
 * (`GameMeta.agendaAdvanceHeld`); an effect that advances the agenda itself still does. The
 * players answer the threshold question with it. Produces `AgendaAdvanceHeld`.
 */
export interface HoldAgendaAdvance {
  type: 'HoldAgendaAdvance';
  until: 'phase';
}

/**
 * Puts a reminder of a lasting effect on a card in play, an investigator or the table, for the
 * players to apply ("until the end of the round", "this location gains …"): a line of
 * `cause`'s text or typed words, kept in view until it `ends` (`Reminder`), and with a `trigger`
 * asked about each time it comes (`reminderDueDecision`). Produces
 * `ReminderAdded`; nothing when a card effect's reminder (`textIsKey`) is already on that holder.
 * A fact the table now remembers may have ready enemies engage (`engagementsOnceFactsChange`).
 */
export interface AddReminder {
  type: 'AddReminder';
  on: ReminderHolder;
  cause?: InstanceId;
  text: string;
  /**
   * `text` is an i18n key, as a card effect adds it (`Reminder.textIsKey`). Such a reminder is only
   * kept in view: the question a `trigger` asks shows `text` as it is.
   */
  textIsKey?: true;
  ends: ReminderEnd;
  /** When it comes back to the players (`Reminder.trigger`); absent to only keep it in view. */
  trigger?: ReminderTrigger;
}

/**
 * Takes a reminder away before it ends on its own. Produces `ReminderRemoved`; a remembered fact
 * taken away may have ready enemies engage (`engagementsOnceFactsChange`).
 */
export interface RemoveReminder {
  type: 'RemoveReminder';
  reminderId: ReminderId;
}

/**
 * The phase assistant's "Next": runs the outstanding steps of the current
 * phase (`GameMeta.steps`, numbered as in the Rules Reference, `PhaseStepId`),
 * or, when none are left, moves on to the next phase (setup → investigation
 * of round 1, skipping its mythos phase; investigation → enemy → upkeep →
 * mythos of the next round) and runs its steps. Steps run until one leaves a
 * decision pending (step 3.3 asks about each enemy attack,
 * `attackDecision`); the next `NextPhase` after the answers resumes
 * there. Rejected while a decision is pending, and in the investigation phase
 * while a turn is in progress or an active investigator has not taken their
 * turn (the group ends every turn first, even one without actions). Produces
 * `PhaseChanged`, then per step `PhaseStepsChanged` and the events of the
 * step (`MoveTokens`, `CheckDoomThreshold`, `DrawCard`, `MoveHunters`,
 * `ActionsReset`, `ReadyCard`, `AdjustInvestigator`, `RoundEnded`).
 */
export interface NextPhase {
  type: 'NextPhase';
}

/**
 * Rules Reference 2.2: the group picks the investigator whose turn begins,
 * any active investigator who has not taken a turn this round, in any order.
 * Only in the investigation phase and while no other turn is in progress.
 * The turn tells the UI whose turn it is; the engine does not restrict other
 * commands to the investigator whose turn is in progress, since without
 * player cards it cannot tell an action from a card effect. Produces
 * `TurnStarted`.
 */
export interface StartTurn {
  type: 'StartTurn';
  investigatorId: InvestigatorId;
}

/**
 * Rules Reference 2.2.2: the investigator whose turn is in progress ends it,
 * whether or not they used all their actions; sets the per-round "turn
 * taken" flag (`GameMeta.turnsTaken`). Asked by a card (`source`, "end your turn") outside
 * that investigator's turn, it does nothing. Produces `TurnEnded`.
 */
export interface EndTurn {
  type: 'EndTurn';
  investigatorId: InvestigatorId;
}

/**
 * Rules Reference, "Resign": an investigator resigns as an action in their
 * own turn, so only in the investigation phase while their turn is in
 * progress, and only through a card that offers it: this is the effect of
 * `resignAction()`, taken with `UseCardAction`. They leave the scenario with status `resigned`, their turn ends
 * and the same clean-up as for a defeat follows: their clues stay on their
 * location, enemies engaged with them stay there unengaged, treacheries in
 * their threat area are discarded, and a new lead investigator is chosen if
 * they were the lead. The last investigator to resign ends the scenario
 * without a resolution. Produces `InvestigatorResigned` and the clean-up
 * events, then possibly `LeadInvestigatorChanged`, `DecisionRequested` or
 * `ScenarioEnded`.
 */
export interface Resign {
  type: 'Resign';
  investigatorId: InvestigatorId;
  /**
   * A card effect makes them resign now, whatever the phase or turn ("Each investigator
   * immediately resigns", Emergent Evils' reverse side), rather than as their action.
   */
  immediately?: true;
}

/**
 * The investigator takes the action ability number `action` (index into `CardStats.actions`) of
 * the card `cardId` where the card offers it (`offersActionsTo`). The printed ability decides
 * whether it is taken as an action, so unlike an `ActionCommand` it carries no `asAction`: an
 * action ability is taken in the investigator's own turn and provokes attacks of opportunity
 * unless it is a Resign or Parley; a free one (`CardAction.free`) is taken at any time and never
 * provokes. Produces no events of its own: the action's effects follow (`cardActionSteps`).
 */
export interface UseCardAction {
  type: 'UseCardAction';
  investigatorId: InvestigatorId;
  cardId: InstanceId;
  action: number;
  /**
   * Who pays an action's group clue cost, and how many (`ActionCost` `groupClues`); omitted, the
   * investigator taking it pays what they can and the others the rest, in seat order. Rejected
   * for an action without a group cost (`noGroupCost`).
   */
  spend?: ClueSpend[];
}

/**
 * Makes an active investigator the lead investigator. Raised by the decision
 * that asks the group for a new lead after the lead was defeated or resigned;
 * also usable on its own, as the lead investigator may change by card effect
 * or by the group's choice. Produces `LeadInvestigatorChanged`.
 */
export interface SetLeadInvestigator {
  type: 'SetLeadInvestigator';
  investigatorId: InvestigatorId;
}

/**
 * Changes an active investigator's remaining actions
 * (`Investigator.actionsRemaining`) by `delta`, a non-zero integer; they may
 * not drop below zero. A correction or a card's grant, never the payment of an action, which is
 * `SpendActions`: the players pass one to correct the count, and an encounter card or player card
 * that takes or grants an action passes its delta, in any phase. Upkeep step 4.2 resets the count to 3; an
 * investigator whose cards grant an additional action each turn gets it by
 * the players passing +1 after that reset. `allRemaining` takes all that remain ("lose all
 * remaining actions"); asked by a card (`source`), any loss takes no more than remain. Produces
 * `ActionsAdjusted`, with the actual change.
 */
export interface AdjustActions {
  type: 'AdjustActions';
  investigatorId: InvestigatorId;
  delta: number | 'allRemaining';
}

/**
 * What a spent action paid for (`SpendActions.for`): a basic action by the word that names it, or
 * the action ability number `action` printed on the card `cardId` (`UseCardAction`).
 */
export type ActionPaidFor =
  | { kind: 'basic'; action: BasicAction }
  | { kind: 'card'; cardId: InstanceId; action: number }
  /** The [action] ability to give keys (Rules Reference, "Keys"), which no card prints. */
  | { kind: 'giveKeys' };

/**
 * The investigator spends `amount` actions to take the action `for` names (Rules Reference,
 * "Action"): what `handle` plays before a command taken as an action resolves (`actionPayment`),
 * and before the attacks of opportunity it provokes. Its own command rather than an
 * `AdjustActions`, so the log tells an action taken apart from a correction or a card's grant,
 * and a card that reacts to spending an action can read what it paid for. `amount` is what the
 * action costs now (`actionCost`); 0 for a basic action a card lets them take for free, which is
 * performed all the same. A basic action is recorded for the round (`GameMeta.actionsTaken`), so a
 * card that raises the first such action each round (Frozen in Fear) raises only that one.
 * Produces `ActionsSpent`.
 */
export interface SpendActions {
  type: 'SpendActions';
  investigatorId: InvestigatorId;
  amount: number;
  for: ActionPaidFor;
}

/**
 * The enemy begins its attack on the investigator: its "when it attacks you" abilities resolve now,
 * before the attack's damage and horror (`attacks` window). The attack question puts it ahead of
 * `DealEnemyAttack` for an enemy with such an ability (`attackDecision`); a cancelled attack has
 * none. Nothing for an enemy not on the table or an investigator no longer active.
 * Produces `EnemyAttackBegan`.
 */
export interface BeginEnemyAttack {
  type: 'BeginEnemyAttack';
  enemyId: InstanceId;
  investigatorId: InvestigatorId;
}

/**
 * The players resolved one enemy attack, as the answer of its `attackDecision`: an attack of enemy
 * step 3.3 (`kind: 'enemyPhase'`), an attack of opportunity, a retaliate or alert attack, or a card
 * that says the enemy attacks. Deals `damage` and `horror` at once with one defeat check (horror is
 * skipped for an investigator the damage defeated). They default to the enemy's printed values (a
 * due attack's, in the enemy phase); the players pass less when assets soak part of it.
 * `cancelled` (a card cancelled it) deals nothing and fires no "after it attacks" abilities.
 *
 * Only an enemy phase attack exhausts the enemy, after its last due attack (a massive enemy
 * attacks everyone at its location first), cancelled or not; it also leaves step 3.3's list. An
 * attack the step listed that is no longer due (its enemy left or disengaged) only leaves the
 * list, without exhausting anyone; one that was never listed is rejected (`attackNotDue`). Any
 * other kind leaves the enemy as it is (Rules Reference, "Attack of Opportunity") and does nothing
 * once its enemy has left the table or its investigator is no longer active, so a second attack of
 * opportunity on an investigator the first one defeated can still be answered.
 * Produces `PhaseStepsChanged` (enemy phase), `EnemyAttacked`, `TokensChanged`, as usual
 * `InvestigatorDefeated`, and `ExhaustChanged` (enemy phase).
 */
export interface DealEnemyAttack {
  type: 'DealEnemyAttack';
  kind: AttackKind;
  enemyId: InstanceId;
  investigatorId: InvestigatorId;
  damage?: number;
  horror?: number;
  cancelled?: true;
  /** The part of the attack the players assigned to the investigator's assets (`TakeDamageAndHorror.assets`). */
  assets?: readonly AssetWounds[];
}

/**
 * A card says the enemy attacks the investigator ("it attacks you", "it attacks each investigator
 * at its location"). Asks the investigator an `attackDecision` (`cardAttack:<enemy>:<investigator>`)
 * whose `attack` option deals the printed damage and horror, which the players may lower for what
 * their assets soak (`DealEnemyAttack`), and whose `skip` is a card that cancels the attack. The
 * enemy attacks ready or exhausted and stays as it is. Nothing for an enemy not on the table or an
 * investigator no longer active. Produces `DecisionRequested`.
 */
export interface EnemyAttacks {
  type: 'EnemyAttacks';
  enemyId: InstanceId;
  investigatorId: InvestigatorId;
  /**
   * The keyword that makes the attack (retaliate, alert; `keywordAbilities`): asked as
   * `<keyword>:<enemy>`, and only by a ready enemy, which both keywords require. Without it, a
   * card makes the attack (`cardAttack`).
   */
  kind?: KeywordAttackKind;
}

/**
 * The result of a failed fight (Rules Reference, "Engaged with other investigators"): the attack's
 * `damage` goes to the other investigator the enemy is engaged with, if any, as the enemy is
 * engaged when the answer arrives (the players may have moved it since the test began). Produces
 * the `TakeDamageAndHorror` events, or none.
 */
export interface FailedAttack {
  type: 'FailedAttack';
  investigatorId: InvestigatorId;
  enemyId: InstanceId;
  damage: number;
}

/**
 * A skill test ends (ST.8): the last command of each of its outcomes, after the test's results,
 * so that "after applying all results" abilities see them. `action` names the basic action the
 * test belongs to, absent for a card's test. Produces `SkillTestEnded`.
 */
export interface EndSkillTest {
  type: 'EndSkillTest';
  investigatorId: InvestigatorId;
  subject: InstanceId;
  action?: TestedAction;
  outcome: SkillTestOutcome;
}

/**
 * Investigate action: the investigator investigates their location, or `locationId` when a card
 * investigates another one (In the Know). The
 * players resolve the intellect test against its shroud at the table; the
 * engine raises a `skillTestResult` decision whose pass discovers clues: 1
 * by default, or the count the players confirm in `ResolveDecision.amounts.amount`
 * (cards that discover more, up to the clues on the location). A location
 * without clues when the answer arrives makes the pass discover nothing.
 * Skipping the test and using `DiscoverClues` directly is equally valid. A location's own
 * "Investigate. If you succeed, instead of discovering clues, …" (Where Doom Awaits' Base of the
 * Hill) passes with `instead`.
 * Produces `DecisionRequested`.
 */
export interface Investigate extends ActionCommand {
  type: 'Investigate';
  investigatorId: InvestigatorId;
  /**
   * A revealed location in play to investigate instead of their own, as if they were there (In
   * the Know); its shroud, its "cannot investigate" and its clues count. It names
   * its target, as an investigation has none besides the investigator's location, while `Fight`
   * and `Evade` already name their enemy and only lift a check (`atAnyLocation`).
   */
  locationId?: InstanceId;
  /**
   * What a pass does instead of discovering clues ("If you succeed, instead of discovering clues,
   * put a random set-aside Diverging Path into play"); the pass asks for no count then. Card data
   * writes it (`investigateInstead`), each command resolving after the answer (`ResolveEffect`).
   */
  instead?: readonly Command[];
  /**
   * Whether the investigator uses a reaction that changes the shroud for this investigation
   * (`Modifier`'s `optional`: Waterfall's rope). Absent, the command asks them first when there is
   * one to use; the answer is this command again with the choice made.
   */
  usesOptional?: boolean;
  /** The cost of the investigated location for it is paid or waived (`CardStats.costWhileHere`). */
  costSettled?: true;
}

/**
 * Fight action: the investigator attacks an enemy at their location, or with `atAnyLocation`
 * one elsewhere (Marksmanship), as a card allows (combat test against its fight value). A pass deals `damage` via
 * `MoveTokens` from the pool, or the damage the players confirm in
 * `ResolveDecision.amounts.amount` (effects that add damage on a good result).
 * Produces `DecisionRequested`.
 */
export interface Fight extends ActionCommand {
  type: 'Fight';
  investigatorId: InvestigatorId;
  enemyId: InstanceId;
  /** Damage of the attack, the pass option's default; 1 (the basic attack) unless a weapon deals more. */
  damage?: number;
  /** The enemy may be at another location, as a card allows (Marksmanship). Aloof still applies. */
  atAnyLocation?: true;
  /** The attack ignores aloof, as Marksmanship and Telescopic Sight say. */
  ignoreAloof?: true;
}

/**
 * Evade action: the investigator evades an enemy engaged with them, or with `atAnyLocation` any
 * enemy on the table, as a card allows (agility test against its evade value). A pass exhausts the enemy (if ready) and
 * disengages it (a massive enemy is not in the `engaged` zone and stays).
 * Produces `DecisionRequested`.
 */
export interface Evade extends ActionCommand {
  type: 'Evade';
  investigatorId: InvestigatorId;
  enemyId: InstanceId;
  /** The enemy need not be engaged with them: any enemy on the table, as a card allows. */
  atAnyLocation?: true;
}

/** String literal of every command type. */
export type CommandType = Command['type'];
