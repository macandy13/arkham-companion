import { hasActiveAbilities, isBlank } from './doom';
import { assertNever } from '@arkham/util';
import {
  advanceAct,
  advanceBySpendingCluesAtRoundEnd,
  conditionHolds,
  effectOrigin,
  eachInvestigator,
  leadDecides,
  whenTokensOnSelf,
  type Ability,
  type AbilityCondition,
  type AbilityEffect,
  type AbilityStep,
  type OpenedWindow,
} from './abilities';
import { isLocationInPlay, neighbours } from './board';
import {
  cardStats,
  resolveAmount,
  resolveValue,
  type CardStats,
  type EngineContext,
  type ScaledValue,
  type TokenAmount,
} from './cards';
import type { ClueSpend, ExploreTarget, UseCardAction } from './commands';
import { cardActionCost } from './action_costs';
import { isEvadableBy, locationOf } from './enemies';
import type { CardActionUsed, CommandDeferred, ExhaustChanged, TokensChanged } from './events';
import { exhaustChange } from './exhaustion';
import { decisionId, type CardCode, type InstanceId, type InvestigatorId } from './ids';
import {
  activeInvestigator,
  cluePaymentsAt,
  findInvestigator,
  type ClueSpendPlace,
} from './investigators';
import { currentCardIds, requireCard } from './lookup';
import {
  cluesHeldForObjective,
  objectiveLocationId,
  objectiveLocations,
} from './abilities/objectives';
import { CommandRejected } from './rejection';
import {
  isEnemyRestricted,
  isRestricted,
  isRestrictedFor,
  requireNotRestrictedFor,
} from './restrictions';
import type { CardInstance, GameState, Investigator, TokenKind } from './state';
import { withinLimit, type UsageLimit } from './usage_limits';
import { requireTurnOf } from './turns';
import { heldTokens } from './tokens';
import { cosmosDeck, explorationDeck, type ScenarioDeck } from './zone';

/**
 * An action ability printed on a card ("[action]: …", `CardStats.actions`), taken with
 * `UseCardAction`. Its effects resolve like a forced ability's, in a window that names the
 * investigator who took it and the card it is on.
 */
export interface CardAction {
  /**
   * The action's designator, for those the rules single out: Resign, Parley and Evade never provoke
   * attacks of opportunity (Rules Reference, "Attacks of Opportunity"); every other card action
   * does. "[action]: Evade." on an enemy (the Feathered Serpent) is an evade action against it, so
   * only somebody who could evade it is offered it, and it costs what an evade costs
   * (`cardActionCost`). "[action]: Draw." (Repossession) is a draw action: it provokes, costs what
   * a draw costs, and who cannot take draw actions cannot take it. Absent for a plain action.
   */
  readonly designator?: 'resign' | 'parley' | 'evade' | 'draw';
  /**
   * A "[free]" ability, taken without spending an action in any player window (Rules Reference,
   * "[free]"): `UseCardAction` takes it outside the taker's turn too and not as an
   * action, so it never provokes attacks of opportunity. Abilities limited to a narrower timing (an act's group clue
   * spend, "during any investigator's turn") need their own check. Absent for an action ability.
   */
  readonly free?: true;
  /**
   * The investigator who controls the card takes it, from their play area, and nobody else
   * (Alejandro Vela's "exhaust Alejandro Vela: Draw 2 cards"). Absent for an action that a card
   * offers where it lies, which it stops doing once somebody controls it (Lita Chantler's Parley).
   */
  readonly whileControlled?: true;
  /**
   * "Any investigator at a connecting location may activate this ability" (No Turning Back), on a
   * card attached to a location: those at a location connecting to it may take the action, besides
   * those at it.
   */
  readonly alsoFromConnecting?: true;
  /**
   * "This ability can be used at any location" (Return to The Doom of Eztli's Entryway), on a
   * revealed location: investigators at every other location may take the action too.
   */
  readonly fromAnyLocation?: true;
  /**
   * How many actions it costs when more than one ("[action][action]:", Orne Library): the players
   * count them all off (`OfferedCardAction.actions`), as they count one for a plain action.
   * Absent for a one-action or free ability.
   */
  readonly actions?: number;
  /**
   * The text key of a name of its own, as a decision option's `label`: one printed action offered
   * as several, because the players' answer changes its cost before it is paid ("Explore
   * (binoculars here)", "Explore (no binoculars here)", Vast Passages). Absent for every other action, which
   * the screen names by its kind.
   */
  readonly label?: string;
  /** "(Limit once per …)", when the card prints one. */
  readonly limit?: UsageLimit;
  /** What the card prints before the colon ("Spend N clues:", "exhaust [this card]:"), paid before the effects. */
  readonly cost?: ActionCost;
  /**
   * What the table must show, or a timing narrower than a free action's any player window,
   * "during any investigator's turn" (`turn`, the act's group clue spend), which the investigator
   * taking it must meet (`actionConditionHolds`), read in the action's window (`you()` is the
   * taker); `allOf` when the card prints several ("during your turn, if there are exactly 1 or 2
   * investigators in the game"). An action whose condition doesn't hold is neither offered nor
   * accepted. A condition on player cards, which the game doesn't track ("If you control Lita
   * Chantler:"), is no condition here: the action's effects ask its taker (`youMustEither`).
   */
  readonly condition?: AbilityCondition;
  readonly effects: readonly AbilityEffect[];
}

