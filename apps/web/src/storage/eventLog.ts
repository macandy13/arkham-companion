import Dexie, { type Table } from 'dexie';
import {
  STATE_VERSION,
  migrateLog,
  undoLastGroup,
  type CampaignId,
  type GameId,
  type LogKind,
  type LogMigration,
  type LoggedEventJson,
} from '@arkham/engine';

/**
 * A saved event log's row: what `IndexedDbStore` keeps beside the events of a game or a campaign,
 * whichever id field (`gameId`, `campaignId`) names it.
 */
interface LogRow {
  title: string;
  createdAt: number;
  updatedAt: number;
  /** The `seq` of the log's last event, 0 for an empty log. */
  lastSeq: number;
  /**
   * The `STATE_VERSION` its events were written at, so a later app migrates them
   * (`EventLogTables.migrate`). Absent on logs saved before the store recorded it, which were
   * written at `UNTRACKED_LOG_VERSION`.
   */
  logVersion?: number;
}

/**
 * The `STATE_VERSION` of the logs saved before their rows recorded it: the version at which the
 * store began to (MC1.15). Logs of older versions don't replay in this app anyway.
 */
const UNTRACKED_LOG_VERSION = 8;

/** The `STATE_VERSION` `row`'s events were written at (`LogRow.logVersion`). */
export function logVersionOf(row: { logVersion?: number }): number {
  return row.logVersion ?? UNTRACKED_LOG_VERSION;
}

/** One stored event of a log, whatever its event and cause types: `StoredEvent`, `StoredCampaignEvent`. */
interface LogEvent<E, C> {
  seq: number;
  timestamp: number;
  commandId: string;
  event: E;
  cause?: C;
}

/**
 * Thrown when a write expected the log to end at another `seq`: another tab or an earlier
 * step wrote first, so the caller reloads instead of writing over it.
 */
export class SeqConflictError extends Error {
  constructor(
    readonly logId: GameId | CampaignId,
    readonly expectedSeq: number,
    readonly actualSeq: number,
  ) {
    super(`Log ${logId}: expected last seq ${expectedSeq}, found ${actualSeq}`);
    this.name = 'SeqConflictError';
  }
}

/**
 * The storage of one kind of event log, games or campaigns, written once for both: a table of
 * rows keyed by `idField` and a table of their events keyed by `[idField+seq]`, with `seq`
 * gapless from 1 per log. `IndexedDbStore` keeps what differs (a game's snapshots, progress cache
 * and read notices, a campaign's games) around these.
 */
export class EventLogTables<
  K extends string,
  Id extends GameId | CampaignId,
  Row extends LogRow & Record<K, Id>,
  Stored extends LogEvent<E, C> & Record<K, Id>,
  E,
  C,
