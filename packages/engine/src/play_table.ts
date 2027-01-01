import { isPositiveInteger } from '@arkham/util';
import { BoardView, boardView, TableError } from './board_view';
import {
  cardMatcher,
  describeMatcher,
  matchingCards,
  type CardRef,
  type EnemyRef,
  type InvestigatorRef,
} from './card_matchers';
import { type EngineContext, type ScenarioContext } from './cards';
import { placeDoomOnAgenda, takeDamage, takeHorror } from './abilities';
import type { ClueSpend, Command, ResolveDecision } from './commands';
import { pendingDecision, FAIL_OPTION, PASS_OPTION } from './decisions';
import { describeDecision, optionNamed } from './describe_decision';
import type { ChangeCause } from './change_cause';
import type { Event } from './events';
import { formatBoard } from './format_board';
import {
  decisionId,
  type CardCode,
  type DecisionId,
  type InstanceId,
  type MapId,
  type InvestigatorId,
  type OptionId,
} from './ids';
import { checkInvariants } from './invariants';
import { requireCard } from './lookup';
import { advanceActionOf } from './card_actions';
import { replay } from './reducer';
import { CommandRejected, type Rejection } from './rejection';
import { compileSetup, type CampaignSetupOptions, type StandaloneSetupOptions } from './setup';
import { execute, type ExecuteResult } from './execute';
import {
  emptyState,
  type ChaosToken,
  type Decision,
  type Difficulty,
  type GameState,
  type TokenKind,
  type SkillName,
  type Phase,
  type PhaseStep,
  type PhaseStepId,
} from './state';
import { encounterDraw } from './handle_encounter';
import { attacksStillDue } from './phases';
import { ATTACK_OPTION, attackDecisionId } from './forced_attacks';
import { TAKE_WOUNDS_OPTION } from './handle_investigator';
import { REVERSE_SIDE_CONTINUE, REVERSE_SIDE_DONE } from './handle_scenario';
import { undoLastGroup } from './undo';
import type { GameBuilder } from './game_builder';

/**
 * How the players report a skill test they resolve at the table: it passes,
 * fails, fails by `failedBy` (sent as the fail answer's `margin`, which a
 * per-point test deals) or passes by `succeededBy` (the pass answer's `margin`, which a card
 * with "succeed by 2 or more" reads).
 */
export type SkillTestResult = 'pass' | 'fail' | { failedBy: number } | { succeededBy: number };

/**
 * Where the phase assistant stopped after `PlayTable.nextPhase()`. `step` is
 * the step (`PhaseStepId`) it stopped at: the step whose decision is pending,
 * or `enemiesAttack` while its attacks wait for the players. No `step` means
 * the phase ran all its steps; it is left only by the next "Next", so the
 * players see the phase's outcome before moving on.
 */
export interface PhaseStop {
  round: number;
  phase: Phase;
  step?: PhaseStepId;
}

/**
 * A `CommandRejected` raised by `PlayTable.play`, whose message also ends with
 * the board (`formatBoard`), so a refused step fails with the state in front of
 * the reader. `rejection` is the engine's own, unchanged.
 */
export class TableRejected extends CommandRejected {
  constructor(rejection: Rejection, board: string) {
    super(rejection);
    this.name = 'TableRejected';
    this.message = `${this.message}\n${board}`;
  }
}

/**
 * A `TableError` for a command (or an undo) that left the state inconsistent (`checkInvariants`):
 * an engine bug rather than a misused table, so a caller such as the play tester tells the two
 * apart by type. `violations` are the invariants it broke.
 */
export class InvariantBroken extends TableError {
  constructor(
    what: string,
    readonly violations: readonly string[],
    board: string,
  ) {
    super(`${what} broke invariants: ${violations.join('; ')}`, board);
    this.name = 'InvariantBroken';
  }
}

/**
 * An event with the id of the table step that produced it, as the store's undo groups them
 * (`StoredEvent.commandId`). All commands of one step (an action and its test) share the id,
 * so undo takes back the whole step.
 */
export interface LoggedEvent {
  commandId: string;
  event: Event;
  /**
   * Why the engine produced the event (`ExecuteResult.causes`), kept only when it was not the
   * players' own command: absent means the players did it.
   */
  cause?: ChangeCause;
}

/** How an action's skill test is resolved. */
interface TestOptions {
  /** `open` leaves the test pending, to answer later with `PlayTable.resolveTest`. */
  result?: SkillTestResult | 'open';
}

