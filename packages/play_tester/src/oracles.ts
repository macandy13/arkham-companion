import { sum, unique } from '@arkham/util';
import {
  cannotGainResources,
  ROUND_PHASES,
  type BoardView,
  type InstanceId,
  type InvestigatorId,
  type PhaseStepId,
} from '@arkham/engine';
import type { Step } from './steps';

/** The rule oracles (product.md "Continuous play tester", check 4), one per rule they check. */
type OracleId =
  | 'phaseOrder'
  | 'upkeep'
  | 'mythosDoom'
  | 'doomThreshold'
  | 'agendaOnlyAtCheck'
  | 'actAdvance'
  | 'hunterMove';

/** The `docs/rules/` pages the oracles are written from. */
type RulesPage = 'round-structure.md' | 'agenda-and-doom.md' | 'act-and-clues.md' | 'hunter.md';

/**
 * One rule a step must keep, judged from the board before and after it: what the step broke, or
 * `undefined`. It reads only `BoardView` and never runs the engine's phase or advance logic, so a
 * bug there does not pass its own check; it trusts the values the board shows (a threshold, doom in
 * play, an act's clue requirement). It is written from its `docs/rules/` page.
 */
interface Oracle {
  readonly id: OracleId;
  readonly rules: RulesPage;
  readonly judge: (before: BoardView, after: BoardView, step: Step) => string | undefined;
}

/** A broken rule: the oracle that caught it and what it saw. */
export interface BrokenRule {
  readonly oracle: Oracle;
  readonly message: string;
}

/** The upkeep's steps in their order (round-structure.md, Upkeep), as `BoardView.step` names them. */
const UPKEEP_STEPS: readonly PhaseStepId[] = [
  'resetActions',
  'readyExhausted',
  'drawAndGain',
  'endRound',
];

/** The actions every investigator has again at upkeep (round-structure.md, Upkeep 1). */
const ACTIONS_PER_ROUND = 3;

/**
 * Where `board` is in the game, counted in phases: setup counts as round 1's mythos phase, which
 * round 1 skips, so the first "Next" moves on by one.
 */
function position(board: BoardView): number {
  return board.phase === 'setup' ? 4 : 4 * board.round + ROUND_PHASES.indexOf(board.phase);
}

/** Whether the step from `before` to `after` began a new round with its mythos phase. */
function beganMythos(before: BoardView, after: BoardView): boolean {
  return before.round >= 1 && after.round === before.round + 1;
}

/** Whether an enemy engaged with `investigator` in `after` was not engaged with them in `before`. */
function newlyEngaged(before: BoardView, after: BoardView, investigator: InvestigatorId): boolean {
  const engagedBefore = new Set(before.enemiesEngagedWith(investigator).map(({ id }) => id));
  return after.enemiesEngagedWith(investigator).some(({ id }) => !engagedBefore.has(id));
}

/**
 * Every rule oracle, in the order `brokenRule` asks them: the first one a step breaks is its
 * finding, so the round structure comes before the rules that rely on it.
 */
