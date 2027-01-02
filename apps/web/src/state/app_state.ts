import type {
  Reliance,
  BoardView,
  CampaignCommand,
  CampaignDefinition,
  CampaignDefinitionId,
  CampaignId,
  CampaignLog,
  CampaignSummary,
  Difficulty,
  EncounterCardView,
  EngineContext,
  GameId,
  GameState,
  GameSummary,
  InterludeDefinition,
  InvestigatorId,
  InvestigatorSeat,
  LoggedEvent,
  StepProposal,
  ReplaceInvestigator,
  Rejection,
  ScenarioOutcome,
  ScenarioContext,
  ScenarioId,
  StepNotice,
  StoredCampaignEvent,
  CardStats,
  CardName,
  InstanceId,
} from '@arkham/engine';
import { type GameActions } from './gameActions';
import { type SkippedEffect } from './gameSession';
import type { DrawnCard } from '../encounter/drawnCards';
import type { NewLocation } from '../map/newLocations';
import { type CampaignEntry, type ScenarioEntry } from '../scenarios/scenarioCatalog';

/** Everything the new game wizard has decided; input to `AppState.startScenario`. */
interface ScenarioStart {
  /** Name shown in the game list. */
  title: string;
  /**
   * The scenario to set up (`scenario`) and its card data. Its `CardDb` must hold the seated
   * investigators' cards, since `compileSetup` takes their stats from it. The same context runs
   * the game, so the definition is given once and its reference card and modifiers come with it.
   */
  ctx: ScenarioContext;
  difficulty: Difficulty;
  /** Seeds the game's RNG; chosen by the caller because the engine never reads randomness itself. */
  seed: number;
  /** In seat order; the first one is the lead investigator. */
  investigators: readonly InvestigatorSeat[];
  /** The players' answer to each setup question the scenario asks (`SetupOptions.choices`). */
  choices?: Readonly<Record<string, string>>;
  /**
   * How much the players rely on the helpers: the game's own, or the campaign's for all its games.
   * `DEFAULT_RELIANCE` if left out.
   */
  reliance?: Reliance;
}

/**
 * Everything the wizard's campaign path has decided; input to `AppState.startCampaign`. The
 * `ScenarioStart` part is the first game: `ctx` is the first scenario's, and its `CardDb` also
 * gives `StartCampaign` the team's printed stats.
 */
export interface CampaignStart extends ScenarioStart {
  /** The campaign to start; its first scenario must be `ctx.scenario`. */
  definition: CampaignDefinition;
  /** Name shown in the campaign list. */
  campaignTitle: string;
  /**
   * The first game's seats when its scenario is played by stand-ins (`ScenarioDefinition.standIns`):
   * one per team member, in seat order. `investigators` stay the campaign's team.
   */
  standIns?: readonly InvestigatorSeat[];
}

/**
 * The next scenario of a stored campaign, as the campaign screen sets it up; input to
 * `AppState.startNextScenario`. The difficulty, chaos bag, trauma and team come from the log.
 */
export interface NextScenarioStart {
  campaignId: CampaignId;
  /** Name shown in the game list. */
  title: string;
  /**
   * The log's next scenario (`campaign.findCurrentScenarioId`) and its card data, whose `CardDb`
   * must hold the team's investigator cards, as for `ScenarioStart.ctx`.
   */
  ctx: ScenarioContext;
  /** Seeds the game's RNG; chosen by the caller because the engine never reads randomness itself. */
  seed: number;
  /**
   * A newcomer for each killed or insane team member, written into the log before setup; `ctx`
   * holds their cards too.
   */
  replacements: readonly ReplaceInvestigator[];
  /** The players' answer to each setup question the scenario asks (`SetupOptions.choices`). */
  choices?: Readonly<Record<string, string>>;
}

