import { neighbours, requireLocationInPlay, revealEvents } from './board';
import { resolveValue, type EngineContext } from './cards';
import type {
  AdjustInvestigator,
  GainResources,
  SpendResources,
  HealInvestigator,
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
} from './commands';
import { investigatorLeavesEvents, woundEvents } from './elimination';
import { arrivalEngagements, engageEvents } from './engagement';
import type {
  CluesDiscovered,
  Event,
  InvestigatorChanged,
  InvestigatorMoved,
  InvestigatorRestricted,
  LeadInvestigatorChanged,
  TokensChanged,
} from './events';
import {
  activeInvestigator,
  requireInvestigator,
  clueSpendersAt,
  defaultCluePayments,
  groupCluePayments,
  defeatCause,
  discoverCluesEvents,
  statValue,
  withStatDelta,
} from './investigators';
import { enterCostPayment } from './enter_costs';
import { enemyOf, isEnemyOnTable, locationOf } from './enemies';
import { moveCardEvent } from './placement';
import { cardsInZone, requireCard } from './lookup';
import { replay } from './reducer';
import { CommandRejected } from './rejection';
import { isClosedToEnemy, isRestricted, isRestrictedFor } from './restrictions';
import type { Decision, GameState } from './state';
import { decisionId, type InstanceId, type InvestigatorId } from './ids';
import { requestDecision } from './decisions';

/**
 * `MoveInvestigator`: moves to a connected location (or any location in play
 * with `ignoreConnections`). The reveal goes through `revealEvents`, so
 * clues are placed exactly as for an explicit `RevealLocation`. Ready,
 * unengaged enemies at the destination then engage (`arrivalEngagements`),
 * whether the move is an action or a card effect, unless the effect avoids
 * engagement (`avoidEngagement`). Rejected into a location a card forbids moving into
 * (`isRestricted`, the Parlor's barrier), whatever the move. An unrevealed destination's cost to
 * enter (`enterCostPayment`, Underground Cistern's clues as a group) is paid first, by any move.
 */
export function handleMoveInvestigator(
  ctx: EngineContext,
  state: GameState,
  cmd: MoveInvestigator,
): Event[] {
  const investigator = activeInvestigator(state, cmd.investigatorId);
  const destination = requireLocationInPlay(state, cmd.to);
  if (investigator.locationId === cmd.to)
    throw new CommandRejected({
      code: 'alreadyAtLocation',
      investigatorId: investigator.id,
      locationId: cmd.to,
    });
  // An investigator without a location is being placed on the map, not moving along it.
  if (
    investigator.locationId !== undefined &&
    !cmd.ignoreConnections &&
    !neighbours(ctx, state, investigator.locationId).includes(cmd.to)
  )
    throw new CommandRejected({ code: 'notConnected', from: investigator.locationId, to: cmd.to });
  if (isRestricted(ctx, state, destination, 'moveInto'))
    throw new CommandRejected({ code: 'restricted', cannot: 'moveInto', locationId: cmd.to });

  const paid = cmd.paidAtTable
    ? []
    : enterCostPayment(ctx, state, investigator, destination, cmd.spend);
  const from = investigator.locationId;
  // Barricade FAQ: an engaged enemy that cannot move into the destination disengages and stays.
  const leftBehind: Event[] =
    from === undefined
      ? []
      : cardsInZone(state, { kind: 'engaged', investigatorId: investigator.id })
          .map((id) => requireCard(state.cards, id))
          .filter((enemy) => isClosedToEnemy(ctx, state, enemy, destination))
          .map((enemy) => ({ type: 'EnemyDisengaged', enemyId: enemy.id, locationId: from }));
  const moved: InvestigatorMoved = {
    type: 'InvestigatorMoved',
    investigatorId: investigator.id,
    ...(from !== undefined && { from }),
    to: cmd.to,
  };
  const reveal = destination.faceUp ? [] : revealEvents(ctx, state, cmd.to);
  const arrived = [...paid, ...leftBehind, moved, ...reveal];
  const afterMove = replay(arrived, state);
  // Left behind ready and unengaged, it engages whoever is still there (RR "Enemy Engagement").
  const staying = leftBehind.flatMap((event) =>
    event.type === 'EnemyDisengaged' ? engageEvents(ctx, afterMove, event.enemyId) : [],
  );
  const settled = [...arrived, ...staying];
  if (cmd.avoidEngagement) return settled;
  return [...settled, ...arrivalEngagements(ctx, replay(settled, state), cmd.to)];
}