/**
 * A game being played in a test or a sandbox, driven in game language
 * (`nextPhase()`, `startTurn(daisy)`, `moveTo(daisy, byName('Attic'))`) so a scripted
 * session reads like a session report. Start it from a `GameBuilder`
 * (`PlayTable.start`) or from any start command (`PlayTable.from`, e.g. a
 * scenario's compiled setup). Every step is an engine command run through
 * `execute`; the table keeps the live state and the full event log, so
 * `replay(table.events)` equals `table.state`, and checks `checkInvariants`
 * after each command. Read the board back through `board` (`BoardView`).
 *
 * Mutable on purpose: a script is a sequence of steps against one table, and
 * threading an immutable state through dozens of calls would bury the
 * narrative. A step that fails (a refused command, a broken invariant, a wrong
 * name) leaves state and log as they were, even when it runs several commands
 * (an action and its test, the attacks of a step) and a later one fails.
 * The engine counts off what each action method costs (`actionPayment`);
 * `spendAction` and `adjustActions` are for corrections by hand. Investigators are given by
 * an `InvestigatorRef` (`byName('Roland Banks')` or the bare `InvestigatorId`),
 * cards by a `CardRef` and enemies by an `EnemyRef` (a matcher or the bare
 * `InstanceId`), all resolved through `board`.
 */
export class PlayTable {
  private current: GameState = emptyState();
  private log: LoggedEvent[] = [];
  private commandCount = 0;
  /** The group id of the step being played; set only while `atomically` runs one. */
  private stepId: string | undefined;

  private constructor(readonly ctx: EngineContext) {}

  /**
   * A table started from the game `game` describes, in the context that knows
   * its cards, with the turn of `withTurnOf` begun if one was given.
   */
  static start(game: GameBuilder): PlayTable {
    const table = PlayTable.from(game.context(), game.startCommand());
    game.turnCommands().forEach((command) => table.play(command));
    return table;
  }

  /**
   * A table that goes on from a stored log, e.g. a saved game's events with their
   * `commandId`s, in the `ctx` of its scenario. Undo takes back the log's own groups too.
   */
  static resume(ctx: EngineContext, log: readonly LoggedEvent[]): PlayTable {
    const table = new PlayTable(ctx);
    table.current = replay(log.map((entry) => entry.event));
    table.log = [...log];
    table.commandCount = nextGroupNumber(log);
    return table;
  }

  /**
   * A copy of this table that plays on independently, with the same state, log and undo groups.
   * It replays nothing, as states are never changed in place, so a bot can try a step and look
   * at where it leads many times a turn (the play tester's lookahead bot); `resume` would replay
   * the whole log each time.
   */
  fork(): PlayTable {
    const table = new PlayTable(this.ctx);
    table.current = this.current;
    table.log = [...this.log];
    table.commandCount = this.commandCount;
    return table;
  }

  /** A table started by `start`, e.g. `compileSetup(ctx, …)`, in `ctx`. */
  static from(ctx: EngineContext, start: Command): PlayTable {
    const table = new PlayTable(ctx);
    table.play(start);
    return table;
  }

  /**
   * A table with `ctx.scenario` set up from scratch: its compiled setup is the
   * first command. The seed fixes the shuffled decks; `investigators` are in
   * seat order, the first being the lead. A scenario of a campaign takes its
   * difficulty from the log; a standalone one defaults to standard.
   */
  static setUp(
    ctx: ScenarioContext,
    options:
      | CampaignSetupOptions
      | (Omit<StandaloneSetupOptions, 'difficulty'> & { difficulty?: Difficulty }),
  ): PlayTable {
    return PlayTable.from(
      ctx,
      compileSetup(
        ctx,
        options.campaign ? options : { ...options, difficulty: options.difficulty ?? 'standard' },
      ),
    );
  }

  /** The live state after the last command. */
  get state(): GameState {
    return this.current;
  }

  /** Every event so far, start included, in the order they were applied. */
  get events(): readonly Event[] {
    return this.log.map((entry) => entry.event);
  }

  /** The log with each event's group id, so a caller can store what a step added. */
  get entries(): readonly LoggedEvent[] {
    return [...this.log];
  }

  /** The board as it is now; a fresh snapshot per access, so keep it only for one assertion. */
  get board(): BoardView {
    return boardView(this.ctx, this.current);
  }

  /** The board as text (`formatBoard`), for snapshots and failure messages. */
  formatted(): string {
    return formatBoard(this.ctx, this.current);
  }

  /**
   * Runs one command. A refusal is a `TableRejected` (the engine's rejection
   * plus the board); a command that leaves the state inconsistent fails with
   * `InvariantBroken`. Either way the table stays as it was.
   */
  play(command: Command): void {
    let result: ExecuteResult;
    try {
      result = execute(this.ctx, this.current, command);
    } catch (error) {
      if (error instanceof CommandRejected)
        throw new TableRejected(error.rejection, this.formatted());
      throw error;
    }
    this.assertConsistent(command.type, result.state);
    this.current = result.state;
    const commandId = this.stepId ?? this.nextGroupId();
    this.log.push(
      ...result.events.map((event, i): LoggedEvent => {
        const cause = result.causes[i];
        return cause === undefined || cause.kind === 'player'
          ? { commandId, event }
          : { commandId, event, cause };
      }),
    );
  }

