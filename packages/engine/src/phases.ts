import { unique } from '@arkham/util';
import { placeDoomOnAgenda } from './abilities';
import { cardHasKeyword } from './card_keywords';
import { cardStats, type EngineContext } from './cards';
import type { ChoiceView } from './board_view';
import { decisionId, type DecisionId, type InstanceId, optionId } from './ids';
import type { Command, DealEnemyAttack } from './commands';
import { enemyAttackEvents, enemyAttackList } from './enemies';
import { attackDecision, attackDecisionId, attackPrompt } from './forced_attacks';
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
import { cardsInPlay, cardsWithActiveAbilities, doomInPlay } from './doom';
import { CommandRejected } from './rejection';
import { isRestrictedFor } from './restrictions';
import type { Decision, DueAttack, GameState, Phase, PhaseStep, PhaseStepId } from './state';
import { triggeredSteps } from './triggers';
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
  /** Waits for the next `NextPhase` after this one, at a player window with the board open. */
  pauses?: true;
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
      if (step.stage === undefined) {
        const begun: PhaseStep = { ...step, stage: 'begun' };
        return { events: [{ type: 'PhaseStepsChanged', steps: [begun, ...rest] }], commands: [] };
      }
      const ended: Event = { type: 'RoundEnded', round: state.meta.round };
      return { events: [done, ended], commands: [] };
    }
    case 'drawAndGain':
      return drawAndGainPlan(ctx, state, step, rest);
    case 'checkDoomThreshold':
      return {
        events: [{ type: 'PhaseStepsChanged', steps: [...doomDraws(ctx, state), ...rest] }],
        commands: stepCommands(ctx, state, step),
      };
    default:
      return { events: [done], commands: stepCommands(ctx, state, step) };
  }
}

/**
 * The draws an agenda adds at the end of step 1.3, ahead of the regular ones: 1 encounter card for
 * each doom in play, handed out one at a time in player order, starting over after the last
 * investigator (`CardStats.additionalDrawPerDoom`). Counted as the step begins: an agenda that
 * prints this has no doom threshold, so the check itself changes no doom, and an agenda that
 * advances to it in this very step has removed all doom from play. An investigator defeated
 * before their turn to draw draws nothing, as in step 1.4.
 */
function doomDraws(ctx: EngineContext, state: GameState): PhaseStep[] {
  const drawsPerDoom = cardsWithActiveAbilities(ctx, state).some(
    ({ code }) => cardStats(ctx.cards, code).additionalDrawPerDoom,
  );
  if (!drawsPerDoom) return [];
  const drawers = playerOrder(state);
  return Array.from({ length: doomInPlay(state) }, (_, index) => drawers[index % drawers.length])
    .filter((drawer) => drawer !== undefined)
    .map(({ id }) => ({ id: 'drawEncounterCard', investigatorId: id }));
}

/**
 * Step 3.3 when reached: first marks itself begun, which opens the `enemiesAttack` window for "when
 * enemies attack during the enemy phase" abilities, then lists the due attacks (in player order, see
 * `enemyAttackList`) and asks the players about each one
 * (`attackDecision` of kind `enemyPhase`); once none of them is due any more (resolved,
 * or the enemy was defeated, evaded or exhausted meanwhile) the step is done.
 * The decisions may be answered in any order: the rules have each
 * investigator, in player order, resolve all their attacks in the order they
 * pick, and asking them all at once leaves that order to the players at the
 * table, like the attacks of opportunity of one action. Attacks still due
 * without a decision (a game stored before step 3.3 asked) are asked again.
 * Attacks the players' steps in its windows change are up to `attackListEvents`.
 */
