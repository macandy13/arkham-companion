import {
  CommandRejected,
  type AbilityEffectSkipped,
  type CardCode,
  type BoardView,
  type PlayerCardCommand,
  type Event,
  PlayTable,
  type GameId,
  type GameState,
  type GameStore,
  type InvestigatorId,
  type LoggedEvent,
  type NewGame,
  type Rejection,
  type ScenarioContext,
  type SetupOptions,
  type ReadNotices,
  type StepNotice,
  takenAsAction,
  undoLastGroup,
} from '@arkham/engine';
import { runsBy, assertNever } from '@arkham/util';
import { drawnCards, type DrawnCard } from '../encounter/drawnCards';
import { newLocations, type NewLocation } from '../map/newLocations';

/**
 * Sets `ctx.scenario` up as a new saved game called `title` (`PlayTable.setUp`) and stores the
 * setup as its first step, which undo never takes back. A refused setup stores nothing. A game
 * of a campaign passes the log in `options` and links to it by `game.campaignId`; a standalone
 * one gives its own `game.reliance`.
 */
export async function startGame(
  store: GameStore,
  title: string,
  ctx: ScenarioContext,
  options: SetupOptions,
  game: Omit<NewGame, 'title'> = {},
): Promise<GameId> {
  const { entries } = PlayTable.setUp(ctx, options);
  const gameId = await store.createGame({ title, ...game });
  const events = entries.map((entry) => entry.event);
  const causes = entries.map((entry) => entry.cause);
  await store.appendEvents(gameId, events, undefined, entries[0]?.commandId, causes);
  return gameId;
}

/**
 * A job the players do at the table with their own cards, in their words, which the "At the
 * table" page of the step's dialog (`TableTaskGroups`) lists: a card effect the engine skipped because a card it
 * names is not in the game exactly once (`AbilityEffectSkipped`), a card effect on an
 * investigator's own cards, which the game doesn't hold (`CommandDeferred` a card asked for), or
 * an investigator's part of the upkeep (the rules' deferred draw of step 4.4, around which the
 * dialog adds readying their cards and discarding down to their hand size), or, as the scenario
 * starts, an investigator's opening hand with its mulligan (setup step 7).
 */
export type SkippedEffect =
  | {
      readonly kind: 'missingCard';
      /** The printed name of the card whose ability it is. */
      readonly card: string;
      /** What the effect would have done. */
      readonly effect: AbilityEffectSkipped['effect'];
      /** The printed names of the cards it could not find. */
      readonly missing: readonly string[];
    }
  | {
      readonly kind: 'deferred';
      /** The printed name of the card whose ability asked for it (`CommandSource`), while it is in the game. */
      readonly card?: string;
      /** The name of the investigator whose cards it is about. */
      readonly investigator: string;
      readonly command: PlayerCardCommand;
    }
  | {
      readonly kind: 'openingHand';
      /** The investigator who draws it. */
      readonly investigatorId: InvestigatorId;
      /** The name of that investigator. */
      readonly investigator: string;
    }
  | {
      readonly kind: 'upkeep';
      /** The investigator whose upkeep it is, the one who draws (`DrawCards.investigatorId`). */
      readonly investigatorId: InvestigatorId;
      /** The name of that investigator. */
      readonly investigator: string;
      /** How many cards they draw: 1, as step 4.4 says. */
      readonly draw: number;
    };

/** The effects `events` leave to the players, named with the cards of `ctx`; `state` holds the cards they name. */
export function skippedEffects(
  ctx: ScenarioContext,
  state: GameState,
  events: readonly Event[],
): SkippedEffect[] {
  // A code the cards don't know (a typo in the scenario data) has no name; the code is all there is.
  const nameOf = (code: CardCode) => ctx.cards.get(code)?.name ?? code;
  return events.flatMap((event): SkippedEffect[] => {
    switch (event.type) {
      case 'ScenarioStarted':
        return event.investigators.map(({ id, name }) => ({
          kind: 'openingHand',
          investigatorId: id,
          investigator: name,
        }));
      case 'AbilityEffectSkipped': {
        const card = state.cards[event.cardId];
        return [
          {
            kind: 'missingCard',
            card: card ? nameOf(card.code) : event.cardId,
            effect: event.effect,
            missing: event.missing.map(nameOf),
          },
        ];
      }
      case 'CommandDeferred': {
        const { command } = event;
        // The players took it as an action at the table themselves, so there is nothing to remind them of.
        if (takenAsAction(command)) return [];
        const investigator = state.investigators.find((inv) => inv.id === command.investigatorId);
        const name = investigator?.name ?? command.investigatorId;
        // No card asked for it, so a phase step of the rules did: the upkeep's draw is the only one.
        if (command.source === undefined)
          return command.type === 'DrawCards'
            ? [
                {
                  kind: 'upkeep',
                  investigatorId: command.investigatorId,
                  investigator: name,
                  draw: command.amount,
                },
              ]
            : [];
        const source = state.cards[command.source.cardId];
        return [
          {
            kind: 'deferred',
            ...(source ? { card: nameOf(source.code) } : {}),
            investigator: name,
            command,
          },
        ];
      }
      default:
        return [];
    }
  });
}