  /**
   * Plays `steps` (several verbs, e.g. a move and the investigate after it) as one step: one undo
   * group, and if any part fails the table stays as it was before all of them.
   */
  step(steps: () => void): void {
    this.atomically(steps);
  }

  /** Whether `undo` has a step to take back, i.e. more than the start is in the log. */
  get canUndo(): boolean {
    return undoLastGroup(this.log).kept.length > 0;
  }

  /**
   * Takes back the last step with everything it caused (the store's
   * `undoLast`): its group leaves the log and the state is replayed from what
   * remains. Fails if only the start is left, which is the game itself.
   */
  undo(): void {
    const { kept } = undoLastGroup(this.log);
    if (kept.length === 0) throw this.error('nothing to undo: only the start is left');
    const state = replay(kept.map((entry) => entry.event));
    this.assertConsistent('undo', state);
    this.log = kept;
    this.current = state;
  }

  /**
   * The phase assistant's "Next" (`NextPhase`): runs the steps of the current
   * phase until one needs the players (a decision, an enemy attack), or moves
   * on to the next phase. Returns where it stopped (`PhaseStop`), so a script
   * asserts the round, phase and step at every "Next".
   */
  nextPhase(): PhaseStop {
    const stepsBefore = this.current.meta.steps;
    const logged = this.log.length;
    this.play({ type: 'NextPhase' });
    const { round, phase, steps } = this.current.meta;
    const step =
      this.current.pending.length > 0
        ? lastStepStarted(
            stepsBefore,
            this.log.slice(logged).map((entry) => entry.event),
          )
        : steps[0]?.id;
    return { round, phase, ...(step === undefined ? {} : { step }) };
  }

  /** The group picks `investigator` to take the next turn of the investigation phase. */
  startTurn(investigator: InvestigatorRef): void {
    this.play({ type: 'StartTurn', investigatorId: this.seat(investigator) });
  }

  /** The investigator ends their turn. */
  endTurn(investigator: InvestigatorRef): void {
    this.play({ type: 'EndTurn', investigatorId: this.seat(investigator) });
  }

  /**
   * The investigator takes the action ability number `action` (default the first) printed on the
   * one card in the game `card` picks (a location, the agenda, an enemy, …), as an action unless
   * it is free (`CardAction.free`). For a group clue cost, `spend` lists who pays how many
   * (omitted, the engine's split: `defaultCluePayments`).
   */
  useCardAction(
    investigator: InvestigatorRef,
    card: CardRef,
    action = 0,
    spend?: ReadonlyArray<readonly [InvestigatorRef, number]>,
  ): void {
    const matcher = cardMatcher(card);
    const { id } = this.onlyOne(
      matchingCards(this.ctx, Object.values(this.current.cards), matcher),
      `card ${describeMatcher(matcher)}`,
    );
    this.play({
      type: 'UseCardAction',
      investigatorId: this.seat(investigator),
      cardId: id,
      action,
      ...this.payers(spend),
    });
  }

  /**
   * The location `location` enters play on map `mapId`, unrevealed, connected from each of
   * `connectedTo` as a card's "is connected to" adds (`AddConnection`), the way a card effect puts
   * a set-aside location into play next to another.
   */
  putLocationIntoPlay(
    location: InstanceId,
    mapId: MapId,
    { connectedTo = [] }: { connectedTo?: readonly InstanceId[] } = {},
  ): void {
    this.play({ type: 'PutLocationIntoPlay', locationId: location, mapId });
    for (const from of connectedTo) this.play({ type: 'AddConnection', mapId, from, to: location });
  }

  /**
   * The players correct the investigator's remaining actions by hand by `delta`, or apply what a
   * card grants or takes away. An action the engine charges is a `SpendActions`, never this.
   */
  adjustActions(investigator: InvestigatorRef, delta: number): void {
    this.play({ type: 'AdjustActions', investigatorId: this.seat(investigator), delta });
  }

  /**
   * The players take `count` actions (default 1) off the investigator by hand, as a correction
   * (`AdjustActions`), e.g. to set up a turn with fewer actions left.
   */
  spendAction(investigator: InvestigatorRef, count = 1): void {
    this.adjustActions(investigator, -count);
  }

  /**
   * A move action along a connection to the location `location` names; the engine counts it off
   * (`actionPayment`). With `free`, one a card lets them take without spending an action; `spend`
   * lists who pays how many of its cost to enter (`BoardView.enterCost`), the engine's split
   * without it.
   */
  moveTo(
    investigator: InvestigatorRef,
    location: CardRef,
    {
      free = false,
      spend,
    }: { free?: boolean; spend?: ReadonlyArray<readonly [InvestigatorRef, number]> } = {},
  ): void {
    this.play({
      type: 'MoveInvestigator',
      investigatorId: this.seat(investigator),
      to: this.board.location(location).id,
      asAction: free ? 'free' : true,
      ...this.payers(spend),
    });
  }

