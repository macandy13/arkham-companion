import type { Key } from './keys';
import type { FloodLevel } from './flood';
import { assertNever, drawWithoutReplacement, duplicates, unique } from '@arkham/util';
import {
  countRecord,
  findCurrentScenarioId,
  findInvestigator,
  listRecord,
  logConditionAnswer,
  type LogFacts,
  type CampaignLog,
  type LogCondition,
  type StoryCondition,
  type StoryValue,
} from './campaign/campaign_log';
import {
  cardStats,
  resolveAmount,
  resolveValue,
  type CardStats,
  type CardType,
  type EngineContext,
  type ScenarioContext,
  type TokenAmount,
} from './cards';
import {
  DECK_NUMBERS,
  type StageDeck,
  type StartScenario,
  type StartingCard,
  type StartingInvestigator,
} from './commands';
import {
  instanceId,
  type CardCode,
  type EncounterSetCode,
  type InstanceId,
  type InvestigatorCode,
  type InvestigatorId,
  type MapId,
  type ScenarioId,
  type CounterName,
} from './ids';
import { encounterPilesOfCode } from './encounter_decks';
import { investigatorCard, type InvestigatorCard } from './investigator_cards';
import {
  layoutOf,
  sameCell,
  type Edge,
  type GridCell,
  type MapPlacement,
  type MapSpec,
} from './map';
import { CommandRejected } from './rejection';
import { nextInt, seedRng } from './rng';
import type { ScenarioDefinition } from './scenario';
import { spawnZone } from './spawn';
import type { ChaosToken, Difficulty, ScenarioCounter, TokenKind } from './state';
import {
  nextToDeck,
  pursuit,
  sameZone,
  scenarioDeck,
  setAside,
  victoryDisplay,
  type ScenarioDeck,
  type Zone,
} from './zone';
import { withTokenDelta } from './tokens';

/**
 * A location an `AddMapStep` puts into play, unrevealed unless `faceUp`, drawn in its `at` cell
 * of the book layout when the scenario guide gives one.
 */
export interface MapLocation {
  code: CardCode;
  /**
   * Other versions of the location ("choose one of the two Downtown locations at random"): setup
   * puts one of `code` and `versions` into play, picked with the setup's seed, and leaves the
   * rest out of the game. Connections and later steps still name the location by `code`.
   */
  versions?: readonly CardCode[];
  faceUp?: boolean;
  at?: GridCell;
}

/**
 * A connection an `AddMapStep` declares by card code, for one no card prints (the cards' own come
 * from their symbols, `printedConnections`). One-way connections only allow movement from `from`
 * to `to`. Each end is one of the step's own locations or, failing that, any card an earlier step
 * placed, such as one set aside or in a scenario deck that joins the map later: "Museum Halls is
 * connected to each copy of Exhibit Hall", the Exhibit Halls waiting in a scenario deck (The
 * Miskatonic Museum). The edge counts once both ends are in play.
 */
export interface MapConnection {
  from: CardCode;
  to: CardCode;
  oneWay?: boolean;
}

/**
 * Adds a map to the board with its locations and their connections, so a map
 * is always declared as one unit (it becomes one `GameMap`).
 */
export interface AddMapStep {
  kind: 'addMap';
  mapId: MapId;
  name: string;
  /** Default true. */
  visible?: boolean;
  locations: readonly MapLocation[];
  /** Locations picked at random from a larger group, put into play beside `locations`. */
  atRandom?: RandomMapLocations;
  connections?: readonly MapConnection[];
  /**
   * Cells that take the top cards of a scenario deck an earlier step built, one each from the top
   * and unrevealed ("Take … the top card of the Cosmos … Then, put them into play", Before the
   * Black Throne). Each comes from a shuffled deck, so which card lands where is random.
   */
  fromDeck?: TopOfDeckLocations;
  /**
   * Cells holding empty space from the start (`GameMap.emptySpace`): the facedown player cards the
   * Cosmos's setup lays in its grid. The table takes them from the lead investigator's deck; the
   * app only marks the cells.
   */
  emptySpace?: readonly GridCell[];
}

/** The scenario deck an `AddMapStep` draws locations from, and the cells they go to in order. */
export interface TopOfDeckLocations {
  deck: ScenarioDeck;
  cells: readonly GridCell[];
}

/**
 * Locations an `AddMapStep` puts into play at random ("shuffle the 6 copies of Arkham Woods,
 * choose 4 of them at random and put them into play"): one of `codes` in each of `cells`,
 * picked with the setup's seed and unrevealed; the others leave the game, or stay set aside with
 * `rest`. The step's connections may name every one of `codes`; those to a location not picked
 * are dropped, so a scenario declares the printed connections once for whichever
 * locations come up. There are at least as many `codes` as `cells`.
 */
export interface RandomMapLocations {
  codes: readonly CardCode[];
  cells: readonly GridCell[];
  /**
   * `setAside` keeps the locations not picked set aside rather than out of the game, for a card
   * that puts them into play later ("choose 2 at random to put into play. Set the rest aside, out
   * of play", Union and Disillusion).
   */
  rest?: 'setAside';
}

/**
 * Puts one copy of each code into the victory display. With `listedIn`, a code goes in once for
 * each entry of that campaign log list naming its card, and not at all if none does: "Search the
 * collection for each card listed in parentheses next to 'the jungle watches' in your Campaign
 * Log. Add those cards to the victory display." (Heart of the Elders, Part 2). The log keeps card
 * names, so the step names the codes it may take, and a standalone game (no log) takes none.
 * The next-scenario preview names its cards only when a story `when` step holds it, as it shows
 * only what the log's reads change.
 */
export interface VictoryDisplayStep {
  kind: 'victoryDisplay';
  codes: readonly CardCode[];
  listedIn?: string;
}

/**
 * Puts one copy of each code into the set-aside zone, or with `inPursuit` into the pursuit area,
 * out of play just the same: "If the game begins at agenda 6, put Yig in the pursuit area" (The
 * Depths of Yoth).
 */
export interface SetAsideStep {
  kind: 'setAside';
  codes: readonly CardCode[];
  inPursuit?: true;
}

/**
 * Shuffles the remainder of the given encounter sets into the encounter deck:
 * every enemy and treachery copy that no other step uses, minus all copies of
 * the `exclude` codes.
 */
export interface BuildEncounterDeckStep {
  kind: 'buildEncounterDeck';
  sets: readonly EncounterSetCode[];
  exclude?: readonly CardCode[];
}

/** Puts one copy of each code into a scenario deck of its own, in the order given. */
export interface ScenarioDeckStep {
  kind: 'scenarioDeck';
  deck: ScenarioDeck;
  codes: readonly CardCode[];
  /**
   * Takes only the codes no earlier step placed, so the deck gets what a random pick (a map
   * location's `versions`) left over ("Draw one of those locations at random … and put it into
   * play", then "4 of the remaining single-sided locations", The Depths of Yoth). Every code when
   * absent.
   */
  skipPlaced?: true;
}

/**
 * Shuffles the cards earlier steps put into `zone` ("shuffle them to form the Cultist deck"),
 * with the setup's seed on a stream of its own, so the game's RNG and every later random result
 * stay the same. The encounter deck needs none: `StartScenario` shuffles it.
 */
export interface ShuffleStep {
  kind: 'shuffle';
  zone: Zone;
  /**
   * How many cards stay in `zone` after the shuffle, from the top; the rest leave the game unseen
   * ("Shuffle the Cultist deck and remove 3 random cards from it, without looking at them").
   */
  keep?: number;
  /**
   * Where the cards below `keep` go: out of the game when absent, or set aside, out of play, for
   * a card to bring back later ("Create the exploration deck … taking the set-aside Steps of
   * Yoth and 4 of the remaining single-sided locations": the others stay set aside).
   */
  rest?: 'setAside';
  /**
   * Shuffles only the bottom `bottom` cards of `zone`, leaving those above them in place ("shuffle
   * the Witch House Ruins and three other random Unknown Places together to form the bottom four
   * cards"). The whole zone when absent.
   */
  bottom?: number;
}

/**
 * Puts `with` in place of the agenda or act `code` of the scenario's decks ("Construct the agenda
 * deck using one of the two copies of Agenda 1a at random"), inside a `OneAtRandomStep` that picks
 * the version. The replaced card stays out of the game.
 */
export interface ReplaceDeckCardStep {
  kind: 'replaceDeckCard';
  code: CardCode;
  with: CardCode;
}

/**
 * Attaches one copy of `code` to the card `to` already placed ("After setting the Umôrdhoth enemy
 * aside, flip this card over and attach it to Umôrdhoth", Return to the Devourer Below). It is in
 * play while its host is, so a card attached to a set-aside one comes into play with it.
 */
export interface AttachStep {
  kind: 'attach';
  code: CardCode;
  to: CardCode;
}

/**
 * Deals one copy of each code face down beneath the locations with codes `beneath`, one card each
 * in a random order ("shuffle each remaining card along with the Servant of Flame and deal 1 card
 * facedown beneath Northside, Downtown, …"), with the setup's seed on the `ShuffleStep`s' stream.
 * There are as many cards as locations; the players may not look at the cards (`beneath` zone).
 */