/**
 * Whether `investigator` meets the condition of the action on `cardId` (`CardAction.condition`),
 * read in the action's window, which names them as `you()`. No condition always holds.
 */
function actionConditionHolds(
  ctx: EngineContext,
  state: GameState,
  investigator: Investigator,
  cardId: InstanceId,
  condition: AbilityCondition | undefined,
): boolean {
  if (condition === undefined) return true;
  return conditionHolds(ctx, state, condition, actionWindow(cardId, investigator.id));
}

/** The window an action of `cardId` taken by `investigatorId` resolves in (`action`). */
function actionWindow(cardId: InstanceId, investigatorId: InvestigatorId): OpenedWindow {
  return { window: { on: 'action' }, scope: 'self', cardId, investigatorId };
}

/**
 * What is paid before an action's effects resolve (Rules Reference, "Costs"); an action that
 * can't be paid for can't be taken. The investigator who takes it pays "Spend 5 resources:" or
 * "Spend 2 clues:" (`resources`, `clues`); the investigators pay "Spend 2 [per investigator]
 * clues, as a group:" (`groupClues`) together, at any location unless the cost names one,
 * choosing who pays how many.
 * "Choose and discard 4 cards from your hand:" (`handCards`) is the taker's too, but the game
 * holds no player cards, so the players discard by hand (`DiscardFromHand`, deferred), as they
 * do "Discard the top 3 cards of your deck:" (`deckCards`, `DiscardFromDeck`).
 */
export type ActionCost =
  /**
   * A per-investigator amount ("Spend 1 [per_investigator] clues:", Elokoss; "Spend 1
   * [per_investigator] resources:", Naomi O'Bannion) is the taker's alone.
   */
  | { readonly spend: 'resources' | 'clues'; readonly amount: TokenAmount }
  /**
   * With `at`, only the investigators at the only copy of that location pay ("Only investigators
   * in the Guest Hall may spend the requisite number of clues, as a group", Mysterious Gateway);
   * a location printed as several cards names them all, and the one in play counts
   * (`objectiveLocationId`, The Boundary Beyond's two Templo Mayors).
   */
  | {
      readonly spend: 'groupClues';
      readonly amount: ScaledValue;
      readonly at?: CardCode | readonly CardCode[];
    }
  | { readonly spend: 'handCards' | 'deckCards'; readonly amount: number }
  /** "Exhaust Alejandro Vela:": the card itself, which must be ready. */
  | { readonly spend: 'exhaust' }
  /**
   * What the taker does to pay rather than what they hold ("Take 1 horror:", "Place 1 doom on an
   * enemy:"), written as card effects, which may ask something (`cardActionCostSteps`). One that
   * can be impossible to pay needs a `condition` that says when it isn't (an enemy that takes doom).
   */
  | { readonly spend: 'effects'; readonly effects: readonly AbilityEffect[] };

/** A cost the investigators pay together in clues ("2 [per_investigator] clues, as a group"). */
export type GroupClueCost = Extract<ActionCost, { spend: 'groupClues' }>;

/** The tokens an investigator's own cost of an action spends. */
const SPENT_TOKEN = { resources: 'resource', clues: 'clue' } as const satisfies Record<
  'resources' | 'clues',
  TokenKind
>;

/** A cost paid by card effects ("Take 1 horror:"), `ActionCost`'s `effects`. */
export function payWith(...effects: readonly AbilityEffect[]): ActionCost {
  return { spend: 'effects', effects };
}

/**
 * Whether a card forbids `investigator` the action with `designator` on `card` (Narôgath's
 * "cannot Parley with Cultist enemies", `actions: parley`; Cruel Interrogations' "cannot take the
 * draw action", `actions: draw`); a plain action or a Resign is never forbidden this way.
 */
function isDesignatorRestricted(
  ctx: EngineContext,
  state: GameState,
  investigator: InvestigatorId,
  designator: CardAction['designator'],
  card: CardInstance,
): boolean {
  return (
    (designator === 'parley' || designator === 'draw') &&
    isRestrictedFor(ctx, state, investigator, designator, 'actions', card)
  );
}

/**
 * Whether a card forbids `investigator` to trigger [action] abilities on encounter cards
 * (`isRestrictedFor` `trigger`, Yithian Presence) and this is one: every card action the game knows
 * counts as printed on an encounter card, a story asset's its controller takes included, and only a
 * [free] one costs no action.
 */