  /**
   * The investigator gets into the vehicle `vehicle` names at their location, by the Vehicles
   * rule's once-a-round [fast] ability (`EnterVehicle`).
   */
  enterVehicle(investigator: InvestigatorRef, vehicle: CardRef): void {
    const matcher = cardMatcher(vehicle);
    const { id } = this.onlyOne(
      matchingCards(this.ctx, Object.values(this.current.cards), matcher),
      `card ${describeMatcher(matcher)}`,
    );
    this.play({
      type: 'EnterVehicle',
      investigatorId: this.seat(investigator),
      vehicleId: id,
      ability: true,
    });
  }

  /** The players make `investigator`, who is in `vehicle`, its driver (`ChooseDriver`). */
  chooseDriver(investigator: InvestigatorRef, vehicle: CardRef): void {
    const matcher = cardMatcher(vehicle);
    const { id } = this.onlyOne(
      matchingCards(this.ctx, Object.values(this.current.cards), matcher),
      `card ${describeMatcher(matcher)}`,
    );
    this.play({ type: 'ChooseDriver', vehicleId: id, investigatorId: this.seat(investigator) });
  }

  /** The investigator gets out of their vehicle by the Vehicles rule's [fast] ability (`LeaveVehicle`). */
  leaveVehicle(investigator: InvestigatorRef): void {
    this.play({ type: 'LeaveVehicle', investigatorId: this.seat(investigator), ability: true });
  }

  /** `spend`'s pairs of payer and clues as a command's `spend`, none without it. */
  private payers(spend: ReadonlyArray<readonly [InvestigatorRef, number]> | undefined): {
    spend?: ClueSpend[];
  } {
    return spend === undefined
      ? {}
      : { spend: spend.map(([payer, amount]) => ({ investigatorId: this.seat(payer), amount })) };
  }

  /**
   * An investigate action. Its intellect test is passed by default,
   * discovering `clues` (default 1; more when a card adds to the result);
   * `result` says otherwise, `open` leaves the test pending for `resolveTest`.
   * When the action provokes attacks of opportunity those come before the test:
   * take them (`takeAttackOfOpportunity`), then use `resolveTest`.
   */
  investigate(
    investigator: InvestigatorRef,
    { result = 'pass', clues }: TestOptions & { clues?: number } = {},
  ): void {
    const { id: seat, name } = this.board.investigator(investigator);
    this.atomically(() => {
      this.play({ type: 'Investigate', investigatorId: seat, asAction: true });
      this.finishTest(`investigate:${seat}`, `${name}'s investigation`, result, clues);
    });
  }

  /**
   * A fight action against the `enemy`. Its combat test is passed by default,
   * dealing the basic attack's 1 damage or the `damage` the players confirm (a
   * weapon, a skill card); a failed one deals none, and a ready retaliate
   * enemy then asks to attack the fighter. The engine counts the action off; `free` for one a
   * card lets them take without spending an action.
   */
  fight(
    investigator: InvestigatorRef,
    enemy: EnemyRef,
    {
      result = 'pass',
      damage,
      free = false,
    }: TestOptions & { damage?: number; free?: boolean } = {},
  ): void {
    const { id: seat, name } = this.board.investigator(investigator);
    const id = this.board.enemyId(enemy);
    this.atomically(() => {
      this.play({
        type: 'Fight',
        investigatorId: seat,
        enemyId: id,
        asAction: free ? 'free' : true,
      });
      this.finishTest(`fight:${seat}:${id}`, `${name}'s fight`, result, damage);
    });
  }

  /**
   * An evade action against the `enemy`, engaged with the investigator. Its
   * agility test is passed by default: the enemy is disengaged and exhausted
   * and stays where it is. The engine counts the action off; `free` for one a card lets them
   * take without spending an action.
   */
  evade(
    investigator: InvestigatorRef,
    enemy: EnemyRef,
    { result = 'pass', free = false }: TestOptions & { free?: boolean } = {},
  ): void {
    const { id: seat, name } = this.board.investigator(investigator);
    const id = this.board.enemyId(enemy);
    this.atomically(() => {
      this.play({
        type: 'Evade',
        investigatorId: seat,
        enemyId: id,
        asAction: free ? 'free' : true,
      });
      this.finishTest(`evade:${seat}:${id}`, `${name}'s evasion`, result);
    });
  }

  /**
   * The engage action: the `enemy` engages the investigator (or switches to
   * them). Entering a location with a ready enemy needs none, `moveTo` engages it.
   */
  engage(investigator: InvestigatorRef, enemy: EnemyRef): void {
    this.play({
      type: 'EngageEnemy',
      enemyId: this.board.enemyId(enemy),
      investigatorId: this.seat(investigator),
      asAction: true,
    });
  }