export interface DealBeneathStep {
  kind: 'dealBeneath';
  codes: readonly CardCode[];
  /**
   * Deals that many cards of the encounter deck an earlier step built along with `codes` ("along
   * with the top 3 cards of the encounter deck", Blood on the Altar). The deck is shuffled when the
   * game starts, so its top cards are any of its cards: setup picks them at random.
   */
  fromEncounterDeck?: number;
  /**
   * The locations by code, or each location in play but those named, for a setup that put its
   * locations into play at random ("underneath each location in play except Village Commons").
   */
  beneath: readonly CardCode[] | { readonly eachLocationExcept: readonly CardCode[] };
}

/** Shuffles one copy of each code into the encounter deck, whatever its encounter set. */
export interface ShuffleIntoEncounterDeckStep {
  kind: 'shuffleIntoEncounterDeck';
  codes: readonly CardCode[];
}

/**
 * Places tokens on the one instance of the card with code `target`. With `onlyOnTheMap`, only
 * while that card is a location in play, for a forced "after it enters play" ability of a location
 * setup may or may not have picked: setup fires no forced effects, so it places what the ability
 * would (Caverns of Yoth as The Depths of Yoth's random starting location; the Acolyte FAQ has a
 * forced "enters play" ability trigger during setup).
 */
export interface PlaceTokensStep {
  kind: 'placeTokens';
  target: CardCode;
  token: TokenKind;
  amount: TokenAmount | LoggedCount;
  onlyOnTheMap?: true;
}

/**
 * Puts a flood token on each location in play with one of `codes` (Rules Reference, "Flood
 * Tokens"; In Too Deep: "Increase the flood level of each of the following locations: The House on
 * Water Street, Innsmouth Harbour, and Desolate Coastline", from unflooded to `partial`).
 */
export interface FloodStep {
  kind: 'flood';
  codes: readonly CardCode[];
  level: Exclude<FloodLevel, 'unflooded'>;
}

/**
 * "It enters play with damage on it equal to the amount of damage recorded in parentheses in your
 * Campaign Log" (the Harbinger of Valusia): the number the count record `loggedCount` holds, none
 * before it is written or in a standalone game. Setup reads it off the log (`placingSteps`).
 */
export interface LoggedCount {
  readonly loggedCount: string;
}

/** A `PlaceTokensStep` with its amount read off the log already (`placingSteps`). */
type PlacedTokensStep = PlaceTokensStep & { amount: TokenAmount };

/**
 * Spawns an enemy at the location with code `at` (see `spawnZone`), with `tokens` on it: a
 * forced "after it enters play" ability still triggers during setup (Acolyte's doom, FAQ), and
 * setup places what it would.
 */
export interface SpawnStep {
  kind: 'spawn';
  code: CardCode;
  at: CardCode;
  tokens?: Partial<Record<TokenKind, number>>;
}

/**
 * Puts one copy of `code` into play next to the agenda or act deck, at no location (`nextToDeck`):
 * "Put Azathoth into play next to the agenda deck. For the remainder of the scenario, Azathoth is
 * in play, but is not at any location" (Before the Black Throne). Doom on it counts as doom in
 * play.
 */
export interface NextToDeckStep {
  kind: 'nextToDeck';
  code: CardCode;
  deck: StageDeck;
}

/**
 * Places every investigator at a location, revealing it: the one with code `to`, or the one an
 * earlier `addMap` step drew in a cell of its map, for a location setup picked at random ("Reveal
 * the leftmost Train Car. Each investigator begins play in that location", The Essex County
 * Express).
 */
export interface MoveInvestigatorsStep {
  kind: 'moveInvestigators';
  to: CardCode | MapCell;
}

/** A cell of a map's book layout, naming the location an `addMap` step drew there. */
export interface MapCell {
  mapId: MapId;
  at: GridCell;
}

/**
 * Deals `count` of the locations `codes`, picked at random, onto map `mapId` in front of the
 * investigators (`CardInstance.inFrontOf`), one each in player order and round again until all
 * are dealt; the others are removed from the game, as setup makes no card of them. Each investigator then begins at one of the locations in
 * front of them, picked at random and revealed. The Witching Hour: "In player order, each
 * investigator puts 1 random Witch-Haunted Woods location into play in front of them, until there
 * are exactly 5 … Each investigator begins play at one of the locations in front of them, chosen
 * at random." The locations get no cell of the map's book layout: their place is their
 * investigator's lane (MC8.21b). An earlier `addMap` step adds the map. There are at least `count`
 * codes, and `count` is at least the number of investigators (The Witching Hour deals 5 for at
 * most 4), so each one has a location to begin at.
 */
export interface DealInFrontStep {
  kind: 'dealInFront';
  mapId: MapId;
  codes: readonly CardCode[];
  count: number;
}

/**
 * The `LogCondition` a setup `when` asks. Setup asks "this and that" with a `when` nested in
 * `then` rather than `allOf`, so the setup preview (`storyReadsOfSetup`) pairs each log entry it
 * reads with the steps that entry decides.
 */
export type SetupCondition = Exclude<LogCondition, { kind: 'allOf' }>;

/**
 * Steps that apply only when the campaign log or the team's size answers `condition` with yes,
 * `otherwise` steps when it answers no ("If the Ghoul Priest is still alive, shuffle him into the
 * encounter deck", "if there are 3 or more investigators"). A standalone game has no log and
 * answers as an empty one (`storyHolds`). Interludes and resolutions branch with a `when` step
 * of the same shape (resolutions on an `AbilityCondition`).
 */
export interface WhenStep {
  kind: 'when';
  condition: SetupCondition;
  then: readonly SetupStep[];
  otherwise?: readonly SetupStep[];
}

/**
 * The steps of the option the players pick for the setup question `key` ("Search during the day:
 * … Search after dark: …", New Horizons): asked before the game starts, since what they pick
 * decides which cards come into play. `key` is the translation key of the question and each
 * option's `key` the key of its words; the players' pick arrives as `SetupOptions.choices[key]`
 * (`setupChoicesOf` lists the questions a setup asks).
 */
export interface ChooseStep {
  kind: 'choose';
  key: string;
  options: readonly SetupChoiceOption[];
}

/** One answer to a `ChooseStep`: the translation key of its words and the steps it takes. */
export interface SetupChoiceOption {
  readonly key: string;
  readonly steps: readonly SetupStep[];
}

/**
 * The steps of one of `options`, picked with the setup's seed ("randomly choose one of the
 * 4 Agents encounter sets"); the cards of the others stay out of the game.
 */
export interface OneAtRandomStep {
  kind: 'oneAtRandom';
  options: readonly (readonly SetupStep[])[];
}

/**
 * Adds chaos tokens to the scenario's chaos bag ("add 1 elder thing token to the chaos bag"), the
 * same for every difficulty or one list each ("on Easy, add an elder thing token; on Standard, an
 * elder thing and a tablet token").
 */
export interface AddChaosTokensStep {
  kind: 'addChaosTokens';
  tokens: readonly ChaosToken[] | Readonly<Record<Difficulty, readonly ChaosToken[]>>;
  /**
   * `campaign` for "add 1 cultist token to the chaos bag for the remainder of the campaign" (a
   * scenario introduction's choice): in a campaign game the tokens also join the campaign's bag at
   * the resolution, as a change made during play would (`GameState.chaosBagChanges`); a standalone
   * game leaves them out, as its standalone bag already stands for the campaign so far ("Do not
   * alter the contents of the chaos bag during the intro", Threads of Fate). Absent, they are the
   * scenario's alone.
   */
  lasts?: 'campaign';
}

/**
 * Removes every token of the given kinds from the chaos bag for the rest of the campaign, as a
 * scenario introduction's choice does ("remove all cultist and tablet tokens from the chaos bag
 * and replace them with 1 elder thing token", Threads of Fate): in a campaign game the bag's tokens
 * of those kinds leave as changes that last for the campaign (`GameState.chaosBagChanges`), before
 * the setup's own `lasts: 'campaign'` tokens join it, so the replacement isn't taken out again. A
 * standalone game leaves its bag as it is, as with those added tokens.
 */
export interface RemoveChaosTokensStep {
  kind: 'removeChaosTokens';
  tokens: readonly ChaosToken[];
  lasts: 'campaign';
}

/**
 * A story record a scenario introduction's choice makes before setup, which the setup's later
 * `when` steps read:
 * - "record in your Campaign Log that you are forging your own path": in a campaign game the
 *   game's copy of the log holds it and the resolution writes it into the campaign log
 *   (`RecordCampaignStory`);
 * - with `lasts: 'scenario'`, "remember that you listened to Ichtaca's tale", which the Rules
 *   Reference keeps out of the campaign log ("Remember that…"): only the setup reads it.
 * A standalone game only reads either during setup.
 */
export interface RecordStep {
  kind: 'record';
  key: string;
  value: StoryValue;
  lasts?: 'scenario';
}

/** A story record a setup writes (`RecordStep`), as `StartScenario.records` carries it. */
export interface SetupRecord {
  readonly key: string;
  readonly value: StoryValue;
}

