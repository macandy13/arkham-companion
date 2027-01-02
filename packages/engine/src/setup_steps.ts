import type { Key, KeyColour } from './keys';
import type { FloodLevel } from './flood';
import { type LogCondition, type StoryValue } from './campaign/campaign_log';
import { type TokenAmount } from './cards';
import { type StageDeck } from './commands';
import {
  type CardCode,
  type EncounterSetCode,
  type InstanceId,
  type MapId,
  type CounterName,
} from './ids';
import { type GridCell } from './map';
import type { ChaosToken, Difficulty, TokenKind } from './state';
import { type ScenarioDeck, type Zone } from './zone';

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
 * Places barriers between pairs of locations in play (In Too Deep: "Place 24 barriers … between
 * these locations, as shown"), `count` between the two each entry names by card code
 * (`Board.barriers`). Each pair must be connected once the game starts.
 */
export interface PlaceBarriersStep {
  kind: 'placeBarriers';
  barriers: readonly BarriersByCode[];
}

/** The barriers a `PlaceBarriersStep` puts between two locations named by code. */
export interface BarriersByCode {
  between: readonly [CardCode, CardCode];
  count: number;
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
export type PlacedTokensStep = PlaceTokensStep & { amount: TokenAmount };

/**
 * Spawns an enemy at the location with code `at` (see `spawnZone`), with `tokens` on it: a
 * forced "after it enters play" ability still triggers during setup (Acolyte's doom, FAQ), and
 * setup places what it would. Any other card it puts into play at that location the same way
 * ("Put the Fishing Vessel story asset into play at Churning Waters", Devil Reef). `at` may name
 * the cell of a map an earlier `addMap` step drew a location into instead, for a location setup
 * took from a shuffled deck ("Each vehicle that is boarded … begins play at the front Old
 * Innsmouth Road location", Horror in High Gear).
 */
export interface SpawnStep {
  kind: 'spawn';
  code: CardCode;
  at: CardCode | MapCell;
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
  /**
   * The vehicle (`CardStats.vehicle`) of this code they begin in, which an earlier step put at
   * that location ("Put the Fishing Vessel story asset into play at Churning Waters. Each
   * investigator begins play in the Fishing Vessel", Devil Reef). `bySeat` names each
   * investigator's own, in player order, for a setup whose players choose where each of them
   * boards ("Each investigator begins play in the vehicle they chose to board", Horror in High
   * Gear, whose setup question picks the seating); no vehicle takes more than its `limit`.
   */
  inVehicle?: CardCode | { readonly bySeat: readonly CardCode[] };
  /**
   * The location is revealed once the game has started, as a location revealed in play, instead
   * of lying face up from the start, so its "when revealed" effects resolve: "Trigger that
   * location's Road X keyword when it is revealed" (Horror in High Gear).
   */
  revealsInPlay?: true;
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
 * Face up, they may go onto a location in play instead (`on`).
 */
export type SetAsideKeysStep = {
  kind: 'setAsideKeys';
  keys: readonly Key[];
} & (
  | {
      faceDown?: undefined;
      oneOn?: undefined;
      takenByChoice?: undefined;
      /**
       * The keys go face up onto the location in play with this code as the game starts: "Check
       * the 'Possible Hideouts' section of the Campaign Log for the location that is underlined.
       * Place the black key on that location" (In Too Deep).
       */
      on?: CardCode;
    }
  | {
      faceDown?: undefined;
      oneOn?: undefined;
      on?: undefined;
      /**
       * An investigator of the players' choice takes control of each of the keys as the game
       * starts: "Because the investigators possess the key to Y'ha-nthlei, choose an investigator
       * to take control of the blue key" (Into the Maelstrom). They are set aside face up, and the
       * game opens with one question per key to the group, naming each investigator
       * (`StartScenario.keysTakenByChoice`).
       */
      takenByChoice: true;
      keys: readonly KeyColour[];
    }
  | {
      faceDown: true;
      takenByChoice?: undefined;
      /**
       * One of the face-down keys, picked at random, goes face down onto the location in play
       * with this code as the game starts: the starting location's "After Unfamiliar Chamber is
       * revealed: Randomly choose 1 of the set-aside facedown keys and place it on Unfamiliar
       * Chamber" (The Pit of Despair), which it is at setup, as the investigators begin there.
       */
      oneOn?: CardCode;
      on?: undefined;
    }
);

/** A key the game starts with on a location in play (`SetAsideKeysStep.oneOn` face down, `on` face up). */
export interface KeyOnLocation {
  readonly key: Key;
  /** The location, resolved from the step's card code once every setup step has placed its cards. */
  readonly on: InstanceId;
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
 * Zealot's doom as it enters play). There are at least `count` codes and locations. A location
 * may be a map cell, as in `SpawnStep.at`, and named more than once to take more than one enemy
 * ("search the gathered encounter sets for 2 random [[Vehicle]] enemies. Spawn each of those
 * enemies at the rearmost location", Horror in High Gear).
 */
export interface SpawnAtRandomStep {
  kind: 'spawnAtRandom';
  codes: readonly CardCode[];
  count: TokenAmount;
  at: readonly (CardCode | MapCell)[];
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
export type PlacingStep =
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
  | PlaceBarriersStep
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
