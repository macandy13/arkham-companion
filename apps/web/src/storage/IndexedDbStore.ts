import Dexie, { type EntityTable, type Table } from 'dexie';
import {
  LOG_MIGRATIONS,
  STATE_VERSION,
  campaign,
  campaignId as toCampaignId,
  gameId as toGameId,
  replay,
  type CampaignEvent,
  type CampaignId,
  type CampaignLog,
  type CampaignSummary,
  type LoadedCampaign,
  type NewCampaign,
  type StoredCampaignEvent,
  type Event,
  type GameId,
  type GameState,
  type GameStore,
  type CampaignChangeCause,
  DEFAULT_RELIANCE,
  type Reliance,
  type ChangeCause,
  type GameSummary,
  type ReadNotices,
  type StepNotice,
  type ImportedCampaign,
  type ImportedGame,
  type LoadedGame,
  type NewGame,
  type Snapshot,
  type StoredEvent,
  type LogMigration,
} from '@arkham/engine';
import type { CardCatalog, CardDef } from '@arkham/carddata';
import { withoutValue } from '@arkham/util';
import { EventLogTables, logVersionOf } from './eventLog';

export { SeqConflictError } from './eventLog';

/** A fresh UUID for a created, duplicated or imported game. */
function newGameId(): GameId {
  return toGameId(crypto.randomUUID());
}

/** A fresh UUID for a created campaign. */
function newCampaignId(): CampaignId {
  return toCampaignId(crypto.randomUUID());
}

/**
 * The part of a `GameSummary` read from the replayed state, kept in the game's row with the
 * `seq` of the log it was read from, so the home screen lists games without replaying them.
 * `stateVersion` is kept as a snapshot keeps it: an app whose replay reads the log differently
 * reads it again.
 */
interface CachedProgress extends Pick<
  GameSummary,
  'scenarioId' | 'round' | 'phase' | 'investigators'
> {
  seq: number;
  stateVersion: number;
}

/** Whether `row`'s cached progress was read from its whole log by this app's replay. */
function hasCurrentProgress(row: GameRow): row is GameRow & { progress: CachedProgress } {
  return row.progress?.seq === row.lastSeq && row.progress.stateVersion === STATE_VERSION;
}

/** Row of the `games` table: a `GameSummary` is derived from it plus the replayed state. */
interface GameRow {
  gameId: GameId;
  title: string;
  campaignId?: CampaignId;
  createdAt: number;
  updatedAt: number;
  lastSeq: number;
  /** Not indexed; the `STATE_VERSION` of its events (`logVersionOf`). */
  logVersion?: number;
  /** Not indexed, so it needs no schema version; absent until the players dismiss a notice. */
  readNotices?: ReadNotices;
  /** Not indexed either; absent until chosen (`DEFAULT_RELIANCE`). */
  reliance?: Reliance;
  /**
   * Not indexed either. Written by `loadGame`, used only while its `seq` is still `lastSeq`;
   * absent until the game is first loaded, and dropped by an undo, after which the same `seq`
   * can name another event.
   */
  progress?: CachedProgress;
}

/** Row of the `campaigns` table: a `CampaignSummary` is derived from it plus the replayed log. */
interface CampaignRow {
  campaignId: CampaignId;
  title: string;
  createdAt: number;
  updatedAt: number;
  lastSeq: number;
  /** Not indexed; the `STATE_VERSION` of its events (`logVersionOf`). */
  logVersion?: number;
  /** Not indexed, so it needs no schema version; absent until chosen (`DEFAULT_RELIANCE`). */
  reliance?: Reliance;
}

/** Row of the `cards` table: one normalised card of one language, keyed by `key`. */
interface CardRow {
  /** `${lang}:${code}` – a compound string key keeps the schema simple. */
  key: string;
  lang: string;
  packCode: string;
  card: CardDef;
}

/** Row of the `catalog` table: the investigator catalog of one language, cached as a unit. */
interface CatalogRow {
  lang: string;
  catalog: CardCatalog;
}