/**
 * A setup instruction the players carry out at the table themselves, as the game tracks no
 * player cards ("each player discards 2 random cards from their opening hand"): `textKey` is the
 * translation key of its words. The game asks the players to do it once it has started
 * (`StartScenario.byHand`), and the setup preview words it.
 */
export interface ByHandStep {
  kind: 'byHand';
  textKey: string;
}

/**
 * Sets `keys` aside, out of play (Rules Reference, "Keys"; For the Greater Good: "Set 1 [skull]
 * token, 1 [cultist] token, 1 [tablet] token, and 1 [elder_thing] token aside … These tokens are
 * keys"). Card effects place them later (`MoveKey` of a `RandomKey`). With `faceDown`, they are set aside
 * face down, shuffled so nobody knows which is which (The Pit of Despair: "Set the red, yellow,
 * and purple keys aside, facedown"); a scenario with both kinds takes one step for each.
 */
export type SetAsideKeysStep = {
  kind: 'setAsideKeys';
  keys: readonly Key[];
} & (
  | { faceDown?: undefined; oneOn?: undefined }
  | {
      faceDown: true;
      /**
       * One of the face-down keys, picked at random, goes face down onto the location in play
       * with this code as the game starts: the starting location's "After Unfamiliar Chamber is
       * revealed: Randomly choose 1 of the set-aside facedown keys and place it on Unfamiliar
       * Chamber" (The Pit of Despair), which it is at setup, as the investigators begin there.
       */
      oneOn?: CardCode;
    }
);

/** A key the game starts with face down on a location in play (`SetAsideKeysStep.oneOn`). */
export interface KeyOnLocation {
  readonly key: Key;
  /** The location, resolved from the step's card code once every setup step has placed its cards. */
  readonly on: InstanceId;
}

/** A `KeyOnLocation` while setup still names its location by code. */
interface KeyOnLocationCode {
  readonly key: Key;
  readonly on: CardCode;
}

/**
 * Starts the counter `name` on the scenario card at `value` ("Place 1 resource token on the
 * scenario reference card, under 'Current Depth'", The Depths of Yoth), as `ChangeScenarioCounter`
 * adds one during play. Card effects read it (`counterOf`) and move it (`changeCounter`).
 */
export interface StartCounterStep {
  kind: 'startCounter';
  name: CounterName;
  value: number;
}

/**
 * Takes every copy of `codes` an earlier step placed out of the game ("Because Yig's Fury is
 * between 6 and 10, remove agenda 1a from the game. The game begins at agenda 2a", "search the
 * gathered encounter cards for Yig and each copy of Pit Warden. Remove those cards from the
 * game", The Depths of Yoth). An agenda or act removed from the top of its deck lets the next
 * one begin.
 */
export interface RemoveFromGameStep {
  kind: 'removeFromGame';
  codes: readonly CardCode[];
}

/** Each investigator begins the game with `clues` clues from the token pool. */
export interface InvestigatorsStartWithStep {
  kind: 'investigatorsStartWith';
  clues: TokenAmount;
}

/**
 * Spawns `count` of `codes`, one entry per copy, picked at random, each at a different one of the
 * locations with codes `at`, also picked at random ("shuffle them together and put 1 per
 * investigator enemies from that set into play, each at a different Sewer Tunnels location").
 * Setup turns it into `SpawnStep`s with the seed, so the spawned copies stay out of the encounter
 * deck, and a spawned copy of a code in `tokens` gets those tokens, as `SpawnStep.tokens` (a
 * Zealot's doom as it enters play). There are at least `count` codes and locations.
 */
export interface SpawnAtRandomStep {
  kind: 'spawnAtRandom';
  codes: readonly CardCode[];
  count: TokenAmount;
  at: readonly CardCode[];
  tokens?: Readonly<Partial<Record<CardCode, Partial<Record<TokenKind, number>>>>>;
}

/**
 * One declarative setup instruction (architecture "Scenarios"). Cards are
 * referred to by card code; a step that targets an existing card
 * (`placeTokens`, `spawn.at`, `moveInvestigators`) needs exactly one instance
 * of that code created by an earlier step.
 */
export type SetupStep =
  | Exclude<PlacingStep, PlacedTokensStep>
  | PlaceTokensStep
  | WhenStep
  | ChooseStep
  | OneAtRandomStep
  | SpawnAtRandomStep;

/**
 * A setup step that changes the table; `WhenStep`s, `ChooseStep`s,
 * `OneAtRandomStep`s and `SpawnAtRandomStep`s resolve to these, and locations to one of their versions, before any is
 * applied.
 */
type PlacingStep =
  | AddMapStep
  | SetAsideStep
  | VictoryDisplayStep
  | BuildEncounterDeckStep
  | ShuffleIntoEncounterDeckStep
  | ScenarioDeckStep
  | ShuffleStep
  | ReplaceDeckCardStep
  | AttachStep
  | DealBeneathStep
  | PlacedTokensStep
  | FloodStep
  | SpawnStep
  | NextToDeckStep
  | MoveInvestigatorsStep
  | DealInFrontStep
  | InvestigatorsStartWithStep
  | AddChaosTokensStep
  | RemoveChaosTokensStep
  | RecordStep
  | SetAsideKeysStep
  | StartCounterStep
  | RemoveFromGameStep
  | ByHandStep;

/** Mixed into the setup seed for the location picks (`withPickedLocations`). */
const VERSION_PICK_STREAM = 0x5e7c9;

/** Mixed into the setup seed for the `ShuffleStep`s. */
const SHUFFLE_STREAM = 0x5a007;

/** Mixed into the setup seed for the `OneAtRandomStep` picks. */
const STEP_PICK_STREAM = 0x0a7e5;

/** Resources every investigator starts a scenario with (rules reference, "Setup"). */
const STARTING_RESOURCES = 5;

/**
 * One seat at the table: which investigator card plays and the ID it has in
 * this game. The caller picks the ID because the engine generates none.
 */
export interface InvestigatorSeat {
  readonly id: InvestigatorId;
  readonly code: InvestigatorCode;
}

/** The choices every setup takes, standalone or in a campaign. */
interface SeatedSetupOptions {
  seed: number;
  /**
   * In seat order; the first one is the lead investigator. `compileSetup`
   * takes their printed stats from the `EngineContext`'s `CardDb`.
   */
  investigators: readonly InvestigatorSeat[];
  /**
   * The option key the players picked for each setup question (`ChooseStep.key`), every one the
   * setup asks (`setupChoicesOf`).
   */
  choices?: Readonly<Record<string, string>>;
  /**
   * Players play the game at the app's table (`GameMeta.atTable`), as every game the app starts
   * does: each reverse side is read before the next card becomes current, the upkeep draw is
   * confirmed before the resources, and a drawn enemy waits on its page before it spawns. Left out,
   * nothing waits for them, as the play tester's bot expects.
   */
  atTable?: true;
}

/** A standalone scenario: the players pick the difficulty, and the bag is the scenario's for it. */
export interface StandaloneSetupOptions extends SeatedSetupOptions {
  difficulty: Difficulty;
  campaign?: undefined;
}

/**
 * A scenario of a campaign: the difficulty, the chaos bag and each
 * investigator's trauma come from the log, and the seats must be its team.
 */
export interface CampaignSetupOptions extends SeatedSetupOptions {
  campaign: CampaignLog;
  // Absent so a caller cannot pick a difficulty the log disagrees with.
  difficulty?: undefined;
}

/** What the players choose when starting a scenario; input to `compileSetup`. */
export type SetupOptions = StandaloneSetupOptions | CampaignSetupOptions;

/** A starting card with the ID setup gave it, so later steps can refer to it. */
type DraftCard = StartingCard & { id: InstanceId };

/** Cards and maps built so far while compiling the setup steps in order. */
interface SetupDraft {
  readonly maps: Readonly<Record<MapId, MapSpec>>;
  readonly cards: readonly DraftCard[];
  /** Where each investigator begins, once a step has placed them. */
  readonly investigatorLocations: Readonly<Partial<Record<InvestigatorId, InstanceId>>>;
  /** Tokens `addChaosTokens` steps add to the bag for the scenario. */
  readonly chaosTokens: readonly ChaosToken[];
  /** Tokens `addChaosTokens` steps add for the rest of the campaign (`lasts: 'campaign'`). */
  readonly campaignChaosTokens: readonly ChaosToken[];
  /** Kinds `removeChaosTokens` steps take out of the bag for the rest of the campaign. */
  readonly campaignChaosTokensRemoved: readonly ChaosToken[];
  /** The story records `record` steps write, in setup order. */
  readonly records: readonly SetupRecord[];
  /** Clues each investigator begins with (`investigatorsStartWith`). */
  readonly investigatorClues: number;
  /** The keys `setAsideKeys` steps set aside, in setup order. */
  readonly keys: readonly Key[];
  /** Those of `keys` set aside face down (`SetAsideKeysStep.faceDown`). */
  readonly faceDownKeys: readonly Key[];
  /** The face-down keys that start on a location (`SetAsideKeysStep.oneOn`). */
  readonly keysOn: readonly KeyOnLocationCode[];
  /** The counters `startCounter` steps start, in setup order. */
  readonly counters: readonly ScenarioCounter[];
  /** The translation keys of the `byHand` steps taken, in setup order. */
  readonly byHand: readonly string[];
}