/** The campaign on the campaign screen, as `AppState.openCampaign` loaded it. */
interface OpenCampaign {
  campaignId: CampaignId;
  title: string;
  /** Always the result of replaying the campaign's stored event log. */
  log: CampaignLog;
  /** When the campaign ended (`CampaignSummary.endedAt`); absent while it goes on. */
  endedAt?: number;
  /** The campaign's games, most recently played first. */
  games: GameSummary[];
  /** The interlude due before the next scenario (`campaign.findDueInterlude`), if any. */
  interlude?: InterludeDefinition;
  /** `CampaignEntry.storyKey` of its campaign, which names its records and interludes. */
  storyKey?: string;
}

/**
 * One resolution of the ended game's scenario and what it would write into the campaign log
 * (`campaign.askResolution` for that outcome): the log changes in the order the resolution lists
 * them, then the trauma of the game's defeats.
 */
export interface ResolutionOption {
  outcome: ScenarioOutcome;
  /**
   * The resolution's proposal for the players' `answers` to its questions so far: its next
   * question, or its changes once every question it asks has an answer. A function because the
   * changes can hang on the answers (Union and Disillusion's "Is Carl Sanford good?" leads to
   * Resolution 2's steps or Resolution 3's), so they can't be worked out ahead.
   */
  propose: (answers: readonly number[]) => StepProposal;
}

/**
 * What an ended game writes into its campaign log, for the players to confirm
 * (`AppState.writeResolution`): every resolution of its scenario with its changes, so the players
 * can pick another one than the game reached if they played the ending differently. A standalone
 * game has one too, shown without a log to write.
 */
export interface PendingResolution {
  /** The resolution the game ended with (`campaign.gameOutcome`), which `options` holds. */
  reached: ScenarioOutcome;
  /** The scenario's resolutions in the guide's order, then "no resolution". */
  options: readonly ResolutionOption[];
  /** The campaign the resolution writes into; absent for a standalone game. */
  campaignId?: CampaignId;
  /** The ended game's scenario, which names the dialog. */
  scenarioId: ScenarioId;
  /** The campaign record the game played with (`GameState.campaign`), which words the changes. */
  campaign: GameState['campaign'];
}

/** The game on the play screen, as `AppState.openGame` loaded it and `AppState.actions` keep it. */
export interface OpenGame {
  gameId: GameId;
  /** Always the result of replaying the game's stored event log. */
  state: GameState;
  /**
   * Whether the game can be played: its scenario is in the catalog, which rebuilds the rules its
   * steps run with. A game not set up yet, or one imported from a newer app, can only be shown.
   */
  playable: boolean;
  /**
   * The screen's selectors: `state` read in game language (`BoardView`), e.g. names, the doom in
   * play against the agenda's threshold, the act's clues. Only a playable game has one, since
   * reading names and thresholds needs its scenario's cards.
   */
  board?: BoardView;
  /**
   * The game's log so far and the rules that name its cards, which the log dialog tells
   * (`gameLog`). Only a playable game has one, like `board`.
   */
  log?: GameLogSource;
  /** i18n key of the scenario's name (`ScenarioEntry.nameKey`); a playable game always has one. */
  scenarioNameKey?: string;
  /**
   * How much the players rely on the helpers, which decides the notices shown (`showsNotice`): the
   * campaign's for a game of a campaign, else the game's own (`AppState.setReliance`).
   */
  reliance: Reliance;
  /**
   * True while an action or undo is queued or running. Actions act on the turn in progress and
   * the first open decision, so the screen disables them meanwhile: a second tap would hit
   * whatever is open next.
   */
  busy: boolean;
  /** Whether `actions.undo` has a step to take back; the scenario start is never taken back. */
  canUndo: boolean;
  /** Why the last action was refused, until the next action or `dismissRejection`. */
  rejection?: Rejection;
  /**
   * What the last action left for the players to read, until the next action or `dismissNotice`:
   * the effects it skipped for them to do by hand, and the encounter cards it drew or placed.
   * Empty when it left nothing.
   */
  notices: readonly OpenNotice[];
  /** What the players are choosing on the map (`AppState.startPick`), until they tap or cancel. */
  picking?: MapPick;
  /**
   * The resolution the ended game proposes, until it is written into the campaign log. Absent
   * while the game goes on, once its campaign has moved past its scenario, and for a scenario
   * without resolutions.
   */
  resolution?: PendingResolution;
  /**
   * The campaign whose log already holds the ended game's scenario (`writtenIn`): the game was
   * played on after its resolution was written, here by undoing its end, and ended again. Nothing
   * is left to write, so the screen sends the players to the log instead of leaving them at the
   * board. Absent while the game goes on and while `resolution` waits to be written.
   */
  inLog?: CampaignId;
}

