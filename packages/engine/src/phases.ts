import { placeDoomOnAgenda } from './abilities';
import type { EngineContext } from './cards';
import type { InstanceId } from './ids';
import type { Command, DealEnemyAttack } from './commands';
import { enemyAttackEvents, enemyAttackList } from './enemies';
import { attackDecision, attackPrompt } from './forced_attacks';
import { requestDecision } from './decisions';
import type {
  DecisionRequested,
  Event,
  ExhaustChanged,
  PhaseChanged,
  PhaseStepsChanged,
} from './events';
import { isEnemyOnTable } from './enemies';
import { activeInvestigator, playerOrder } from './investigators';
import { canDrawEncounter, encounterDraw } from './handle_encounter';
import { cardsInPlay } from './doom';
import { replay } from './reducer';
import { CommandRejected } from './rejection';
import type { DueAttack, GameState, Phase, PhaseStep, PhaseStepId } from './state';
import { actionsResetEvents, assertTurnsTaken } from './turns';

/** The phase that follows each phase; the first round starts with investigation (no mythos). */
const NEXT_PHASE: Readonly<Record<Phase, Phase>> = {
  setup: 'investigation',
  mythos: 'investigation',
  investigation: 'enemy',
  enemy: 'upkeep',
  upkeep: 'mythos',
};

/** The Rules Reference number and title of each step the phase assistant runs, for debugging output. */
export const PHASE_STEP_TITLES: Readonly<Record<PhaseStepId, string>> = {
  placeDoom: '1.2 place 1 doom on the current agenda',
  checkDoomThreshold: '1.3 check doom threshold',
  drawEncounterCard: '1.4 each investigator draws 1 encounter card',
  huntersMove: '3.2 hunter enemies move',
  enemiesAttack: '3.3 resolve engaged enemy attacks',
  resetActions: '4.2 reset actions',
  readyExhausted: '4.3 ready each exhausted enemy (players ready their own cards)',
  drawAndGain: '4.4 each investigator draws 1 card (at the table) and gains 1 resource',
  endRound: '4.6 round ends',
};

/**
 * The phase each step belongs to, so a reader that already names the phase (the game log's
 * heading) can leave a step's cause unsaid.
 */
export const PHASE_OF_STEP: Readonly<Record<PhaseStepId, Phase>> = {
  placeDoom: 'mythos',
  checkDoomThreshold: 'mythos',
  drawEncounterCard: 'mythos',
  huntersMove: 'enemy',
  enemiesAttack: 'enemy',
  resetActions: 'upkeep',
  readyExhausted: 'upkeep',
  drawAndGain: 'upkeep',
  endRound: 'upkeep',
};

/** What marks a pending decision as one of step 3.3's attacks. */
const ATTACK_PROMPT = attackPrompt('enemyPhase');

type AttackStep = Extract<PhaseStep, { id: 'enemiesAttack' }>;

/**
 * What running one phase step produces: its own events, then commands handled
 * as follow-ups. The step loop stops after a step that raised a decision, but
 * not inside it: a step's later commands still run after an earlier one raised
 * a decision (e.g. one `ReadyCard` asking whom to engage, then the next
 * `ReadyCard`). Step authors must keep that invariant: the commands of one
 * step must not depend on the answer to a decision raised by an earlier one;
 * split them into separate steps if they do.
 */
export interface StepPlan {
  events: Event[];
  commands: Command[];
}

/**
 * `NextPhase`, own part: nothing while steps of the current phase remain
 * (`handle` then resumes them), otherwise the change to the next phase with
 * its steps. A new round begins with the mythos phase, or with investigation
 * in round 1, whose mythos phase the rules skip. The investigation phase ends
 * only once every active investigator has taken their turn.
 */