/** Dexie schema (architecture "Persistence"). Bump `version()` and add `upgrade` when it changes. */
class ArkhamDb extends Dexie {
  campaigns!: Table<CampaignRow, CampaignId>;
  games!: Table<GameRow, GameId>;
  /** Append-only campaign event log, primary key `[campaignId+seq]`. */
  campaignEvents!: Table<StoredCampaignEvent, [CampaignId, number]>;
  /** Append-only event log, primary key `[gameId+seq]`. */
  events!: Table<StoredEvent, [GameId, number]>;
  /** At most one snapshot per game. */
  snapshots!: EntityTable<Snapshot, 'gameId'>;
  cards!: EntityTable<CardRow, 'key'>;
  /** Separate from `cards`: the catalog is one derived document with its own `Last-Modified`. */
  catalog!: EntityTable<CatalogRow, 'lang'>;

  constructor(name: string) {
    super(name);
    this.version(1).stores({
      campaigns: 'campaignId',
      games: 'gameId, updatedAt',
      events: '[gameId+seq]',
      snapshots: 'gameId',
      cards: 'key, [lang+packCode]',
    });
    this.version(2).stores({ catalog: 'lang' });
    // No campaign rows existed before version 3, so nothing needs an upgrade.
    this.version(3).stores({
      campaigns: 'campaignId, updatedAt',
      campaignEvents: '[campaignId+seq]',
    });
  }
}

/**
 * Rewrites every game and campaign log an older app saved (`logVersionOf` below `STATE_VERSION`)
 * as this one writes it (`EventLogTables.migrate`), each in its own transaction, so the app never
 * reads an old event: run as the database opens, through `vipDb`, which Dexie lets through before
 * any other query. A game's snapshot and cached progress stay: the older app wrote them at its
 * own `STATE_VERSION`, so `loadGame` replays the migrated log instead. Logs of a newer app (a PR
 * preview on the same origin) stay as they are.
 */
async function migrateOlderLogs(vipDb: Dexie, migrations: readonly LogMigration[]): Promise<void> {
  const games = new EventLogTables<'gameId', GameId, GameRow, StoredEvent, Event, ChangeCause>(
    vipDb,
    'gameId',
    'game',
    vipDb.table('games'),
    vipDb.table('events'),
  );
  const campaigns = new EventLogTables<
    'campaignId',
    CampaignId,
    CampaignRow,
    StoredCampaignEvent,
    CampaignEvent,
    CampaignChangeCause
  >(vipDb, 'campaignId', 'campaign', vipDb.table('campaigns'), vipDb.table('campaignEvents'));
  const older = (row: { logVersion?: number }) => logVersionOf(row) < STATE_VERSION;
  for (const { gameId } of (await games.rows.toArray()).filter(older)) {
    await migrateOne(`game ${gameId}`, () =>
      vipDb.transaction('rw', games.rows, games.events, () =>
        games.migrate(gameId, 'game', migrations),
      ),
    );
  }
  for (const { campaignId } of (await campaigns.rows.toArray()).filter(older)) {
    await migrateOne(`campaign ${campaignId}`, () =>
      vipDb.transaction('rw', campaigns.rows, campaigns.events, () =>
        campaigns.migrate(campaignId, 'campaign', migrations),
      ),
    );
  }
}

/**
 * Runs one log's migration. A failure only warns: the log keeps its older version, so the lists
 * leave it out as unreadable, and the database still opens for every other save.
 */
async function migrateOne(log: string, migration: () => Promise<void>): Promise<void> {
  try {
    await migration();
  } catch (error) {
    console.warn(`Could not migrate the saved ${log} to this app's version`, error);
  }
}

/** How an `IndexedDbStore` treats the logs an older app saved. */
export interface StoreOptions {
  /** The migrations to run over them; `LOG_MIGRATIONS` unless a test passes its own. */
  migrations?: readonly LogMigration[];
  /** Whether to migrate them as the database opens; true unless the app is a PR preview. */
  migrateOlderLogs?: boolean;
}

