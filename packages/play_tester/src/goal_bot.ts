import {
  byId,
  ATTACK_SKIP_OPTION,
  CANCEL_REVELATION_OPTION,
  isEnemyAttackDecision,
  isRevelationDecision,
  optionName,
  type BoardView,
  type Decision,
  type DecisionOption,
  type InstanceId,
  type InvestigatorId,
  type PlayTable,
} from '@arkham/engine';
import { isRare } from './random_bot';
import { resigningAdvancesAct, retreatsNow } from './objective';
import type { Step } from './steps';

/**
 * How many times the goal bot rather takes a step that moves the game on than any other step;
 * the others stay possible, so its games still wander now and then.
 */
const GOAL_WEIGHT = 50;

/**
 * The _goal_ bot's weights (product.md "Continuous play tester") for the `offered` steps: it goes
 * for clues (investigates where there are some, else moves towards the nearest location with
 * clues or still unrevealed), takes the free card actions that cost nothing, advances the act, gets into and drives vehicles, deals first with what is engaged with it (a
 * fight or an evasion, whichever it passes by more: `betterAgainst`), resolves the
 * attacks due and moves the round on once there is nothing left to do. It never corrects the
 * board or undoes, and never cancels a revelation or an enemy attack, which takes a card it
 * doesn't hold (Ward of Protection, Dodge; the deck bot plays those itself).
 */
export function goalWeights(table: PlayTable, offered: readonly Step[]): number[] {
  const { board } = table;
  const turn = board.turn;
  const engaged = turn === undefined ? [] : board.enemiesEngagedWith(turn).map(({ id }) => id);
  const at = turn === undefined ? undefined : board.locationOf(turn);
  const cluesHere = at !== undefined && board.location(byId(at)).clues > 0;
  const towardClues =
    at === undefined || cluesHere ? [] : (nearestClues(board, at)?.firstSteps ?? []);
  const actionsLeft = turn === undefined ? 0 : board.investigator(turn).actions;
  const turnsToStart = offered.some(({ verb }) => verb === 'startTurn');
  const resignPays = resigningAdvancesAct(table) || retreatsNow(table);
  const movesOn = (step: Step): boolean => {
    switch (step.verb) {
      case 'spendCluesToAdvanceAct':
      case 'placeExplored':
      case 'takeKeys':
      case 'enterVehicle':
      case 'resolveEnemyAttacks':
      case 'startTurn':
        return true;
      case 'fight':
      case 'evade':
        return (
          turn !== undefined &&
          engaged.includes(step.enemy) &&
          step.verb === betterAgainst(board, turn, step.enemy)
        );
      case 'investigate':
        return cluesHere && engaged.length === 0;
      case 'moveTo':
        return towardClues.includes(step.location) && engaged.length === 0;
      case 'useCardAction':
        return (
          (resignPays && resigns(table, step)) ||
          drivesVehicle(table, step) ||
          costsNothing(table, step) ||
          (!cluesHere && towardClues.length === 0 && engaged.length === 0)
        );
      case 'endTurn':
        return actionsLeft === 0;
      case 'nextPhase':
        return turn === undefined && !turnsToStart;
      default:
        return false;
    }
  };
  return offered.map((step) =>
    isRare(step) ||
    cancelsWithoutCard(table, step) ||
    holdsBack(table, step) ||
    (resigns(table, step) && !resignPays)
      ? 0
      : movesOn(step)
        ? GOAL_WEIGHT
        : 1,
  );
}

/**
 * Whether `investigator` had better fight or evade the engaged `enemy`: the test they pass by
 * more, their combat against its fight or their agility against its evade, a fight when both are
 * even. Players evade an enemy they can't beat (Dark Magician's fight 4 against Roland's
 * combat 4), as each failed fight costs an action and a retaliating enemy hits back.
 */
function betterAgainst(
  board: BoardView,
  investigator: InvestigatorId,
  enemy: InstanceId,
): 'fight' | 'evade' {
  const { combat, agility } = board.investigator(investigator).skillValues;
  const { fight, evade } = board.enemyStats(enemy);
  return combat - fight >= agility - evade ? 'fight' : 'evade';
}

/** The id of the option of `decision` that a card in hand stands for, if it has one. */
function cancelOptionOf(decision: Decision): string | undefined {
  if (isRevelationDecision(decision)) return CANCEL_REVELATION_OPTION;
  if (isEnemyAttackDecision(decision)) return ATTACK_SKIP_OPTION;
  return undefined;
}

/**
 * Whether `step` answers a question with the option a card in hand stands for: a drawn
 * treachery's revelation cancelled, or an enemy attack (one due, or an attack of opportunity)
 * that does not happen.
 */
function cancelsWithoutCard(table: PlayTable, step: Step): boolean {
  if (step.verb !== 'answer') return false;
  return table.state.pending.some((decision) => {
    if (decision.subject !== step.about) return false;
    const cancel = decision.options.find(({ id }) => id === cancelOptionOf(decision));
    return cancel !== undefined && optionName(cancel) === step.option;
  });
}