  /**
   * A card effect moves `enemy` to the location `location` names, connected
   * or not; it engages there by the usual rules. An engaged enemy needs a
   * `forced` instruction, which disengages it first.
   */
  moveEnemy(enemy: EnemyRef, location: CardRef, { forced = false } = {}): void {
    this.play({
      type: 'MoveEnemy',
      enemyId: this.board.enemyId(enemy),
      to: this.board.location(location).id,
      ...(forced && { forced }),
    });
  }

  /**
   * The players resolve the attack of opportunity `enemy` makes: at its
   * printed damage and horror, or at the `damage` and `horror` they lower it
   * to (an asset soaking part of it).
   */
  takeAttackOfOpportunity(
    enemy: EnemyRef,
    amounts: { damage?: number; horror?: number } = {},
  ): void {
    this.play({
      type: 'ResolveDecision',
      decisionId: decisionId(`attackOfOpportunity:${this.board.enemyId(enemy)}`),
      optionId: ATTACK_OPTION,
      amounts,
    });
  }

  /**
   * The investigator takes the damage and horror a card deals them (`TakeDamageAndHorror`, not
   * direct): all of it by default, or the `amounts` they leave on themselves once their assets
   * took their part.
   */
  takeWounds(
    investigator: InvestigatorRef,
    amounts: { damage?: number; horror?: number } = {},
  ): void {
    const asked = this.decidedBy(investigator).filter(({ id }) => id.startsWith('wounds:'));
    const decision = this.onlyOne(
      asked,
      `damage or horror for ${this.board.investigator(investigator).name}`,
    );
    this.play({
      type: 'ResolveDecision',
      decisionId: decision.id,
      optionId: TAKE_WOUNDS_OPTION,
      amounts,
    });
  }

  /**
   * Enemy step 3.3: the players take the one attack `enemy` makes on `investigator`, with its
   * printed damage and horror, leaving the step's other attacks open (the attacked investigator
   * chooses their order).
   */
  takeEnemyAttack(enemy: EnemyRef, investigator: InvestigatorRef): void {
    this.play({
      type: 'ResolveDecision',
      decisionId: attackDecisionId(
        'enemyPhase',
        this.board.enemyId(enemy),
        this.board.investigator(investigator).id,
      ),
      optionId: ATTACK_OPTION,
    });
  }

  /**
   * Enemy step 3.3: the players take each attack the step asks about
   * (`attackDecision`), in its order, with the printed damage and
   * horror; each enemy exhausts after its attack. An attack that defeats an
   * investigator drops their remaining ones.
   */
  resolveEnemyAttacks(): void {
    if (attacksStillDue(this.ctx, this.current).length === 0)
      throw this.error('no enemy attacks to resolve');
    this.atomically(() => {
      let [next] = attacksStillDue(this.ctx, this.current);
      while (next) {
        this.play({
          type: 'ResolveDecision',
          decisionId: attackDecisionId('enemyPhase', next.enemyId, next.investigatorId),
          optionId: ATTACK_OPTION,
        });
        [next] = attacksStillDue(this.ctx, this.current);
      }
    });
  }

  /**
   * The investigator whose turn it is takes the current act's `advanceBySpendingClues` action:
   * the investigators pay its clues, each the clues listed with them (omitted, the turn's
   * investigator pays what they can and the others the rest), and the act advances. `actId`
   * names the current act of a further act deck; omitted, it is the first deck's.
   */
  spendCluesToAdvanceAct(
    spend?: ReadonlyArray<readonly [InvestigatorRef, number]>,
    actId: InstanceId | undefined = this.current.act.current,
  ): void {
    const turn = this.current.meta.turn?.investigatorId;
    if (turn === undefined)
      throw new TableError('no investigator turn to spend clues in', this.formatted());
    const action =
      actId === undefined ? -1 : advanceActionOf(this.ctx, requireCard(this.current.cards, actId));
    if (actId === undefined || action < 0)
      throw new TableError('the current act does not advance by spending clues', this.formatted());
    this.play({
      type: 'UseCardAction',
      investigatorId: turn,
      cardId: actId,
      action,
      ...(spend === undefined
        ? {}
        : {
            spend: spend.map(([investigator, amount]) => ({
              investigatorId: this.seat(investigator),
              amount,
            })),
          }),
    });
  }