const ORACLES: readonly Oracle[] = [
  {
    id: 'phaseOrder',
    rules: 'round-structure.md',
    judge: (before, after) => {
      if (position(after) < position(before))
        return `the game went back from round ${before.round} ${before.phase} to round ${after.round} ${after.phase}`;
      if (after.round > before.round + 1)
        return `the round went from ${before.round} to ${after.round}`;
      if (after.round === 1 && after.phase === 'mythos') return 'round 1 has a mythos phase';
      return undefined;
    },
  },
  {
    id: 'upkeep',
    rules: 'round-structure.md',
    judge: (before, after) => {
      const finished =
        after.phase === 'upkeep' &&
        after.step === undefined &&
        !(before.phase === 'upkeep' && before.step === undefined);
      if (!finished) return undefined;
      // A "Next" can start partway through the upkeep, after a correction between its steps, so
      // each check needs the step that it checks to have run in this one.
      const ran = (upkeepStep: PhaseStepId) =>
        before.phase !== 'upkeep' ||
        UPKEEP_STEPS.indexOf(before.step ?? 'endRound') <= UPKEEP_STEPS.indexOf(upkeepStep);
      for (const investigator of after.investigators) {
        const was = before.investigators.find(({ id }) => id === investigator.id);
        if (investigator.status !== 'active' || was?.status !== 'active') continue;
        if (ran('resetActions') && investigator.actions !== ACTIONS_PER_ROUND)
          return `${investigator.name} has ${investigator.actions} actions after the upkeep`;
        // An enemy that readies and engages them first may take resources as it engages (Rogue
        // Gangster), so for an investigator an enemy newly engaged only a gain above 1 is wrong.
        const gained = investigator.resources - was.resources;
        const engagedNow = newlyEngaged(before, after, investigator.id);
        // A card may forbid gaining any (Xochimilco). One that starts or stops to within the
        // upkeep may have done so before or after the gain, so 0 and 1 are both right then.
        const forbidden = [was, investigator].filter(cannotGainResources).length;
        const least = forbidden > 0 ? 0 : 1;
        const most = forbidden === 2 ? 0 : 1;
        if (ran('drawAndGain') && (gained > most || (gained < least && !engagedNow)))
          return `${investigator.name} went from ${was.resources} to ${investigator.resources} resources in the upkeep`;
      }
      // A card may keep an enemy exhausted through this upkeep (The Winged Serpent). The round's end
      // forgets that, so only the board before the upkeep still shows it.
      const staysExhausted = new Set(
        before.enemies
          .filter(({ exhaustedThroughUpkeep }) => exhaustedThroughUpkeep)
          .map(({ name }) => name),
      );
      const exhausted = after.enemies.find(
        ({ name, exhausted }) => exhausted && !staysExhausted.has(name),
      );
      if (ran('readyExhausted') && exhausted)
        return `${exhausted.name} is still exhausted after the upkeep`;
      return undefined;
    },
  },
  {
    id: 'mythosDoom',
    rules: 'round-structure.md',
    judge: (before, after) => {
      if (!beganMythos(before, after) || !before.agenda || after.agenda?.id !== before.agenda.id)
        return undefined;
      // The Chariot's doom becomes breaches on the map (`AgendaView.doomInstead`), so none lands on it.
      if (before.agenda.doomInstead) return undefined;
      return after.agenda.doom < before.agenda.doom + 1
        ? `the mythos phase left ${after.agenda.doom} doom on ${after.agenda.name}, which had ${before.agenda.doom}`
        : undefined;
    },
  },
  {
    id: 'doomThreshold',
    rules: 'agenda-and-doom.md',
    judge: (before, after) => {
      const threshold = before.agenda?.threshold;
      if (!beganMythos(before, after) || threshold === undefined) return undefined;
      // The Chariot takes no doom of its own: only the incursions its breaches cause add any, and
      // the board after the phase shows them.
      const atCheck = before.agenda?.doomInstead ? after.doomInPlay : before.doomInPlay + 1;
      // The app asks the players to confirm the advance, since it only tracks doom for them; the
      // agenda stays current while that question is open.
      const asked = after.decisions.some(
        ({ prompt, about }) => prompt === 'decision.advanceAgenda' && about === before.agenda?.name,
      );
      // A forced ability on the placed doom (Wild Flames' "draw a Fire!") resolves before the
      // check, which then still waits as the next step.
      const checked = after.step !== 'checkDoomThreshold';
      return atCheck >= threshold &&
        checked &&
        after.agenda?.id === before.agenda?.id &&
        !asked &&
        !after.ended
        ? `${before.agenda?.name} did not advance with ${atCheck} doom in play against its threshold ${threshold}`
        : undefined;
    },
  },
  {
    id: 'agendaOnlyAtCheck',
    rules: 'agenda-and-doom.md',
    judge: (before, after, step) =>
      step.verb === 'placeDoom' && after.agenda?.id !== before.agenda?.id
        ? `placing doom by hand advanced ${before.agenda?.name}`
        : undefined,
  },
  {
    id: 'actAdvance',
    rules: 'act-and-clues.md',
    judge: (before, after, step) => {
      const advance = before.act?.advance;
      if (step.verb !== 'spendCluesToAdvanceAct' || advance?.kind !== 'spendClues' || after.ended)
        return undefined;
      // The act's back side resolves completely, any choice it asks included, before the next
      // act becomes current (act-and-clues.md), so an open question keeps the act in place; the
      // clues are spent all the same.
      if (after.act?.id === before.act?.id && after.decisions.length === 0)
        return `${before.act?.name} did not advance`;
      const spent = cluesHeld(before) - cluesHeld(after);
      return spent !== advance.threshold
        ? `advancing ${before.act?.name} took ${spent} clues, not ${advance.threshold}`
        : undefined;
    },
  },
  {
    id: 'hunterMove',
    rules: 'hunter.md',
    judge: (before, after) => {
      // A tie (which hunter first, which investigator, which way) waits for the players and moves
      // nothing yet; the answer moves the hunter in a later step, which this oracle leaves alone.
      // A game that ends as the investigation phase does (its last investigator defeated by a
      // burning location) ends before any hunter moves.
      if (after.ended || !huntersMoved(before, after) || after.decisions.some(asksAboutHunters))
        return undefined;
      // A forced move as the investigation phase ends (Horror in High Gear's running cars drive
      // on, revealing the road ahead) comes before the hunters move, so they hunt the
      // investigators where that move left them, on the road as it is then.
      const hunted = investigatorsMoved(before, after) ? after : before;
      for (const hunter of movingHunters(before)) {
        const to = locationOfEnemy(after, hunter.id);
        if (to === undefined) continue;
        // A step into a location closed to the hunter (The Terror of Devil Reef and Caves) is no
        // step at all: it takes another equally short one or stays.
        const expected = hunterSteps(hunted, hunter.at, stillActive(after)).filter(
          (step) => !hunted.isClosedToEnemy(hunter.id, step),
        );
        if (expected.length === 0 && to !== hunter.at)
          return `${hunter.name} moved from ${nameOf(before, hunter.at)} to ${nameOf(before, to)}, though it had to stay`;
        if (expected.length > 0 && to === hunter.at)
          return `${hunter.name} stayed at ${nameOf(before, hunter.at)} instead of moving towards the nearest investigator`;
        if (expected.length > 0 && !expected.includes(to))
          return `${hunter.name} went from ${nameOf(before, hunter.at)} to ${nameOf(before, to)}, not one step towards the nearest investigator`;
      }
      return undefined;
    },
  },
];