/** Read-only inputs every step needs. */
interface SetupEnv {
  readonly ctx: EngineContext;
  readonly playerCount: number;
  /** The investigators' IDs in player order, the lead investigator first. */
  readonly investigators: readonly InvestigatorId[];
  readonly difficulty: Difficulty;
  /** Copies of each code that steps other than `buildEncounterDeck` put on the table. */
  readonly usedCopies: ReadonlyMap<CardCode, number>;
  /** A random whole number below `bound`, from the setup's stream for `ShuffleStep`s. */
  readonly pick: (bound: number) => number;
}

/**
 * Card types that go into the encounter deck. Agendas, acts, locations and
 * story cards of an encounter set are placed by their own steps or stay out of
 * the game, so the "remainder" the rules shuffle is only enemies and treacheries.
 */
const ENCOUNTER_DECK_TYPES: ReadonlySet<CardType> = new Set<CardType>(['enemy', 'treachery']);

/**
 * Compiles the scenario definition in `ctx.scenario` into the `StartScenario`
 * command that sets it up. Pure: card data comes from `ctx`, and shuffling the encounter deck is
 * left to `handle` (seeded by `options.seed`), so the same inputs always
 * produce the same command. Throws `CommandRejected` for scenario data errors.
 * Locations that start revealed get their clues, as revealing would place them.
 */
export function compileSetup(ctx: ScenarioContext, options: SetupOptions): StartScenario {
  const def = ctx.scenario;
  const log = options.campaign;
  if (log) checkNextScenario(log, def.id);
  if (def.standIns) checkStandIns(def.standIns, options.investigators, log);
  else if (log) checkCampaignSeats(log, options.investigators);
  const playerCount = options.investigators.length;
  const difficulty = log ? log.difficulty : options.difficulty;
  const steps = withPickedLocations(
    placingSteps(
      def.setup,
      {
        facts: setupFacts(def, { campaign: log, difficulty, playerCount }),
        choices: options.choices ?? {},
        pick: seededPicker(options.seed ^ STEP_PICK_STREAM),
      },
      (code) => cardStats(ctx.cards, code).name,
    ),
    options.seed,
  );
  const env: SetupEnv = {
    ctx,
    playerCount,
    investigators: options.investigators.map(({ id }) => id),
    difficulty,
    usedCopies: usedCopies(def, steps),
    pick: seededPicker(options.seed ^ SHUFFLE_STREAM),
  };
  const initial: SetupDraft = {
    maps: {},
    cards: [
      ...deckCards(def.agendaDeck, { kind: 'agendaDeck' }),
      ...deckCards(def.actDeck, { kind: 'actDeck' }),
      ...furtherDeckCards(def.furtherAgendaDecks, 'agendaDeck'),
      ...furtherDeckCards(def.furtherActDecks, 'actDeck'),
    ],
    investigatorLocations: {},
    chaosTokens: [],
    campaignChaosTokens: [],
    campaignChaosTokensRemoved: [],
    records: [],
    investigatorClues: 0,
    keys: [],
    faceDownKeys: [],
    keysOn: [],
    counters: [],
    byHand: [],
  };
  const draft = steps.reduce((state, step) => applyStep(state, step, env), initial);
  return {
    type: 'StartScenario',
    scenarioId: def.id,
    difficulty,
    seed: options.seed,
    investigators: options.investigators.map((seat, index) => {
      const location = draft.investigatorLocations[seat.id];
      return {
        ...withTokenDelta(
          withTrauma(
            startingInvestigator(ctx, seat, index, def.investigatorBody),
            def.standIns ? undefined : log,
          ),
          'clue',
          draft.investigatorClues,
        ),
        ...(location === undefined ? {} : { locationId: location }),
      };
    }),
    maps: draft.maps,
    cards: draft.cards.map((card) => withRevealClues(card, env)),
    chaosBag: [...(log ? log.chaosBag : def.chaosBag[difficulty]), ...draft.chaosTokens],
    ...(log ? { campaign: log } : {}),
    ...(options.atTable && { atTable: true }),
    ...(draft.campaignChaosTokens.length > 0 && { campaignChaosTokens: draft.campaignChaosTokens }),
    ...(draft.campaignChaosTokensRemoved.length > 0 && {
      campaignChaosTokensRemoved: draft.campaignChaosTokensRemoved,
    }),
    ...(draft.records.length > 0 && { records: draft.records }),
    ...(draft.keys.length > 0 && { keys: draft.keys }),
    ...(draft.faceDownKeys.length > 0 && { faceDownKeys: draft.faceDownKeys }),
    ...(draft.keysOn.length > 0 && {
      keysOn: draft.keysOn.map(({ key, on }) => ({
        key,
        on: targetId(
          draft.cards.filter((card) => card.zone.kind === 'location'),
          on,
        ),
      })),
    }),
    ...(draft.counters.length > 0 && { counters: draft.counters }),
    ...(draft.byHand.length > 0 && { byHand: draft.byHand }),
  };
}

/** Rejects a campaign setup for another scenario than the log's next one. */
function checkNextScenario(log: CampaignLog, scenarioId: ScenarioId): void {
  const next = findCurrentScenarioId(log);
  if (scenarioId !== next)
    throw new CommandRejected({ code: 'notNextCampaignScenario', scenarioId, next });
}

/**
 * Rejects a campaign setup whose seats are not exactly the log's team, or that seats a killed or
 * insane investigator, who must be replaced first (`ReplaceInvestigator`).
 * Every team member plays: a player who sits out leaves the campaign
 * between scenarios (Rules Reference, "Joining or Leaving a Campaign").
 */
function checkCampaignSeats(log: CampaignLog, seats: readonly InvestigatorSeat[]): void {
  for (const { code } of seats) {
    const member = findInvestigator(log, code);
    if (!member) throw new CommandRejected({ code: 'notOnCampaignTeam', investigatorCode: code });
    if (member.fate !== 'alive')
      throw new CommandRejected({
        code: 'investigatorNeedsReplacement',
        investigatorCode: code,
        fate: member.fate,
      });
  }
  const unseated = log.investigators.find(({ code }) => !seats.some((seat) => seat.code === code));
  if (unseated)
    throw new CommandRejected({ code: 'campaignMemberNotSeated', investigatorCode: unseated.code });
}

/**
 * Rejects a setup of a scenario played by stand-ins that seats another investigator or one of
 * them twice, and in a campaign one with another number of stand-ins than the team has players
 * (each player picks one). Stand-ins start without the team's trauma.
 */
function checkStandIns(
  standIns: readonly InvestigatorCode[],
  seats: readonly InvestigatorSeat[],
  log: CampaignLog | undefined,
): void {
  const codes = seats.map(({ code }) => code);
  const wrong = codes.find((code) => !standIns.includes(code)) ?? duplicates(codes)[0];
  if (wrong !== undefined)
    throw new CommandRejected({ code: 'notAStandIn', investigatorCode: wrong });
  if (!log) return;
  if (seats.length !== log.investigators.length)
    throw new CommandRejected({
      code: 'standInsForTeam',
      seats: seats.length,
      team: log.investigators.length,
    });
}

/** The investigator starting with damage for their physical trauma and horror for their mental trauma. */
function withTrauma(
  investigator: StartingInvestigator,
  log: CampaignLog | undefined,
): StartingInvestigator {
  const member = log && findInvestigator(log, investigator.code);
  if (!member) return investigator;
  return {
    ...investigator,
    tokens: withTokenDelta(
      withTokenDelta(investigator, 'damage', member.physicalTrauma),
      'horror',
      member.mentalTrauma,
    ).tokens,
  };
}

/**
 * The investigator in `seat` as printed on their card, before any damage, horror or clues; in the
 * `body` card's health, sanity and skills when the scenario names one
 * (`ScenarioDefinition.investigatorBody`).
 */
function startingInvestigator(
  ctx: EngineContext,
  { id, code }: InvestigatorSeat,
  seat: number,
  body?: InvestigatorCode,
): StartingInvestigator {
  const card = investigatorCard(ctx.cards, code);
  if (!card) throw new CommandRejected({ code: 'unknownInvestigatorCard', investigatorCode: code });
  const stats = body === undefined ? card : bodyCard(ctx, body);
  return {
    id,
    code,
    ...(body === undefined ? {} : { body }),
    name: card.name,
    seat,
    health: stats.health,
    sanity: stats.sanity,
    tokens: { resource: STARTING_RESOURCES },
    skills: stats.skills,
    ...(card.imageSrc === undefined ? {} : { imageSrc: card.imageSrc }),
    status: 'active',
  };
}

/** The investigator card `body` a scenario seats everyone in (`ScenarioDefinition.investigatorBody`). */
function bodyCard(ctx: EngineContext, body: InvestigatorCode): InvestigatorCard {
  const card = investigatorCard(ctx.cards, body);
  if (!card) throw new CommandRejected({ code: 'unknownInvestigatorCard', investigatorCode: body });
  return card;
}