function isTriggerRestricted(
  ctx: EngineContext,
  state: GameState,
  investigator: InvestigatorId,
  free: CardAction['free'],
  card: CardInstance,
): boolean {
  return free !== true && isRestrictedFor(ctx, state, investigator, 'trigger', 'actions', card);
}

/**
 * Whether `cost` can be paid for `investigator`'s action: they hold the resources or clues, or
 * for a group cost the active investigators hold the clues together, counting only clues no card
 * forbids to spend (`isRestrictedFor`); for `exhaust`, `card`, whose action it is, is ready. No cost is always paid.
 */
function canPay(
  ctx: EngineContext,
  state: GameState,
  card: CardInstance,
  investigator: Investigator,
  cost: ActionCost | undefined,
): boolean {
  if (cost === undefined) return true;
  switch (cost.spend) {
    case 'resources':
      return heldTokens(investigator, SPENT_TOKEN[cost.spend]) >= ownAmount(state, cost.amount);
    case 'clues':
      return (
        !isRestrictedFor(ctx, state, investigator.id, 'spend', 'clues') &&
        heldTokens(investigator, SPENT_TOKEN[cost.spend]) >= ownAmount(state, cost.amount)
      );
    case 'groupClues':
      return cluesHeldForObjective(ctx, state, cost.at) >= groupClueAmount(state, cost.amount);
    case 'handCards':
    case 'deckCards':
      // The game doesn't know the hand or the deck; the players don't take an action they can't
      // pay for.
      return true;
    case 'effects':
      // Whether these can be paid is up to the action's condition.
      return true;
    case 'exhaust':
      return !card.exhausted;
    default:
      return assertNever(cost);
  }
}

/**
 * Where investigators must be to pay `cardId`'s group clue cost (`ActionCost`'s `at`, the act's
 * advance included) or its round-end objective: the only copy of the location named, the filter of
 * an objective that names several, or none when anyone may pay.
 */
export function groupCostPlace(
  ctx: EngineContext,
  state: GameState,
  cardId: InstanceId,
): ClueSpendPlace | undefined {
  const stats = cardStats(ctx.cards, requireCard(state.cards, cardId).code);
  if (stats.advance?.kind === 'spendCluesAtRoundEnd') {
    const { location, locationWith } = stats.advance;
    return locationWith ?? (location && objectiveLocationId(state, location));
  }
  const { actions } = withAdvance(stats);
  const at = actions?.find(({ cost }) => cost?.spend === 'groupClues' && cost.at)?.cost;
  return at?.spend === 'groupClues' && at.at !== undefined
    ? objectiveLocationId(state, at.at)
    : undefined;
}

/**
 * The location whose investigators pay a group cost that names `location`: its copy in play
 * (`objectiveLocationId`), which `canPay` has already found holding the clues.
 */
function payersLocation(state: GameState, location: CardCode | readonly CardCode[]): InstanceId {
  const id = objectiveLocationId(state, location);
  if (id === undefined) {
    const cardCode = typeof location === 'string' ? location : location[0];
    if (cardCode === undefined) throw new CommandRejected({ code: 'noGroupCost' });
    throw new CommandRejected({ code: 'unknownCardCode', cardCode });
  }
  return id;
}

/**
 * The resources or clues a taker's own cost asks for the starting player count
 * ("1 [per_investigator]").
 */
function ownAmount(state: GameState, amount: TokenAmount): number {
  return resolveAmount(amount, state.meta.playerCount);
}

/** The clues a group cost asks for the starting player count ("2 [per investigator]"). */
function groupClueAmount(state: GameState, amount: ScaledValue): number {
  return resolveValue(amount, state.meta.playerCount);
}

/**
 * The events that pay `cost` for `investigator`'s action: their own resources or clues, a group
 * payment by `spend` (default: `defaultCluePayments`), the card exhausted, or a discard from their hand or deck left to the
 * players, naming `cardId`, the card whose action it is. `spend` is for group costs only.
 */
