import { assertNever } from '@arkham/util';
import {
  advanceAct,
  type BasicAction,
  byId,
  byName,
  type CardName,
  type ChaosToken,
  type Command,
  dealDamageTo,
  type Decision,
  encounterDraw,
  heal,
  type DecisionId,
  type InstanceId,
  type MapId,
  type PlayTable,
  type SkillName,
  type SkillTestResult,
  type WoundKind,
} from '@arkham/engine';
import type { SeededRandom } from './run';

/** The `PlayTable` verbs that take only the investigator who acts or is corrected. */
export const INVESTIGATOR_VERBS = [
  'startTurn',
  'endTurn',
  'investigate',
  'takeResource',
  'drawCard',
  'playCard',
  'drawEncounterCard',
  'spendAction',
  'takeDamage',
  'takeHorror',
  'gainResources',
  'takeKeys',
] as const;

/** One of `INVESTIGATOR_VERBS`. */
export type InvestigatorVerb = (typeof INVESTIGATOR_VERBS)[number];

/** The `PlayTable` verbs a bot uses against an enemy. */
type EnemyVerb = 'fight' | 'evade' | 'engage';

/** How a bot picks its next step on a table, drawing from its own seeded random. */
export type StepPicker = (table: PlayTable, random: SeededRandom) => Step;

/**
 * One step a bot plays: a `PlayTable` call with its arguments, investigators and locations by
 * printed name, enemies and other cards by instance id (copies share a name; a run's ids are fixed
 * by its seed). A list of steps replays a game on a fresh table, and reads like a session report.
 * Tests are left open (`result: 'open'`) and answered by an `answer` step, so the bot decides them
 * like any other question; corrections and doom move one at a time.
 */
export type Step =
  | { readonly verb: 'nextPhase' | 'resolveEnemyAttacks' | 'spendCluesToAdvanceAct' | 'undo' }
  | { readonly verb: 'placeDoom' }
  /** The app's "Advance by hand" on the act: its objective counts as met (`shortcut` style). */
  | { readonly verb: 'advanceActByHand' }
  /**
   * A location an Explore found put into play on its explorer's map, as the players place it on
   * the map (`EncounterPilesView.explored`); the engine then moves the explorer there.
   */
  | { readonly verb: 'placeExplored'; readonly location: InstanceId }
  /** The investigator gets into a vehicle at their location (the Vehicles rule's [fast] ability). */
  | { readonly verb: 'enterVehicle'; readonly investigator: CardName; readonly vehicle: InstanceId }
  | { readonly verb: InvestigatorVerb; readonly investigator: CardName }
  | { readonly verb: 'moveTo'; readonly investigator: CardName; readonly location: InstanceId }
  | { readonly verb: EnemyVerb; readonly investigator: CardName; readonly enemy: InstanceId }
  | {
      readonly verb: 'useCardAction';
      readonly investigator: CardName;
      readonly card: InstanceId;
      readonly action: number;
    }
  /**
   * Answers the open decision about the card `about`, or the only one when it is about none; the
   * one `for` decides when several open decisions are about the same card (`answerStep`), and the
   * decision `decision` when several are about no card and decided by no investigator (setup
   * steps done by hand).
   */
  | {
      readonly verb: 'answer';
      readonly about?: InstanceId;
      readonly decision?: DecisionId;
      readonly for?: CardName;
      readonly option: string;
    }
  /**
   * Reports the investigator's open skill test with the `result` the drawn chaos `tokens` give
   * (more than one when a bless, curse, frost or blood token makes them draw another); the tokens
   * are only for the reader, the table takes the result. A pass may confirm an `amount` (a
   * weapon's damage, a skill card's extra clue); `cards` names the player cards committed or used
   * for it, only for the reader.
   */
  | {
      readonly verb: 'resolveTest';
      readonly investigator: CardName;
      readonly tokens: readonly ChaosToken[];
      readonly result: SkillTestResult;
      readonly amount?: number;
      readonly cards?: readonly CardName[];
    }
  /**
   * The `effects` of the player card `card` the deck bot played or used. The engine holds no
   * player cards, so the step carries what the card did; `card` is for the reader
   * (player-card-analysis.md). A card played with an action comes after a `playCard` step, which
   * counts off the action and lets attacks of opportunity come first.
   */
  | {
      readonly verb: 'playerCard';
      readonly investigator: CardName;
      readonly card: CardName;
      readonly effects: readonly CardEffect[];
    };

/**
 * What a player card does on the table, in the commands the table already has
 * (player-card-analysis.md, "Effects in table terms"): for the investigator who plays it, at their
 * location; enemies by instance id like the other steps.
 */
