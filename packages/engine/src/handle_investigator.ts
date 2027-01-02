import { withoutKey } from '@arkham/util';
import { requireLocationInPlay } from './board';
import { cardStats, resolveValue, type EngineContext, type MoveCostTest } from './cards';
import type {
  AdjustInvestigator,
  DrawCards,
  GainResources,
  SpendResources,
  PlayCard,
  PlayerCardCommand,
  RestrictInvestigator,
  DefeatInvestigator,
  DiscoverClues,
  MoveInvestigator,
  SetLeadInvestigator,
  SpendCluesAsGroup,
  SwapPlaces,
  TakeDamageAndHorror,
  TakeDividedWounds,
} from './commands';
import { investigatorLeavesEvents, woundEvents } from './elimination';
import { assetWoundEvents, woundsAreDirect } from './assets';
import { engageEvents } from './engagement';
import type {
  CluesDiscovered,
  Event,
  InvestigatorRestricted,
  LeadInvestigatorChanged,
  TokensChanged,
} from './events';
import {
  activeInvestigator,
  cluePaymentsAt,
  defeatCause,
  discoverCluesEvents,
  investigatorTokensChanged,
  paidTokens,
  requireInvestigator,
} from './investigators';
import { withModifiedLimits } from './modifiers';
import { investigatorMoveEvents } from './investigator_moves';
import { enemyOf, isEnemyOnTable, locationOf } from './enemies';
import { moveCardEvent } from './placement';
import { hasActiveAbilities } from './doom';
import { handleTestSkill } from './skill_tests';
import { cardsInZone, requireCard } from './lookup';
import { attachedTo, encounterDiscard } from './zone';
import { replay } from './reducer';
import { CommandRejected, requirePositiveAmount, requireTokenDelta } from './rejection';
import {
  cluesLeftToDiscover,
  discoverableClues,
  isClosedToEnemy,
  isKeptInPlace,
  requireNotRestricted,
  requireNotRestrictedFor,
} from './restrictions';
import type { CardInstance, Decision, GameState } from './state';
import { decisionId, type InstanceId, type InvestigatorId, optionId } from './ids';
import { requestDecision } from './decisions';
import { withTokenDelta } from './tokens';

/**
 * `MoveInvestigator`: moves to a connected location (or any location in play
 * with `ignoreConnections`). The reveal goes through `revealEvents`, so
 * clues are placed exactly as for an explicit `RevealLocation`. Ready,
 * unengaged enemies at the destination then engage (`arrivalEngagements`),
 * whether the move is an action or a card effect, unless the effect avoids
 * engagement (`avoidEngagement`). Rejected into a location a card forbids moving into
 * (`isRestricted`, the Parlor's barrier), whatever the move, and for an investigator a card forbids
 * to move (`isRestrictedFor` `self`, Lost in the Wilds) or to leave where they are (`isRestricted`
 * `leave`, No Turning Back), where a card's effect (`source`) instead leaves them in place with no
 * events, and along a path with a barrier on it unless `ignoreBarriers` (In Too
 * Deep, `Board.barriers`). An unrevealed destination's cost to
 * enter (`enterCostPayment`, Underground Cistern's clues as a group) is paid first, by any move.
 * A location with a test to move out of it (`CardStats.leaveTest`, Twisting Paths) asks it
 * first, after the action's cost and any attack of opportunity: a pass resumes the move
 * (`leaveTested`), a fail cancels it, though the action stays spent.
 */