  /**
   * Answers the open decision about the card `subject` names by picking the
   * option shown as `option` (`answer(byName('Swarm of Rats'), 'Roland Banks')`,
   * `answer(byName('Crypt Chill'), 'fail')`), confirming `amount` where the option
   * takes one. `for` picks the investigator who decides when several decisions
   * are about that card (an enemy attacking two investigators). Fails when no
   * decision, or several, are about that card or the option is not offered, so a
   * script that answers the wrong question breaks where it happens.
   */
  answer(
    subject: CardRef,
    option: string,
    { amount, for: decider }: { amount?: number; for?: InvestigatorRef } = {},
  ): void {
    const pending = this.decidedBy(decider);
    const { cards } = this.current;
    const matcher = cardMatcher(subject);
    const subjects = matchingCards(
      this.ctx,
      pending.flatMap((decision) =>
        decision.subject === undefined ? [] : [requireCard(cards, decision.subject)],
      ),
      matcher,
    ).map((card) => card.id);
    const about = pending.filter(
      (decision) => decision.subject !== undefined && subjects.includes(decision.subject),
    );
    const decision = this.onlyOne(about, `open decision about a card ${describeMatcher(matcher)}`);
    this.answerWith(decision, option, amount);
  }

  /**
   * Answers the question the drawn treachery `card` names asks first (`revelationDecision`) with
   * "Resolve"; `cancelRevelation` is the answer of a card such as Ward of Protection.
   */
  resolveRevelation(card: CardRef): void {
    this.answer(card, 'resolve revelation');
  }

  /**
   * The players read the reverse side of the act or agenda `card` names as it advances at the app's
   * table (`GameMeta.atTable`): Continue on the page that shows it as it turns over, when its back
   * runs abilities (`readReverseSideDecision`), then Done on the page after them
   * (`reverseSideDecision`), so the next card becomes current.
   */
  readReverseSide(card: CardRef): void {
    const matcher = cardMatcher(card);
    const { id } = this.onlyOne(
      matchingCards(this.ctx, Object.values(this.current.cards), matcher),
      `card ${describeMatcher(matcher)}`,
    );
    const read = pendingDecision(this.current, decisionId(`readReverseSide:${id}`));
    if (read) this.resolve(read, REVERSE_SIDE_CONTINUE);
    const page = pendingDecision(this.current, decisionId(`reverseSide:${id}`));
    if (!page) throw this.error(`no reverse side of ${id} to read`);
    this.resolve(page, REVERSE_SIDE_DONE);
  }

  /** Cancels the revelation of the drawn treachery `card` names (Ward of Protection). */
  cancelRevelation(card: CardRef): void {
    this.answer(card, 'cancel revelation');
  }

  /**
   * Answers the only open decision, whatever it is about, by picking the option shown as `option`;
   * the only one of the investigator `for` names when given.
   */
  answerOnly(option: string, { for: decider }: { for?: InvestigatorRef } = {}): void {
    const decision = this.onlyOne(this.decidedBy(decider), 'open decision');
    this.answerWith(decision, option);
  }

  /**
   * Answers the open decision `id` by picking the option shown as `option`, for a caller that
   * holds the decision itself: several open decisions can be about no card, as the setup steps
   * the players do by hand are (`setupByHand:<text key>`), and no other verb tells them apart.
   */
  answerDecision(id: DecisionId, option: string): void {
    const decision = pendingDecision(this.current, id);
    if (!decision) throw this.error(`no open decision ${id}`);
    this.answerWith(decision, option);
  }

  /** Has the players do every setup step the app leaves them by hand, for a caller the steps don't matter to. */
  doSetupByHand(): void {
    for (const { id } of this.current.pending)
      if (id.startsWith('setupByHand:')) this.answerDecision(id, 'setup by hand done');
  }

  /** The open decisions, only those the investigator `decider` names decides when given. */
  private decidedBy(decider: InvestigatorRef | undefined): readonly Decision[] {
    if (decider === undefined) return this.current.pending;
    const seat = this.board.investigator(decider).id;
    return this.current.pending.filter(
      ({ decider: by }) => by.kind === 'investigator' && by.investigatorId === seat,
    );
  }

  /**
   * The players report the skill test left open by an action (`result: 'open'`)
   * or raised by a card. `for` picks the tested investigator when several
   * tests are open; `amount` is the count a pass confirms; `revealed` are the chaos tokens the app
   * drew for it (`ResolveDecision.revealed`); `skill` is the one tested when a card has the
   * investigator use another than the test names (`ResolveDecision.skill`).
   */
  resolveTest(
    result: SkillTestResult,
    {
      for: investigator,
      amount,
      revealed,
      skill,
    }: {
      for?: InvestigatorRef;
      amount?: number;
      revealed?: readonly ChaosToken[];
      skill?: SkillName;
    } = {},
  ): void {
    const tested = investigator === undefined ? undefined : this.board.investigator(investigator);
    const seat = tested?.id;
    const decision = this.onlyOne(
      this.current.pending.filter(
        (pending) =>
          pending.kind === 'skillTestResult' &&
          (seat === undefined ||
            (pending.decider.kind === 'investigator' && pending.decider.investigatorId === seat)),
      ),
      `open skill test${tested === undefined ? '' : ` for ${tested.name}`}`,
    );
    this.resolveTestDecision(decision, result, amount, { revealed, skill });
  }