function attackStepPlan(
  ctx: EngineContext,
  state: GameState,
  step: AttackStep,
  rest: PhaseStep[],
): StepPlan | undefined {
  const { stage, ...listing } = step;
  if (step.attacks === undefined && stage !== 'begun') {
    const begun: PhaseStepsChanged = {
      type: 'PhaseStepsChanged',
      steps: [{ ...step, stage: 'begun' }, ...rest],
    };
    // A card's attack closes the board, so the player window after the hunters (3.2) comes first.
    if (stage === undefined && triggeredSteps(ctx, state, [begun]).length > 0)
      return {
        events: [
          { type: 'PhaseStepsChanged', steps: [{ ...step, stage: 'playerWindow' }, ...rest] },
        ],
        commands: [],
        pauses: true,
      };
    return { events: [begun], commands: [] };
  }
  const attacks = attacksToResolve(ctx, state, step);
  if (step.attacks !== undefined && attacks.length === 0)
    return { events: [{ type: 'PhaseStepsChanged', steps: rest }], commands: [] };
  return {
    events: [
      { type: 'PhaseStepsChanged', steps: [{ ...listing, attacks }, ...rest] },
      ...attackDecisions(ctx, state, attacks),
    ],
    commands: [],
  };
}

/**
 * Brings the list and the questions of step 3.3 up to date with the engagements after a command, as
 * what the players do in the step's windows changes them: "each ready, engaged enemy" attacks, so
 * one that engages meanwhile joins, asked in player order, and an attack no longer due goes (its
 * question with it, `applyPhaseSteps`). A massive enemy that has attacked and loses its last other
 * attack that way (its next target walked off) exhausts now, as its final attack is over. The step
 * ends with its last attack: the pause that follows is the window before 3.4, so an enemy that
 * engages then no longer attacks. Nothing while another question is open, whose answer may still
 * change the engagements.
 */
export function attackListEvents(ctx: EngineContext, state: GameState): Event[] {
  const [step, ...rest] = state.meta.steps;
  if (step?.id !== 'enemiesAttack' || step.attacks === undefined) return [];
  if (state.pending.some(({ prompt }) => prompt !== attackPrompt('enemyPhase'))) return [];
  const { attacks: listed, resolved = [] } = step;
  const attacks = attacksToResolve(ctx, state, step);
  const gone = listed.filter((attack) => !includesAttack(attacks, attack));
  const changed = gone.length > 0 || attacks.length !== listed.length;
  const finished = unique(gone.map(({ enemyId }) => enemyId)).filter(
    (enemyId) =>
      isMassive(ctx, state, enemyId) && resolved.some((attack) => attack.enemyId === enemyId),
  );
  const steps = attacks.length === 0 ? rest : [{ ...step, attacks }, ...rest];
  return [
    ...(changed || attacks.length === 0 ? [{ type: 'PhaseStepsChanged' as const, steps }] : []),
    ...attackDecisions(ctx, state, attacks).map((asked) => ({
      ...asked,
      ...askedAhead(state, attacks, asked.decision.id),
    })),
    ...finished.flatMap((enemyId) =>
      attacks.some((attack) => attack.enemyId === enemyId) ? [] : exhausted(state, enemyId),
    ),
  ];
}

/** Which open attack question `id` is asked before: the next of `attacks` already asked, if any. */
function askedAhead(
  state: GameState,
  attacks: readonly DueAttack[],
  id: DecisionId,
): Pick<DecisionRequested, 'before'> {
  const ids = attacks.map((attack) =>
    attackDecisionId('enemyPhase', attack.enemyId, attack.investigatorId),
  );
  const before = ids
    .slice(ids.indexOf(id) + 1)
    .find((later) => state.pending.some((decision) => decision.id === later));
  return before === undefined ? {} : { before };
}

/**
 * The attacks step 3.3 has to resolve now, in player order: of every ready engaged enemy, but none
 * it has resolved already (a massive enemy stays ready until its last one, and an enemy a card
 * readies again has made its attack). An investigator whose place in player order has passed
 * (`passed`) gets no new ones once their own are done; the players may answer out of order, so
 * while one is left, their place isn't over. A massive enemy with attacks left adds whoever engages
 * it to its targets all the same (RR "Massive Enemy Attacks").
 */