export function handleMoveInvestigator(
  ctx: EngineContext,
  state: GameState,
  cmd: MoveInvestigator,
): Event[] {
  const from = activeInvestigator(state, cmd.investigatorId).locationId;
  // Only here, not in `investigatorMoveEvents`: being placed on the map is no move, a swap is
  // none for card effects (RR "Switch and Swap"), and an effect that removes the location moves
  // its investigators anyway, as "cannot move" never leaves one at no location (FAQ 1.21).
  // A card's effect that would move an investigator a card keeps where they are (Entombed, No
  // Turning Back) leaves them there and resolves the rest, as "cannot" outranks the instruction
  // (RR "Cannot"; Tomb of the Ancients' climb still connects the two locations). The players' own
  // move stays refused, so the move buttons stay off.
  if (from !== undefined && cmd.source !== undefined) {
    const investigator = activeInvestigator(state, cmd.investigatorId);
    if (isKeptInPlace(ctx, state, investigator)) return [];
  }
  if (from !== undefined) {
    requireNotRestrictedFor(ctx, state, cmd.investigatorId, 'move', 'self');
    requireNotRestricted(ctx, state, requireCard(state.cards, from), 'leave', cmd.investigatorId);
  }
  // A move a revelation or forced ability makes is a mandatory instruction, which pays no
  // additional cost (RR "Additional Costs"); one an activated ability makes is the mover's choice.
  const mandatory = cmd.source !== undefined && cmd.source.window !== 'action';
  const costTest =
    from === undefined || mandatory ? undefined : moveCostTestCard(ctx, state, from, cmd);
  if (costTest !== undefined) {
    // Checked now, so a move the rules refuse is refused before the test rather than after it.
    investigatorMoveEvents(ctx, state, cmd);
    return handleMoveCostTest(ctx, state, cmd, costTest);
  }
  const location =
    from === undefined || cmd.leaveTested ? undefined : requireCard(state.cards, from);
  const leaveTest =
    location === undefined || !hasActiveAbilities(ctx, state, location)
      ? undefined
      : cardStats(ctx.cards, location.code).leaveTest;
  if (from === undefined || leaveTest === undefined) return investigatorMoveEvents(ctx, state, cmd);
  // Checked now, so a move the rules refuse is refused before the test rather than after it.
  investigatorMoveEvents(ctx, state, cmd);
  return handleTestSkill(ctx, state, {
    type: 'TestSkill',
    investigatorId: cmd.investigatorId,
    cardId: from,
    test: { ...leaveTest },
    onPass: [{ ...withoutKey(cmd, 'asAction'), leaveTested: true }],
    onFail: [],
  });
}

/**
 * The first card attached to the location the investigator moves out of (`from`) or into whose
 * test is a cost of the move (`CardStats.moveCostTest`, Arcane Barrier), among those whose test
 * this move hasn't taken yet (`MoveInvestigator.costsTested`).
 */
function moveCostTestCard(
  ctx: EngineContext,
  state: GameState,
  from: InstanceId,
  cmd: MoveInvestigator,
): { card: CardInstance; costTest: MoveCostTest } | undefined {
  return [from, cmd.to]
    .flatMap((location) => cardsInZone(state, attachedTo(location)))
    .map((id) => requireCard(state.cards, id))
    .filter((card) => !(cmd.costsTested ?? []).includes(card.id))
    .filter((card) => hasActiveAbilities(ctx, state, card))
    .flatMap((card) => {
      const costTest = cardStats(ctx.cards, card.code).moveCostTest;
      return costTest === undefined ? [] : [{ card, costTest }];
    })[0];
}

/**
 * The test `card` asks as a cost of the move (`CardStats.moveCostTest`), taken before the move
 * like Twisting Paths' (`leaveTest`), so the action stays spent whatever it gives: a pass discards
 * the card and resumes the move, a fail asks the mover how to go on (`moveCostDecision`).
 */
function handleMoveCostTest(
  ctx: EngineContext,
  state: GameState,
  cmd: MoveInvestigator,
  { card, costTest }: { card: CardInstance; costTest: MoveCostTest },
): Event[] {
  const { orDiscardTopOfDeck, ...test } = costTest;
  const resumed: MoveInvestigator = {
    ...withoutKey(cmd, 'asAction'),
    costsTested: [...(cmd.costsTested ?? []), card.id],
  };
  return handleTestSkill(ctx, state, {
    type: 'TestSkill',
    investigatorId: cmd.investigatorId,
    cardId: card.id,
    test,
    onPass: [{ type: 'MoveCard', cardId: card.id, to: encounterDiscard, index: 0 }, resumed],
    onFail: [
      {
        type: 'RequestDecision',
        decision: moveCostDecision(card.id, resumed, orDiscardTopOfDeck),
      },
    ],
  });
}

/** The answer to a `moveCostDecision` that gives up the move. */
const CANCEL_MOVE_OPTION = optionId('cancelMove');

/**
 * "Otherwise, you must either cancel the effects of the move or discard the top 5 cards of your
 * deck" (Arcane Barrier): the mover cancels the move, or discards `amount` cards from the top of
 * their deck, which the players do (`DiscardFromDeck`, deferred), and the move goes on.
 */