> {
  constructor(
    private readonly db: Dexie,
    /** The id field both tables name the log by. */
    private readonly idField: K,
    /** What an unknown id is called in errors ("game", "campaign"). */
    private readonly kind: string,
    readonly rows: Table<Row, Id>,
    readonly events: Table<Stored, [Id, number]>,
  ) {}

  /** The log's events after `afterSeq`, in order. */
  eventsOf(id: Id, afterSeq = 0): Promise<Stored[]> {
    return this.events
      .where(`[${this.idField}+seq]`)
      .between([id, afterSeq], [id, Dexie.maxKey], false, true)
      .toArray();
  }

  /**
   * Appends `events` as one command's (`commandId`), each with its cause, unless the log no longer
   * ends at `expectedSeq` (`SeqConflictError`). Returns them as stored.
   */
  append(
    id: Id,
    events: readonly E[],
    expectedSeq: number | undefined,
    commandId: string,
    causes: readonly (C | undefined)[],
  ): Promise<Stored[]> {
    return this.db.transaction('rw', this.rows, this.events, async () => {
      const row = await this.existing(id);
      this.checkSeq(id, row, expectedSeq);
      if (events.length === 0) return [];
      const timestamp = Date.now();
      // A computed `[this.idField]` key widens to an index signature, so the row is cast back.
      const stored = events.map((event, i) => {
        const cause = causes[i];
        return {
          [this.idField]: id,
          seq: row.lastSeq + i + 1,
          timestamp,
          commandId,
          event,
          ...(cause === undefined ? {} : { cause }),
        } as Stored;
      });
      await this.events.bulkAdd(stored);
      await this.update(id, {
        lastSeq: row.lastSeq + stored.length,
        updatedAt: timestamp,
      } as Partial<Row>);
      return stored;
    });
  }

  /**
   * Removes the log's last command group (`undoLastGroup`) unless the log no longer ends at
   * `expectedSeq`. Returns the row as it was and the first removed event, or nothing for an
   * unknown or empty log. Runs inside the caller's transaction, which must cover both tables.
   */
  async undoLast(
    id: Id,
    expectedSeq: number | undefined,
  ): Promise<{ row: Row; undone: Stored; lastSeq: number } | undefined> {
    const row = await this.rows.get(id);
    if (!row) return undefined;
    this.checkSeq(id, row, expectedSeq);
    const { kept, removed } = undoLastGroup(await this.eventsOf(id));
    const [undone] = removed;
    if (undone === undefined) return undefined;
    await this.events.bulkDelete(removed.map((e) => [id, e.seq] as [Id, number]));
    const lastSeq = kept.at(-1)?.seq ?? 0;
    await this.update(id, { lastSeq, updatedAt: Date.now() } as Partial<Row>);
    return { row, undone, lastSeq };
  }

  /**
   * Rewrites the log of `id`, when it was written at an older `STATE_VERSION`, as this version
   * writes it (`migrateLog` with `migrations`): its events renumbered from 1 when a migration
   * dropped or split one, and the row marked with this version. Reads the row itself, so a log
   * another tab migrated meanwhile is left alone. Runs inside the caller's transaction.
   */
  async migrate(id: Id, kind: LogKind, migrations: readonly LogMigration[]): Promise<void> {
    const row = await this.existing(id);
    if (logVersionOf(row) >= STATE_VERSION) return;
    const events = await this.eventsOf(id);
    // Stored events are of a newer type than the JSON a migration rewrites; replay checks them.
    const migrated = migrateLog(
      kind,
      logVersionOf(row),
      events as unknown as (LogEvent<LoggedEventJson, C> & Record<K, Id>)[],
      migrations,
    ) as unknown as Stored[];
    const changed =
      migrated.length !== events.length ||
      migrated.some(({ event }, i) => event !== events[i]?.event);
    if (changed) {
      await this.deleteEvents(id);
      await this.events.bulkAdd(migrated.map((e, i) => ({ ...e, seq: i + 1 })));
    }
    await this.update(id, {
      logVersion: STATE_VERSION,
      ...(changed ? { lastSeq: migrated.length } : {}),
    } as Partial<Row>);
  }

  /** Changes fields of the log's row; throws for an unknown id. */
  async update(id: Id, changes: Partial<Row>): Promise<void> {
    // Dexie types an update's changes by key path, which a generic row can't name.
    if ((await this.rows.update(id, changes as never)) === 0) {
      throw new Error(`Unknown ${this.kind} ${id}`);
    }
  }

  /** Deletes the log's row and events. Runs inside the caller's transaction. */
  async delete(id: Id): Promise<void> {
    await this.deleteEvents(id);
    await this.rows.delete(id);
  }

  /** Writes `events` as the whole log of the new row `row`, numbered from 1 (an import, a copy). */
  async addWithEvents(row: Row, events: readonly Omit<Stored, K | 'seq'>[]): Promise<void> {
    const id = row[this.idField];
    await this.rows.add(row);
    // Cast back as in `append`: the computed id key widens to an index signature.
    await this.events.bulkAdd(
      events.map((e, i) => ({ ...e, [this.idField]: id, seq: i + 1 }) as unknown as Stored),
    );
  }

  private async deleteEvents(id: Id): Promise<void> {
    await this.events
      .where(`[${this.idField}+seq]`)
      .between([id, Dexie.minKey], [id, Dexie.maxKey])
      .delete();
  }

  private async existing(id: Id): Promise<Row> {
    const row = await this.rows.get(id);
    if (!row) throw new Error(`Unknown ${this.kind} ${id}`);
    return row;
  }

  private checkSeq(id: Id, row: Row, expectedSeq: number | undefined): void {
    if (expectedSeq !== undefined && expectedSeq !== row.lastSeq) {
      throw new SeqConflictError(id, expectedSeq, row.lastSeq);
    }
  }
}