/** Write a snapshot automatically once this many events lie beyond the last one. */
const SNAPSHOT_INTERVAL = 50;

/**
 * `GameStore` backed by IndexedDB via Dexie. This is the only place in the app
 * that talks to IndexedDB. It may use clocks and UUIDs because it lives outside the engine.
 */
export class IndexedDbStore implements GameStore {
  private readonly db: ArkhamDb;
  /** The games' rows and events. */
  private readonly games: EventLogTables<
    'gameId',
    GameId,
    GameRow,
    StoredEvent,
    Event,
    ChangeCause
  >;
  /** The campaigns' rows and events. */
  private readonly campaigns: EventLogTables<
    'campaignId',
    CampaignId,
    CampaignRow,
    StoredCampaignEvent,
    CampaignEvent,
    CampaignChangeCause
  >;

  /**
   * `migrations` rewrite the logs an older app saved (`LOG_MIGRATIONS`; tests pass their own),
   * once, when the database opens, before anything reads them. A PR preview passes
   * `migrateOlderLogs: false` (`isPreviewBuild`): it shares the live app's database, and its
   * migrations would rewrite the live saves into a shape the live app can't read.
   */
  constructor(dbName = 'arkham-companion', options: StoreOptions = {}) {
    const { migrations = LOG_MIGRATIONS, migrateOlderLogs: migrate = true } = options;
    this.db = new ArkhamDb(dbName);
    if (migrate) this.db.on('ready', (vipDb) => migrateOlderLogs(vipDb, migrations), false);
    this.games = new EventLogTables(this.db, 'gameId', 'game', this.db.games, this.db.events);
    this.campaigns = new EventLogTables(
      this.db,
      'campaignId',
      'campaign',
      this.db.campaigns,
      this.db.campaignEvents,
    );
  }

  async createGame(init: NewGame = {}): Promise<GameId> {
    const gameId = newGameId();
    const now = Date.now();
    await this.db.games.add({
      gameId,
      title: init.title ?? 'New game',
      campaignId: init.campaignId,
      ...(init.reliance === undefined ? {} : { reliance: init.reliance }),
      createdAt: now,
      updatedAt: now,
      lastSeq: 0,
      logVersion: STATE_VERSION,
    });
    return gameId;
  }

  async appendEvents(
    gameId: GameId,
    events: readonly Event[],
    expectedSeq?: number,
    commandId: string = crypto.randomUUID(),
    causes: readonly (ChangeCause | undefined)[] = [],
  ): Promise<StoredEvent[]> {
    return this.games.append(gameId, events, expectedSeq, commandId, causes);
  }

  async loadGame(gameId: GameId): Promise<LoadedGame | undefined> {
    // One transaction, so the cached progress is written for the log it was read from even when
    // an undo and a new step land in between and give another event the same `seq`.
    return this.db.transaction('rw', this.db.games, this.db.events, this.db.snapshots, async () => {
      const game = await this.db.games.get(gameId);
      if (!game) return undefined;
      let snapshot = await this.db.snapshots.get(gameId);
      // A snapshot of another state version holds another GameState shape: replay the log instead.
      if (snapshot && snapshot.stateVersion !== STATE_VERSION) snapshot = undefined;
      const fromSeq = snapshot?.seq ?? 0;
      const tail = await this.db.events
        .where('[gameId+seq]')
        .between([gameId, fromSeq], [gameId, Dexie.maxKey], false, true)
        .toArray();
      const state = replay(
        tail.map((e) => e.event),
        snapshot?.state,
      );
      // Opportunistic snapshot so long games don't replay from scratch on every refresh.
      if (tail.length >= SNAPSHOT_INTERVAL) await this.saveSnapshot(gameId, game.lastSeq, state);
      const progress = progressOf(state, game.lastSeq);
      if (!hasCurrentProgress(game)) await this.db.games.update(gameId, { progress });
      return { summary: toSummary(game, progress), state };
    });
  }