export type CardEffect =
  | { readonly kind: 'damageEnemy'; readonly enemy: InstanceId; readonly amount: number }
  | { readonly kind: 'evadeEnemy'; readonly enemy: InstanceId }
  | { readonly kind: 'disengage'; readonly enemy: InstanceId }
  | { readonly kind: 'discoverClues'; readonly amount: number }
  | { readonly kind: 'heal'; readonly stat: WoundKind; readonly amount: number }
  | { readonly kind: 'hurt'; readonly damage: number; readonly horror: number }
  /** Resources gained, or spent when negative (a card's cost, a paid boost). */
  | { readonly kind: 'resources'; readonly delta: number }
  /** A skill raised while the card is in play, or lowered when it leaves. */
  | { readonly kind: 'skillBoost'; readonly skill: SkillName; readonly delta: number }
  | { readonly kind: 'actions'; readonly delta: number }
  | { readonly kind: 'doomOnPlayerCards'; readonly delta: number }
  | { readonly kind: 'drawEncounterCard' }
  /** Pays `resources` for the card (its cost, or what it spends); allowed while a decision is open. */
  | { readonly kind: 'pay'; readonly resources: number }
  | { readonly kind: 'moveTo'; readonly location: InstanceId };

/**
 * The basic action each action verb takes, which the players count off before they take it;
 * `undefined` for a verb that is no basic action. A full record, so a new verb has to say.
 */
const BASIC_ACTION_OF: Record<Step['verb'], BasicAction | undefined> = {
  nextPhase: undefined,
  resolveEnemyAttacks: undefined,
  spendCluesToAdvanceAct: undefined,
  undo: undefined,
  placeDoom: undefined,
  advanceActByHand: undefined,
  placeExplored: undefined,
  takeKeys: undefined,
  enterVehicle: undefined,
  startTurn: undefined,
  endTurn: undefined,
  drawEncounterCard: undefined,
  spendAction: undefined,
  takeDamage: undefined,
  takeHorror: undefined,
  gainResources: undefined,
  useCardAction: undefined,
  answer: undefined,
  playerCard: undefined,
  resolveTest: undefined,
  investigate: 'investigate',
  moveTo: 'move',
  drawCard: 'draw',
  takeResource: 'resource',
  playCard: 'play',
  engage: 'engage',
  fight: 'fight',
  evade: 'evade',
};

/**
 * The actions `step` costs the investigator who takes it: what the board says its basic action
 * costs now (`BoardView.actionCost`, a card can raise it), what a card action costs unless it is
 * free (one, or two for "[action][action]:"), none for a step that is no action.
 */
export function actionCostOf(table: PlayTable, step: Step): number {
  const { board } = table;
  if (step.verb === 'useCardAction') {
    const { id } = board.investigator(byName(step.investigator));
    const offered = board.cardAction(id, step.card, step.action);
    return offered?.free ? 0 : (offered?.actions ?? 1);
  }
  const action = BASIC_ACTION_OF[step.verb];
  if (action === undefined || !('investigator' in step)) return 0;
  const to = step.verb === 'moveTo' ? { to: step.location } : {};
  return board.actionCost(board.investigator(byName(step.investigator)).id, action, to);
}

/**
 * Plays `step` on `table`; a refusal or misuse throws as the `PlayTable` call does. The engine
 * counts off what an action costs (`actionPayment`), so a refused action leaves the actions as
 * they were.
 */
export function playStep(table: PlayTable, step: Step): void {
  if (step.verb === 'playerCard') table.step(() => playVerb(table, step));
  else playVerb(table, step);
}

/** Plays the `PlayTable` call `step` names. */
function playVerb(table: PlayTable, step: Step): void {
  switch (step.verb) {
    case 'nextPhase':
      table.nextPhase();
      return;
    case 'resolveEnemyAttacks':
    case 'spendCluesToAdvanceAct':
    case 'undo':
      table[step.verb]();
      return;
    case 'placeDoom':
      table.placeDoom(1);
      return;
    case 'advanceActByHand':
      table.play(advanceAct());
      return;
    case 'placeExplored':
      table.putLocationIntoPlay(step.location, explorersMap(table, step.location));
      return;
    case 'investigate':
      table.investigate(byName(step.investigator), { result: 'open' });
      return;
    case 'takeDamage':
    case 'takeHorror':
    case 'gainResources':
      table[step.verb](byName(step.investigator), 1);
      return;
    case 'enterVehicle':
      table.enterVehicle(byName(step.investigator), byId(step.vehicle));
      return;
    case 'takeKeys':
      table.play({
        type: 'TakeKeys',
        investigatorId: table.board.investigator(byName(step.investigator)).id,
      });
      return;
    case 'startTurn':
    case 'endTurn':
    case 'takeResource':
    case 'drawCard':
    case 'playCard':
    case 'drawEncounterCard':
    case 'spendAction':
      table[step.verb](byName(step.investigator));
      return;
    case 'moveTo':
      table.moveTo(byName(step.investigator), byId(step.location));
      return;
    case 'fight':
    case 'evade':
      table[step.verb](byName(step.investigator), byId(step.enemy), { result: 'open' });
      return;
    case 'engage':
      table.engage(byName(step.investigator), byId(step.enemy));
      return;
    case 'useCardAction':
      table.useCardAction(byName(step.investigator), byId(step.card), step.action);
      return;
    case 'resolveTest':
      table.resolveTest(step.result, {
        for: byName(step.investigator),
        ...(step.amount !== undefined && { amount: step.amount }),
      });
      return;
    case 'answer': {
      const decider = step.for === undefined ? {} : { for: byName(step.for) };
      if (step.decision !== undefined) table.answerDecision(step.decision, step.option);
      else if (step.about === undefined) table.answerOnly(step.option, decider);
      else table.answer(byId(step.about), step.option, decider);
      return;
    }
    case 'playerCard':
      playPlayerCard(table, step);
      return;
    default:
      assertNever(step);
  }
}