  /** The basic resource action: 1 resource, provoking attacks of opportunity like any action. */
  takeResource(investigator: InvestigatorRef): void {
    this.play({
      type: 'GainResources',
      investigatorId: this.seat(investigator),
      amount: 1,
      asAction: true,
    });
  }

  /** The basic draw action; the card itself is drawn at the table. */
  drawCard(investigator: InvestigatorRef): void {
    this.play({
      type: 'DrawCards',
      investigatorId: this.seat(investigator),
      amount: 1,
      asAction: true,
    });
  }

  /**
   * The basic play action; the card is played at the table, its `cost` spent from the
   * investigator's resources when named, else paid by hand.
   */
  playCard(investigator: InvestigatorRef, cost?: number): void {
    this.play({
      type: 'PlayCard',
      investigatorId: this.seat(investigator),
      asAction: true,
      ...(cost === undefined ? {} : { cost }),
    });
  }

  /** The players' correction of the resource count. */
  gainResources(investigator: InvestigatorRef, amount: number): void {
    this.adjust(investigator, 'resource', amount);
  }

  /** Resources paid for a card the players play (the app does not track player cards). */
  spendResources(investigator: InvestigatorRef, amount: number): void {
    this.adjust(investigator, 'resource', -amount);
  }

  /** Damage from a failed treachery test or an attack. */
  takeDamage(investigator: InvestigatorRef, amount: number): void {
    this.play(takeDamage(amount, this.seat(investigator)));
  }

  /** Horror from a failed treachery test, an attack or an agenda's reverse side. */
  takeHorror(investigator: InvestigatorRef, amount: number): void {
    this.play(takeHorror(amount, this.seat(investigator)));
  }

  /**
   * The investigator draws the top card of the encounter deck, as player cards and effects say
   * outside the mythos phase; it resolves like a mythos draw (revelation, decisions, surge).
   */
  drawEncounterCard(investigator: InvestigatorRef): void {
    this.play(encounterDraw(this.seat(investigator)));
  }

  /**
   * Puts a copy of `code` still in the encounter deck on its top, as a test stacks the deck for the
   * next draw, and returns that copy. Throws when no copy is left in the deck.
   */
  putOnTopOfEncounterDeck(code: CardCode): InstanceId {
    const card = Object.values(this.state.cards).find(
      (each) => each.code === code && each.zone.kind === 'encounterDeck',
    );
    if (!card) throw new Error(`no ${code} left in the encounter deck`);
    this.play({ type: 'MoveCard', cardId: card.id, to: { kind: 'encounterDeck' }, index: 0 });
    return card.id;
  }

  /**
   * The investigator draws a copy of `code` from the encounter deck (`putOnTopOfEncounterDeck`, then
   * `drawEncounterCard`), and the drawn copy is returned.
   */
  drawEncounterCardOf(investigator: InvestigatorRef, code: CardCode): InstanceId {
    const card = this.putOnTopOfEncounterDeck(code);
    this.drawEncounterCard(investigator);
    return card;
  }

  /** Doom from a card effect (e.g. Ancient Evils) on the current agenda. */
  placeDoom(amount: number): void {
    this.play(placeDoomOnAgenda(amount));
  }

  /**
   * Doom the players take off the current agenda by hand, e.g. for a card effect the app doesn't
   * resolve or to fix a miscount, so it is a `ManualAdjust`; a card the app resolves removes doom
   * through its ability (`removeTokens`).
   */
  removeDoom(amount: number): void {
    // A negative amount would turn into placed doom, which only `placeDoom` puts down by rule.
    if (!isPositiveInteger(amount))
      throw this.error(`doom to remove must be positive, got ${amount}`);
    const agenda = this.state.agenda.current;
    if (agenda === undefined) throw this.error('no current agenda to remove doom from');
    this.play({
      type: 'ManualAdjust',
      adjustment: { kind: 'tokens', cardId: agenda, token: 'doom', delta: -amount },
    });
  }

  /**
   * Runs a step made of several commands as one: they share one undo group,
   * and if any throws, the table goes back to how it was before the step, so a
   * failed step never leaves half of itself behind. A nested step joins the
   * outer one's group, and restoring is idempotent, so nesting is safe.
   */
  private atomically(step: () => void): void {
    const { current, commandCount, stepId } = this;
    const log = [...this.log];
    this.stepId = stepId ?? this.nextGroupId();
    try {
      step();
    } catch (error) {
      this.current = current;
      this.log = log;
      this.commandCount = commandCount;
      throw error;
    } finally {
      this.stepId = stepId;
    }
  }

  /** A fresh undo group id; ids only need to differ within one table's log. */
  private nextGroupId(): string {
    return `command-${this.commandCount++}`;
  }