/** Starting cards for an agenda or act deck, in deck order. */
function deckCards(codes: readonly CardCode[], zone: Zone): DraftCard[] {
  // Agendas and acts are double-sided; face up means side "a" is showing.
  return codes.map((code, i) => ({ id: newId(code, codes.slice(0, i)), code, zone, faceUp: true }));
}

/** The cards of the further decks of `kind` (`ScenarioDefinition.furtherAgendaDecks`), deck 2 first. */
function furtherDeckCards(
  decks: readonly (readonly CardCode[])[] | undefined,
  kind: 'agendaDeck' | 'actDeck',
): DraftCard[] {
  return (decks ?? []).flatMap((codes, index) => {
    const number = DECK_NUMBERS[index];
    if (number === undefined) throw new RangeError(`at most ${DECK_NUMBERS.length} further decks`);
    return deckCards(codes, { kind, number });
  });
}

/**
 * A campaign log entry a setup reads (a `WhenStep` on a `story` condition) and the steps it takes for the log, which
 * the setup preview shows the players ("The Ghoul Priest is still out there → he is shuffled
 * into the encounter deck"). Produced by `storyReadsOfSetup`.
 */
export interface StoryRead {
  readonly condition: StoryCondition;
  /** Whether the log answers the condition with yes; an entry it lacks answers as `storyHolds`. */
  readonly holds: boolean;
  /** The step's `then` steps when it holds, else its `otherwise` steps (none if it has none). */
  readonly steps: readonly SetupStep[];
}

/**
 * Each campaign log entry `setup` reads, in setup order, as `log` answers it: the reads nested in
 * a step taken are listed after it, and those of steps the setup skips for the team's size or the
 * difficulty are left out. A `OneAtRandomStep` is picked by the seed, so its reads are left out too.
 * Throws `CommandRejected` like `compileSetup` when an entry has another kind than the read.
 */
export function storyReadsOfSetup(
  setup: readonly SetupStep[],
  log: CampaignLog,
): readonly StoryRead[] {
  return setup.flatMap((step): readonly StoryRead[] => {
    switch (step.kind) {
      case 'when': {
        const { condition } = step;
        const holds = logConditionAnswer(
          {
            story: log.story,
            playerCount: log.investigators.length,
            difficulty: log.difficulty,
            chaosBag: log.chaosBag,
            investigators: log.investigators,
            playedScenarios: log.playedScenarios,
          },
          condition,
        );
        const steps = holds ? step.then : (step.otherwise ?? []);
        // Only story conditions read a log entry to show; the team's size, the difficulty, the bag
        // and the supplies are shown elsewhere.
        const read =
          condition.kind === 'story' ? [{ condition: condition.story, holds, steps }] : [];
        return [...read, ...storyReadsOfSetup(steps, log)];
      }
      // Which option a oneAtRandom step takes depends on the seed, not the log, and a choose
      // step's on the players' pick, so the preview can't name it before setup.
      case 'oneAtRandom':
      case 'choose':
      case 'addMap':
      case 'setAside':
      case 'victoryDisplay':
      case 'buildEncounterDeck':
      case 'shuffleIntoEncounterDeck':
      case 'scenarioDeck':
      case 'shuffle':
      case 'replaceDeckCard':
      case 'attach':
      case 'dealBeneath':
      case 'placeTokens':
      case 'flood':
      case 'spawn':
      case 'nextToDeck':
      case 'moveInvestigators':
      case 'dealInFront':
      case 'spawnAtRandom':
      case 'investigatorsStartWith':
      case 'addChaosTokens':
      case 'removeChaosTokens':
      case 'record':
      case 'setAsideKeys':
      case 'startCounter':
      case 'removeFromGame':
      case 'byHand':
        return [];
      default:
        return assertNever(step);
    }
  });
}

/** What decides which conditional, chosen and random steps apply. */
interface StepPicks {
  readonly facts: LogFacts;
  /** The players' pick per setup question (`SetupOptions.choices`). */
  readonly choices: Readonly<Record<string, string>>;
  /** A random whole number below `bound`, from the setup's seed. */
  readonly pick: (bound: number) => number;
}

/**
 * The codes a `VictoryDisplayStep` puts into the victory display when `story` is the log: its
 * codes as they are, or with `listedIn` each code once per entry of that list naming its card
 * (`cardName`), none if no entry does. Setup and the next-scenario preview both read it here.
 */
export function victoryDisplayCodes(
  step: VictoryDisplayStep,
  story: CampaignLog['story'],
  cardName: (code: CardCode) => string,
): readonly CardCode[] {
  if (step.listedIn === undefined) return step.codes;
  const entries = listRecord(story[step.listedIn]);
  return unique(step.codes).flatMap((code) =>
    entries.filter((entry) => entry === cardName(code)).map(() => code),
  );
}

/**
 * Draws whole numbers below a bound from one seeded RNG stream, one after another. Each setup
 * pick takes a stream of its own, so the picks don't repeat the first draws of the game's RNG,
 * which `StartScenario` seeds with the same seed to shuffle the encounter deck.
 */
function seededPicker(seed: number): (bound: number) => number {
  let rng = seedRng(seed);
  return (bound) => {
    const [value, next] = nextInt(rng, bound);
    rng = next;
    return value;
  };
}

/**
 * The steps that apply, in order, with each `WhenStep`, `ChooseStep` and
 * `OneAtRandomStep` replaced by the steps it picks. A `record` step's record is read by the
 * `when` steps after it, as the guide's introduction records before the setup reads the log.
 */
function placingSteps(
  steps: readonly SetupStep[],
  picks: StepPicks,
  cardName: (code: CardCode) => string,
): readonly PlacingStep[] {
  const placed: PlacingStep[] = [];
  let facts = picks.facts;
  const walk = (list: readonly SetupStep[]): void => {
    for (const step of list) {
      switch (step.kind) {
        case 'when':
          walk(logConditionAnswer(facts, step.condition) ? step.then : (step.otherwise ?? []));
          break;
        case 'choose':
          walk(chosenOption(step, picks.choices).steps);
          break;
        case 'oneAtRandom':
          walk(step.options[picks.pick(step.options.length)] ?? []);
          break;
        case 'spawnAtRandom':
          placed.push(...randomSpawns(step, picks));
          break;
        case 'record':
          facts = { ...facts, story: { ...facts.story, [step.key]: step.value } };
          placed.push(step);
          break;
        case 'victoryDisplay':
          placed.push({
            kind: 'victoryDisplay',
            codes: victoryDisplayCodes(step, facts.story, cardName),
          });
          break;
        case 'placeTokens':
          placed.push({ ...step, amount: tokensPlaced(step.amount, facts.story) });
          break;
        default:
          placed.push(step);
      }
    }
  };
  walk(steps);
  return placed;
}

/**
 * The tokens a `PlaceTokensStep` places when `story` is the log: its amount, or the number the
 * count record a `LoggedCount` names holds. Setup and the next-scenario preview both read it here.
 */
export function tokensPlaced(
  amount: TokenAmount | LoggedCount,
  story: CampaignLog['story'],
): TokenAmount {
  return typeof amount === 'object' && 'loggedCount' in amount
    ? countRecord(story[amount.loggedCount])
    : amount;
}

/** The option of `step` the players picked; rejects a setup without a pick or with an unknown one. */
function chosenOption(
  step: ChooseStep,
  choices: Readonly<Record<string, string>>,
): SetupChoiceOption {
  const picked = choices[step.key];
  const option = step.options.find(({ key }) => key === picked);
  if (!option)
    throw new CommandRejected({
      code: 'setupChoiceMissing',
      question: step.key,
      options: step.options.map(({ key }) => key),
    });
  return option;
}

/**
 * What the players have told the setup so far, for `setupChoicesOf` to leave out the questions it
 * won't ask: the log's facts (the campaign's, or a standalone game's empty story) and the answers
 * picked, a question without one counting as answered with its first option, as the start screen
 * shows it.
 */
export interface SetupAsked {
  readonly facts: LogFacts;
  readonly choices: Readonly<Record<string, string>>;
}

/**
 * The setup questions `setup` asks the players before the game starts (`ChooseStep`), in setup
 * order. Without `asked`, every one, nested ones included: those under a `when` step and those in
 * the options of another question. With it, only those the setup reaches: a `when` takes the
 * branch the facts answer (with the records of the `record` steps before it) and a question's
 * nested ones are those of the option picked ("If the investigators gave custody of the relic to
 * Harlan Earnstone … decide"). Every option of a `oneAtRandom` step counts, as the seed picks.
 */