function moveCostDecision(cardId: InstanceId, move: MoveInvestigator, amount: number): Decision {
  return {
    id: decisionId(`moveCost:${cardId}:${move.investigatorId}`),
    kind: 'chooseOption',
    subject: cardId,
    prompt: 'decision.moveCostFailed',
    decider: { kind: 'investigator', investigatorId: move.investigatorId },
    options: [
      { id: CANCEL_MOVE_OPTION, label: 'decision.cancelMove', commands: [] },
      {
        id: optionId('discardToMove'),
        label: 'decision.discardToMove',
        commands: [{ type: 'DiscardFromDeck', investigatorId: move.investigatorId, amount }, move],
      },
    ],
  };
}

/**
 * `SwapPlaces`: the enemy is placed at the investigator's location first, unengaged and without
 * engaging yet, so the investigator's move (`investigatorMoveEvents`, ignoring connections) neither
 * takes it along nor finds it at the destination; then it engages whoever is still at its new
 * location (`engageEvents`). The investigator's half is a card effect's move: it pays an enter cost,
 * reveals the location and opens "after you enter". Rejected where a card keeps the enemy out of
 * the investigator's location (`isClosedToEnemy`: Barricade, Handcuffs) or the investigator in
 * it (`isRestricted` `leave`).
 */
export function handleSwapPlaces(ctx: EngineContext, state: GameState, cmd: SwapPlaces): Event[] {
  const { enemy } = enemyOf(ctx, state, cmd.enemyId);
  if (!isEnemyOnTable(enemy))
    throw new CommandRejected({ code: 'enemyNotInPlay', cardId: enemy.id });
  const investigator = activeInvestigator(state, cmd.investigatorId);
  const from = investigator.locationId;
  const to = locationOf(state, enemy);
  if (from === undefined || to === undefined || from === to) return [];
  // Both halves are one move: where a card keeps the enemy out (Barricade), the swap can't happen.
  if (isClosedToEnemy(ctx, state, enemy, requireLocationInPlay(state, from)))
    throw new CommandRejected({ code: 'enemyCannotMove', cardId: enemy.id, to: from });
  requireNotRestricted(ctx, state, requireCard(state.cards, from), 'leave', investigator.id);
  const placed = moveCardEvent(enemy, { kind: 'atLocation', locationId: from });
  // A swap isn't a move for card effects (RR "Switch" and "Swap"), so no `leaveTest` asks.
  const moved = investigatorMoveEvents(ctx, replay([placed], state), {
    type: 'MoveInvestigator',
    investigatorId: investigator.id,
    to,
    ignoreConnections: true,
  });
  const swapped = [
    placed,
    ...moved.map((event) =>
      event.type === 'InvestigatorMoved' ? { ...event, swapped: true as const } : event,
    ),
  ];
  return [...swapped, ...engageEvents(ctx, replay(swapped, state), enemy.id)];
}

/**
 * `GainResources`: adds the resources, rejecting an amount that is not a positive integer and an
 * investigator a card forbids to gain any (`isRestrictedFor`, Xochimilco), so no action is lost.
 * The resource action, a free one too, is also rejected for an investigator a card forbids to take
 * it (the new Village Commons' "cannot take … resource actions").
 */
export function handleGainResources(
  ctx: EngineContext,
  state: GameState,
  cmd: GainResources,
): TokensChanged[] {
  const investigator = activeInvestigator(state, cmd.investigatorId);
  requireNotRestrictedFor(ctx, state, investigator.id, 'gain', 'resources');
  if (cmd.asAction !== undefined)
    requireNotRestrictedFor(ctx, state, investigator.id, 'resource', 'actions');
  requirePositiveAmount(cmd.amount);
  return [investigatorTokensChanged(investigator.id, 'resource', cmd.amount)];
}

/** `RestrictInvestigator`: the restriction for an active investigator; nothing for one who left. */
export function handleRestrictInvestigator(
  state: GameState,
  cmd: RestrictInvestigator,
): InvestigatorRestricted[] {
  const { id, status } = requireInvestigator(state, cmd.investigatorId);
  if (status !== 'active') return [];
  const { restriction, until } = cmd;
  return [{ type: 'InvestigatorRestricted', investigatorId: id, restriction, until }];
}

/** `SpendResources`: a positive whole amount the investigator has, taken off their resources. */
export function handleSpendResources(state: GameState, cmd: SpendResources): TokensChanged[] {
  const investigator = activeInvestigator(state, cmd.investigatorId);
  requirePositiveAmount(cmd.amount);
  return [paidTokens(investigator, 'resource', cmd.amount)];
}