/**
 * `SwapPlaces`: the enemy is placed at the investigator's location first, unengaged and without
 * engaging yet, so the investigator's move (`handleMoveInvestigator`, ignoring connections) neither
 * takes it along nor finds it at the destination; then it engages whoever is still at its new
 * location (`engageEvents`). The investigator's half is a card effect's move: it pays an enter cost,
 * reveals the location and opens "after you enter". Rejected where a card keeps the enemy out of
 * the investigator's location (`isClosedToEnemy`: Barricade, Handcuffs).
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
  const placed = moveCardEvent(enemy, { kind: 'atLocation', locationId: from });
  const moved = handleMoveInvestigator(ctx, replay([placed], state), {
    type: 'MoveInvestigator',
    investigatorId: investigator.id,
    to,
    ignoreConnections: true,
  });
  const swapped = [placed, ...moved];
  return [...swapped, ...engageEvents(ctx, replay(swapped, state), enemy.id)];
}

/** `HealInvestigator`: heals what the investigator has of `stat`, up to `amount`. */
export function handleHealInvestigator(
  _ctx: EngineContext,
  state: GameState,
  cmd: HealInvestigator,
): Event[] {
  const investigator = activeInvestigator(state, cmd.investigatorId);
  if (!Number.isInteger(cmd.amount) || cmd.amount <= 0)
    throw new CommandRejected({ code: 'invalidTokenDelta', delta: cmd.amount });
  const healed = Math.min(cmd.amount, statValue(investigator, cmd.stat));
  if (healed === 0) return [];
  return [
    {
      type: 'InvestigatorChanged',
      investigatorId: investigator.id,
      stat: cmd.stat,
      delta: -healed,
    },
  ];
}