  async undoLast(gameId: GameId, expectedSeq?: number): Promise<LoadedGame | undefined> {
    await this.db.transaction('rw', this.db.games, this.db.events, this.db.snapshots, async () => {
      const undo = await this.games.undoLast(gameId, expectedSeq);
      if (undo === undefined) return;
      // Played again after a reload, the next step gets the undone step's id back, and the
      // players haven't read its notices.
      const readNotices = withoutValue(undo.row.readNotices ?? {}, undo.undone.commandId);
      await this.games.update(gameId, { readNotices, progress: undefined });
      const snapshot = await this.db.snapshots.get(gameId);
      if (snapshot && snapshot.seq > undo.lastSeq) await this.db.snapshots.delete(gameId);
    });
    return this.loadGame(gameId);
  }

  async listGames(): Promise<GameSummary[]> {
    const rows = await this.db.games.orderBy('updatedAt').reverse().toArray();
    // A cache older than the log is read again from the replayed state, so it never disagrees
    // with the log; only the games played since the last list are replayed.
    const listed = await Promise.all(
      rows.map(async (row) =>
        hasCurrentProgress(row)
          ? toSummary(row, row.progress)
          : (await this.readable(row.gameId, () => this.loadGame(row.gameId)))?.summary,
      ),
    );
    return listed.flatMap((summary) => (summary ? [summary] : []));
  }

  /**
   * What `load` reads, or `undefined` with a warning when its log can't be replayed: one saved
   * by a newer build of the app (the PR previews share the live app's storage) or by an older
   * save format, which must not keep the other games and campaigns from their list.
   */
  private async readable<T>(
    id: GameId | CampaignId,
    load: () => Promise<T>,
  ): Promise<T | undefined> {
    try {
      return await load();
    } catch (error) {
      console.warn(`Leaving out ${id}, whose log this app cannot replay.`, error);
      return undefined;
    }
  }

  async renameGame(gameId: GameId, title: string): Promise<void> {
    await this.games.update(gameId, { title });
  }

  async setGameReliance(gameId: GameId, reliance: Reliance): Promise<void> {
    await this.games.update(gameId, { reliance });
  }

  async loadReadNotices(gameId: GameId): Promise<ReadNotices> {
    return (await this.db.games.get(gameId))?.readNotices ?? {};
  }

  async markNoticeRead(gameId: GameId, notice: StepNotice, commandId: string): Promise<void> {
    const updated = await this.db.games.update(gameId, (row) => {
      row.readNotices = { ...row.readNotices, [notice]: commandId };
    });
    if (updated === 0) throw new Error(`Unknown game ${gameId}`);
  }

  async duplicateGame(gameId: GameId, title?: string): Promise<GameId> {
    return this.db.transaction('rw', this.db.games, this.db.events, this.db.snapshots, async () => {
      const game = await this.db.games.get(gameId);
      if (!game) throw new Error(`Unknown game ${gameId}`);
      const copyId = newGameId();
      const now = Date.now();
      await this.db.games.add({
        ...game,
        gameId: copyId,
        title: title ?? game.title,
        createdAt: now,
        updatedAt: now,
      });
      const events = await this.loadEvents(gameId);
      await this.db.events.bulkAdd(events.map((e) => ({ ...e, gameId: copyId })));
      const snapshot = await this.db.snapshots.get(gameId);
      if (snapshot) await this.db.snapshots.add({ ...snapshot, gameId: copyId });
      return copyId;
    });
  }

  async deleteGame(gameId: GameId): Promise<void> {
    await this.db.transaction('rw', this.db.games, this.db.events, this.db.snapshots, async () => {
      await this.db.snapshots.delete(gameId);
      await this.games.delete(gameId);
    });
  }

  async saveSnapshot(gameId: GameId, seq: number, state: GameState): Promise<void> {
    await this.db.snapshots.put({ gameId, seq, stateVersion: STATE_VERSION, state });
  }