/**
 * The handler of the `PlayerCardCommand`s (`DrawCards` and `PlayCard` have their own, which check
 * or pay first): the engine holds no player cards, so it hands the command to the players
 * (`CommandDeferred`), for an active investigator. Support for player cards would handle them here
 * instead. Reading the campaign guide goes the same way, because its text is not in the app.
 */
export function deferToPlayers(
  _ctx: EngineContext,
  state: GameState,
  cmd: PlayerCardCommand,
): Event[] {
  activeInvestigator(state, cmd.investigatorId);
  return [{ type: 'CommandDeferred', command: cmd }];
}

/**
 * `DrawCards`: left to the players like `deferToPlayers`, but the draw action is rejected for an
 * investigator a card forbids to take it (the Guest Hall's "cannot take draw actions"), a free one
 * too; a card effect's draw is no draw action, so it still goes to the players.
 */
export function handleDrawCards(ctx: EngineContext, state: GameState, cmd: DrawCards): Event[] {
  if (cmd.asAction !== undefined)
    requireNotRestrictedFor(ctx, state, cmd.investigatorId, 'draw', 'actions');
  return deferToPlayers(ctx, state, cmd);
}

/**
 * `PlayCard`: the card's resource cost, which is paid before any attacks of opportunity; the card
 * itself is left to the players after them (`QueuedStep`'s `playByHand`). Rejected for an
 * investigator a card forbids to play every card (`isRestrictedFor`, Dissonant Voices' "assets or
 * events", the only cards played), which the engine can refuse without seeing the card, and for a
 * named `cost` that is no whole number or more than they hold.
 */
export function handlePlayCard(ctx: EngineContext, state: GameState, cmd: PlayCard): Event[] {
  requireNotRestrictedFor(ctx, state, cmd.investigatorId, 'play', 'cards');
  activeInvestigator(state, cmd.investigatorId);
  return costEvents(state, cmd);
}

/** The resources `PlayCard` spends on its `cost`: none when unset or 0. */
function costEvents(state: GameState, cmd: PlayCard): TokensChanged[] {
  if (cmd.cost === undefined) return [];
  const investigator = activeInvestigator(state, cmd.investigatorId);
  if (!Number.isInteger(cmd.cost) || cmd.cost < 0)
    throw new CommandRejected({ code: 'invalidTokenDelta', delta: cmd.cost });
  const paid = paidTokens(investigator, 'resource', cmd.cost);
  return cmd.cost === 0 ? [] : [paid];
}

/**
 * `AdjustInvestigator`: changes one counter and defeats the investigator in
 * the same step if that uses up their health or sanity, so no state ever
 * shows an active investigator with nothing left. A defeat comes with the
 * clean-up of `investigatorLeavesEvents`.
 */
export function handleAdjustInvestigator(
  ctx: EngineContext,
  state: GameState,
  cmd: AdjustInvestigator,
): Event[] {
  const investigator = activeInvestigator(state, cmd.investigatorId);
  requireTokenDelta(cmd.delta);
  const changed =
    cmd.delta < 0
      ? paidTokens(investigator, cmd.token, -cmd.delta)
      : investigatorTokensChanged(investigator.id, cmd.token, cmd.delta);
  const cause = defeatCause(
    withModifiedLimits(ctx, state, withTokenDelta(investigator, cmd.token, cmd.delta)),
  );
  if (cause === undefined) return [changed];
  return [
    changed,
    ...investigatorLeavesEvents(ctx, state, investigator, {
      type: 'InvestigatorDefeated',
      investigatorId: investigator.id,
      cause,
    }),
  ];
}

