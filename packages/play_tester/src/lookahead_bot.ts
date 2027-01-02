import { sum } from '@arkham/util';
import {
  CommandRejected,
  InvariantBroken,
  TableError,
  type BoardView,
  type Event,
  type InvestigatorId,
  type PlayTable,
} from '@arkham/engine';
import type { DeckBot } from './deck_bot';
import { goalWeights, nearestClues } from './goal_bot';
import { canEscape, objectivePoints, retreatsNow } from './objective';
import { offeredSteps } from './random_bot';
import { SeededRandom } from './run';
import { playStep, type Step, type StepPicker } from './steps';
import { drawnTestAnswer } from './test_answers';

/**
 * How many steps a look ahead plays past the step it tries, at most: enough for the rest of a
 * turn of three actions, each with its test and the decisions it brings.
 */
const HORIZON = 12;

/**
 * What a look ahead scores (`outlook`), as points against the board where it started. A
 * resolution outweighs everything, an advanced act or agenda the clues, damage and enemies of a
 * turn; damage and horror weigh more as an investigator nears defeat. Tuned on 90 games of seed 5
 * (docs/architecture/play-tester.md): staying alive and dealing with enemies weigh most, though
 * every setting tried gave 12 to 14 resolutions, as the scenarios' objectives, not the weights,
 * hold the bot back.
 */
const POINTS = {
  resolution: 1000,
  eliminated: -1000,
  actAdvanced: 100,
  agendaAdvanced: -50,
  doom: -10,
  clue: 6,
  clueOnLocation: 1,
  moveToClues: -2,
  defeated: -400,
  resigned: -40,
  retreated: 200,
  harm: -5,
  harmNearDefeat: -25,
  enemyInPlay: -12,
  enemyEngaged: -10,
  enemyDamage: 4,
  heldForAct: 4,
  locationInPlay: 20,
  key: 30,
  locationRevealed: 10,
} as const;

/** Health or sanity left at or below which each further point of harm weighs `harmNearDefeat`. */
const NEAR_DEFEAT = 2;

/**
 * The _lookahead_ bot's next step: the goal bot (`goalWeights`) with foresight. Each step the
 * goal bot would ever take is tried on a copy of the table (`PlayTable.fork`), played on by the
 * goal bot's best picks to the end of the turn, and scored by how far it moved the game on
 * (`outlook`); the best is taken, a tie by the goal bot's weights. Tests within a look ahead draw
 * from their own seeded random, so the bot does not see the tokens its real test will draw. With
 * a `deck`, each look ahead plays on with a copy of it (`DeckBot.clone`): the cards it would play,
 * commit and soak with later in the turn count towards the step that leads there.
 */
export function lookaheadStep(table: PlayTable, random: SeededRandom, deck?: DeckBot): Step {
  const drawn = drawnTestAnswer(table, random);
  if (drawn) return drawn;
  const offered = offeredSteps(table);
  const weights = goalWeights(table, offered);
  const tried = offered.flatMap((step, i) => (weights[i]! > 0 ? [i] : []));
  if (tried.length <= 1) return offered[random.pickWeighted(weights)]!;
  const seed = random.u32();
  const scores = tried.map((i) => outlook(table, offered[i]!, seed, deck));
  const best = Math.max(...scores);
  return offered[
    random.pickWeighted(
      offered.map((_, i) => {
        const at = tried.indexOf(i);
        return at >= 0 && scores[at] === best ? weights[i]! : 0;
      }),
    )
  ]!;
}

/**
 * The score of playing `step` on `table`: on a copy, the step, then the goal bot's best picks
 * (`greedyStep`; with a `deck`, a copy of it plays its cards first) until the turn passes from
 * the investigator whose turn it is, the game ends, or `HORIZON` steps. A refused step scores minus infinity, so it is taken only when everything
 * else is refused too; a refused pick later ends the look ahead where it got to. A look ahead
 * that crashes the engine or breaks an invariant scores plus infinity: the bot then plays
 * towards the bug for real, where `checkedStep` reports it.
 */