function attacksToResolve(ctx: EngineContext, state: GameState, step: AttackStep): DueAttack[] {
  const { attacks: listed = [], resolved = [], passed = [] } = step;
  const stillDue = dueAttacksOf(ctx, state, step);
  return attacksDue(ctx, state).filter(
    (attack) =>
      !includesAttack(resolved, attack) &&
      (!passed.includes(attack.investigatorId) ||
        stillDue.some(({ investigatorId }) => investigatorId === attack.investigatorId) ||
        (isMassive(ctx, state, attack.enemyId) &&
          listed.some(({ enemyId }) => enemyId === attack.enemyId))),
  );
}

function isMassive(ctx: EngineContext, state: GameState, enemyId: InstanceId): boolean {
  const enemy = state.cards[enemyId];
  return enemy !== undefined && cardHasKeyword(ctx, state, enemy, 'massive');
}

function includesAttack(attacks: readonly DueAttack[], attack: DueAttack): boolean {
  return attacks.some(
    ({ enemyId, investigatorId }) =>
      enemyId === attack.enemyId && investigatorId === attack.investigatorId,
  );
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
 * `DealEnemyAttack` of the enemy phase: takes the attack off step 3.3 as resolved and deals its
 * damage and horror at once (one defeat check, as the rules deal them simultaneously). The enemy
 * exhausts afterwards (`exhaustAfterAttack`). An attack the step listed that is no longer due (its
 * enemy was defeated or evaded, or its investigator is out, before its decision was answered) only
 * leaves the list. Attacks this one takes away with it (it defeats their investigator) stay listed
 * for `attackListEvents`, which also ends the step after its last attack.
 */
export function handleEnemyPhaseAttack(
  ctx: EngineContext,
  state: GameState,
  cmd: DealEnemyAttack,
): Event[] {
  const [step, ...rest] = state.meta.steps;
  const thisAttack: DueAttack = { enemyId: cmd.enemyId, investigatorId: cmd.investigatorId };
  if (step?.id !== 'enemiesAttack' || !includesAttack(step.attacks ?? [], thisAttack))
    throw new CommandRejected({ code: 'attackNotDue', ...thisAttack });
  const { attacks: listed = [], resolved = [], passed = [] } = step;
  const attacks = listed.filter((attack) => !includesAttack([thisAttack], attack));
  const due = enemyAttackList(ctx, state).find((attack) => includesAttack([thisAttack], attack));
  if (due === undefined)
    return [{ type: 'PhaseStepsChanged', steps: [{ ...step, attacks }, ...rest] }];
  const investigator = activeInvestigator(state, cmd.investigatorId);
  // A cancelled attack ends "with no further consequences": nothing dealt, no "after it attacks".
  const dealt = cmd.cancelled
    ? []
    : enemyAttackEvents(ctx, state, cmd.enemyId, investigator, {
        damage: cmd.damage ?? due.damage,
        horror: cmd.horror ?? due.horror,
        assets: cmd.assets,
      });
  const order = playerOrder(state).map(({ id }) => id);
  const attacked: AttackStep = {
    id: 'enemiesAttack',
    attacks,
    resolved: [...resolved, thisAttack],
    // A massive enemy attacks "outside the standard timing", so nobody's place passes with it.
    passed: isMassive(ctx, state, cmd.enemyId)
      ? passed
      : unique([...passed, ...order.slice(0, order.indexOf(cmd.investigatorId) + 1)]),
  };
  const steps = attacks.length > 0 ? [attacked, ...rest] : rest;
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
  const [step] = state.meta.steps;
  if (dueAttacksOf(ctx, state, step).some((due) => due.enemyId === enemyId)) return [];
  return exhausted(state, enemyId);
}

/** The enemy exhausts, unless it has left the table or is exhausted. */
function exhausted(state: GameState, enemyId: InstanceId): ExhaustChanged[] {
  const enemy = state.cards[enemyId];
  if (!enemy || !isEnemyOnTable(enemy) || enemy.exhausted) return [];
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
  step: Exclude<PhaseStep, { id: 'enemiesAttack' | 'resetActions' | 'endRound' | 'drawAndGain' }>,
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
        .filter((card) => card.exhausted && !state.meta.exhaustedThroughUpkeep?.includes(card.id))
        .map((card) => ({ type: 'ReadyCard', cardId: card.id }));
  }
}