/** `TakeDamageAndHorror`: both placed at once, then the defeat they cause together (`woundEvents`). */
export function handleTakeDamageAndHorror(
  ctx: EngineContext,
  state: GameState,
  cmd: TakeDamageAndHorror,
): Event[] {
  const investigator = activeInvestigator(state, cmd.investigatorId);
  const amounts = { damage: cmd.damage, horror: cmd.horror };
  const valid = Object.values(amounts).every((amount) => Number.isInteger(amount) && amount >= 0);
  if (!valid) throw new CommandRejected({ code: 'invalidWounds', ...amounts });
  // Once asked, the players may have let their assets take all of it.
  if (amounts.damage + amounts.horror === 0 && cmd.direct === undefined)
    throw new CommandRejected({ code: 'invalidWounds', ...amounts });
  if (cmd.source !== undefined && cmd.direct === undefined && !woundsAreDirect(ctx, state))
    return requestDecision(state, woundsDecision(cmd.source.cardId, investigator.id, amounts));
  return [
    ...assetWoundEvents(ctx, state, investigator.id, cmd.assets ?? []),
    ...woundEvents(ctx, state, investigator, amounts, { assets: cmd.assets ?? [] }),
  ];
}

/** The answer to a `woundsDecision`: the investigator takes the damage and horror. */
export const TAKE_WOUNDS_OPTION = optionId('take');

/**
 * The question a card's damage or horror asks the investigator it hits (`TakeDamageAndHorror`):
 * its one option places the amounts the players leave on them once their assets took their
 * part (`ResolveDecision.amounts`, from the card's amounts down to 0), as direct wounds so they
 * are not asked again. Its id names the card and the investigator: a card's effects resolve one
 * after the other, each waiting for the answer before, so one card never asks them twice at once.
 */
function woundsDecision(
  cardId: InstanceId,
  investigatorId: InvestigatorId,
  amounts: { damage: number; horror: number },
): Decision {
  const asked = (['damage', 'horror'] as const).filter((kind) => amounts[kind] > 0);
  return {
    id: decisionId(`wounds:${cardId}:${investigatorId}`),
    kind: 'confirm',
    subject: cardId,
    prompt: 'decision.wounds',
    decider: { kind: 'investigator', investigatorId },
    options: [
      {
        id: TAKE_WOUNDS_OPTION,
        label: 'decision.takeWounds',
        commands: [
          {
            type: 'TakeDamageAndHorror',
            investigatorId,
            damage: amounts.damage > 0 ? { answer: 'damage' } : 0,
            horror: amounts.horror > 0 ? { answer: 'horror' } : 0,
            direct: true,
          },
        ],
        amounts: Object.fromEntries(
          asked.map((kind) => [kind, { default: amounts[kind], min: 0, max: amounts[kind] }]),
        ),
        assignsWounds: true,
      },
    ],
  };
}

/**
 * `TakeDividedWounds`: asks the investigator how to divide its total (`dividedWoundsDecision`);
 * nothing for a total of 0.
 */
export function handleTakeDividedWounds(state: GameState, cmd: TakeDividedWounds): Event[] {
  const investigator = activeInvestigator(state, cmd.investigatorId);
  if (!Number.isInteger(cmd.total) || cmd.total < 0)
    throw new CommandRejected({ code: 'invalidWoundsTotal', total: cmd.total });
  if (cmd.total === 0) return [];
  return requestDecision(state, dividedWoundsDecision(cmd, investigator.id, cmd.total));
}

/**
 * The one question of `TakeDividedWounds`: the damage and the horror the investigator keeps, each
 * from 0 to `total` and together at most `total` (`amountsAtMost`), placed as direct wounds so
 * they are not asked again. It starts from an even split, horror taking the odd one. Its id names
 * the card asking, or the investigator when no card does.
 */
function dividedWoundsDecision(
  cmd: TakeDividedWounds,
  investigatorId: InvestigatorId,
  total: number,
): Decision {
  const asker = cmd.source?.cardId ?? investigatorId;
  const damage = Math.floor(total / 2);
  return {
    id: decisionId(`dividedWounds:${asker}:${investigatorId}`),
    kind: 'confirm',
    ...(cmd.source === undefined ? {} : { subject: cmd.source.cardId }),
    prompt: 'decision.dividedWounds',
    decider: { kind: 'investigator', investigatorId },
    options: [
      {
        id: TAKE_WOUNDS_OPTION,
        label: 'decision.takeWounds',
        commands: [
          {
            type: 'TakeDamageAndHorror',
            investigatorId,
            damage: { answer: 'damage' },
            horror: { answer: 'horror' },
            direct: true,
          },
        ],
        amounts: {
          damage: { default: damage, min: 0, max: total },
          horror: { default: total - damage, min: 0, max: total },
        },
        amountsAtMost: total,
      },
    ],
  };
}