/**
 * The first rule the step from `before` to `after` broke, if any. Undo takes a step back, so it
 * keeps no rule of play; a game that has ended is not judged further.
 */
export function brokenRule(
  before: BoardView,
  after: BoardView,
  step: Step,
): BrokenRule | undefined {
  if (step.verb === 'undo' || before.ended) return undefined;
  for (const oracle of ORACLES) {
    const message = oracle.judge(before, after, step);
    if (message !== undefined) return { oracle, message };
  }
  return undefined;
}

/** The clues the investigators hold between them. */
function cluesHeld(board: BoardView): number {
  return sum(board.investigators.map(({ clues }) => clues));
}

/** The prompts of the questions a hunter's move waits for (`MoveHunters` in the engine). */
const HUNTER_PROMPTS: ReadonlySet<string> = new Set([
  'decision.chooseHunterOrder',
  'decision.chooseHunterTarget',
  'decision.chooseEnemyDestination',
  // The hunter target's question when the hunter's prey is text the engine can't read (Nether
  // Mist's "Investigator at the location with the most clues"): the players read it.
  'decision.choosePrey',
]);

function asksAboutHunters({ prompt }: BoardView['decisions'][number]): boolean {
  return HUNTER_PROMPTS.has(prompt);
}

/** Whether an investigator still in the game stands somewhere else in `after` than in `before`. */
function investigatorsMoved(before: BoardView, after: BoardView): boolean {
  return after.investigators.some(
    ({ id, status }) => status === 'active' && after.locationOf(id) !== before.locationOf(id),
  );
}

/** Whether the step from `before` to `after` ran enemy step 1, in which the hunters move. */
function huntersMoved(before: BoardView, after: BoardView): boolean {
  // The phase assistant takes a step off its list before running it, so the "Next" out of the
  // investigation phase runs it, unless a question as that phase ends (a new lead investigator)
  // holds it still to come; the later "Next" that runs it then starts in the enemy phase.
  return (
    before.phase === 'investigation' &&
    position(after) > position(before) &&
    after.step !== 'huntersMove'
  );
}

/** A hunter that enemy step 1 moves, as `before` shows it: ready, unengaged, at a location. */
interface Hunter {
  readonly id: InstanceId;
  readonly name: string;
  readonly at: InstanceId;
}

/**
 * The ready, unengaged hunters on the maps of `board` (hunter.md). One with an open question
 * about it stays until that is answered.
 */