/**
 * The map the explorer of the set-aside `location` stands on, where the players place what they
 * found; fails for a location no Explore found.
 */
function explorersMap(table: PlayTable, location: InstanceId): MapId {
  const found = table.board.encounter.explored.find(({ card }) => card.id === location);
  const at = found && table.board.locationOf(found.explorer);
  const zone = at === undefined ? undefined : table.state.cards[at]?.zone;
  if (zone?.kind !== 'location') throw new Error(`no explorer on a map found ${location}`);
  return zone.mapId;
}

/** Each effect of `step` as the command the table takes it with. */
function playPlayerCard(table: PlayTable, step: Extract<Step, { verb: 'playerCard' }>): void {
  for (const effect of step.effects)
    table.play(cardEffectCommand(table, step.investigator, effect));
}

/** The command `effect` is for `investigator`, at their location. */
function cardEffectCommand(table: PlayTable, investigator: CardName, effect: CardEffect): Command {
  const { board } = table;
  const { id: investigatorId } = board.investigator(byName(investigator));
  const here = () => {
    const at = board.locationOf(investigatorId);
    if (at === undefined) throw new Error(`${investigator} is at no location`);
    return at;
  };
  switch (effect.kind) {
    case 'damageEnemy':
      return dealDamageTo(effect.enemy, effect.amount);
    case 'evadeEnemy':
      return { type: 'EvadeEnemy', enemyId: effect.enemy, investigatorId };
    case 'disengage':
      return { type: 'DisengageEnemy', enemyId: effect.enemy };
    case 'discoverClues':
      return { type: 'DiscoverClues', investigatorId, locationId: here(), amount: effect.amount };
    case 'heal':
      return heal(effect.stat, effect.amount, investigatorId);
    case 'hurt':
      return {
        type: 'TakeDamageAndHorror',
        investigatorId,
        damage: effect.damage,
        horror: effect.horror,
      };
    case 'resources':
      return { type: 'AdjustInvestigator', investigatorId, token: 'resource', delta: effect.delta };
    case 'pay':
      return { type: 'SpendResources', investigatorId, amount: effect.resources };
    case 'doomOnPlayerCards':
      return {
        type: 'AdjustInvestigator',
        investigatorId,
        token: 'doom',
        delta: effect.delta,
      };
    case 'skillBoost':
      return {
        type: 'ManualAdjust',
        adjustment: {
          kind: 'skillBoost',
          investigatorId,
          skill: effect.skill,
          delta: effect.delta,
        },
      };
    case 'actions':
      return {
        type: 'ManualAdjust',
        adjustment: { kind: 'actions', investigatorId, delta: effect.delta },
      };
    case 'drawEncounterCard':
      return encounterDraw(investigatorId);
    case 'moveTo':
      return {
        type: 'MoveInvestigator',
        investigatorId,
        to: effect.location,
      };
    default:
      return assertNever(effect);
  }
}

/**
 * The step answering `decision` with the option shown as `option`: by the card it is about, and
 * also by the investigator who decides when another open decision is about the same card (or
 * about none), as when a massive enemy attacks two investigators; by the decision's own id when
 * several open decisions are about no card and no investigator decides them, as the setup steps
 * done by hand.
 */
export function answerStep(table: PlayTable, decision: Decision, option: string): Step {
  const shared = table.state.pending.filter(({ subject }) => subject === decision.subject);
  const { decider } = decision;
  const name =
    shared.length > 1 && decider.kind === 'investigator'
      ? table.board.investigator(decider.investigatorId).name
      : undefined;
  // Only the decision's own id tells apart two about no card that no investigator decides.
  const byId = decision.subject === undefined && name === undefined && shared.length > 1;
  return {
    verb: 'answer',
    ...(decision.subject !== undefined && { about: decision.subject }),
    ...(name !== undefined && { for: name }),
    ...(byId && { decision: decision.id }),
    option,
  };
}

/** `step` as the call it plays, e.g. `moveTo("Daisy Walker", "01113#1")`, for reports. */
export function describeStep(step: Step): string {
  const { verb, ...args } = step;
  return `${verb}(${Object.values(args)
    .map((arg) => JSON.stringify(arg))
    .join(', ')})`;
}