export function outlook(table: PlayTable, step: Step, seed: number, deck?: DeckBot): number {
  const copy = table.fork();
  const before = table.board;
  const logged = copy.events.length;
  const tried = tryStep(copy, step);
  if (tried === 'refused') return Number.NEGATIVE_INFINITY;
  if (tried === 'broken') return Number.POSITIVE_INFINITY;
  const random = new SeededRandom(seed);
  const ahead = deck?.clone();
  const pick: StepPicker = ahead ? (fork, r) => ahead.step(fork, r, greedyStep) : greedyStep;
  const turn = before.turn;
  for (let played = 0; played < HORIZON && !over(copy.board); played++) {
    if (copy.board.turn !== turn) break;
    const outcome = tryStep(copy, pick(copy, random));
    if (outcome === 'broken') return Number.POSITIVE_INFINITY;
    if (outcome === 'refused') break;
  }
  const events = copy.events.slice(logged);
  return (
    progress(before, copy.board, events, {
      escaping: canEscape(table),
      retreating: retreatsNow(table),
    }) + objectivePoints(table, copy, events)
  );
}

/**
 * Plays `step` on a look ahead's copy: `played`, `refused` (a refusal or a step the table can't
 * name, which `checkedStep` judges when the bot plays it for real) or `broken` (a crash or a
 * broken invariant).
 */
function tryStep(table: PlayTable, step: Step): 'played' | 'refused' | 'broken' {
  try {
    playStep(table, step);
    return 'played';
  } catch (error) {
    if (error instanceof CommandRejected) return 'refused';
    if (error instanceof TableError && !(error instanceof InvariantBroken)) return 'refused';
    console.warn(`the lookahead bot steers towards a bug: ${describeError(error)}`);
    return 'broken';
  }
}

function describeError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** The goal bot's step with the most weight, a tie picked at random; a test is drawn first. */
function greedyStep(table: PlayTable, random: SeededRandom): Step {
  const drawn = drawnTestAnswer(table, random);
  if (drawn) return drawn;
  const offered = offeredSteps(table);
  const weights = goalWeights(table, offered);
  const most = Math.max(...weights);
  return offered[random.pickWeighted(weights.map((weight) => (weight === most ? 1 : 0)))]!;
}

/** Whether the game on `board` is over: a resolution, or no investigator left in play. */
function over(board: BoardView): boolean {
  return board.ended || board.investigators.every(({ status }) => status !== 'active');
}

/**
 * How far the game moved on from `before` to `after`, with the `events` logged in between
 * (`POINTS`): a resolution or the end without one (every investigator out), acts and agendas
 * advanced, doom, the clues the group holds or put on the act, the keys it controls (The
 * Innsmouth Conspiracy's objectives ask for them), the clues on revealed locations
 * and how far the investigators are from the nearest ones, the harm and defeat of each
 * investigator, and the enemies in play, engaged and damaged.
 * While `escaping` (the act advances only as the investigators resign: In Too Deep, The Pit of
 * Despair), clues count for nothing, neither held nor left on locations nor nearby: they can't
 * advance the act, so a group that gathers them instead of heading for the exit loses to the
 * agenda, and the clues an act's action spends on clearing the way (In Too Deep's barriers) then
 * cost the look ahead nothing.
 * While `retreating` (`retreatsNow`: the last agenda defeats everyone at the next mythos phase), a
 * resignation scores `retreated` and the end it brings no loss, as long as nobody was defeated.
 */