export function handleNextPhase(_ctx: EngineContext, state: GameState): PhaseChanged[] {
  if (state.meta.steps.length > 0) return [];
  const { phase: current, round } = state.meta;
  if (current === 'investigation') assertTurnsTaken(state);
  const phase = NEXT_PHASE[current];
  const newRound = phase === 'mythos' || current === 'setup';
  return [
    {
      type: 'PhaseChanged',
      ended: current,
      phase,
      round: newRound ? round + 1 : round,
      steps: stepsOf(state, phase),
    },
  ];
}

/**
 * The next phase step that can run on its own, or `undefined` when none is
 * left or step 3.3 waits for the players to resolve an attack. Each plan
 * starts with the `PhaseStepsChanged` that removes the step, so a decision the
 * step raises leaves the cursor after it.
 */
export function nextStepPlan(ctx: EngineContext, state: GameState): StepPlan | undefined {
  const [step, ...rest] = state.meta.steps;
  if (step === undefined) return undefined;
  const done: PhaseStepsChanged = { type: 'PhaseStepsChanged', steps: rest };
  switch (step.id) {
    case 'enemiesAttack':
      return attackStepPlan(ctx, state, step, rest);
    case 'resetActions':
      return { events: [done, ...actionsResetEvents(state)], commands: [] };
    case 'endRound': {
      const ended: Event = { type: 'RoundEnded', round: state.meta.round };
      return { events: [done, ended], commands: [] };
    }
    default:
      return { events: [done], commands: stepCommands(ctx, state, step) };
  }
}

/**
 * Step 3.3 when reached: lists the due attacks (in player order, see
 * `enemyAttackList`) and asks the players about each one
 * (`attackDecision` of kind `enemyPhase`); once none of them is due any more (resolved,
 * or the enemy was defeated, evaded or exhausted meanwhile) the step is done.
 * The decisions may be answered in any order: the rules have each
 * investigator, in player order, resolve all their attacks in the order they
 * pick, and asking them all at once leaves that order to the players at the
 * table, like the attacks of opportunity of one action. Attacks still due
 * without a decision (a game stored before step 3.3 asked) are asked again.
 * When what the players did in the step's windows took the last listed attack
 * away, the step looks for due attacks once more, as an enemy may have engaged
 * someone meanwhile.
 */
function attackStepPlan(
  ctx: EngineContext,
  state: GameState,
  step: AttackStep,
  rest: PhaseStep[],
): StepPlan | undefined {
  const due = dueAttacksOf(ctx, state, step);
  if (due.length === 0) {
    const attacks = attacksDue(ctx, state);
    if (step.attacks !== undefined && attacks.length === 0)
      return { events: [{ type: 'PhaseStepsChanged', steps: rest }], commands: [] };
    const listed: AttackStep = { id: 'enemiesAttack', attacks };
    return {
      events: [
        { type: 'PhaseStepsChanged', steps: [listed, ...rest] },
        ...attackDecisions(ctx, state, attacks),
      ],
      commands: [],
    };
  }
  return { events: attackDecisions(ctx, state, due), commands: [] };
}

/**
 * The attacks that join step 3.3 while its questions wait: a card played in one of its player
 * windows can bring a ready enemy into an engagement (a move to its location), and "each ready,
 * engaged enemy" attacks. Only of investigators whose attacks are not over: the first in player
 * order with a due attack and everyone after them. Nothing while another question is open, whose
 * answer may still change the engagements.
 */
export function joiningAttacks(ctx: EngineContext, state: GameState): Event[] {
  const [step, ...rest] = state.meta.steps;
  const due = dueAttacksOf(ctx, state, step);
  const [first] = due;
  if (first === undefined || state.pending.some(({ prompt }) => prompt !== ATTACK_PROMPT))
    return [];
  const order = playerOrder(state).map(({ id }) => id);
  const toResolve = order.slice(order.indexOf(first.investigatorId));
  const attacks = attacksDue(ctx, state).filter(({ investigatorId }) =>
    toResolve.includes(investigatorId),
  );
  const asked = attackDecisions(ctx, state, attacks);
  if (asked.length === 0) return [];
  return [
    { type: 'PhaseStepsChanged', steps: [{ id: 'enemiesAttack', attacks }, ...rest] },
    ...asked,
  ];
}