function costPayment(
  ctx: EngineContext,
  state: GameState,
  cardId: InstanceId,
  investigator: Investigator,
  cost: ActionCost | undefined,
  spend: readonly ClueSpend[] | undefined,
): (TokensChanged | CommandDeferred | ExhaustChanged)[] {
  if (spend !== undefined && cost?.spend !== 'groupClues')
    throw new CommandRejected({ code: 'noGroupCost' });
  if (cost === undefined) return [];
  switch (cost.spend) {
    case 'resources':
    case 'clues':
      return [
        {
          type: 'TokensChanged',
          investigatorId: investigator.id,
          token: SPENT_TOKEN[cost.spend],
          delta: -ownAmount(state, cost.amount),
        },
      ];
    case 'groupClues':
      return cluePaymentsAt(
        ctx,
        state,
        spend,
        groupClueAmount(state, cost.amount),
        cost.at === undefined ? undefined : payersLocation(state, cost.at),
        investigator.id,
      );
    case 'handCards':
    case 'deckCards':
      return [
        {
          type: 'CommandDeferred',
          command: {
            type: cost.spend === 'handCards' ? 'DiscardFromHand' : 'DiscardFromDeck',
            investigatorId: investigator.id,
            amount: cost.amount,
            source: { cardId, window: 'action' },
          },
        },
      ];
    case 'exhaust':
      return [exhaustChange(cardId, true)];
    case 'effects':
      // Paid as steps of their own, since they can ask something (`cardActionCostSteps`).
      return [];
    default:
      return assertNever(cost);
  }
}

/**
 * The act's own way to advance (Rules Reference, "Clues" and "Act Deck"): during any investigator's
 * turn, as a [free] ability, the investigators spend `clues` as a group and advance the act. No act
 * prints it, so the act builders add it for an act with a clue threshold; an act whose objective
 * replaces the requirement leaves it out, and one whose objective lets only the investigators at
 * `location` spend them (Mysterious Gateway) names it; `onlyIf` is what else the objective asks of
 * the table before the act may advance (The Cave of Darkness: no clues left on the Black Cave).
 */
function advanceBySpendingClues(
  clues: ScaledValue,
  location: CardCode | readonly CardCode[] | undefined,
  onlyIf: AbilityCondition | undefined,
): CardAction {
  const turn: AbilityCondition = { kind: 'turn' };
  return {
    free: true,
    condition: onlyIf === undefined ? turn : { kind: 'allOf', conditions: [turn, onlyIf] },
    cost: {
      spend: 'groupClues',
      amount: clues,
      ...(location === undefined ? {} : { at: location }),
    },
    effects: [advanceAct()],
  };
}

/**
 * "When the investigators have collected the requisite number of clues, they must immediately
 * spend them and advance": as soon as a clue placed on an investigator brings the clues those who
 * may spend them hold between them to `clues`, they spend them as a group and the act advances.
 * The players split a group spend as they choose ("Any or all investigators may contribute any
 * number of clues", RR "Act Deck"), so the app spends on its own only while there is nothing to
 * choose (they hold exactly `clues`, or one of them holds them all); when one gain takes them past
 * it with clues on several investigators, the lead is asked at once who pays how many
 * (`splitsClues`). Clues placed on several investigators at once open the window once each, so
 * this is read again as each resolves (an option offered only while it holds,
 * `ChoiceOption.when`): the first spends and advances, and the next finds the act gone.
 */
function advanceAsSoonAsHeld(act: CardCode, clues: ScaledValue): Ability {
  const held: AbilityCondition = {
    kind: 'allOf',
    conditions: [
      { kind: 'currentCard', deck: 'act', codes: [act] },
      { kind: 'valueOf', value: { kind: 'groupClues' }, min: clues },
    ],
  };
  const withoutSplit: AbilityCondition = {
    kind: 'anyOf',
    conditions: [
      { kind: 'valueOf', value: { kind: 'groupClues' }, max: clues },
      {
        kind: 'countOf',
        of: eachInvestigator({ holding: { token: 'clue', min: 1 }, maySpendClues: true }),
        max: 1,
      },
    ],
  };
  const spendAndAdvance = [{ type: 'SpendCluesAsGroup', amount: clues } as const, advanceAct()];
  return {
    window: { on: 'tokensPlaced', token: 'clue', of: 'currentActOrAgenda' },
    condition: held,
    effects: [
      leadDecides(decisionId('advanceAtOnce'), 'decision.advanceAtOnce', [
        {
          id: 'advance',
          label: 'decision.advanceAtOnce',
          when: { kind: 'allOf', conditions: [held, withoutSplit] },
          effects: spendAndAdvance,
        },
        {
          id: 'split',
          label: 'decision.advanceAtOnce',
          when: { kind: 'allOf', conditions: [held, { kind: 'not', condition: withoutSplit }] },
          splitsClues: true,
          effects: spendAndAdvance,
        },
      ]),
    ],
  };
}

/**
 * `stats` with the ability or action its `advance` asks for added after its own, so the printed
 * actions keep their indices (`UseCardAction.action`): the spend-clues action, the round-end
 * question (`advanceBySpendingCluesAtRoundEnd`) or the objective on its own clues
 * (`whenTokensOnSelf`). The act builders call it once per card.
 */
