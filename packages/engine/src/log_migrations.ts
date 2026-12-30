/**
 * An event as an older app version wrote it: only its `type` is known before it is migrated and
 * replayed. Game events (`Event`) and campaign log events (`CampaignEvent`) both have this shape.
 */
export interface LoggedEventJson {
  readonly type: string;
  readonly [field: string]: unknown;
}

/**
 * How the logs of one `STATE_VERSION` bump change, so a save from before it still loads. `to` is
 * the version the bump introduced; each function turns one event of the version before into the
 * events that say the same now (none to drop it, several to split it). A function left out keeps
 * that log's events as they are. A bump that changes only `GameState`, not an event's shape, needs
 * no entry: the old log replays into the new state as it is. A migration rewrites events only: an
 * older file whose outer layout or causes no longer fit is refused as from an older version.
 */
export interface LogMigration {
  readonly to: number;
  /** A game's event; it rewrites the campaign log `ScenarioStarted` copies itself. */
  readonly gameEvent?: (event: LoggedEventJson) => readonly LoggedEventJson[];
  /** An event of a campaign's log. */
  readonly campaignEvent?: (event: LoggedEventJson) => readonly LoggedEventJson[];
}

/**
 * The migrations of every `STATE_VERSION` bump that changed an event's shape, oldest first. Add
 * one with the bump, so saves and exports from before it keep loading.
 */
export const LOG_MIGRATIONS: readonly LogMigration[] = [
  {
    // Version 9 (MG.5): every random pick is a `PickedAtRandom`. "Place 1 breach on N different
    // random locations" logged one `LocationsPickedAtRandom` for all; a random key rode on its
    // `KeyMoved` as `rngState`. Only the RNG state after the last pick was kept, which is the one
    // the next draw starts from, so each split pick carries it.
    to: 9,
    gameEvent: (event) => {
      if (event.type === 'LocationsPickedAtRandom') {
        const { locationIds, rngState } = event as LoggedEventJson & {
          locationIds: readonly string[];
        };
        return locationIds.map((card) => ({ type: 'PickedAtRandom', picked: { card }, rngState }));
      }
      if (event.type === 'KeyMoved' && 'rngState' in event) {
        const { rngState, ...moved } = event;
        return [{ type: 'PickedAtRandom', picked: { key: moved['key'] }, rngState }, moved];
      }
      return [event];
    },
  },
  {
    // Version 10 (MG.10): one table mode, `atTable`, replaces the three confirmations a game the app
    // started switched on one by one (`readsReverseSides`, `confirmsUpkeepDraws`,
    // `asksDrawnEnemies`). The app always wanted all three, so a game with any of them is played at
    // the table and gains those it started without; a game with none stays without.
    to: 10,
    gameEvent: (event) => {
      if (event.type !== 'ScenarioStarted') return [event];
      const { readsReverseSides, confirmsUpkeepDraws, asksDrawnEnemies, ...started } = event;
      const atTable = [readsReverseSides, confirmsUpkeepDraws, asksDrawnEnemies].includes(true);
      return [atTable ? { ...started, atTable: true } : started];
    },
  },
  {
    // Version 11 (MS.8): an option's one count is a named count like an attack's damage, so its
    // range moves from `amount` into `amounts`. Options sit in asked decisions and in the
    // decisions their commands ask next, so every option in the event is rewritten.
    to: 11,
    gameEvent: (event) => [withOptionAmountsNamed(event) as LoggedEventJson],
  },
];

/** `value` with every decision option's `amount` range moved into its `amounts` (version 11). */
function withOptionAmountsNamed(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(withOptionAmountsNamed);
  if (typeof value !== 'object' || value === null) return value;
  const entries = Object.entries(value).map(([key, field]) => [key, withOptionAmountsNamed(field)]);
  const object: Record<string, unknown> = Object.fromEntries(entries);
  const { amount, ...rest } = object;
  const isOption = 'label' in object && 'commands' in object && isRange(amount);
  if (!isOption) return object;
  const amounts = typeof rest['amounts'] === 'object' ? rest['amounts'] : {};
  return { ...rest, amounts: { amount, ...amounts } };
}

/** Whether `value` is an option's count range (`AmountRange`). */
function isRange(value: unknown): boolean {
  return typeof value === 'object' && value !== null && 'default' in value && 'min' in value;
}

/** Which log an event list is: a game's or a campaign's (`LogMigration`). */
export type LogKind = 'game' | 'campaign';

/** One logged event as an export or store keeps it: the event and whatever it is stored with. */
interface LogEntry {
  readonly event: LoggedEventJson;
}

/**
 * The entries of a log written at `version`, with their events migrated to the current
 * `STATE_VERSION` by each migration newer than it, in order. An entry whose event a migration splits keeps its other
 * fields (time, command, cause) on every event it became. Replay still checks the result, so a
 * migration that misses a case is refused like any broken log.
 */
export function migrateLog<E extends LogEntry>(
  kind: LogKind,
  version: number,
  entries: readonly E[],
  migrations: readonly LogMigration[] = LOG_MIGRATIONS,
): E[] {
  return migrations
    .filter((migration) => migration.to > version)
    .reduce<E[]>(
      (log, migration) => {
        const migrate = kind === 'game' ? migration.gameEvent : migration.campaignEvent;
        if (!migrate) return log;
        return log.flatMap((entry) => migrate(entry.event).map((event) => ({ ...entry, event })));
      },
      [...entries],
    );
}