  async importGame(game: ImportedGame): Promise<GameId> {
    const gameId = newGameId();
    const now = Date.now();
    await this.db.transaction('rw', this.db.games, this.db.events, async () => {
      await this.games.addWithEvents(
        {
          gameId,
          title: game.title,
          createdAt: game.events[0]?.timestamp ?? now,
          updatedAt: game.events.at(-1)?.timestamp ?? now,
          lastSeq: game.events.length,
          logVersion: STATE_VERSION,
        },
        game.events,
      );
    });
    return gameId;
  }

  async loadEvents(gameId: GameId, afterSeq = 0): Promise<StoredEvent[]> {
    return this.games.eventsOf(gameId, afterSeq);
  }

  async createCampaign(init: NewCampaign = {}): Promise<CampaignId> {
    const campaignId = newCampaignId();
    const now = Date.now();
    await this.db.campaigns.add({
      campaignId,
      title: init.title ?? 'New campaign',
      ...(init.reliance === undefined ? {} : { reliance: init.reliance }),
      createdAt: now,
      updatedAt: now,
      lastSeq: 0,
      logVersion: STATE_VERSION,
    });
    return campaignId;
  }

  async setCampaignReliance(campaignId: CampaignId, reliance: Reliance): Promise<void> {
    await this.campaigns.update(campaignId, { reliance });
  }

  async renameCampaign(campaignId: CampaignId, title: string): Promise<void> {
    await this.campaigns.update(campaignId, { title });
  }

  async deleteCampaign(campaignId: CampaignId): Promise<void> {
    const tables = [
      this.db.campaigns,
      this.db.campaignEvents,
      this.db.games,
      this.db.events,
      this.db.snapshots,
    ];
    await this.db.transaction('rw', tables, async () => {
      // Games carry no index on their campaign; a device holds few enough to scan.
      const games = await this.db.games.filter((game) => game.campaignId === campaignId).toArray();
      for (const { gameId } of games) await this.deleteGame(gameId);
      await this.campaigns.delete(campaignId);
    });
  }

  async importCampaign(imported: ImportedCampaign): Promise<CampaignId> {
    const campaignId = newCampaignId();
    const now = Date.now();
    const tables = [this.db.campaigns, this.db.campaignEvents, this.db.games, this.db.events];
    await this.db.transaction('rw', tables, async () => {
      await this.campaigns.addWithEvents(
        {
          campaignId,
          title: imported.title,
          ...(imported.reliance === undefined ? {} : { reliance: imported.reliance }),
          createdAt: imported.events[0]?.timestamp ?? now,
          updatedAt: imported.events.at(-1)?.timestamp ?? now,
          lastSeq: imported.events.length,
          logVersion: STATE_VERSION,
        },
        imported.events.map((e) => ({
          ...e,
          event: campaign.moveCampaignEvent(e.event, campaignId),
        })),
      );
      for (const game of imported.games) {
        const gameId = await this.importGame({
          ...game,
          events: game.events.map((e) => ({
            ...e,
            event: campaign.moveGameEvent(e.event, campaignId),
          })),
        });
        await this.db.games.update(gameId, { campaignId });
      }
    });
    return campaignId;
  }

  async appendCampaignEvents(
    campaignId: CampaignId,
    events: readonly CampaignEvent[],
    expectedSeq?: number,
    commandId: string = crypto.randomUUID(),
    causes: readonly (CampaignChangeCause | undefined)[] = [],
  ): Promise<StoredCampaignEvent[]> {
    return this.campaigns.append(campaignId, events, expectedSeq, commandId, causes);
  }

  async loadCampaign(campaignId: CampaignId): Promise<LoadedCampaign | undefined> {
    const row = await this.db.campaigns.get(campaignId);
    if (!row) return undefined;
    const events = await this.loadCampaignEvents(campaignId);
    const log = campaign.replayEvents(events.map((e) => e.event));
    const endedAt = events.filter((e) => e.event.type === 'CampaignEnded').at(-1)?.timestamp;
    return { summary: toCampaignSummary(row, log, endedAt), log };
  }