/**
 * Whether `step` keeps the agenda or the act from advancing when the question offers to advance
 * it. Once the agenda's doom reached its threshold the rules leave the players no choice
 * (Rules Reference, "Agenda Deck"); the question's other answers stand for a wrong doom count and
 * for a card that holds the advance (Mystifying Song), which the bot has neither of. An act the
 * group can advance at round end (The Barrier) is the only way to the win, and the clues it costs
 * buy nothing else: keeping them, the bot sat in the Hallway round after round.
 */
function holdsBack(table: PlayTable, step: Step): boolean {
  if (step.verb !== 'answer') return false;
  return table.state.pending.some(
    (decision) =>
      decision.subject === step.about &&
      DECKS.some(
        (deck) =>
          decision.options.some((option) => advances(option, deck)) &&
          decision.options.some(
            (option) => !advances(option, deck) && optionName(option) === step.option,
          ),
      ),
  );
}

/** The decks whose advance the bot never holds back (`holdsBack`). */
const DECKS = ['agenda', 'act'] as const;

/** Whether answering with `option` advances `deck`. */
function advances(option: DecisionOption, deck: (typeof DECKS)[number]): boolean {
  return option.commands.some((command) => command.type === 'Advance' && command.deck === deck);
}

/**
 * The way to the nearest location with clues on it or still unrevealed (revealing puts its clues
 * there), from `from`: how many moves it takes (0 at such a location) and the locations next to
 * `from` that start a shortest way there. None when there is no such location left, or no way to
 * one. The lookahead bot scores how close the investigators are by `moves`.
 */
export function nearestClues(
  board: BoardView,
  from: InstanceId,
): { readonly moves: number; readonly firstSteps: readonly InstanceId[] } | undefined {
  return nearestWhere(board, from, (id) => {
    const location = board.location(byId(id));
    return !location.revealed || location.clues > 0;
  });
}

/**
 * The way from `from` to the nearest location `wanted` accepts: how many moves it takes (0 when
 * `from` is one) and the locations next to `from` that start a shortest way there; none when no
 * way leads to one. `nearestClues` and the act's objective (`objectivePoints`) look for theirs.
 */
function nearestWhere(
  board: BoardView,
  from: InstanceId,
  wanted: (location: InstanceId) => boolean,
): { readonly moves: number; readonly firstSteps: readonly InstanceId[] } | undefined {
  if (wanted(from)) return { moves: 0, firstSteps: [] };
  const firstStep = new Map<InstanceId, InstanceId>();
  let frontier: InstanceId[] = [];
  for (const next of board.connectedTo(from)) {
    firstStep.set(next, next);
    frontier.push(next);
  }
  const seen = new Set([from, ...frontier]);
  for (let moves = 1; frontier.length > 0; moves++) {
    const found = frontier.filter(wanted);
    if (found.length > 0) return { moves, firstSteps: found.map((id) => firstStep.get(id)!) };
    const further: InstanceId[] = [];
    for (const id of frontier)
      for (const next of board.connectedTo(id)) {
        if (seen.has(next)) continue;
        seen.add(next);
        firstStep.set(next, firstStep.get(id)!);
        further.push(next);
      }
    frontier = further;
  }
  return undefined;
}

/**
 * Whether `step` is a vehicle's own action (Horror in High Gear's cars: start, drive, stop): the
 * way investigators in it get anywhere, as moving on foot costs two more actions there.
 */
function drivesVehicle(table: PlayTable, step: Step & { verb: 'useCardAction' }): boolean {
  const code = table.state.cards[step.card]?.code;
  return code !== undefined && table.ctx.cards.get(code)?.vehicle !== undefined;
}

/**
 * Whether `step` is a free card action the investigator may take now at no cost ("[fast] If there
 * are no clues here: Draw the encounter card underneath", Blood on the Altar's locations): as it
 * costs neither an action nor anything printed before its colon, taking it when offered is how the
 * group finds what such cards hide, which the scenario's objectives often need. A price written
 * as the action's own damage or horror (In the Clutches of Chaos's Shrouded locations, "[fast]
 * Take 1 horror: Move 1 breach") counts as a cost too.
 */
function costsNothing(table: PlayTable, step: Step & { verb: 'useCardAction' }): boolean {
  const code = table.state.cards[step.card]?.code;
  const printed =
    code === undefined ? undefined : table.ctx.cards.get(code)?.actions?.[step.action];
  return (
    printed?.free === true &&
    printed.designator !== 'resign' &&
    printed.cost === undefined &&
    printed.effects.every((effect) => effect.type !== 'TakeDamageAndHorror')
  );
}

/** Whether `step` is a card action that resigns (a location's "[action] Resign."). */
export function resigns(table: PlayTable, step: Step): boolean {
  if (step.verb !== 'useCardAction') return false;
  const turn = table.board.turn;
  return (
    turn !== undefined &&
    table.board.cardAction(turn, step.card, step.action)?.designator === 'resign'
  );
}