/**
 * Upkeep step 4.4: every investigator draws, then every one gains. The draw is deferred to the
 * players (`CommandDeferred`), as they hold the decks; it still goes through the engine so the log
 * and the step's dialog remind them of it. Where the players confirm the draw
 * (`GameMeta.atTable`), the step stays current, marked `drawn`, then asks them
 * (`upkeepDrawDecision`), marked `asked`, and the answer only goes on with it: the players give
 * each investigator's resource by hand while the question waits, after the draw, as a card can
 * skip one (the upkeep's page ticks it per investigator).
 */
function drawAndGainPlan(
  ctx: EngineContext,
  state: GameState,
  step: Extract<PhaseStep, { id: 'drawAndGain' }>,
  rest: PhaseStep[],
): StepPlan {
  const done: PhaseStepsChanged = { type: 'PhaseStepsChanged', steps: rest };
  if (state.meta.atTable !== true)
    return { events: [done], commands: [...upkeepDraws(ctx, state), ...upkeepGains(ctx, state)] };
  if (step.drawn !== true) {
    const drawn: PhaseStepsChanged = {
      type: 'PhaseStepsChanged',
      steps: [{ id: 'drawAndGain', drawn: true }, ...rest],
    };
    return { events: [drawn], commands: upkeepDraws(ctx, state) };
  }
  if (step.asked !== true) {
    const asked: PhaseStepsChanged = {
      type: 'PhaseStepsChanged',
      steps: [{ id: 'drawAndGain', drawn: true, asked: true }, ...rest],
    };
    return { events: [asked, ...requestDecision(state, upkeepDrawDecision(state))], commands: [] };
  }
  return { events: [done], commands: [] };
}

/**
 * Each investigator's upkeep draw, in player order, none for one a card forbids to draw (`isRestrictedFor`,
 * the VIP Area).
 */
function upkeepDraws(ctx: EngineContext, state: GameState): Command[] {
  return playerOrder(state)
    .filter((inv) => !isRestrictedFor(ctx, state, inv.id, 'draw', 'cards'))
    .map((inv) => ({
      type: 'DrawCards',
      investigatorId: inv.id,
      amount: 1,
    }));
}

/**
 * Each investigator's upkeep resource, in player order, none for one a card forbids to gain any
 * (`isRestrictedFor`, Xochimilco).
 */
function upkeepGains(ctx: EngineContext, state: GameState): Command[] {
  return playerOrder(state)
    .filter((inv) => !isRestrictedFor(ctx, state, inv.id, 'gain', 'resources'))
    .map((inv) => ({
      type: 'AdjustInvestigator',
      investigatorId: inv.id,
      token: 'resource',
      delta: 1,
    }));
}

/** The label of the one answer of the upkeep draw's question: the investigators drew. */
const UPKEEP_DRAWN = 'decision.upkeepDrawn';

/**
 * Whether the decision `choice` shows is the upkeep draw's question (`upkeepDrawDecision`), which
 * the play screen answers with the upkeep's own page rather than a dialog of its own.
 */
export function isUpkeepDraw(choice: Pick<ChoiceView, 'options' | 'labels'>): boolean {
  const [drawn] = choice.options;
  return (
    choice.options.length === 1 && drawn !== undefined && choice.labels?.[drawn] === UPKEEP_DRAWN
  );
}

/**
 * The question of upkeep step 4.4 once the investigators drew (`drawAndGainPlan`): the players say
 * they have drawn, giving each investigator their resource by hand while it waits
 * (`byHandWhileOpen`), and the answer goes on with the step, which ends the round.
 */
function upkeepDrawDecision(state: GameState): Decision {
  return {
    id: decisionId(`upkeepDraw:${state.meta.round}`),
    kind: 'confirm',
    prompt: 'decision.upkeepDraw',
    decider: { kind: 'group' },
    byHandWhileOpen: true,
    options: [
      {
        id: optionId('drawn'),
        label: UPKEEP_DRAWN,
        // Phase steps wait for the next Next once a decision stops them; this answer is the
        // players' go-ahead already, so it goes on with the step to the end of the round.
        commands: [{ type: 'NextPhase' }],
      },
    ],
  };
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
