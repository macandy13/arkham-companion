import { createStore, type StoreApi } from 'zustand/vanilla';
import type {
  CampaignExecuteResult,
  CampaignId,
  CampaignLog,
  GameId,
  GameState,
  GameStore,
  Rejection,
  ScenarioOutcome,
  ScenarioContext,
  StepNotice,
  CardStats,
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
import { gameActions } from './gameActions';
import { gamesOf, libraryActions } from './library_actions';
import { GameSession, startGame, type PlayStep } from './gameSession';
import { findCampaign, findScenario, type ScenarioEntry } from '../scenarios/scenarioCatalog';
import { seatsFor } from '../wizard/seating';
import {
  type AppState,
  type CampaignLookup,
  type CampaignStart,
  type CatalogCards,
  type GameLogSource,
  type OpenGame,
  type OpenNotice,
  type PendingResolution,
  type ResolutionOption,
  type ScenarioLookup,
  noticeOf,
} from './app_state';

/** The open game's log as `played` holds it now. */
function logSourceOf(played: GameSession): GameLogSource {
  return {
    ctx: played.ctx,
    state: played.state,
    entries: played.entries,
    stepTimes: played.stepTimes,
  };
}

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
      ...libraryActions(gameStore, set, get, {
        campaignId: () => currentCampaignId,
        close: () => {
          session = undefined;
          currentCampaignId = undefined;
          set({ current: undefined });
        },
      }),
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
          atTable: true as const,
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
          atTable: true as const,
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
          atTable: true as const,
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
      readCampaignHistory(campaignId) {
        return gameStore.loadCampaignEvents(campaignId);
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
    };
  });
}