function movingHunters(board: BoardView): Hunter[] {
  const asked = new Set(board.decisions.map(({ about }) => about));
  return board.maps.flatMap((map) =>
    Object.entries(map.enemies).flatMap(([at, enemies]) =>
      enemies
        .filter(
          (enemy) =>
            enemy.engagedWith === undefined &&
            enemy.exhausted === undefined &&
            !asked.has(enemy.name) &&
            board.enemyStats(enemy.id).keywords.some(({ name }) => name === 'hunter'),
        )
        .map((enemy) => ({ id: enemy.id, name: enemy.name, at: at as InstanceId })),
    ),
  );
}

/**
 * The investigators still in play on `after`. One defeated as the investigation phase ends (a
 * burning location) is out before the hunters move, so a hunter at their location goes on to the
 * nearest investigator left.
 */
function stillActive(after: BoardView): ReadonlySet<InvestigatorId> {
  return new Set(
    after.investigators.filter(({ status }) => status === 'active').map(({ id }) => id),
  );
}

/**
 * Where a hunter at `from` may go in enemy step 1: each connected location one step closer to an
 * investigator nearest to it among the `active` ones (hunter.md). Empty when it stays: an
 * investigator is at `from`, or none can be reached. Prey and the lead investigator choose among these, which the board does not
 * show, so any of them is accepted.
 */
function hunterSteps(
  board: BoardView,
  from: InstanceId,
  active: ReadonlySet<InvestigatorId>,
): InstanceId[] {
  const targets = board.investigators
    .filter(({ id }) => active.has(id))
    .flatMap(({ id }) => board.locationOf(id) ?? []);
  if (targets.includes(from)) return [];
  const nearest = Math.min(...targets.map((target) => distance(board, from, target)));
  if (!Number.isFinite(nearest)) return [];
  const chosen = targets.filter((target) => distance(board, from, target) === nearest);
  return unique(chosen.flatMap((target) => stepsToward(board, from, target)));
}

/**
 * The first steps of the shortest paths from `from` to `target`. In Too Deep: "after determining
 * which investigator it moves toward, it follows the shortest path not blocked by barriers. If no
 * such path exists, it ignores barriers" (hunter.md); a hunter that ignores all barriers as it
 * hunts (Innsmouth Shoggoth) may take the plain shortest path either way.
 */
function stepsToward(board: BoardView, from: InstanceId, target: InstanceId): InstanceId[] {
  const plain = firstSteps(board, from, target, false);
  return unique([...plain, ...firstSteps(board, from, target, true)]);
}

/** The connecting locations one step nearer `target` on its shortest paths, past no barrier with `unbarred`. */
function firstSteps(
  board: BoardView,
  from: InstanceId,
  target: InstanceId,
  unbarred: boolean,
): InstanceId[] {
  const away = distance(board, from, target, unbarred);
  if (!Number.isFinite(away)) return [];
  return ways(board, from, unbarred).filter(
    (step) => distance(board, step, target, unbarred) === away - 1,
  );
}

/** The locations connecting to `location`, only those with no barrier on the way with `unbarred`. */
function ways(board: BoardView, location: InstanceId, unbarred: boolean): InstanceId[] {
  return board
    .connectedTo(location)
    .filter((to) => !unbarred || board.barriersBetween(location, to) === 0);
}

/**
 * The connections a move from `from` to `to` takes at least, past no barrier with `unbarred`;
 * `Infinity` when none leads there.
 */
function distance(board: BoardView, from: InstanceId, to: InstanceId, unbarred = false): number {
  const seen = new Set([from]);
  let frontier = [from];
  for (let steps = 0; frontier.length > 0; steps++) {
    if (frontier.includes(to)) return steps;
    const reached = frontier.flatMap((location) => ways(board, location, unbarred));
    frontier = unique(reached).filter((location) => !seen.has(location));
    for (const location of frontier) seen.add(location);
  }
  return Infinity;
}

/** The location the enemy `id` is at on `board`, an engaged one at its investigator's location. */
function locationOfEnemy(board: BoardView, id: InstanceId): InstanceId | undefined {
  for (const map of board.maps)
    for (const [at, enemies] of Object.entries(map.enemies))
      if (enemies.some((enemy) => enemy.id === id)) return at as InstanceId;
  return undefined;
}

/** The printed name of the location `id`, for a finding. */
function nameOf(board: BoardView, id: InstanceId): string {
  return board.locations.find((location) => location.id === id)?.name ?? id;
}