/**
 * One step the players take, in the game language of `PlayTable` (`moveTo`, `investigate`,
 * `answer`, `nextPhase`, …). Only `GameActions` writes steps, so the table's test defaults never
 * reach the screen.
 */
export type PlayStep = (table: PlayTable) => void;

/**
 * A saved game being played: a `PlayTable` resumed from the game's stored log, which writes
 * every step's events through the `GameStore` before its state counts. It is the buffer between
 * the pure engine and the screen: the table keeps the game vocabulary and the rule checks, the
 * session adds storage, and the app store only publishes `state` to React.
 */
export class GameSession {
  private constructor(
    private readonly store: GameStore,
    readonly gameId: GameId,
    /** The rules the game is played with, whose cards name what the log tells (`history`). */
    readonly ctx: ScenarioContext,
    private table: PlayTable,
    private lastSeq: number,
    private times: Map<string, number>,
  ) {}

  private skipped: readonly SkippedEffect[] = [];
  private drawn: readonly DrawnCard[] = [];
  private locations: readonly NewLocation[] = [];
  /** The step whose notices `skipped`, `drawn` and `locations` are (a `LoggedEvent.commandId`). */
  private noticeStep?: string;

  /**
   * The game `gameId` from its stored log, played with the rules of `ctx`. Its notices are those of
   * the last stored step the players haven't dismissed yet (`lastStepNotices`, `ReadNotices`), so a
   * reload loses nothing unread and shows nothing read.
   */
  static async open(store: GameStore, gameId: GameId, ctx: ScenarioContext): Promise<GameSession> {
    const [{ table, lastSeq, times }, read] = await Promise.all([
      loadTable(store, gameId, ctx),
      store.loadReadNotices(gameId),
    ]);
    const session = new GameSession(store, gameId, ctx, table, lastSeq, times);
    session.notice(lastStepNotices(ctx, table, read));
    return session;
  }

  /** The state after the last stored step. */
  get state(): GameState {
    return this.table.state;
  }

  /** `state` read in game language (`BoardView`), with the names and thresholds of its cards. */
  get board(): BoardView {
    return this.table.board;
  }

  /**
   * Every event so far with its undo group, the scenario start included, for the game log
   * (`gameLog`).
   */
  get entries(): readonly LoggedEvent[] {
    return this.table.entries;
  }

  /**
   * When each stored step was stored (its first event's `StoredEvent.timestamp`), by `commandId`,
   * for the game log.
   */
  get stepTimes(): ReadonlyMap<string, number> {
    return this.times;
  }

  /** What the last step played skipped for the players to do by hand; none after an undo. */
  get skippedEffects(): readonly SkippedEffect[] {
    return this.skipped;
  }

  /** The encounter cards the last step played drew or placed (`drawnCards`); none after an undo. */
  get drawnCards(): readonly DrawnCard[] {
    return this.drawn;
  }

  /** The locations the last step played put into play or revealed (`newLocations`); none after an undo. */
  get newLocations(): readonly NewLocation[] {
    return this.locations;
  }

  /** Whether `undo` has a step to take back; the scenario start never counts. */
  get canUndo(): boolean {
    return this.table.canUndo;
  }