/** `DefeatInvestigator`: a card effect defeats the investigator, with the clean-up of any defeat. */
export function handleDefeatInvestigator(
  ctx: EngineContext,
  state: GameState,
  cmd: DefeatInvestigator,
): Event[] {
  const investigator = activeInvestigator(state, cmd.investigatorId);
  return investigatorLeavesEvents(ctx, state, investigator, {
    type: 'InvestigatorDefeated',
    investigatorId: investigator.id,
    cause: 'cardEffect',
    ...(cmd.trauma === undefined ? {} : { trauma: cmd.trauma }),
    ...(cmd.killed === undefined ? {} : { killed: cmd.killed }),
  });
}

/** `SetLeadInvestigator`: the lead investigator is an active investigator, and a change needs a different one. */
export function handleSetLeadInvestigator(
  state: GameState,
  cmd: SetLeadInvestigator,
): LeadInvestigatorChanged[] {
  const investigator = activeInvestigator(state, cmd.investigatorId);
  if (state.meta.leadInvestigator === investigator.id)
    throw new CommandRejected({
      code: 'alreadyLeadInvestigator',
      investigatorId: investigator.id,
    });
  return [{ type: 'LeadInvestigatorChanged', investigatorId: investigator.id }];
}

/**
 * `DiscoverClues`: moves `amount` clues from the investigator's own location to them. Rejected for
 * an investigator a card forbids to discover clues (`isRestrictedFor`, The Masked Hunter), at a
 * location where no clue may be discovered (In Pursuit of the Living) and for more clues than a
 * limit each round leaves them there (`cluesLeftToDiscover`, Deep Dark). A card's
 * discovery (`source`) and an investigation's are `cardDiscovery` instead.
 */
export function handleDiscoverClues(
  ctx: EngineContext,
  state: GameState,
  cmd: DiscoverClues,
  strict: boolean,
): (TokensChanged | CluesDiscovered)[] {
  if (!strict || cmd.investigation) return cardDiscovery(ctx, state, cmd);
  const investigator = activeInvestigator(state, cmd.investigatorId);
  const location = requireCard(state.cards, cmd.locationId);
  requireNotRestrictedFor(ctx, state, investigator.id, 'discover', 'clues', location);
  requirePositiveAmount(cmd.amount);
  if (cluesLeftToDiscover(ctx, state, location, investigator.id) < cmd.amount)
    throw new CommandRejected({
      code: 'restricted',
      cannot: 'discoverClues',
      locationId: location.id,
    });
  if (investigator.locationId !== cmd.locationId)
    throw new CommandRejected({
      code: 'investigatorNotAtLocation',
      investigatorId: investigator.id,
      locationId: cmd.locationId,
    });
  const available = location.tokens.clue ?? 0;
  if (available < cmd.amount)
    throw new CommandRejected({
      code: 'notEnoughClues',
      cardId: location.id,
      available,
      requested: cmd.amount,
    });

  return discoverCluesEvents(investigator.id, location.id, cmd.amount);
}

/**
 * "Discover 1 clue at a location", asked by a card or an investigation: at any location, as many clues as it has up to
 * `amount` and as many as a limit each round leaves them there (Deep Dark), and none for an
 * investigator who may not discover clues or at a location where none may be, as an effect does
 * what it can.
 */
function cardDiscovery(
  ctx: EngineContext,
  state: GameState,
  cmd: DiscoverClues,
): (TokensChanged | CluesDiscovered)[] {
  const investigator = activeInvestigator(state, cmd.investigatorId);
  requirePositiveAmount(cmd.amount);
  const location = requireCard(state.cards, cmd.locationId);
  const amount = Math.min(
    cmd.amount,
    discoverableClues(ctx, state, location, investigator.id, cmd.investigation === true),
  );
  return amount === 0 ? [] : discoverCluesEvents(investigator.id, location.id, amount);
}

/**
 * `SpendCluesAsGroup`: the investigators at its location or locations (anywhere without one) pay its clues,
 * each what `spend` lists, or the lead first and then the others in seat order.
 */
export function handleSpendCluesAsGroup(
  ctx: EngineContext,
  state: GameState,
  cmd: SpendCluesAsGroup,
): TokensChanged[] {
  const required = resolveValue(cmd.amount, state.meta.playerCount);
  return cluePaymentsAt(
    ctx,
    state,
    cmd.spend,
    required,
    cmd.locationWith ?? cmd.locationId,
    state.meta.leadInvestigator,
  );
}