/**
 * The questions about `attacks`, all at once, so an attack that defeats an investigator takes the
 * questions of their other attacks along (`InvestigatorDefeated`).
 */
function attackDecisions(
  ctx: EngineContext,
  state: GameState,
  attacks: readonly DueAttack[],
): DecisionRequested[] {
  return attacks.flatMap((attack) =>
    requestDecision(
      state,
      attackDecision(ctx, state, 'enemyPhase', attack.enemyId, attack.investigatorId),
    ),
  );
}

/**
 * `DealEnemyAttack` of the enemy phase: removes the attack from step 3.3 and deals its damage
 * and horror at once (one defeat check, as the rules deal them
 * simultaneously). The enemy exhausts afterwards (`exhaustAfterAttack`). The
 * step ends with its last due attack. An attack the step listed that is no
 * longer due (its enemy was defeated or evaded, or its investigator is out,
 * before its decision was answered) only leaves the list.
 */
export function handleEnemyPhaseAttack(
  ctx: EngineContext,
  state: GameState,
  cmd: DealEnemyAttack,
): Event[] {
  const [step, ...rest] = state.meta.steps;
  const isThisAttack = (attack: DueAttack) =>
    attack.enemyId === cmd.enemyId && attack.investigatorId === cmd.investigatorId;
  const attack = enemyAttackList(ctx, state).find(isThisAttack);
  const listed = step?.id === 'enemiesAttack' ? (step.attacks ?? []) : [];
  if (listed.some(isThisAttack) && !dueAttacksOf(ctx, state, step).some(isThisAttack)) {
    const remaining = dueAttacksOf(ctx, state, step);
    const steps: PhaseStep[] =
      remaining.length > 0 ? [{ id: 'enemiesAttack', attacks: remaining }, ...rest] : rest;
    return [{ type: 'PhaseStepsChanged', steps }];
  }
  if (!dueAttacksOf(ctx, state, step).some(isThisAttack) || !attack)
    throw new CommandRejected({
      code: 'attackNotDue',
      enemyId: cmd.enemyId,
      investigatorId: cmd.investigatorId,
    });
  const investigator = activeInvestigator(state, cmd.investigatorId);
  // A cancelled attack ends "with no further consequences": nothing dealt, no "after it attacks".
  const dealt = cmd.cancelled
    ? []
    : enemyAttackEvents(
        ctx,
        state,
        cmd.enemyId,
        investigator,
        cmd.damage ?? attack.damage,
        cmd.horror ?? attack.horror,
        cmd.assets,
      );
  const after = replay(dealt, state);
  const remaining = dueAttacksOf(ctx, after, step).filter((due) => !isThisAttack(due));
  const steps: PhaseStep[] =
    remaining.length > 0 ? [{ id: 'enemiesAttack', attacks: remaining }, ...rest] : rest;
  return [{ type: 'PhaseStepsChanged', steps }, ...dealt];
}

/**
 * The attacking enemy exhausts "upon completion of dealing the attack (and
 * all abilities triggered by the attack)" (framework step 3.3), so this runs
 * as the continuation of an enemy phase `DealEnemyAttack`, after its "after attacks you"
 * abilities. Nothing while the enemy has another due attack (a massive one
 * attacks everyone first), or once it has left the table or is exhausted.
 */
export function exhaustAfterAttack(
  ctx: EngineContext,
  state: GameState,
  enemyId: InstanceId,
): ExhaustChanged[] {
  const enemy = state.cards[enemyId];
  if (!enemy || !isEnemyOnTable(enemy) || enemy.exhausted) return [];
  const [step] = state.meta.steps;
  if (dueAttacksOf(ctx, state, step).some((due) => due.enemyId === enemyId)) return [];
  return [{ type: 'ExhaustChanged', cardId: enemyId, exhausted: true }];
}