export function setupChoicesOf(
  setup: readonly SetupStep[],
  asked?: SetupAsked,
): readonly ChooseStep[] {
  const questions: ChooseStep[] = [];
  let facts = asked?.facts;
  const walk = (list: readonly SetupStep[]): void => {
    for (const step of list) {
      switch (step.kind) {
        case 'choose': {
          questions.push(step);
          const picked =
            step.options.find(({ key }) => key === asked?.choices[step.key]) ?? step.options[0];
          if (!asked) step.options.forEach((option) => walk(option.steps));
          else if (picked) walk(picked.steps);
          break;
        }
        case 'when':
          if (!facts) {
            walk(step.then);
            walk(step.otherwise ?? []);
          } else
            walk(logConditionAnswer(facts, step.condition) ? step.then : (step.otherwise ?? []));
          break;
        case 'oneAtRandom':
          step.options.forEach(walk);
          break;
        case 'record':
          if (facts) facts = { ...facts, story: { ...facts.story, [step.key]: step.value } };
          break;
        case 'addMap':
        case 'setAside':
        case 'victoryDisplay':
        case 'buildEncounterDeck':
        case 'shuffleIntoEncounterDeck':
        case 'scenarioDeck':
        case 'shuffle':
        case 'replaceDeckCard':
        case 'attach':
        case 'dealBeneath':
        case 'dealInFront':
        case 'placeTokens':
        case 'flood':
        case 'spawn':
        case 'nextToDeck':
        case 'moveInvestigators':
        case 'spawnAtRandom':
        case 'investigatorsStartWith':
        case 'addChaosTokens':
        case 'removeChaosTokens':
        case 'setAsideKeys':
        case 'startCounter':
        case 'removeFromGame':
        case 'byHand':
          break;
        default:
          assertNever(step);
      }
    }
  };
  walk(setup);
  return questions;
}

/**
 * The facts a setup's `when` steps read: the campaign log's, or for a standalone game an empty
 * story, no team and the scenario's bag on `difficulty`. `compileSetup` reads the same, so the
 * start screen asks the questions the setup will.
 */
export function setupFacts(
  def: ScenarioDefinition,
  start: {
    readonly campaign?: CampaignLog;
    readonly difficulty: Difficulty;
    readonly playerCount: number;
  },
): LogFacts {
  const log = start.campaign;
  const difficulty = log ? log.difficulty : start.difficulty;
  return {
    story: log?.story ?? {},
    playerCount: start.playerCount,
    difficulty,
    chaosBag: log ? log.chaosBag : def.chaosBag[difficulty],
    investigators: log?.investigators ?? [],
    playedScenarios: log?.playedScenarios ?? [],
  };
}

/** One `SpawnStep` for each enemy a `SpawnAtRandomStep` picks, at the location picked for it. */
function randomSpawns(step: SpawnAtRandomStep, picks: StepPicks): readonly SpawnStep[] {
  const count = resolveAmount(step.count, picks.facts.playerCount);
  if (count > step.codes.length || count > step.at.length)
    throw new CommandRejected({
      code: 'setupSpawnMismatch',
      count,
      cards: step.codes.length,
      locations: step.at.length,
    });
  const codes = drawWithoutReplacement(step.codes, count, picks.pick).drawn;
  const locations = drawWithoutReplacement(step.at, count, picks.pick).drawn;
  return codes.flatMap((code, index) => {
    const at = locations[index];
    const tokens = step.tokens?.[code];
    // `at` is never undefined after the count check; the type only can't tell.
    return at === undefined ? [] : [{ kind: 'spawn', code, at, ...(tokens ? { tokens } : {}) }];
  });
}

/**
 * The steps with their random locations picked with `seed`: one version of each location that
 * has `versions`, every step that names the location by its `code` naming the picked version
 * instead, and each map's `atRandom` locations put among its locations, followed by a `setAside`
 * step for the ones not picked when its `rest` says so.
 */
function withPickedLocations(steps: readonly PlacingStep[], seed: number): readonly PlacingStep[] {
  const pick = seededPicker(seed ^ VERSION_PICK_STREAM);
  const picks = new Map<CardCode, CardCode>();
  for (const location of steps.flatMap((step) => (step.kind === 'addMap' ? step.locations : []))) {
    if (!location.versions) continue;
    const choices = [location.code, ...location.versions];
    picks.set(location.code, choices[pick(choices.length)] ?? location.code);
  }
  const picked = (code: CardCode) => picks.get(code) ?? code;
  return steps.flatMap((step): readonly PlacingStep[] => {
    if (step.kind !== 'addMap') return [renamed(step, picked)];
    const { map, left } = withRandomLocations(step, pick);
    const setAside: readonly PlacingStep[] =
      step.atRandom?.rest === 'setAside' && left.length > 0
        ? [{ kind: 'setAside', codes: left }]
        : [];
    return [renamed(map, picked), ...setAside];
  });
}

/**
 * The map step with its `atRandom` locations picked and placed in their cells, and without the
 * connections to the ones not picked, which `left` names. One kept set aside (`rest`) connects
 * only by its printed symbols once a card puts it into play: the left-out locations are only set
 * aside after the map step, so a declared connection to one would name a card no step has placed.
 */
function withRandomLocations(
  step: AddMapStep,
  pick: (bound: number) => number,
): { map: AddMapStep; left: readonly CardCode[] } {
  const { atRandom, ...map } = step;
  if (!atRandom) return { map: step, left: [] };
  const { drawn, left } = drawWithoutReplacement(atRandom.codes, atRandom.cells.length, pick);
  const placed: MapLocation[] = drawn.map((code, index) => ({ code, at: atRandom.cells[index]! }));
  const leftOut = new Set(left);
  return {
    map: {
      ...map,
      locations: [...step.locations, ...placed],
      ...(step.connections && {
        connections: step.connections.filter(
          (connection) => !leftOut.has(connection.from) && !leftOut.has(connection.to),
        ),
      }),
    },
    left,
  };
}

/** The step with every location it names by code renamed by `picked`. */
function renamed(step: PlacingStep, picked: (code: CardCode) => CardCode): PlacingStep {
  switch (step.kind) {
    case 'addMap':
      return {
        ...step,
        locations: step.locations.map((location) => ({ ...location, code: picked(location.code) })),
        ...(step.connections && {
          connections: step.connections.map((connection) => ({
            ...connection,
            from: picked(connection.from),
            to: picked(connection.to),
          })),
        }),
      };
    case 'placeTokens':
      return { ...step, target: picked(step.target) };
    case 'flood':
      return { ...step, codes: step.codes.map(picked) };
    case 'spawn':
      return { ...step, at: picked(step.at) };
    case 'moveInvestigators':
      return typeof step.to === 'string' ? { ...step, to: picked(step.to) } : step;
    case 'dealBeneath':
      return {
        ...step,
        beneath: isCodeList(step.beneath)
          ? step.beneath.map(picked)
          : { eachLocationExcept: step.beneath.eachLocationExcept.map(picked) },
      };
    case 'setAside':
    case 'victoryDisplay':
    case 'buildEncounterDeck':
    case 'shuffleIntoEncounterDeck':
    case 'scenarioDeck':
    case 'shuffle':
    case 'replaceDeckCard':
    case 'dealInFront':
    case 'investigatorsStartWith':
    case 'addChaosTokens':
    case 'removeChaosTokens':
    case 'record':
    case 'setAsideKeys':
    case 'startCounter':
    case 'removeFromGame':
    case 'byHand':
    case 'nextToDeck':
      return step;
    case 'attach':
      return { ...step, to: picked(step.to) };
  }
}

/** The draft after one setup step. */
function applyStep(draft: SetupDraft, step: PlacingStep, env: SetupEnv): SetupDraft {
  switch (step.kind) {
    case 'addMap':
      return withMap(draft, step);
    case 'setAside':
      return step.codes.reduce(
        (state, code) => withCard(state, code, step.inPursuit ? pursuit : setAside),
        draft,
      );
    case 'victoryDisplay':
      return step.codes.reduce((state, code) => withCard(state, code, victoryDisplay), draft);
    case 'shuffleIntoEncounterDeck':
      return step.codes.reduce(
        (state, code) => withCard(state, code, encounterPilesOfCode(env.ctx, code).deck),
        draft,
      );
    case 'scenarioDeck':
      return step.codes
        .filter(
          (code) => step.skipPlaced !== true || !draft.cards.some((card) => card.code === code),
        )
        .reduce((state, code) => withCard(state, code, scenarioDeck(step.deck)), draft);
    case 'shuffle':
      return withKept(
        withShuffled(draft, step.zone, env.pick, step.bottom),
        step.zone,
        step.keep,
        step.rest,
      );
    case 'replaceDeckCard':
      return withReplacedDeckCard(draft, step);
    case 'attach':
      return withCard(draft, step.code, {
        kind: 'attachedTo',
        hostId: targetId(draft.cards, step.to),
      });
    case 'dealBeneath':
      return dealtBeneath(draft, step, env.pick);
    case 'buildEncounterDeck':
      return encounterDeckCards(step.sets, step.exclude ?? [], env).reduce(
        (state, code) => withCard(state, code, encounterPilesOfCode(env.ctx, code).deck),
        draft,
      );
    case 'placeTokens':
      return withTokens(draft, step, env.playerCount);
    case 'flood':
      return {
        ...draft,
        cards: draft.cards.map((card) =>
          step.codes.includes(card.code) && card.zone.kind === 'location'
            ? { ...card, flood: step.level }
            : card,
        ),
      };
    case 'spawn':
      return withCard(
        draft,
        step.code,
        spawnZone(targetId(draft.cards, step.at)),
        true,
        step.tokens && { tokens: step.tokens },
      );
    case 'nextToDeck':
      return withCard(draft, step.code, nextToDeck(step.deck), true);
    case 'moveInvestigators':
      return moveInvestigators(
        draft,
        typeof step.to === 'string' ? targetId(draft.cards, step.to) : cellTargetId(draft, step.to),
        env.investigators,
      );
    case 'dealInFront':
      return dealtInFront(draft, step, env);
    case 'investigatorsStartWith':
      return {
        ...draft,
        investigatorClues: draft.investigatorClues + resolveAmount(step.clues, env.playerCount),
      };
    case 'addChaosTokens':
      return step.lasts === 'campaign'
        ? {
            ...draft,
            campaignChaosTokens: [
              ...draft.campaignChaosTokens,
              ...chaosTokensAdded(step, env.difficulty),
            ],
          }
        : {
            ...draft,
            chaosTokens: [...draft.chaosTokens, ...chaosTokensAdded(step, env.difficulty)],
          };
    case 'removeChaosTokens':
      return {
        ...draft,
        campaignChaosTokensRemoved: [...draft.campaignChaosTokensRemoved, ...step.tokens],
      };
    case 'record':
      return step.lasts === 'scenario'
        ? draft
        : { ...draft, records: [...draft.records, { key: step.key, value: step.value }] };
    case 'setAsideKeys': {
      // Face-down keys are shuffled as at the table, so the order they are set aside in, which
      // the scenario page lists them by, says nothing of which colour is which.
      const keys = step.faceDown ? shuffledKeys(step.keys, env.pick) : step.keys;
      return {
        ...draft,
        keys: [...draft.keys, ...keys],
        faceDownKeys: step.faceDown ? [...draft.faceDownKeys, ...keys] : draft.faceDownKeys,
        // The keys are shuffled, so the first is a random one.
        keysOn:
          step.oneOn !== undefined && keys.length > 0
            ? [...draft.keysOn, { key: keys[0]!, on: step.oneOn }]
            : draft.keysOn,
      };
    }
    case 'startCounter':
      return { ...draft, counters: [...draft.counters, { name: step.name, value: step.value }] };
    case 'removeFromGame':
      return withoutCards(draft, step.codes);
    case 'byHand':
      return { ...draft, byHand: [...draft.byHand, step.textKey] };
  }
}