export function withAdvance(stats: CardStats): CardStats {
  const { advance } = stats;
  if (advance === undefined) return stats;
  switch (advance.kind) {
    case 'spendClues':
      return {
        ...stats,
        actions: [
          ...(stats.actions ?? []),
          advanceBySpendingClues(advance.clues, advance.location, advance.onlyIf),
        ],
        ...(advance.atOnce && {
          abilities: [...(stats.abilities ?? []), advanceAsSoonAsHeld(stats.code, advance.clues)],
        }),
      };
    case 'spendCluesAtRoundEnd': {
      const { decision, clues, location, locationWith, on = 'roundEnds' } = advance;
      // One question per card the location is printed as; the ones out of play hold no clues.
      const asked = objectiveLocations(location).map((at) =>
        advanceBySpendingCluesAtRoundEnd(decision, clues, on, at ?? locationWith),
      );
      return { ...stats, abilities: [...(stats.abilities ?? []), ...asked] };
    }
    case 'cluesOnSelf': {
      const objective = whenTokensOnSelf('clue', advance.clues, advanceAct());
      return { ...stats, abilities: [...(stats.abilities ?? []), objective] };
    }
    default:
      return assertNever(advance);
  }
}

/**
 * The index (`UseCardAction.action`) of `act`'s spend-clues action, the last of its actions
 * (`withAdvance`); -1 when it advances otherwise.
 */
export function advanceActionOf(ctx: EngineContext, act: CardInstance): number {
  const stats = cardStats(ctx.cards, act.code);
  return stats.advance?.kind === 'spendClues' ? (stats.actions ?? []).length - 1 : -1;
}

/**
 * "[action] Resign." (the Parlor, the Main Path, The Midnight Masks' agendas): the investigator
 * who takes it resigns.
 */
export function resignAction(): CardAction {
  return {
    designator: 'resign',
    effects: [{ type: 'Resign', investigatorId: { ref: 'windowInvestigator' } }],
  };
}

/**
 * "[action]: Explore. Draw the top card of the exploration deck. If it is a connecting location,
 * put it into play and move to it." (The Forgotten Age's agendas): the taker explores `deck`
 * (`Explore`), seeking a connecting location unless `seeking` says otherwise (The Boundary
 * Beyond's locations: `'matchingSymbol'`, placed on top of the taker's location). Explore is no
 * designator the rules exempt, so it provokes attacks of opportunity like any other action. A
 * location's own cost or count of actions joins the returned action (`{ ...exploreAction(),
 * actions: 2 }`).
 */
export function exploreAction(
  deck: ScenarioDeck = explorationDeck,
  seeking?: ExploreTarget,
): CardAction {
  return { effects: [explores(deck, seeking)] };
}

/**
 * "[action] Spend X clues: Draw the top X cards of the Cosmos. Choose one to put into play using
 * its "Cosmos –" instructions, and move to it." (Before the Black Throne's acts): the taker says
 * how many clues they spend and draws from `deck` (`DrawFromCosmos`). The clues are
 * paid by the effect and not as the action's `cost`, as X is the taker's to choose, so for now they
 * are spent after the attacks of opportunity instead of before them; an investigator without a clue
 * is refused the action.
 */
export function drawFromCosmosAction(deck: ScenarioDeck = cosmosDeck): CardAction {
  return {
    effects: [{ type: 'DrawFromCosmos', investigatorId: { ref: 'windowInvestigator' }, deck }],
  };
}

/**
 * The effect "Explore." inside another ability, by whoever's window it resolves in ("Test
 * [willpower] (3). If you succeed, draw the top card of the exploration deck", Chapultepec Park).
 */
export function explores(
  deck: ScenarioDeck = explorationDeck,
  seeking?: ExploreTarget,
): AbilityEffect {
  return {
    type: 'Explore',
    investigatorId: { ref: 'windowInvestigator' },
    deck,
    ...(seeking === undefined ? {} : { seeking }),
  };
}

/**
 * "Continue exploring as if you had not drawn [it]" (Perils of Yoth): the same exploration goes on
 * (`Explore.begun`), so neither the abilities "when you explore" nor a cost of the
 * location come again. The locations passed over so far are already back in the shuffled deck, which
 * changes nothing: none of them connects, so each is passed over again. A location found before
 * the treachery counts as one of the 2 an explorer seeks (`CardStats.findsTwoWhile`), and an explorer
 * the treachery defeated finds nothing more. The location's abilities "after you explore while at"
 * it would resolve once for each part; no scenario has such a location and such a treachery.
 */
export function keepsExploring(deck: ScenarioDeck = explorationDeck): AbilityEffect {
  return {
    type: 'Explore',
    investigatorId: { ref: 'windowInvestigator' },
    deck,
    begun: true,
  };
}

/**
 * "[action] <cost>: Parley. <effects>": an action with the Parley designator, so it provokes no
 * attack of opportunity; the cost, limit and effects are the card's own, built from the usual
 * blocks (The Midnight Masks' cultists: `{ cost: { spend: 'clues', amount: 2 }, effects:
 * [move(self(), victoryDisplay)] }`).
 */