/** `GainResources`: adds the resources, rejecting an amount that is not a positive integer. */
export function handleGainResources(state: GameState, cmd: GainResources): InvestigatorChanged[] {
  const investigator = activeInvestigator(state, cmd.investigatorId);
  if (!Number.isInteger(cmd.amount) || cmd.amount <= 0)
    throw new CommandRejected({ code: 'invalidTokenDelta', delta: cmd.amount });
  return [
    {
      type: 'InvestigatorChanged',
      investigatorId: investigator.id,
      stat: 'resources',
      delta: cmd.amount,
    },
  ];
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
export function handleSpendResources(state: GameState, cmd: SpendResources): InvestigatorChanged[] {
  const investigator = activeInvestigator(state, cmd.investigatorId);
  if (!Number.isInteger(cmd.amount) || cmd.amount <= 0)
    throw new CommandRejected({ code: 'invalidTokenDelta', delta: cmd.amount });
  if (investigator.resources < cmd.amount)
    throw new CommandRejected({
      code: 'negativeInvestigatorStat',
      investigatorId: investigator.id,
      stat: 'resources',
      current: investigator.resources,
      delta: -cmd.amount,
    });
  return [
    {
      type: 'InvestigatorChanged',
      investigatorId: investigator.id,
      stat: 'resources',
      delta: -cmd.amount,
    },
  ];
}

/**
 * `DrawCards`, `SearchDeck`, `PlayCard`, `DiscardFromHand`, `DiscardAsset` and `HealAsset`: the
 * engine holds no player cards, so it hands the command to the players (`CommandDeferred`), for an
 * active investigator. Support for player cards would handle them here instead. `ReadCodexEntry`
 * goes the same way, because the campaign guide's text is not in the app.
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
 * `PlayCard`: left to the players like `deferToPlayers`, but rejected for an investigator a card
 * forbids to play every card (`isRestrictedFor`, Dissonant Voices' "assets or events", the only
 * cards played), which the engine can refuse without seeing the card. A named `cost` is spent
 * first (`InvestigatorChanged` on resources), rejected when it is no whole number or more than
 * they hold.
 */
export function handlePlayCard(ctx: EngineContext, state: GameState, cmd: PlayCard): Event[] {
  if (isRestrictedFor(ctx, state, cmd.investigatorId, 'play', 'cards'))
    throw new CommandRejected({
      code: 'restrictedFor',
      cannot: 'play',
      what: 'cards',
      investigatorId: cmd.investigatorId,
    });
  return [...costEvents(state, cmd), ...deferToPlayers(ctx, state, cmd)];
}

/** The resources `PlayCard` spends on its `cost`: none when unset or 0. */
function costEvents(state: GameState, cmd: PlayCard): InvestigatorChanged[] {
  if (cmd.cost === undefined) return [];
  const investigator = activeInvestigator(state, cmd.investigatorId);
  if (!Number.isInteger(cmd.cost) || cmd.cost < 0)
    throw new CommandRejected({ code: 'invalidTokenDelta', delta: cmd.cost });
  if (cmd.cost > investigator.resources)
    throw new CommandRejected({
      code: 'negativeInvestigatorStat',
      investigatorId: investigator.id,
      stat: 'resources',
      current: investigator.resources,
      delta: -cmd.cost,
    });
  if (cmd.cost === 0) return [];
  return [
    {
      type: 'InvestigatorChanged',
      investigatorId: investigator.id,
      stat: 'resources',
      delta: -cmd.cost,
    },
  ];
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
  if (!Number.isInteger(cmd.delta) || cmd.delta === 0)
    throw new CommandRejected({ code: 'invalidTokenDelta', delta: cmd.delta });
  const current = statValue(investigator, cmd.stat);
  if (current + cmd.delta < 0)
    throw new CommandRejected({
      code: 'negativeInvestigatorStat',
      investigatorId: investigator.id,
      stat: cmd.stat,
      current,
      delta: cmd.delta,
    });

  const changed: InvestigatorChanged = {
    type: 'InvestigatorChanged',
    investigatorId: investigator.id,
    stat: cmd.stat,
    delta: cmd.delta,
  };
  const cause = defeatCause(withStatDelta(investigator, cmd.stat, cmd.delta));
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
  if (amounts.damage + amounts.horror === 0) {
    if (cmd.direct !== undefined) return [];
    throw new CommandRejected({ code: 'invalidWounds', ...amounts });
  }
  if (cmd.source !== undefined && cmd.direct === undefined)
    return requestDecision(state, woundsDecision(cmd.source.cardId, investigator.id, amounts));
  return woundEvents(ctx, state, investigator, amounts);
}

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
        id: 'take',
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
 * an investigator a card forbids to discover clues (`isRestrictedFor`, The Masked Hunter). A card's
 * discovery (`source`) and an investigation's are `cardDiscovery` instead.
 */
export function handleDiscoverClues(
  ctx: EngineContext,
  state: GameState,
  cmd: DiscoverClues,
  strict: boolean,
): (TokensChanged | InvestigatorChanged | CluesDiscovered)[] {
  if (!strict || cmd.investigation) return cardDiscovery(ctx, state, cmd);
  const investigator = activeInvestigator(state, cmd.investigatorId);
  if (isRestrictedFor(ctx, state, investigator.id, 'discover', 'clues'))
    throw new CommandRejected({
      code: 'restrictedFor',
      cannot: 'discover',
      what: 'clues',
      investigatorId: investigator.id,
    });
  if (!Number.isInteger(cmd.amount) || cmd.amount <= 0)
    throw new CommandRejected({ code: 'invalidTokenDelta', delta: cmd.amount });
  const location = requireCard(state.cards, cmd.locationId);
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
 * `amount`, and none for an investigator who may not discover clues, as an effect does what it can.
 */
function cardDiscovery(
  ctx: EngineContext,
  state: GameState,
  cmd: DiscoverClues,
): (TokensChanged | InvestigatorChanged | CluesDiscovered)[] {
  const investigator = activeInvestigator(state, cmd.investigatorId);
  if (!Number.isInteger(cmd.amount) || cmd.amount <= 0)
    throw new CommandRejected({ code: 'invalidTokenDelta', delta: cmd.amount });
  const location = requireCard(state.cards, cmd.locationId);
  const amount = Math.min(cmd.amount, location.tokens.clue ?? 0);
  if (amount === 0 || isRestrictedFor(ctx, state, investigator.id, 'discover', 'clues')) return [];
  return discoverCluesEvents(investigator.id, location.id, amount);
}

/**
 * `SpendCluesAsGroup`: the investigators at its location (anywhere without one) pay its clues,
 * each what `spend` lists, or the lead first and then the others in seat order.
 */
export function handleSpendCluesAsGroup(
  ctx: EngineContext,
  state: GameState,
  cmd: SpendCluesAsGroup,
): InvestigatorChanged[] {
  const required = resolveValue(cmd.amount, state.meta.playerCount);
  const payers = clueSpendersAt(ctx, state, cmd.locationId);
  const spend =
    cmd.spend ?? defaultCluePayments(ctx, state, state.meta.leadInvestigator, required, payers);
  if (cmd.locationId !== undefined) {
    const elsewhere = spend.find(
      ({ investigatorId }) => !payers.some((inv) => inv.id === investigatorId),
    );
    if (elsewhere !== undefined)
      throw new CommandRejected({
        code: 'investigatorNotAtLocation',
        investigatorId: elsewhere.investigatorId,
        locationId: cmd.locationId,
      });
  }
  return groupCluePayments(ctx, state, spend, required);
}