/** A notice of the last step (`OpenGame.notices`), by the `StepNotice` it is stored as. */
export type OpenNotice =
  | { kind: 'skippedEffects'; effects: readonly SkippedEffect[] }
  | { kind: 'drawnCards'; cards: readonly DrawnCard[] }
  | { kind: 'newLocations'; locations: readonly NewLocation[] };

/** The open game's notice of kind `kind`, if its last step left one. */
export function noticeOf<K extends OpenNotice['kind']>(
  open: OpenGame,
  kind: K,
): Extract<OpenNotice, { kind: K }> | undefined {
  return open.notices.find(
    (notice): notice is Extract<OpenNotice, { kind: K }> => notice.kind === kind,
  );
}

/**
 * A choice the players make by a tap on the map (`OpenGame.picking`): where the enemy `enemy`
 * spawns, the free place where the location `location` goes into play, the location the card
 * `card` is attached to (a treachery that says "attach to …", MH.3b), the free place of its map
 * the location `location` moves to (`MoveLocationOnMap`), or where a card effect moves the
 * investigator `investigator`. One at a time, so a tap never answers a pick the map
 * doesn't show.
 */
export type MapPick =
  | { kind: 'spawn'; enemy: EncounterCardView }
  | { kind: 'place'; location: EncounterCardView }
  | { kind: 'attach'; card: { id: InstanceId; name: CardName } }
  | { kind: 'moveLocation'; location: { id: InstanceId; name: CardName } }
  | { kind: 'moveByCard'; investigator: InvestigatorId };

/**
 * A game's log (`GameSession.entries`) with when its steps were stored (`GameSession.stepTimes`),
 * the rules it is played with (`GameSession.ctx`) and the state it led to.
 */
export interface GameLogSource {
  readonly ctx: EngineContext;
  /** The game's state now, which names the log's cards and investigators. */
  readonly state: GameState;
  readonly entries: readonly LoggedEvent[];
  readonly stepTimes: ReadonlyMap<string, number>;
}

/** Looks a scenario up by id; `findScenario` in the app, a stub in tests. */
export type ScenarioLookup = (id: ScenarioId) => ScenarioEntry | undefined;

/** Looks a campaign up by its definition's id; `findCampaign` in the app, a stub in tests. */
export type CampaignLookup = (id: CampaignDefinitionId) => CampaignEntry | undefined;

/**
 * What `AppState.writtenResolution` wrote into the campaign log: a resolution, an interlude or the
 * players' own corrections (`correctCampaign`).
 */
export type WrittenKind = 'resolution' | 'interlude' | 'correction';