  async undoLastCampaign(
    campaignId: CampaignId,
    expectedSeq?: number,
  ): Promise<LoadedCampaign | undefined> {
    await this.db.transaction('rw', this.db.campaigns, this.db.campaignEvents, () =>
      this.campaigns.undoLast(campaignId, expectedSeq),
    );
    return this.loadCampaign(campaignId);
  }

  async listCampaigns(): Promise<CampaignSummary[]> {
    const rows = await this.db.campaigns.orderBy('updatedAt').reverse().toArray();
    const loaded = await Promise.all(
      rows.map((row) => this.readable(row.campaignId, () => this.loadCampaign(row.campaignId))),
    );
    return loaded.flatMap((loadedCampaign) => (loadedCampaign ? [loadedCampaign.summary] : []));
  }

  async loadCampaignEvents(campaignId: CampaignId): Promise<StoredCampaignEvent[]> {
    return this.campaigns.eventsOf(campaignId);
  }

  /** Replaces the cached cards of one language/pack (output of `pnpm carddata:fetch`). */
  async putCards(lang: string, packCode: string, cards: readonly CardDef[]): Promise<void> {
    await this.db.transaction('rw', this.db.cards, async () => {
      await this.db.cards.where('[lang+packCode]').equals([lang, packCode]).delete();
      await this.db.cards.bulkPut(
        cards.map((card) => ({ key: `${lang}:${card.code}`, lang, packCode, card })),
      );
    });
  }

  /** Cached cards of one language/pack; empty if never stored. */
  async getCards(lang: string, packCode: string): Promise<CardDef[]> {
    const rows = await this.db.cards.where('[lang+packCode]').equals([lang, packCode]).toArray();
    return rows.map((r) => r.card);
  }

  /** Replaces the cached investigator catalog of one language. */
  async putCatalog(lang: string, catalog: CardCatalog): Promise<void> {
    await this.db.catalog.put({ lang, catalog });
  }

  /** Cached investigator catalog of one language; `undefined` if never stored. */
  async getCatalog(lang: string): Promise<CardCatalog | undefined> {
    return (await this.db.catalog.get(lang))?.catalog;
  }

  /** Closes the database connection (used by tests). */
  close(): void {
    this.db.close();
  }
}

/** What the home screen shows of `state`, the game's state after its event `seq`. */
function progressOf(state: GameState, seq: number): CachedProgress {
  return {
    seq,
    stateVersion: STATE_VERSION,
    scenarioId: state.meta.scenarioId,
    round: state.meta.round,
    phase: state.meta.phase,
    investigators: [...state.investigators]
      .sort((a, b) => a.seat - b.seat)
      .map(({ code, name }) => ({ code, name })),
  };
}

function toSummary(
  row: GameRow,
  { scenarioId, round, phase, investigators }: CachedProgress,
): GameSummary {
  return {
    gameId: row.gameId,
    title: row.title,
    ...(row.campaignId === undefined ? {} : { campaignId: row.campaignId }),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    lastSeq: row.lastSeq,
    reliance: row.reliance ?? DEFAULT_RELIANCE,
    scenarioId,
    round,
    phase,
    investigators,
  };
}

function toCampaignSummary(
  row: CampaignRow,
  log: CampaignLog,
  endedAt: number | undefined,
): CampaignSummary {
  return {
    ...row,
    reliance: row.reliance ?? DEFAULT_RELIANCE,
    definitionId: log.definitionId,
    difficulty: log.difficulty,
    position: log.position,
    scenarioCount: log.scenarioIds.length,
    investigators: log.investigators.map(({ code, name }) => ({ code, name })),
    ...(log.result ? { result: log.result } : {}),
    ...(log.result && endedAt !== undefined ? { endedAt } : {}),
  };
}