export function parleyAction(action: Omit<CardAction, 'designator'>): CardAction {
  return { ...action, designator: 'parley' };
}

/**
 * Whether taking `action` provokes attacks of opportunity: not a [free] one, nor one whose
 * designator the rules exempt (Rules Reference, "Attack of Opportunity"), which Draw is not.
 */
export function cardActionProvokes({
  free,
  designator,
}: Pick<CardAction, 'free' | 'designator'>): boolean {
  return free !== true && (designator === undefined || designator === 'draw');
}

/**
 * Whether `investigator` may take `action`, an action ability of `card` (Rules Reference, "Abilities"):
 * a revealed location's at that location or, marked `fromAnyLocation`, at any, an enemy's at its location (engaged with them or not, unless it is an Evade),
 * a card's in a threat area at its owner's location, a card's attached to a location at that
 * location (Locked Door) or, marked `alsoFromConnecting`, at one connecting to it, and the current
 * agenda's and act's anyone, like the action of a card attached to one (Conspiracy of Blood).
 * An unrevealed location has only its unrevealed side's text, so it offers none. A card an
 * investigator controls (`playArea`) offers its controller the actions marked `whileControlled`,
 * which it offers nowhere else.
 */
function offersActionsTo(
  ctx: EngineContext,
  state: GameState,
  card: CardInstance,
  {
    designator,
    whileControlled,
    alsoFromConnecting,
    fromAnyLocation,
  }: Pick<CardAction, 'designator' | 'whileControlled' | 'alsoFromConnecting' | 'fromAnyLocation'>,
  investigator: Investigator,
): boolean {
  const { zone } = card;
  const here = investigator.locationId;
  if (
    designator === 'evade' &&
    (!isEvadableBy(ctx, state, card, investigator) ||
      isEnemyRestricted(ctx, state, card, 'beEvaded'))
  )
    return false;
  if (isBlank(ctx, state, card) || (whileControlled ?? false) !== (zone.kind === 'playArea'))
    return false;
  switch (zone.kind) {
    case 'location':
      return (
        isLocationInPlay(state, card.id) &&
        hasActiveAbilities(ctx, state, card) &&
        (here === card.id || (fromAnyLocation === true && here !== undefined))
      );
    case 'atLocation':
      return here === zone.locationId;
    case 'engaged':
      return here === locationOf(state, card);
    case 'threatArea': {
      const ownerId = zone.investigatorId;
      return here === findInvestigator(state, ownerId)?.locationId;
    }
    case 'attachedTo':
      return (
        here === zone.hostId ||
        isCurrentCard(state, zone.hostId) ||
        (alsoFromConnecting === true &&
          here !== undefined &&
          neighbours(ctx, state, zone.hostId).includes(here))
      );
    case 'playArea':
      return zone.investigatorId === investigator.id;
    default:
      return isCurrentCard(state, card.id);
  }
}

/** Whether `cardId` is a current agenda or act. */
function isCurrentCard(state: GameState, cardId: InstanceId): boolean {
  return (['agenda', 'act'] as const).some((deck) => currentCardIds(state, deck).includes(cardId));
}

/**
 * One action ability a card offers an investigator (`cardActionsOfferedTo`): the card, the index
 * of the action in its `CardStats.actions` (what `UseCardAction.action` takes) and its designator.
 */
export interface OfferedCardAction {
  readonly cardId: InstanceId;
  readonly action: number;
  readonly designator?: CardAction['designator'];
  /** The action costs no action (`CardAction.free`). */
  readonly free?: true;
  /** The actions it costs when more than one (`CardAction.actions`). */
  readonly actions?: number;
  /**
   * The clues its cost asks of the investigators as a group (`spend: 'groupClues'`, resolved for
   * the player count), which they split as they like (`UseCardAction.spend`); absent for any other
   * cost.
   */
  readonly groupClues?: number;
  /**
   * The clues its cost asks of the investigator who takes it (`spend: 'clues'`, "Spend 1 clue:"),
   * so a clue dropped on the card can take it (Disrupting the Ritual); absent for any other cost.
   */
  readonly clues?: number;
  /**
   * Which of the card's printed actions of the same kind (the same designator, or plain) this is,
   * counting from 1, when the card prints more than one, so each has a name of its own ("Action 2
   * · Parlor"). Counted over the printed actions, not the offered ones, so a name stays put when
   * a used-up action drops out. Absent when the card prints only one of its kind.
   */
  readonly number?: number;
  /** The text key of the action's own name (`CardAction.label`); it then has no `number`. */
  readonly label?: string;
  /**
   * The scenario deck the action explores ("[action]: Explore.", `exploreAction`), so the deck's
   * own Explore button can take it as the action it is; absent for an action that explores nothing.
   */
  readonly explores?: ScenarioDeck;
}