/** The tokens an `AddChaosTokensStep` adds on `difficulty`. */
export function chaosTokensAdded(
  step: AddChaosTokensStep,
  difficulty: Difficulty,
): readonly ChaosToken[] {
  return isTokenList(step.tokens) ? step.tokens : step.tokens[difficulty];
}

/** Whether an `AddChaosTokensStep` adds the same tokens on every difficulty. */
function isTokenList(tokens: AddChaosTokensStep['tokens']): tokens is readonly ChaosToken[] {
  // Array.isArray doesn't narrow a readonly array out of a union.
  return Array.isArray(tokens);
}

/** The draft with the step's map, its locations and its connections. */
function withMap(draft: SetupDraft, step: AddMapStep): SetupDraft {
  const zone: Zone = { kind: 'location', mapId: step.mapId };
  const withLocations = step.locations.reduce(
    (state, location) => withCard(state, location.code, zone, location.faceUp),
    draft,
  );
  const locations = withLocations.cards.slice(draft.cards.length);
  const drawn = step.fromDeck ? topOfDeck(withLocations, step.fromDeck) : [];
  checkCellsFree(
    [
      ...step.locations.flatMap(({ at }) => (at ? [at] : [])),
      ...drawn.flatMap(({ at }) => (at ? [at] : [])),
    ],
    step.emptySpace ?? [],
  );
  const map: MapSpec = {
    name: step.name,
    visible: step.visible ?? true,
    connections: (step.connections ?? []).map((connection) =>
      edge(locations, draft.cards, connection),
    ),
    // `withCard` appended one card per step location, in step order.
    layout: layoutOf([
      ...locations.map(({ id }, i) => ({ id, at: step.locations[i]?.at })),
      ...drawn,
    ]),
    ...(step.emptySpace && { emptySpace: step.emptySpace }),
  };
  const drawnIds = new Set(drawn.map(({ id }) => id));
  return {
    ...withLocations,
    cards: withLocations.cards.map((card) => (drawnIds.has(card.id) ? { ...card, zone } : card)),
    maps: { ...draft.maps, [step.mapId]: map },
  };
}

/**
 * Rejects empty space laid in a cell a location of the same map takes, as a location and empty
 * space never share a position (a scenario data error).
 */
function checkCellsFree(locationCells: readonly GridCell[], emptySpace: readonly GridCell[]): void {
  const taken = emptySpace.find((cell) => locationCells.some((at) => sameCell(at, cell)));
  if (taken) throw new CommandRejected({ code: 'setupCellTaken', at: taken });
}

/**
 * The top cards of the step's scenario deck, each with the cell it goes to. The deck must hold a
 * card for every cell.
 */
function topOfDeck(draft: SetupDraft, from: TopOfDeckLocations): readonly MapPlacement[] {
  const deck = draft.cards.filter((card) => sameZone(card.zone, scenarioDeck(from.deck)));
  if (deck.length < from.cells.length)
    throw new CommandRejected({
      code: 'setupDeckTooSmall',
      deck: from.deck,
      needed: from.cells.length,
      cards: deck.length,
    });
  return from.cells.map((at, index) => ({ id: deck[index]!.id, at }));
}

/** A card as far as resolving setup codes is concerned: a draft card or a card in the game. */
interface CodedCard {
  readonly id: InstanceId;
  readonly code: CardCode;
}

/**
 * The edge for a connection, each end resolved among the map's own location cards, or among the
 * cards earlier steps placed (`placed`) when the map has none of its code.
 */
function edge(
  locations: readonly CodedCard[],
  placed: readonly CodedCard[],
  connection: MapConnection,
): Edge {
  const end = (code: CardCode): InstanceId =>
    targetId(locations.some((card) => card.code === code) ? locations : placed, code);
  return { from: end(connection.from), to: end(connection.to), oneWay: connection.oneWay ?? false };
}

/** The draft with one new instance of `code` appended in `zone`, carrying `extra`'s tokens or investigator if given. */
function withCard(
  draft: SetupDraft,
  code: CardCode,
  zone: Zone,
  faceUp = false,
  extra?: Pick<StartingCard, 'tokens' | 'inFrontOf'>,
): SetupDraft {
  const id = newId(
    code,
    draft.cards.map((card) => card.code),
  );
  return {
    ...draft,
    cards: [...draft.cards, { id, code, zone, faceUp, ...extra }],
  };
}

/** `keys` in a random order, each place picked from the setup's stream (`SetupEnv.pick`). */
function shuffledKeys(keys: readonly Key[], pick: (bound: number) => number): Key[] {
  const remaining = [...keys];
  return keys.map(() => remaining.splice(pick(remaining.length), 1)[0]!);
}

/** The draft with the cards in `zone` in a random order; every other card keeps its place. */
function withShuffled(
  draft: SetupDraft,
  zone: Zone,
  pick: (bound: number) => number,
  bottom?: number,
): SetupDraft {
  const inZone = draft.cards.filter((card) => sameZone(card.zone, zone));
  // The draft lists a deck from the top, so the bottom cards are the zone's last ones.
  const shuffled = new Set(
    bottom === undefined ? inZone : inZone.slice(Math.max(0, inZone.length - bottom)),
  );
  const remaining = [...shuffled];
  return {
    ...draft,
    cards: draft.cards.map((card) =>
      shuffled.has(card) ? (remaining.splice(pick(remaining.length), 1)[0] ?? card) : card,
    ),
  };
}

/**
 * The draft with only the top `keep` cards left in `zone`, the others out of the game or set
 * aside.
 */
function withKept(
  draft: SetupDraft,
  zone: Zone,
  keep: number | undefined,
  rest: ShuffleStep['rest'],
): SetupDraft {
  if (keep === undefined) return draft;
  let left = keep;
  return {
    ...draft,
    cards: draft.cards.map((card) => {
      if (!sameZone(card.zone, zone)) return card;
      left -= 1;
      return left >= 0 ? card : { ...card, zone: { kind: rest ?? 'outOfGame' } };
    }),
  };
}

/** The draft with every copy of `codes` out of the game; each code needs a copy to remove. */
function withoutCards(draft: SetupDraft, codes: readonly CardCode[]): SetupDraft {
  const missing = codes.find((code) => !draft.cards.some((card) => card.code === code));
  if (missing !== undefined)
    throw new CommandRejected({ code: 'setupTargetNotFound', cardCode: missing });
  return {
    ...draft,
    cards: draft.cards.map((card) =>
      codes.includes(card.code) ? { ...card, zone: { kind: 'outOfGame' } } : card,
    ),
  };
}

/** The draft with the agenda or act `step.code` swapped for `step.with`, in its place. */
function withReplacedDeckCard(draft: SetupDraft, step: ReplaceDeckCardStep): SetupDraft {
  const inDeck = (card: DraftCard) =>
    card.code === step.code && (card.zone.kind === 'agendaDeck' || card.zone.kind === 'actDeck');
  if (!draft.cards.some(inDeck))
    throw new CommandRejected({ code: 'setupTargetNotFound', cardCode: step.code });
  return {
    ...draft,
    cards: draft.cards.map((card) =>
      inDeck(card)
        ? {
            ...card,
            code: step.with,
            id: newId(
              step.with,
              draft.cards.map((other) => other.code),
            ),
          }
        : card,
    ),
  };
}

