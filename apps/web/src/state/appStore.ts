import { createStore, type StoreApi } from 'zustand/vanilla';
import type {
  Reliance,
  BoardView,
  CampaignCommand,
  CampaignDefinition,
  CampaignDefinitionId,
  CampaignExecuteResult,
  CampaignId,
  CampaignLog,
  CampaignSummary,
  Difficulty,
  EncounterCardView,
  EngineContext,
  GameId,
  GameState,
  GameStore,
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
  CardStats,
  CardName,
  InstanceId,
} from '@arkham/engine';
import {
  DEFAULT_RELIANCE,
  PlayTable,
  campaign,
  campaignId as toCampaignId,
  cardDbFrom,
  cardDbWith,
  emptyState,
} from '@arkham/engine';
import { gameActions, type GameActions } from './gameActions';
import { GameSession, startGame, type PlayStep, type SkippedEffect } from './gameSession';
import type { DrawnCard } from '../encounter/drawnCards';
import type { NewLocation } from '../map/newLocations';
import {
  findCampaign,
  findScenario,
  type CampaignEntry,
  type ScenarioEntry,
} from '../scenarios/scenarioCatalog';
import { seatsFor } from '../wizard/seating';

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
interface CampaignStart extends ScenarioStart {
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

/** The open game's log as `played` holds it now. */
function logSourceOf(played: GameSession): GameLogSource {
  return {
    ctx: played.ctx,
    state: played.state,
    entries: played.entries,
    stepTimes: played.stepTimes,
  };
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
   * start, standalone or of a campaign, reads each reverse side as a deck advances
   * (`SetupOptions.readsReverseSides`), shows each drawn enemy before it spawns
   * (`SetupOptions.asksDrawnEnemies`) and confirms the upkeep draw before the resources
   * (`SetupOptions.confirmsUpkeepDraws`); a replayed play tester run does none of these, as its bot
   * answered none.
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

/** The games of campaign `campaignId`, most recently played first. */
async function gamesOf(gameStore: GameStore, campaignId: CampaignId): Promise<GameSummary[]> {
  return (await gameStore.listGames()).filter((game) => game.campaignId === campaignId);
}

/**
 * The card data a game adds to its scenario's from the downloaded catalog: the player weaknesses
 * an investigator can draw (`DrawWeakness`, `catalogWeaknessCards`) and the assets with health or
 * sanity the players put into play (`PutAssetIntoPlay`, `catalogSoakAssetCards`).
 */
export type CatalogCards = () => Promise<readonly CardStats[]>;

/**
 * The rules a game of the catalog's scenario `entry` runs with: its definition, its cards and
 * the catalog's `catalogCards`.
 */
function contextFor(entry: ScenarioEntry, catalogCards: readonly CardStats[]): ScenarioContext {
  // Investigator cards are not needed: after setup the engine reads investigators from the state.
  // A scenario's own card wins over the catalog's of the same code: it carries the encounter set,
  // quantity and abilities the scenario was written with.
  const added = catalogCards.filter((card) => entry.cards.get(card.code) === undefined);
  return { cards: cardDbWith(entry.cards, added), scenario: entry.definition };
}

/**
 * `catalogCards()`, or none when the catalog can't be loaded: a game in which nobody has drawn a
 * weakness still opens, one that has can't replay its draw and opens unplayable.
 */
async function loadCatalogCards(catalogCards: CatalogCards): Promise<readonly CardStats[]> {
  try {
    return await catalogCards();
  } catch (error) {
    console.warn('Could not load the catalog cards; games open without weaknesses.', error);
    return [];
  }
}

/**
 * The new campaign log of `start` under `campaignId` (`StartCampaign`), with the first game's setup
 * checked against it. Pure, so it can run before anything is stored; throws
 * `CampaignCommandRejected` for an invalid team and `CommandRejected` for invalid scenario data.
 */
function startCampaignLog(start: CampaignStart, campaignId: CampaignId): CampaignExecuteResult {
  const { definition, ctx, difficulty, seed, investigators, standIns, choices } = start;
  const command = campaign.compileStart(definition, {
    campaignId,
    difficulty,
    investigators: investigators.map((seat) => seat.code),
  });
  const result = campaign.executeCommand({ cards: ctx.cards }, campaign.createEmptyLog(), command);
  PlayTable.setUp(ctx, {
    campaign: result.log,
    seed,
    investigators: standIns ?? investigators,
    ...(choices && { choices }),
  });
  return result;
}

/**
 * The campaign `campaignId` whose `log` has written the end of `state`, an ended game, already
 * (`OpenGame.inLog`); `undefined` for a game that goes on, a standalone one, and one whose
 * resolution is still to be written.
 */
function writtenIn(
  state: GameState,
  campaignId: CampaignId | undefined,
  log: CampaignLog | undefined,
): CampaignId | undefined {
  if (state.meta.ended !== true || campaignId === undefined || log === undefined) return undefined;
  // As `pendingResolution` tells it: the log played more than the game's copy of it from setup.
  const written = log.playedScenarios.length > (state.campaign?.playedScenarios.length ?? 0);
  return written ? campaignId : undefined;
}

/**
 * The resolution `state` proposes (`PendingResolution`), if it has ended and is not yet in the
 * campaign log: `log` is its campaign's log, absent for a standalone game. A log whose current
 * scenario is another one has written this game already, and so has one that played more
 * scenarios than the game's copy of it from setup: a replay keeps the scenario current.
 */
function pendingResolution(
  ctx: ScenarioContext,
  state: GameState,
  log: CampaignLog | undefined,
): PendingResolution | undefined {
  const resolutions = ctx.scenario.resolutions;
  if (resolutions === undefined) return undefined;
  if (log && campaign.findCurrentScenarioId(log) !== state.meta.scenarioId) return undefined;
  if (log && log.playedScenarios.length > (state.campaign?.playedScenarios.length ?? 0))
    return undefined;
  const reached = campaign.gameOutcome(state);
  const outcomes: ScenarioOutcome[] = [
    ...campaign.resolutionIds(resolutions).map((id) => ({
      kind: 'resolution' as const,
      id,
    })),
    { kind: 'noResolution' },
  ];
  const options = outcomes.flatMap((outcome): ResolutionOption[] => {
    const propose = (answers: readonly number[]) =>
      campaign.askResolution(ctx, state, resolutions, outcome, answers);
    const first = propose([]);
    if (first === undefined) return [];
    return [
      {
        outcome,
        // Only the game and the outcome decide whether there is a proposal, never the answers.
        propose: (answers) => {
          const proposal = propose(answers);
          if (proposal === undefined)
            throw new Error(
              `The resolution proposed nothing for the answers ${answers.join(', ')}`,
            );
          return proposal;
        },
      },
    ];
  });
  // Only a game that ended with a resolution its scenario defines has anything to propose.
  if (!options.some((option) => campaign.sameOutcome(option.outcome, reached))) return undefined;
  return {
    reached,
    options,
    campaignId: log?.campaignId,
    scenarioId: state.meta.scenarioId,
    campaign: state.campaign,
  };
}

/**
 * Builds the app store around a `GameStore`. It is a factory (not a singleton)
 * so tests can inject an in-memory database and their own scenarios; the app
 * never touches IndexedDB directly (CLAUDE.md ground rules). It plays the
 * game only through `startGame` and a `GameSession`, never by running commands itself.
 */
export function createAppStore(
  gameStore: GameStore,
  scenarios: ScenarioLookup = findScenario,
  campaigns: CampaignLookup = findCampaign,
  catalogCards: CatalogCards = async () => [],
): StoreApi<AppState> {
  return createStore<AppState>((set, get) => {
    // Each step must see the state its predecessor left, so they run strictly one at a time.
    let stepQueue = Promise.resolve();
    // The table behind `current`; mutable, so it stays out of the published state.
    let session: GameSession | undefined;
    // The campaign log of `current`'s game as stored, absent for a standalone one: each step
    // that ends the game proposes its resolution against it.
    let campaignLog: CampaignLog | undefined;
    // The campaign `current`'s game belongs to, if any.
    let currentCampaignId: CampaignId | undefined;
    // Actions and undos sent but not finished; `current.busy` while any are.
    let unfinishedSteps = 0;

    // The notices dismissed so far, in order, so an open that began before one of them doesn't
    // bring it back: opening reads which notices were read while the dismissal is still storing.
    const dismissals: { readonly gameId: GameId; readonly notice: StepNotice }[] = [];

    /** The rules `gameId` is played with, and its stored game, if this build knows its scenario. */
    async function contextOf(gameId: GameId) {
      const loaded = await gameStore.loadGame(gameId);
      const entry = loaded && scenarios(loaded.state.meta.scenarioId);
      const ctx = entry && contextFor(entry, await loadCatalogCards(catalogCards));
      return { loaded, entry, ctx };
    }

    async function open(gameId: GameId): Promise<void> {
      const dismissedBefore = dismissals.length;
      const { loaded, entry, ctx } = await contextOf(gameId);
      const state = loaded?.state ?? emptyState();
      session = ctx && (await GameSession.open(gameStore, gameId, ctx));
      for (const dismissed of dismissals.slice(dismissedBefore))
        if (dismissed.gameId === gameId) await session?.dismissNotice(dismissed.notice);
      const campaignId = loaded?.summary.campaignId;
      currentCampaignId = campaignId;
      const loadedCampaign = campaignId && (await gameStore.loadCampaign(campaignId));
      campaignLog = loadedCampaign ? loadedCampaign.log : undefined;
      const reliance =
        (loadedCampaign ? loadedCampaign.summary : loaded?.summary)?.reliance ?? DEFAULT_RELIANCE;
      set({
        current: {
          gameId,
          state: session?.state ?? state,
          playable: session !== undefined,
          board: session?.board,
          log: session && logSourceOf(session),
          scenarioNameKey: entry?.nameKey,
          reliance,
          busy: unfinishedSteps > 0,
          canUndo: session?.canUndo ?? false,
          ...lastNotices(session),
          ...openEnding(session),
        },
      });
    }

    /**
     * What the end of `played` leaves to the players: its resolution to write, or, once that is in
     * the campaign log, the log to go on from.
     */
    function openEnding(played: GameSession | undefined): Pick<OpenGame, 'resolution' | 'inLog'> {
      // Both keys always, so an undo that takes the end back clears what the end had set.
      if (!played) return { resolution: undefined, inLog: undefined };
      const resolution = pendingResolution(played.ctx, played.state, campaignLog);
      const inLog = resolution
        ? undefined
        : writtenIn(played.state, currentCampaignId, campaignLog);
      return { resolution, inLog };
    }

    /** The notices of `played`'s last step, each left out when it has nothing to say. */
    function lastNotices(played: GameSession | undefined): Pick<OpenGame, 'notices'> {
      const notices: OpenNotice[] = [];
      if (played?.skippedEffects.length)
        notices.push({ kind: 'skippedEffects', effects: played.skippedEffects });
      if (played?.drawnCards.length) notices.push({ kind: 'drawnCards', cards: played.drawnCards });
      if (played?.newLocations.length)
        notices.push({ kind: 'newLocations', locations: played.newLocations });
      return { notices };
    }

    /** Loads a campaign's log and its games into `campaign`, or `null` if there is no such campaign. */
    async function loadCampaign(campaignId: CampaignId): Promise<void> {
      const loaded = await gameStore.loadCampaign(campaignId);
      if (!loaded) {
        set({ campaign: null });
        return;
      }
      const games = await gamesOf(gameStore, campaignId);
      const { title, endedAt } = loaded.summary;
      const entry = campaigns(loaded.log.definitionId);
      const interlude = entry && campaign.findDueInterlude(entry.definition, loaded.log);
      set({
        campaign: {
          campaignId,
          title,
          log: loaded.log,
          games,
          ...(endedAt !== undefined ? { endedAt } : {}),
          ...(interlude ? { interlude } : {}),
          ...(entry ? { storyKey: entry.storyKey } : {}),
        },
      });
    }

    /** Publishes the session's state, unless the player left the game while a write was pending. */
    function publish(played: GameSession, rejection?: Rejection): void {
      const current = get().current;
      if (current?.gameId !== played.gameId) return;
      set({
        current: {
          ...current,
          state: played.state,
          board: played.board,
          log: logSourceOf(played),
          canUndo: played.canUndo,
          rejection,
          ...lastNotices(played),
          ...openEnding(played),
        },
      });
    }

    async function playStep(step: PlayStep): Promise<void> {
      const played = session;
      if (!played) throw new Error('No playable game is open');
      try {
        publish(played, await played.play(step));
      } catch (error) {
        // The session reloaded what is stored; show that instead of the lost step.
        publish(played);
        throw error;
      }
    }

    /** Takes back the last step, or with `toStep` every step after it (`GameSession.undoTo`). */
    async function undoStep(toStep?: string): Promise<void> {
      const played = session;
      if (!played) return;
      try {
        await (toStep === undefined ? played.undo() : played.undoTo(toStep));
      } finally {
        publish(played);
      }
    }

    /** Queues an action or undo (`enqueue`) and keeps `current.busy` set until it has finished. */
    async function queueStep(task: () => Promise<void>): Promise<void> {
      unfinishedSteps += 1;
      showBusy();
      try {
        await enqueue(task);
      } finally {
        unfinishedSteps -= 1;
        showBusy();
      }
    }

    function showBusy(): void {
      const current = get().current;
      const busy = unfinishedSteps > 0;
      if (current && current.busy !== busy) set({ current: { ...current, busy } });
    }

    /** Puts `task` behind every step and undo sent before it; a failed one doesn't block the rest. */
    function enqueue(task: () => Promise<void>): Promise<void> {
      const run = stepQueue.then(task);
      stepQueue = run.catch((error: unknown) => {
        console.warn('A queued game task failed.', error);
      });
      return run;
    }

    return {
      games: [],
      campaigns: [],
      async refresh() {
        const [games, campaigns] = await Promise.all([
          gameStore.listGames(),
          gameStore.listCampaigns(),
        ]);
        set({ games, campaigns });
      },
      async newGame() {
        const gameId = await gameStore.createGame({});
        await get().refresh();
        await get().openGame(gameId);
        return gameId;
      },
      async startScenario({ title, ctx, difficulty, seed, investigators, choices, reliance }) {
        const options = {
          difficulty,
          seed,
          investigators,
          ...(choices && { choices }),
          readsReverseSides: true as const,
          confirmsUpkeepDraws: true as const,
          asksDrawnEnemies: true as const,
        };
        const gameId = await startGame(gameStore, title, ctx, options, { reliance });
        await get().refresh();
        await get().openGame(gameId);
        return gameId;
      },
      async startCampaign(start) {
        // The store hands out the id, so a dry run under a stand-in id refuses a bad team or
        // scenario before an empty campaign is stored.
        startCampaignLog(start, toCampaignId('pending'));
        const campaignId = await gameStore.createCampaign({
          title: start.campaignTitle,
          reliance: start.reliance,
        });
        const { log, events } = startCampaignLog(start, campaignId);
        await gameStore.appendCampaignEvents(campaignId, events);
        if (campaign.opensWithPrologue(start.definition)) {
          await get().refresh();
          await loadCampaign(campaignId);
          return undefined;
        }
        const { title, ctx, seed, investigators, standIns, choices } = start;
        const options = {
          campaign: log,
          seed,
          investigators: standIns ?? investigators,
          ...(choices && { choices }),
          readsReverseSides: true as const,
          confirmsUpkeepDraws: true as const,
          asksDrawnEnemies: true as const,
        };
        const gameId = await startGame(gameStore, title, ctx, options, { campaignId });
        await get().refresh();
        await get().openGame(gameId);
        return gameId;
      },
      async startNextScenario({ campaignId, title, ctx, seed, replacements, choices }) {
        const loaded = await gameStore.loadCampaign(campaignId);
        if (!loaded) throw new Error(`Unknown campaign ${campaignId}`);
        // A replacement stored by an earlier try whose setup then failed is in the log already.
        const pending = replacements.filter(({ code }) =>
          loaded.log.investigators.some((member) => member.code === code),
        );
        const { log, events } = campaign.executeCommands({ cards: ctx.cards }, loaded.log, pending);
        if (events.length > 0)
          await gameStore.appendCampaignEvents(campaignId, events, loaded.summary.lastSeq);
        const options = {
          campaign: log,
          seed,
          investigators: seatsFor(log.investigators),
          ...(choices && { choices }),
          readsReverseSides: true as const,
          confirmsUpkeepDraws: true as const,
          asksDrawnEnemies: true as const,
        };
        const gameId = await startGame(gameStore, title, ctx, options, { campaignId });
        await get().refresh();
        await get().openGame(gameId);
        return gameId;
      },
      async loseCampaign(campaignId) {
        const loaded = await gameStore.loadCampaign(campaignId);
        if (!loaded) throw new Error(`Unknown campaign ${campaignId}`);
        // Ending the campaign looks up no card.
        const { events } = campaign.executeCommand({ cards: cardDbFrom([]) }, loaded.log, {
          type: 'EndCampaign',
          result: 'lost',
        });
        await gameStore.appendCampaignEvents(campaignId, events, loaded.summary.lastSeq);
        await loadCampaign(campaignId);
        await get().refresh();
      },
      openGame(gameId) {
        return enqueue(() => open(gameId));
      },
      async readGameLog(gameId) {
        const { ctx } = await contextOf(gameId);
        return ctx && logSourceOf(await GameSession.open(gameStore, gameId, ctx));
      },
      async openCampaign(campaignId) {
        // Forget the last campaign, so a missing one never shows while another loads.
        set({ campaign: undefined });
        await loadCampaign(campaignId);
      },
      writeResolution(outcome, confirmed) {
        return queueStep(async () => {
          const played = session;
          const pending = get().current?.resolution;
          const campaignId = pending?.campaignId;
          if (!played || campaignId === undefined) throw new Error('No resolution to write');
          if (!pending?.options.some((option) => campaign.sameOutcome(option.outcome, outcome)))
            throw new Error('Not one of the scenario resolutions');
          const loaded = await gameStore.loadCampaign(campaignId);
          if (!loaded) throw new Error(`Unknown campaign ${campaignId}`);
          const ctx = { cards: played.ctx.cards };
          const { log, events, causes } = campaign.applyResolution(
            ctx,
            loaded.log,
            played.state,
            confirmed,
            outcome,
          );
          const stored = await gameStore.appendCampaignEvents(
            campaignId,
            events,
            loaded.summary.lastSeq,
            undefined,
            causes.map((cause) => (cause.kind === 'player' ? undefined : cause)),
          );
          campaignLog = log;
          const seq = stored.at(-1)?.seq ?? loaded.summary.lastSeq;
          set({ writtenResolution: { campaignId, seq, kind: 'resolution' } });
          publish(played);
          await get().refresh();
        });
      },
      writeInterlude(confirmed) {
        return queueStep(async () => {
          const open = get().campaign;
          const interlude = open?.interlude;
          if (!open || !interlude) throw new Error('No interlude to write');
          const { campaignId } = open;
          const loaded = await gameStore.loadCampaign(campaignId);
          if (!loaded) throw new Error(`Unknown campaign ${campaignId}`);
          // An interlude looks up no cards: it names the team the log already holds.
          const { events, causes } = campaign.applyInterlude(
            { cards: cardDbFrom([]) },
            loaded.log,
            interlude,
            confirmed,
          );
          const stored = await gameStore.appendCampaignEvents(
            campaignId,
            events,
            loaded.summary.lastSeq,
            undefined,
            causes.map((cause) => (cause.kind === 'player' ? undefined : cause)),
          );
          const seq = stored.at(-1)?.seq ?? loaded.summary.lastSeq;
          set({ writtenResolution: { campaignId, seq, kind: 'interlude' } });
          await loadCampaign(campaignId);
          await get().refresh();
        });
      },
      correctCampaign(commands) {
        return queueStep(async () => {
          const open = get().campaign;
          if (!open) throw new Error('No campaign to correct');
          const { campaignId } = open;
          const loaded = await gameStore.loadCampaign(campaignId);
          if (!loaded) throw new Error(`Unknown campaign ${campaignId}`);
          // A correction looks up no cards: it names the team the log already holds.
          const { events } = campaign.executeCommands(
            { cards: cardDbFrom([]) },
            loaded.log,
            commands,
          );
          const stored = await gameStore.appendCampaignEvents(
            campaignId,
            events,
            loaded.summary.lastSeq,
          );
          const seq = stored.at(-1)?.seq ?? loaded.summary.lastSeq;
          set({ writtenResolution: { campaignId, seq, kind: 'correction' } });
          await loadCampaign(campaignId);
          await get().refresh();
        });
      },
      undoResolution() {
        return queueStep(async () => {
          const written = get().writtenResolution;
          if (!written) throw new Error('No resolution to take back');
          const loaded = await gameStore.undoLastCampaign(written.campaignId, written.seq);
          if (session && currentCampaignId === written.campaignId) {
            campaignLog = loaded?.log;
            publish(session);
          }
          if (get().campaign?.campaignId === written.campaignId)
            await loadCampaign(written.campaignId);
          // Only now, so the toast closes as the log is drawn without the entries it took back.
          set({ writtenResolution: undefined });
          await get().refresh();
        });
      },
      dismissWrittenResolution() {
        set({ writtenResolution: undefined });
      },
      actions: gameActions(
        (step) => queueStep(() => playStep(step)),
        (toStep) => queueStep(() => undoStep(toStep)),
      ),
      dismissRejection() {
        const open = get().current;
        if (open?.rejection) set({ current: { ...open, rejection: undefined } });
      },
      dismissNotice(notice) {
        const open = get().current;
        if (!open || !noticeOf(open, notice)) return;
        dismissals.push({ gameId: open.gameId, notice });
        set({ current: { ...open, notices: open.notices.filter(({ kind }) => kind !== notice) } });
        session?.dismissNotice(notice).catch((error: unknown) => {
          console.warn(`Could not store that a notice of game ${open.gameId} was read.`, error);
        });
      },
      startPick(pick) {
        const open = get().current;
        if (open) set({ current: { ...open, picking: pick } });
      },
      cancelPick() {
        const open = get().current;
        if (open?.picking) set({ current: { ...open, picking: undefined } });
      },
      async setReliance(reliance) {
        const current = get().current;
        if (!current) throw new Error('No game is open');
        if (currentCampaignId !== undefined)
          await gameStore.setCampaignReliance(currentCampaignId, reliance);
        else await gameStore.setGameReliance(current.gameId, reliance);
        const now = get().current;
        if (now?.gameId === current.gameId) set({ current: { ...now, reliance } });
        await get().refresh();
      },
      async renameGame(gameId, title) {
        await gameStore.renameGame(gameId, title);
        await get().refresh();
      },
      async duplicateGame(gameId, title) {
        const copyId = await gameStore.duplicateGame(gameId, title);
        await get().refresh();
        return copyId;
      },
      async deleteGame(gameId) {
        await gameStore.deleteGame(gameId);
        if (get().current?.gameId === gameId) {
          session = undefined;
          currentCampaignId = undefined;
          set({ current: undefined });
        }
        await get().refresh();
      },
      async renameCampaign(campaignId, title) {
        await gameStore.renameCampaign(campaignId, title);
        const open = get().campaign;
        if (open?.campaignId === campaignId) set({ campaign: { ...open, title } });
        await get().refresh();
      },
      async deleteCampaign(campaignId) {
        await gameStore.deleteCampaign(campaignId);
        if (currentCampaignId === campaignId) {
          session = undefined;
          currentCampaignId = undefined;
          set({ current: undefined });
        }
        if (get().campaign?.campaignId === campaignId) set({ campaign: undefined });
        await get().refresh();
      },
      async exportGame(gameId) {
        const loaded = await gameStore.loadGame(gameId);
        if (!loaded) throw new Error(`Unknown game ${gameId}`);
        const { title, createdAt } = loaded.summary;
        // The export modules bring zod, so they load when a file is exported or imported, not
        // with the app.
        const { serialiseGameExport } = await import('../storage/gameExport');
        return serialiseGameExport(title, createdAt, await gameStore.loadEvents(gameId));
      },
      async exportCampaign(campaignId) {
        const loaded = await gameStore.loadCampaign(campaignId);
        if (!loaded) throw new Error(`Unknown campaign ${campaignId}`);
        const games = await gamesOf(gameStore, campaignId);
        const { serialiseCampaignExport } = await import('../storage/campaignExport');
        return serialiseCampaignExport(
          loaded.summary,
          await gameStore.loadCampaignEvents(campaignId),
          await Promise.all(
            games.map(async ({ gameId, title, createdAt }) => ({
              title,
              createdAt,
              events: await gameStore.loadEvents(gameId),
            })),
          ),
        );
      },
      async importFile(text) {
        const { parseExportFile } = await import('../storage/campaignExport');
        const parsed = parseExportFile(text);
        const imported: ImportedFile =
          parsed.kind === 'game'
            ? { kind: 'game', gameId: await gameStore.importGame(parsed.game) }
            : { kind: 'campaign', campaignId: await gameStore.importCampaign(parsed.campaign) };
        await get().refresh();
        return imported;
      },
    };
  });
}