  /** The seat `investigator` picks; fails with the board attached if none or several match. */
  private seat(investigator: InvestigatorRef): InvestigatorId {
    return this.board.investigator(investigator).id;
  }

  private adjust(investigator: InvestigatorRef, token: TokenKind, delta: number): void {
    this.play({
      type: 'AdjustInvestigator',
      investigatorId: this.seat(investigator),
      token,
      delta,
    });
  }

  /**
   * Resolves the skill test `id` an action raised, unless the test is to stay
   * `open`. The test is missing when attacks of opportunity come first, which
   * only the players' own `takeAttackOfOpportunity` can settle. `action` names
   * the test in the error, since the decision id is an engine detail.
   */
  private finishTest(
    id: string,
    action: string,
    result: SkillTestResult | 'open',
    amount?: number,
  ): void {
    if (result === 'open') {
      if (amount !== undefined) throw this.error('an open test has no count to confirm yet');
      return;
    }
    const decision = pendingDecision(this.current, decisionId(id));
    if (!decision)
      throw this.error(
        `the test of ${action} is not open; attacks of opportunity come first: take them with takeAttackOfOpportunity, then resolveTest`,
      );
    this.resolveTestDecision(decision, result, amount);
  }

  /** `result` as the answer to a test: `pass`, `fail`, or either with its `margin`. */
  private resolveTestDecision(
    decision: Decision,
    result: SkillTestResult,
    amount?: number,
    { revealed, skill }: { [K in 'revealed' | 'skill']?: ResolveDecision[K] | undefined } = {},
  ): void {
    this.play({
      type: 'ResolveDecision',
      decisionId: decision.id,
      ...(typeof result === 'string'
        ? { optionId: result === 'pass' ? PASS_OPTION : FAIL_OPTION }
        : 'failedBy' in result
          ? { optionId: FAIL_OPTION, margin: result.failedBy }
          : { optionId: PASS_OPTION, margin: result.succeededBy }),
      ...(amount === undefined ? {} : { amounts: { amount } }),
      ...(revealed === undefined ? {} : { revealed }),
      ...(skill === undefined ? {} : { skill }),
    });
  }

  private answerWith(decision: Decision, option: string, amount?: number): void {
    const chosen = optionNamed(decision, option);
    if (!chosen)
      throw this.error(
        `no option ${option} in: ${describeDecision(this.ctx, this.current, decision)}`,
      );
    this.resolve(decision, chosen.id, amount);
  }

  private resolve(decision: Decision, option: OptionId, amount?: number): void {
    this.play({
      type: 'ResolveDecision',
      decisionId: decision.id,
      optionId: option,
      ...(amount === undefined ? {} : { amounts: { amount } }),
    });
  }

  private assertConsistent(what: string, state: GameState): void {
    const violations = checkInvariants(state);
    if (violations.length > 0)
      throw new InvariantBroken(what, violations, formatBoard(this.ctx, state));
  }

  private onlyOne<T>(found: readonly T[], what: string): T {
    const [only, ...others] = found;
    if (only === undefined || others.length > 0)
      throw this.error(`expected exactly one ${what}, found ${found.length}`);
    return only;
  }

  private error(message: string): TableError {
    return new TableError(message, this.formatted());
  }
}

/**
 * The step whose decision stopped a `NextPhase`: each step removes itself
 * from `GameMeta.steps` before it runs (`PhaseStepsChanged`), so the cursor
 * already points past it, and the step is the last one the events removed.
 * `stepsBefore` is the cursor before the command; a `PhaseChanged` lists the
 * steps of the phase it enters.
 */
function lastStepStarted(
  stepsBefore: readonly PhaseStep[],
  events: readonly Event[],
): PhaseStepId | undefined {
  let steps = stepsBefore;
  let started: PhaseStepId | undefined;
  for (const event of events) {
    if (event.type === 'PhaseChanged') steps = event.steps;
    if (event.type !== 'PhaseStepsChanged') continue;
    // A step that is done drops off the list; one that stays but changes (step 3.3 listing the
    // attacks it then asks about) is the one that started too.
    if (event.steps.length < steps.length || event.steps[0]?.id === steps[0]?.id)
      started = steps[0]?.id;
    steps = event.steps;
  }
  // A step that only asks again (step 3.3 about attacks still due) changes no list.
  return started ?? steps[0]?.id;
}

/**
 * The first `command-<n>` number above every one in `log`, so a resumed table's next step never
 * joins a stored group. Undo leaves gaps, so the log's length is not enough; ids of another form
 * (the store's UUIDs) cannot collide.
 */
function nextGroupNumber(log: readonly LoggedEvent[]): number {
  const numbers = log.map((entry) => /^command-(\d+)$/.exec(entry.commandId)?.[1]);
  return Math.max(-1, ...numbers.map(Number).filter(Number.isInteger)) + 1;
}