/** The deck `effects` explore at their top level (`Explore`), if any. */
function exploredDeckOf(effects: readonly AbilityEffect[]): ScenarioDeck | undefined {
  return effects.find((effect) => effect.type === 'Explore')?.deck;
}

/**
 * Every card action the cards in play offer `investigator` (`offersActionsTo`), their limits
 * still allow (`withinLimit`), no card forbids (`isDesignatorRestricted`), the investigator can pay for (`canPay`) and meets the condition of
 * (`actionConditionHolds`), in the order of the
 * cards in the state, then of the actions on each card. It does not check whose turn it is:
 * `UseCardAction` does.
 */
export function cardActionsOfferedTo(
  ctx: EngineContext,
  state: GameState,
  investigator: Investigator,
): OfferedCardAction[] {
  return Object.values(state.cards).flatMap((card) => {
    const actions = cardStats(ctx.cards, card.code).actions ?? [];
    if (actions.length === 0) return [];
    const advance = advanceActionOf(ctx, card);
    return actions.flatMap((printed, action) => {
      const { designator, free, label, limit, cost, condition, effects } = printed;
      const explores = exploredDeckOf(effects);
      const actionCost = cardActionCost(ctx, state, investigator.id, printed);
      return offersActionsTo(ctx, state, card, printed, investigator) &&
        !isDesignatorRestricted(ctx, state, investigator.id, designator, card) &&
        !isTriggerRestricted(ctx, state, investigator.id, free, card) &&
        !(explores !== undefined && cannotExploreHere(ctx, state, investigator)) &&
        actionWithinLimit(state, card, action, limit, investigator.id) &&
        canPay(ctx, state, card, investigator, cost) &&
        actionConditionHolds(ctx, state, investigator, card.id, condition)
        ? [
            {
              cardId: card.id,
              action,
              ...(designator === undefined ? {} : { designator }),
              ...(free === undefined ? {} : { free }),
              ...(free || actionCost === 1 ? {} : { actions: actionCost }),
              ...(cost?.spend === 'groupClues'
                ? { groupClues: groupClueAmount(state, cost.amount) }
                : {}),
              ...(cost?.spend === 'clues' ? { clues: ownAmount(state, cost.amount) } : {}),
              ...(label === undefined ? {} : { label }),
              ...numberOfKind(actions, action, advance),
              ...(explores === undefined ? {} : { explores }),
            },
          ]
        : [];
    });
  });
}

/**
 * Whether a card at `investigator`'s location forbids exploring there (Overgrowth), or one binding
 * them forbids them to explore anywhere (Lost in the Wilds): an Explore action is then not offered, as `Explore` would be refused (`handleExplore`).
 */
function cannotExploreHere(ctx: EngineContext, state: GameState, investigator: Investigator) {
  const here =
    investigator.locationId === undefined ? undefined : state.cards[investigator.locationId];
  return (
    (here !== undefined && isRestricted(ctx, state, here, 'explore', investigator.id)) ||
    isRestrictedFor(ctx, state, investigator.id, 'explore', 'self')
  );
}

/**
 * One action ability as its card prints it (`LocationView.printedActions`): its designator, whether
 * it is free, the name of its own if it has one, and its `number` among the card's actions of the same kind (`OfferedCardAction`).
 */
export type PrintedActionView = Pick<
  OfferedCardAction,
  'designator' | 'free' | 'actions' | 'label' | 'number' | 'explores'
>;

/**
 * How a card prints its `actions`, whoever may take them (`LocationView.printedActions`): each
 * one's designator, whether it is free, the actions it costs, its own name if it has one, its number among the actions of its kind, as
 * `cardActionsOfferedTo` numbers them, and the deck it explores.
 */
export function printedActions(actions: readonly CardAction[]): PrintedActionView[] {
  return actions.map(({ designator, free, actions: actionCost, label, effects }, action) => {
    const explores = exploredDeckOf(effects);
    return {
      ...(designator === undefined ? {} : { designator }),
      ...(free === undefined ? {} : { free }),
      ...(actionCost === undefined ? {} : { actions: actionCost }),
      ...(label === undefined ? {} : { label }),
      ...numberOfKind(actions, action),
      ...(explores === undefined ? {} : { explores }),
    };
  });
}

/**
 * `OfferedCardAction.number` of the printed action at index `action` among `actions`: its place
 * among the actions with its designator, when there is more than one of them. An act's
 * spend-clues advance, at index `advance`, doesn't count: the board shows it apart
 * (`BoardView.act`). Nor does an action with a name of its own (`CardAction.label`).
 */
function numberOfKind(
  actions: readonly CardAction[],
  action: number,
  advance = -1,
): { number?: number } {
  const { designator, label } = actions[action] ?? {};
  if (label !== undefined) return {};
  const sameKind = actions.flatMap((printed, index) =>
    printed.designator === designator && printed.label === undefined && index !== advance
      ? [index]
      : [],
  );
  return sameKind.length > 1 ? { number: sameKind.indexOf(action) + 1 } : {};
}