export function progress(
  before: BoardView,
  after: BoardView,
  events: readonly Event[],
  { escaping = false, retreating = false }: { escaping?: boolean; retreating?: boolean } = {},
): number {
  if (after.resolution !== undefined) return POINTS.resolution;
  const defeated = before.investigators.some(
    ({ id, status }) => status === 'active' && after.investigator(id).status === 'defeated',
  );
  if (over(after) && !(retreating && !defeated)) return POINTS.eliminated;
  const advanced = (type: Event['type']) => events.filter((event) => event.type === type).length;
  const clues = (board: BoardView) =>
    sum(board.investigators.map(({ clues }) => clues)) + (board.act?.clues ?? 0);
  const engaged = (board: BoardView) =>
    board.enemies.filter(({ engagedWith }) => engagedWith !== undefined).length;
  const enemyDamage = (board: BoardView) => sum(board.enemies.map(({ damage }) => damage ?? 0));
  const heldForAct = (board: BoardView) => {
    const advance = board.act?.advance;
    return advance && advance.kind !== 'cluesOnAct' ? Math.min(advance.held, advance.threshold) : 0;
  };
  const revealed = (board: BoardView) => board.locations.filter((l) => l.revealed).length;
  const keys = (board: BoardView) => sum(board.investigators.map(({ keys }) => keys?.length ?? 0));
  const cluesOnLocations = (board: BoardView) =>
    sum(board.locations.map(({ revealed, clues }) => (revealed ? clues : 0)));
  const clueWeight = escaping ? 0 : 1;
  return (
    POINTS.actAdvanced * advanced('ActAdvanced') +
    POINTS.agendaAdvanced * advanced('AgendaAdvanced') +
    POINTS.doom * (after.doomInPlay - before.doomInPlay) +
    clueWeight *
      (POINTS.clue * (clues(after) - clues(before)) +
        POINTS.clueOnLocation * (cluesOnLocations(after) - cluesOnLocations(before)) +
        POINTS.moveToClues * (movesToClues(after) - movesToClues(before))) +
    sum(before.investigators.map(({ id }) => investigatorPoints(before, after, id, retreating))) +
    POINTS.enemyInPlay * (after.enemies.length - before.enemies.length) +
    POINTS.enemyEngaged * (engaged(after) - engaged(before)) +
    POINTS.enemyDamage * (enemyDamage(after) - enemyDamage(before)) +
    POINTS.heldForAct * (heldForAct(after) - heldForAct(before)) +
    POINTS.locationInPlay * (after.locations.length - before.locations.length) +
    POINTS.key * (keys(after) - keys(before)) +
    POINTS.locationRevealed * (revealed(after) - revealed(before))
  );
}

/**
 * How many moves the active investigators have to make, together, to reach the nearest clues
 * each (`nearestClues`); one with no way to any counts none, as moving won't help them.
 */
function movesToClues(board: BoardView): number {
  return sum(
    board.investigatorsInPlay.map(({ id }) => {
      const at = board.locationOf(id);
      return at === undefined ? 0 : (nearestClues(board, at)?.moves ?? 0);
    }),
  );
}

/**
 * The points for what happened to `investigator` between `before` and `after`: defeat or
 * resignation (`retreated` while `retreating`), else each point of damage and horror taken (or healed), weighing more within
 * `NEAR_DEFEAT` of defeat.
 */
function investigatorPoints(
  before: BoardView,
  after: BoardView,
  investigator: InvestigatorId,
  retreating: boolean,
): number {
  const was = before.investigator(investigator);
  const is = after.investigator(investigator);
  if (was.status === 'active' && is.status === 'defeated') return POINTS.defeated;
  if (was.status === 'active' && is.status === 'resigned')
    return retreating ? POINTS.retreated : POINTS.resigned;
  const harm = (now: number, was: number, limit: number) => {
    const points = (taken: number) =>
      limit - taken <= NEAR_DEFEAT ? POINTS.harmNearDefeat : POINTS.harm;
    let total = 0;
    for (let taken = Math.min(now, was) + 1; taken <= Math.max(now, was); taken++)
      total += points(taken);
    return now >= was ? total : -total;
  };
  return harm(is.damage, was.damage, is.health) + harm(is.horror, was.horror, is.sanity);
}