function stepsOf(state: GameState, phase: Phase): PhaseStep[] {
  switch (phase) {
    case 'mythos':
      return [
        { id: 'placeDoom' },
        { id: 'checkDoomThreshold' },
        ...playerOrder(state).map((inv): PhaseStep => ({
          id: 'drawEncounterCard',
          investigatorId: inv.id,
        })),
      ];
    case 'enemy':
      return [{ id: 'huntersMove' }, { id: 'enemiesAttack' }];
    case 'upkeep':
      return [
        { id: 'resetActions' },
        { id: 'readyExhausted' },
        { id: 'drawAndGain' },
        { id: 'endRound' },
      ];
    case 'setup':
    case 'investigation':
      return [];
  }
}

/**
 * The commands of a step that the generic commands implement. A step whose
 * subject is gone (no agenda left, a defeated drawer, nothing to draw) does
 * nothing instead of rejecting, so the round can always go on.
 */
function stepCommands(
  ctx: EngineContext,
  state: GameState,
  step: Exclude<PhaseStep, { id: 'enemiesAttack' | 'resetActions' | 'endRound' }>,
): Command[] {
  switch (step.id) {
    case 'placeDoom':
      // With no agenda left the doom goes nowhere, unless the scenario names where it goes
      // instead (`CardStats.goesOnWithoutAgenda`), which `MoveTokens` resolves.
      return [placeDoomOnAgenda(1)];
    case 'checkDoomThreshold':
      return [{ type: 'CheckDoomThreshold' }];
    case 'drawEncounterCard':
      return canDrawEncounter(ctx, state, step.investigatorId)
        ? [encounterDraw(step.investigatorId)]
        : [];
    case 'huntersMove':
      return [{ type: 'MoveHunters' }];
    case 'readyExhausted':
      return cardsInPlay(state)
        .filter((card) => card.exhausted)
        .map((card) => ({ type: 'ReadyCard', cardId: card.id }));
    case 'drawAndGain':
      // Every investigator draws, then every one gains. The draw is deferred to the players
      // (`CommandDeferred`), as they hold the decks; it still goes through the engine so the log
      // and the changes notice remind them of it.
      return [
        ...playerOrder(state).map((inv): Command => ({
          type: 'DrawCards',
          investigatorId: inv.id,
          amount: 1,
        })),
        ...playerOrder(state).map((inv): Command => ({
          type: 'AdjustInvestigator',
          investigatorId: inv.id,
          token: 'resource',
          delta: 1,
        })),
      ];
  }
}

/** The attacks of `enemyAttackList` as step 3.3 lists them. */
function attacksDue(ctx: EngineContext, state: GameState): DueAttack[] {
  return enemyAttackList(ctx, state).map(({ enemyId, investigatorId }) => ({
    enemyId,
    investigatorId,
  }));
}

/**
 * The attacks enemy step 3.3 still has to resolve when it is the current
 * step: those it listed whose enemy is still ready and engaged with that
 * investigator. None outside that step. `PlayTable` and `BoardView` read the
 * step through this, so they never replay an attack the step dropped.
 */
export function attacksStillDue(ctx: EngineContext, state: GameState): DueAttack[] {
  return dueAttacksOf(ctx, state, state.meta.steps[0]);
}

/** The attacks a listed step 3.3 still has to resolve; none for any other step. */
function dueAttacksOf(
  ctx: EngineContext,
  state: GameState,
  step: PhaseStep | undefined,
): DueAttack[] {
  if (step?.id !== 'enemiesAttack' || step.attacks === undefined) return [];
  const due = enemyAttackList(ctx, state);
  return step.attacks.filter((listed) =>
    due.some(
      (attack) =>
        attack.enemyId === listed.enemyId && attack.investigatorId === listed.investigatorId,
    ),
  );
}