/** Whether the limit of action number `action` of `card` lets `investigatorId` take it now. */
function actionWithinLimit(
  state: GameState,
  card: CardInstance,
  action: number,
  limit: UsageLimit | undefined,
  investigatorId: InvestigatorId,
): boolean {
  const uses = (card.actionUses ?? []).filter((use) => use.action === action);
  return withinLimit(state, uses, limit, investigatorId);
}

/** The action `cmd` takes; rejects an index the card doesn't print (`unknownCardAction`). */
export function cardActionOf(ctx: EngineContext, state: GameState, cmd: UseCardAction): CardAction {
  const card = requireCard(state.cards, cmd.cardId);
  const action = cardStats(ctx.cards, card.code).actions?.[cmd.action];
  if (!action)
    throw new CommandRejected({ code: 'unknownCardAction', cardId: card.id, action: cmd.action });
  return action;
}

/**
 * `UseCardAction`: checks that the investigator may take the action now, in their own turn
 * unless it is free,
 * where the card offers it (`offersActionsTo`, else `cardActionUnavailable`), that no card forbids
 * it (a Parley while Narôgath forbids one, else `restrictedFor`) and as its limit
 * allows (`withinLimit`, else `cardActionLimitReached`), that they meet its condition
 * (`actionConditionHolds`, else `cardActionConditionUnmet`) and that they can pay its cost (`canPay`,
 * else `cardActionCostUnpaid`); records the use (`CardActionUsed`) and pays the cost
 * (`costPayment`).
 * Its effects follow as ability steps (`cardActionSteps`).
 */
export function handleUseCardAction(
  ctx: EngineContext,
  state: GameState,
  cmd: UseCardAction,
): (CardActionUsed | TokensChanged | CommandDeferred | ExhaustChanged)[] {
  const investigator = activeInvestigator(state, cmd.investigatorId);
  const action = cardActionOf(ctx, state, cmd);
  const { designator, free, limit, cost, condition } = action;
  if (!free) requireTurnOf(state, investigator.id);
  const card = requireCard(state.cards, cmd.cardId);
  if (!offersActionsTo(ctx, state, card, action, investigator))
    throw new CommandRejected({
      code: 'cardActionUnavailable',
      cardId: cmd.cardId,
      investigatorId: investigator.id,
    });
  if (designator === 'parley' || designator === 'draw')
    requireNotRestrictedFor(ctx, state, investigator.id, designator, 'actions', card);
  if (free !== true)
    requireNotRestrictedFor(ctx, state, investigator.id, 'trigger', 'actions', card);
  if (!actionWithinLimit(state, card, cmd.action, limit, investigator.id))
    throw new CommandRejected({
      code: 'cardActionLimitReached',
      cardId: cmd.cardId,
      action: cmd.action,
      investigatorId: investigator.id,
    });
  if (!actionConditionHolds(ctx, state, investigator, cmd.cardId, condition))
    throw new CommandRejected({
      code: 'cardActionConditionUnmet',
      cardId: cmd.cardId,
      action: cmd.action,
      investigatorId: investigator.id,
    });
  if (!canPay(ctx, state, card, investigator, cost))
    throw new CommandRejected({
      code: 'cardActionCostUnpaid',
      cardId: cmd.cardId,
      action: cmd.action,
      investigatorId: investigator.id,
    });
  const used: CardActionUsed = {
    type: 'CardActionUsed',
    cardId: card.id,
    action: cmd.action,
    investigatorId: investigator.id,
  };
  return [used, ...costPayment(ctx, state, card.id, investigator, cost, cmd.spend)];
}

/** The effects of the action `cmd` takes, as steps in its `action` window. */
export function cardActionSteps(
  ctx: EngineContext,
  state: GameState,
  cmd: UseCardAction,
): AbilityStep[] {
  return stepsOf(cardActionOf(ctx, state, cmd).effects, cmd);
}

/** The effects that pay the cost of the action `cmd` takes (`ActionCost`'s `effects`), as steps in its window; none for any other cost. */
export function cardActionCostSteps(
  ctx: EngineContext,
  state: GameState,
  cmd: UseCardAction,
): AbilityStep[] {
  const { cost } = cardActionOf(ctx, state, cmd);
  return cost?.spend === 'effects' ? stepsOf(cost.effects, cmd) : [];
}

/** `effects` as ability steps in the window of the action `cmd` takes. */
function stepsOf(effects: readonly AbilityEffect[], cmd: UseCardAction): AbilityStep[] {
  const opened = actionWindow(cmd.cardId, cmd.investigatorId);
  return effects.map((effect) => ({
    kind: 'ability',
    effect,
    opened,
    origin: effectOrigin(effect),
  }));
}