  /**
   * Plays `step` as one step (`PlayTable.step`: one undo group, nothing kept if any verb fails)
   * and stores the events it added. Returns the reason if the engine refused it (nothing is
   * stored then). If storing fails, for example because another tab wrote first, the session
   * reloads the stored game and rejects.
   */
  async play(step: PlayStep): Promise<Rejection | undefined> {
    const before = this.table.entries;
    const boardBefore = this.table.board;
    const asked = this.table.state.pending.length > 0;
    try {
      this.table.step(() => step(this.table));
    } catch (error) {
      if (error instanceof CommandRejected) return error.rejection;
      throw error;
    }
    const added = this.table.entries.slice(before.length);
    const [first] = added;
    if (first === undefined) return undefined;
    await this.storing(before, async () => {
      const events = added.map((entry) => entry.event);
      const stored = await this.store.appendEvents(
        this.gameId,
        events,
        this.lastSeq,
        first.commandId,
        added.map((entry) => entry.cause),
      );
      this.lastSeq = stored.at(-1)?.seq ?? this.lastSeq;
      const [firstStored] = stored;
      if (firstStored) this.times.set(first.commandId, firstStored.timestamp);
    });
    // Only a step that counts replaces them: a refused tap leaves an unread notice in place. A step
    // taken while a question waits keeps the asking step's, as the players read them once answered.
    const own = stepNotices(first.commandId, this.ctx, boardBefore, this.table, added);
    this.notice(asked ? withEarlier(this.shown, own) : own);
    return undefined;
  }

  /** The notices shown now, as the last step's. */
  private get shown(): StepNotices {
    return {
      ...(this.noticeStep !== undefined && { step: this.noticeStep }),
      skipped: this.skipped,
      drawn: this.drawn,
      locations: this.locations,
    };
  }

  /** Shows `notices` as the last step's. */
  private notice({ step, skipped, drawn, locations }: StepNotices): void {
    this.noticeStep = step;
    this.skipped = skipped;
    this.drawn = drawn;
    this.locations = locations;
  }

  /**
   * Hides `notice` once the players have read it, and stores that, so opening the game again
   * doesn't show it again. The notice is gone even if the write fails: it then only comes back
   * after a reload.
   */
  async dismissNotice(notice: StepNotice): Promise<void> {
    switch (notice) {
      case 'skippedEffects':
        this.skipped = [];
        break;
      case 'drawnCards':
        this.drawn = [];
        break;
      case 'newLocations':
        this.locations = [];
        break;
      default:
        assertNever(notice);
    }
    if (this.noticeStep === undefined) return;
    await this.store.markNoticeRead(this.gameId, notice, this.noticeStep);
  }

  /**
   * Takes back the last step (`GameStore.undoLast`, the same group `PlayTable.undo` removes).
   * Does nothing when only the scenario start is left, which would leave nothing to play.
   */
  async undo(): Promise<void> {
    if (!this.table.canUndo) return;
    const before = this.table.entries;
    this.notice({ skipped: [], drawn: [], locations: [] });
    this.table.undo();
    await this.storing(before, async () => {
      const loaded = await this.store.undoLast(this.gameId, this.lastSeq);
      this.lastSeq = loaded?.summary.lastSeq ?? 0;
    });
  }

  /**
   * Takes back every step after the step `stepId` (a `LoggedEvent.commandId`), one undo group at a
   * time like `undo`, so the game is as it was right after that step, in memory and in storage.
   * Does nothing for a step the log doesn't hold. Not all or nothing: a failed write stops it part-way, at what is stored (`undo`).
   */
  async undoTo(stepId: string): Promise<void> {
    const steps = runsBy(this.table.entries, (entry) => entry.commandId);
    const index = steps.findIndex((step) => step.key === stepId);
    if (index === -1) return;
    for (let later = steps.length - 1 - index; later > 0; later -= 1) await this.undo();
  }

  /**
   * Runs a write of what changed since `before`. If it fails, the table first goes back to
   * `before`, so memory never shows what was not stored, then reloads what is stored, which may
   * include another tab's steps.
   */
  private async storing(before: readonly LoggedEvent[], write: () => Promise<void>): Promise<void> {
    try {
      await write();
    } catch (error) {
      this.table = PlayTable.resume(this.ctx, before);
      try {
        ({
          table: this.table,
          lastSeq: this.lastSeq,
          times: this.times,
        } = await loadTable(this.store, this.gameId, this.ctx));
      } catch (reloadError) {
        console.warn(`Could not reload game ${this.gameId}; showing it as it was.`, reloadError);
      }
      throw error;
    }
  }
}

/**
 * What a step leaves for the players to read: the effects it skipped, the cards it drew and the
 * locations it put into play or revealed.
 */
interface StepNotices {
  /** The step (`LoggedEvent.commandId`); none when no step has notices to show. */
  step?: string;
  skipped: readonly SkippedEffect[];
  drawn: readonly DrawnCard[];
  locations: readonly NewLocation[];
}