/** The draft with one of the step's cards face down beneath each of its locations, in a random order. */
function dealtBeneath(
  draft: SetupDraft,
  step: DealBeneathStep,
  pick: (bound: number) => number,
): SetupDraft {
  const locations = isCodeList(step.beneath)
    ? step.beneath.map((code) => targetId(draft.cards, code))
    : locationsInPlayExcept(draft, step.beneath.eachLocationExcept);
  const encounterCards = drawWithoutReplacement(
    // The encounter deck, not a scenario's named second deck (The Wages of Sin's spectral deck).
    draft.cards
      .filter((card) => card.zone.kind === 'encounterDeck' && card.zone.deck === undefined)
      .map((card) => card.id),
    step.fromEncounterDeck ?? 0,
    pick,
  ).drawn;
  const dealt: readonly ({ code: CardCode } | { id: InstanceId })[] = [
    ...step.codes.map((code) => ({ code })),
    ...encounterCards.map((id) => ({ id })),
  ];
  if (dealt.length !== locations.length)
    throw new CommandRejected({
      code: 'setupDealMismatch',
      cards: dealt.length,
      locations: locations.length,
    });
  const { drawn } = drawWithoutReplacement(dealt, dealt.length, pick);
  return locations.reduce((state, hostId, index) => {
    const card = drawn[index];
    const zone: Zone = { kind: 'beneath', hostId };
    // Never undefined after the length check; the type only can't tell.
    if (card === undefined) return state;
    if ('code' in card) return withCard(state, card.code, zone);
    return {
      ...state,
      cards: state.cards.map((other) => (other.id === card.id ? { ...other, zone } : other)),
    };
  }, draft);
}

/** The locations the draft has put into play, in draft order, but those with codes `except`. */
function locationsInPlayExcept(draft: SetupDraft, except: readonly CardCode[]): InstanceId[] {
  return draft.cards
    .filter((card) => card.zone.kind === 'location' && !except.includes(card.code))
    .map((card) => card.id);
}

/** Whether `beneath` names its locations by code rather than as each location but some. */
function isCodeList(beneath: DealBeneathStep['beneath']): beneath is readonly CardCode[] {
  return Array.isArray(beneath);
}

/**
 * A readable, deterministic instance ID: the code plus a copy number
 * (`L1#1`, `L1#2`), so tests and saved games show which card is meant.
 */
function newId(code: CardCode, existingCodes: readonly CardCode[]): InstanceId {
  const copy = existingCodes.filter((other) => other === code).length + 1;
  return instanceId(`${code}#${copy}`);
}

/** The ID of the single card with `code` among `cards`. */
function targetId(cards: readonly CodedCard[], code: CardCode): InstanceId {
  const matches = cards.filter((card) => card.code === code);
  const [match] = matches;
  if (!match) throw new CommandRejected({ code: 'setupTargetNotFound', cardCode: code });
  if (matches.length > 1)
    throw new CommandRejected({ code: 'setupTargetAmbiguous', cardCode: code });
  return match.id;
}

/** The location an earlier `addMap` step drew in `cell`. */
function cellTargetId(draft: SetupDraft, cell: MapCell): InstanceId {
  const layout = draft.maps[cell.mapId]?.layout ?? {};
  const [id] = Object.entries(layout).find(([, at]) => sameCell(at, cell.at)) ?? [];
  if (id === undefined) throw new CommandRejected({ code: 'setupCellEmpty', ...cell });
  return id as InstanceId;
}

/** The draft with the step's tokens added to its target card. */
function withTokens(draft: SetupDraft, step: PlacedTokensStep, playerCount: number): SetupDraft {
  const id = targetId(draft.cards, step.target);
  const amount = resolveAmount(step.amount, playerCount);
  const onTheMap = draft.cards.some((card) => card.id === id && card.zone.kind === 'location');
  if (step.onlyOnTheMap && !onTheMap) return draft;
  return {
    ...draft,
    cards: draft.cards.map((card) =>
      card.id === id ? { ...card, tokens: addTokens(card.tokens, step.token, amount) } : card,
    ),
  };
}

/** Copy of `tokens` with `amount` more of `token`. */
function addTokens(
  tokens: StartingCard['tokens'],
  token: TokenKind,
  amount: number,
): StartingCard['tokens'] {
  return { ...tokens, [token]: (tokens?.[token] ?? 0) + amount };
}

/** The draft with every one of `investigators` at `locationId`. */
function moveInvestigators(
  draft: SetupDraft,
  locationId: InstanceId,
  investigators: readonly InvestigatorId[],
): SetupDraft {
  return {
    ...revealed(draft, locationId),
    investigatorLocations: Object.fromEntries(investigators.map((id) => [id, locationId])),
  };
}

/** The draft with `locationId` revealed, as an investigator entering an unrevealed location reveals it. */
function revealed(draft: SetupDraft, locationId: InstanceId): SetupDraft {
  return {
    ...draft,
    cards: draft.cards.map((card) => (card.id === locationId ? { ...card, faceUp: true } : card)),
  };
}

/**
 * The draft with the step's locations dealt in front of the investigators, one each in player
 * order, and each investigator at one of their own, both picked with the setup's seed.
 */
function dealtInFront(draft: SetupDraft, step: DealInFrontStep, env: SetupEnv): SetupDraft {
  if (step.count > step.codes.length)
    throw new CommandRejected({
      code: 'setupDealInFrontMismatch',
      count: step.count,
      cards: step.codes.length,
    });
  const { drawn } = drawWithoutReplacement(step.codes, step.count, env.pick);
  const zone: Zone = { kind: 'location', mapId: step.mapId };
  const dealt = drawn.reduce((state, code, index) => {
    const inFrontOf = env.investigators[index % env.investigators.length];
    return withCard(state, code, zone, false, inFrontOf && { inFrontOf });
  }, draft);
  return env.investigators.reduce((state, investigator) => {
    const own = state.cards.slice(draft.cards.length).filter((c) => c.inFrontOf === investigator);
    const start = own[env.pick(own.length)];
    if (!start) return state;
    return {
      ...revealed(state, start.id),
      investigatorLocations: { ...state.investigatorLocations, [investigator]: start.id },
    };
  }, dealt);
}

/** The card with the clues a revealed location gets added to its tokens. */
function withRevealClues(card: DraftCard, env: SetupEnv): DraftCard {
  if (card.zone.kind !== 'location' || !card.faceUp) return card;
  const printed = cardStats(env.ctx.cards, card.code).clues;
  const clues = printed ? resolveValue(printed, env.playerCount) : 0;
  if (clues === 0) return card;
  return { ...card, tokens: addTokens(card.tokens, 'clue', clues) };
}

/** Codes of the encounter deck cards, one entry per copy, in set and db order. */
function encounterDeckCards(
  sets: readonly EncounterSetCode[],
  exclude: readonly CardCode[],
  env: SetupEnv,
): CardCode[] {
  return sets
    .flatMap((set) => encounterSetCards(env.ctx, set))
    .filter((stats) => ENCOUNTER_DECK_TYPES.has(stats.typeCode) && !exclude.includes(stats.code))
    .flatMap((stats) => {
      const copies = Math.max(0, (stats.quantity ?? 1) - (env.usedCopies.get(stats.code) ?? 0));
      return Array.from({ length: copies }, () => stats.code);
    });
}

/** The definitions in an encounter set; rejects an empty (unknown) set. */
function encounterSetCards(ctx: EngineContext, set: EncounterSetCode): readonly CardStats[] {
  const cards = ctx.cards.encounterSet(set);
  if (cards.length === 0)
    throw new CommandRejected({ code: 'unknownEncounterSet', encounterCode: set });
  return cards;
}

/**
 * How many copies of each code the scenario puts on the table outside the
 * encounter deck. Counted over all steps, so the deck excludes a set-aside
 * enemy whether it is set aside before or after the deck is built.
 */
function usedCopies(def: ScenarioDefinition, steps: readonly PlacingStep[]): Map<CardCode, number> {
  const codes = [
    ...def.agendaDeck,
    ...def.actDeck,
    ...(def.furtherAgendaDecks ?? []).flat(),
    ...(def.furtherActDecks ?? []).flat(),
    ...steps.flatMap(stepCodes),
  ];
  const counts = new Map<CardCode, number>();
  for (const code of codes) counts.set(code, (counts.get(code) ?? 0) + 1);
  return counts;
}

/** Codes of the cards a step creates (other than encounter deck cards). */
function stepCodes(step: PlacingStep): readonly CardCode[] {
  switch (step.kind) {
    case 'addMap':
      return step.locations.map((location) => location.code);
    case 'spawn':
    case 'nextToDeck':
      return [step.code];
    case 'setAside':
    case 'victoryDisplay':
    case 'shuffleIntoEncounterDeck':
    case 'scenarioDeck':
    case 'dealBeneath':
    case 'dealInFront':
      return step.codes;
    case 'replaceDeckCard':
      return [step.with];
    case 'attach':
      return [step.code];
    default:
      return [];
  }
}