/** UI-facing state: the persisted game and campaign lists plus the currently open game. */
export interface AppState {
  games: GameSummary[];
  campaigns: CampaignSummary[];
  /** Open game, if any. */
  current?: OpenGame;
  /** Open campaign, if any; `null` once `openCampaign` found no such campaign. */
  campaign?: OpenCampaign | null;
  /**
   * The resolution `writeResolution` or the interlude `writeInterlude` wrote last (`kind`), which
   * the campaign screen offers to take back (`undoResolution`) until the players dismiss it. `seq`
   * is the campaign log's last event after the write, so an undo never takes back a later change
   * instead.
   */
  writtenResolution?: {
    readonly campaignId: CampaignId;
    readonly seq: number;
    readonly kind: WrittenKind;
  };
  /** Reloads the game and campaign lists from the `GameStore`. */
  refresh(): Promise<void>;
  /** Creates an empty game, reloads the list and opens it. */
  newGame(): Promise<GameId>;
  /**
   * Sets a scenario up as a new saved game (`startGame`) and opens it. Rejects with
   * `CommandRejected` for invalid scenario data before anything is stored. Every game the players
   * start, standalone or of a campaign, is played at the app's table (`SetupOptions.atTable`):
   * it reads each reverse side as a deck advances, shows each drawn enemy before it spawns and
   * confirms the upkeep draw before the resources; a replayed play tester run does none of these,
   * as its bot answered none.
   */
  startScenario(start: ScenarioStart): Promise<GameId>;
  /**
   * Starts a campaign (`StartCampaign` on a new campaign log) and sets its first scenario up from
   * that log as a new saved game of the campaign, then opens the game. A campaign that opens with
   * a prologue (an interlude due before the first scenario) gets no game yet, as the prologue may
   * change what comes first (The Dunwich Legacy's choice of opener) and what the players carry
   * into it (The Forgotten Age's supplies): the campaign log reads it and then sets the first
   * scenario up, so the promise holds no game id then. Rejects with
   * `CampaignCommandRejected` for an invalid team or `CommandRejected` for invalid scenario data
   * before anything is stored.
   */
  startCampaign(start: CampaignStart): Promise<GameId | undefined>;
  /**
   * Sets the campaign's next scenario up from its stored log as a new game of the campaign, the
   * team in the log's order (the first is the lead investigator), and opens it. Its
   * `replacements` go into the log first, as the players chose them even if setup then fails.
   * Rejects with `CampaignCommandRejected` and stores nothing for a refused replacement, and with
   * `CommandRejected` before the game is stored if the log's next scenario is another one or a
   * killed or insane team member is left without a replacement.
   */
  startNextScenario(start: NextScenarioStart): Promise<GameId>;
  /**
   * Ends the campaign as lost (`EndCampaign`), when no investigator is left to replace a killed
   * or insane one, and reloads the open campaign.
   */
  loseCampaign(campaignId: CampaignId): Promise<void>;
  openGame(gameId: GameId): Promise<void>;
  /** Loads a campaign's log and its games for the campaign screen (`campaign`). */
  openCampaign(campaignId: CampaignId): Promise<void>;
  /**
   * Reads a stored game's log without opening the game, so the campaign log can show how each of
   * its scenarios went; the open game stays as it is. Resolves to nothing for a game that is not
   * stored or whose scenario this build doesn't know.
   */
  readGameLog(gameId: GameId): Promise<GameLogSource | undefined>;
  /**
   * Reads a campaign's stored event log, each step with its time and cause, for the log page's
   * history (`CampaignHistoryDialog`); the open campaign stays as it is.
   */
  readCampaignHistory(campaignId: CampaignId): Promise<readonly StoredCampaignEvent[]>;
  /**
   * Writes the open game's resolution into its campaign log as one undo step
   * (`campaign.applyResolution`): `outcome` is the resolution the players read, one of
   * `current.resolution.options`, and `confirmed` the commands they kept of its changes, as they
   * edited them. Afterwards the game has no pending resolution.
   * Rejects with `CampaignCommandRejected` and writes nothing if one of them is refused, and
   * rejects for a game without a pending resolution of a campaign.
   */
  writeResolution(outcome: ScenarioOutcome, confirmed: readonly CampaignCommand[]): Promise<void>;
  /**
   * Writes the open campaign's due interlude (`campaign.interlude`) into its log as one undo step
   * (`campaign.applyInterlude`), `confirmed` the commands the players kept of its changes, and
   * reloads the campaign, which then has no interlude due. Rejects with `CampaignCommandRejected`
   * and writes nothing if one of them is refused, and rejects without an interlude due.
   */
  writeInterlude(confirmed: readonly CampaignCommand[]): Promise<void>;
  /**
   * Writes the players' corrections of the open campaign's log (the log page's Adjust dialog,
   * `campaign.correctionCommands`) as one undo step, all or none, and reloads the campaign; the
   * Undo toast offers to take them back (`writtenResolution` of kind `correction`). Rejects with
   * `CampaignCommandRejected` and writes nothing if one of them is refused.
   */
  correctCampaign(commands: readonly CampaignCommand[]): Promise<void>;
  /**
   * Takes `writtenResolution` back out of its campaign log (`GameStore.undoLastCampaign`), so its
   * game proposes the resolution again. Rejects with `SeqConflictError` and changes nothing if the
   * log has changed since.
   */
  undoResolution(): Promise<void>;
  /** Forgets `writtenResolution` once the players have read that it is in the log. */
  dismissWrittenResolution(): void;
  /**
   * What the play screen can do to the open game (`GameActions`). Each action is stored before
   * the new state shows; a refused one stores nothing and sets `current.rejection`. Actions run
   * one after another in the order they were sent, so two quick taps never both build on the
   * same state. They reject if the open game is not `playable`.
   */
  actions: GameActions;
  /** Clears `current.rejection` once the screen has shown it. */
  dismissRejection(): void;
  /**
   * Clears the notice of kind `notice` from `current.notices` once the players have read it, and
   * stores that, so the game opened again doesn't show it (`GameSession.dismissNotice`).
   */
  dismissNotice(notice: StepNotice): void;
  /** Lets the players make `pick` on the map (`current.picking`), ending any other pick. */
  startPick(pick: MapPick): void;
  /** Ends the pick on the map, after a tap or a cancel. */
  cancelPick(): void;
  /** Renames a saved game and reloads the list. */
  renameGame(gameId: GameId, title: string): Promise<void>;
  /**
   * Changes how much the players rely on the helpers in the open game: its campaign's level, which
   * all its games follow, or the standalone game's own. Not a step, so undo never takes it back.
   */
  setReliance(reliance: Reliance): Promise<void>;
  /** Copies a saved game under `title` and reloads the list; returns the copy's id. */
  duplicateGame(gameId: GameId, title: string): Promise<GameId>;
  /** Deletes a saved game and reloads the list; closes it if it is the open one. */
  deleteGame(gameId: GameId): Promise<void>;
  /** Renames a campaign, the open one too, and reloads the list. */
  renameCampaign(campaignId: CampaignId, title: string): Promise<void>;
  /**
   * Deletes a campaign with its log and its games and reloads the list; closes the open game if it
   * is one of them, and the campaign if it is open.
   */
  deleteCampaign(campaignId: CampaignId): Promise<void>;
  /** JSON export text of a saved game (metadata, events, `stateVersion`). Rejects for unknown games. */
  exportGame(gameId: GameId): Promise<string>;
  /**
   * JSON export text of a campaign with its log and the games of its scenarios
   * (`serialiseCampaignExport`). Rejects for unknown campaigns.
   */
  exportCampaign(campaignId: CampaignId): Promise<string>;
  /**
   * Restores a saved game, or a campaign with its games, from export text under new ids and
   * reloads the lists; says which it was and its new id. Rejects with a `GameImportError` if the
   * text is not a valid export of this or an older version.
   */
  importFile(text: string): Promise<ImportedFile>;
}

/** What `AppState.importFile` restored: a game or a campaign, under its new id. */
export type ImportedFile =
  | { readonly kind: 'game'; readonly gameId: GameId }
  | { readonly kind: 'campaign'; readonly campaignId: CampaignId };

/**
 * The card data a game adds to its scenario's from the downloaded catalog: the player weaknesses
 * an investigator can draw (`DrawWeakness`, `catalogWeaknessCards`) and the assets with health or
 * sanity the players put into play (`PutAssetIntoPlay`, `catalogSoakAssetCards`).
 */
export type CatalogCards = () => Promise<readonly CardStats[]>;