/** The notices of the step `step` that logged `entries`, from the board `before` it to `after` it. */
function stepNotices(
  step: string,
  ctx: ScenarioContext,
  before: BoardView,
  after: PlayTable,
  entries: readonly LoggedEvent[],
): StepNotices {
  const events = entries.map(({ event }) => event);
  return {
    step,
    skipped: skippedEffects(ctx, after.state, events),
    drawn: drawnCards(before, after.board, events),
    locations: newLocations(before, after.board, entries),
  };
}

/**
 * The notices of `table`'s last step, worked out again from its log: the board before that step is
 * the log without its undo group. When that step is the scenario start, they are the start's
 * (`startNotices`). After an undo, the step before is the last one, so its notices come back too,
 * unless the players dismissed them. A step taken while a question waited keeps the notices of the
 * steps before it back to the one that asked (MO.3d), as `GameSession.play` does, so a reload
 * between the answer and Done still shows the asking step's jobs, cards drawn and locations; never
 * the scenario start's, whose opening hands the players may have dismissed during the setup. Each
 * step's notices of a kind the players dismissed for it (`read`) are left out.
 */
function lastStepNotices(
  ctx: ScenarioContext,
  table: PlayTable,
  read: ReadNotices,
  dismissed: ReadonlySet<StepNotice> = new Set(),
): StepNotices {
  const { kept, removed } = undoLastGroup(table.entries);
  const [first] = removed;
  if (!table.canUndo || removed.some(({ event }) => event.type === 'ScenarioStarted'))
    return unread(startNotices(ctx, table), read, dismissed);
  if (first === undefined) return { skipped: [], drawn: [], locations: [] };
  const before = PlayTable.resume(ctx, kept);
  const own = stepNotices(first.commandId, ctx, before.board, table, removed);
  // Done on a step dismissed the notices it showed, the asking steps' among them.
  const dismissedHere = new Set([
    ...dismissed,
    ...STEP_NOTICES.filter((notice) => read[notice] === first.commandId),
  ]);
  const shown = unread(own, read, dismissedHere);
  return before.state.pending.length > 0 && before.canUndo
    ? withEarlier(lastStepNotices(ctx, before, read, dismissedHere), shown)
    : shown;
}

/** Every `StepNotice`, for walking the notices of a step kind by kind. */
const STEP_NOTICES: readonly StepNotice[] = ['skippedEffects', 'drawnCards', 'newLocations'];

/**
 * `notices` without those of a kind the players dismissed: for its step (`read`), or for a later
 * step that showed them too (`dismissed`).
 */
function unread(
  notices: StepNotices,
  read: ReadNotices,
  dismissed: ReadonlySet<StepNotice> = new Set(),
): StepNotices {
  const gone = (notice: StepNotice) => dismissed.has(notice) || read[notice] === notices.step;
  return {
    ...notices,
    skipped: gone('skippedEffects') ? [] : notices.skipped,
    drawn: gone('drawnCards') ? [] : notices.drawn,
    locations: gone('newLocations') ? [] : notices.locations,
  };
}

/** The notices `earlier` steps left, followed by `own`'s, under `own`'s step. */
function withEarlier(earlier: StepNotices, own: StepNotices): StepNotices {
  return {
    ...own,
    skipped: [...earlier.skipped, ...own.skipped],
    drawn: [...earlier.drawn, ...own.drawn],
    locations: [...earlier.locations, ...own.locations],
  };
}

/**
 * The notices of the scenario start, `table`'s last step: the opening hands it asks for, under the
 * start's step, so dismissing them once is for good. An imported game holds all its steps in one
 * with the start, but past its setup its players drew their hands long ago.
 */
function startNotices(ctx: ScenarioContext, table: PlayTable): StepNotices {
  const start = table.entries.find(({ event }) => event.type === 'ScenarioStarted');
  if (start === undefined || table.state.meta.phase !== 'setup')
    return { skipped: [], drawn: [], locations: [] };
  return {
    step: start.commandId,
    skipped: skippedEffects(ctx, table.state, [start.event]),
    drawn: [],
    locations: [],
  };
}

/**
 * The table for a stored game, the `seq` its next write expects and when each of its steps was
 * stored (`GameSession.stepTimes`).
 */
async function loadTable(
  store: GameStore,
  gameId: GameId,
  ctx: ScenarioContext,
): Promise<{ table: PlayTable; lastSeq: number; times: Map<string, number> }> {
  const stored = await store.loadEvents(gameId);
  const times = new Map<string, number>();
  for (const { commandId, timestamp } of stored)
    if (!times.has(commandId)) times.set(commandId, timestamp);
  return {
    table: PlayTable.resume(ctx, stored),
    lastSeq: stored.at(-1)?.seq ?? 0,
    times,
  };
}
