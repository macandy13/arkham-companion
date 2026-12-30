import { assertNever, isPositiveInteger, unique, uniqueBy } from '@arkham/util';
import { cardStats, type EngineContext } from './cards';
import type { Command, ConnectFromCosmos, DrawFromCosmos } from './commands';
import { cardOptionLabels, requestDecision } from './decisions';
import type { Event, MapLayoutShifted, TokensChanged } from './events';
import { handlePutLocationIntoPlay } from './handle_board';
import { handleShuffleScenarioDeck } from './handle_encounter';
import {
  decisionId,
  type CardCode,
  type InstanceId,
  type MapId,
  optionId,
  targetOption,
} from './ids';
import { investigatorMoveEvents } from './investigator_moves';
import { activeInvestigator, isActiveInvestigator } from './investigators';
import { cardsInZone, requireCard } from './lookup';
import {
  GRID_CELLS_PER_CARD,
  hasEmptySpace,
  locationAtCell,
  mapLocations,
  sameCell,
  type GridCell,
} from './map';
import { replay } from './reducer';
import { CommandRejected } from './rejection';
import type { GameState, Investigator, TokenKind } from './state';
import { heldTokens } from './tokens';
import { scenarioDeck } from './zone';

/**
 * Where a location drawn from the Cosmos may enter play (Before the Black Throne's "Cosmos –"
 * instructions): `right`, `above` or `below` the drawer's location ("connect to the right");
 * beside, above or below it (`anyDirection`, "connect in a direction of your choice"), there only
 * onto a cell holding empty space (`anyDirectionOntoEmptySpace`, Nightmare Breach); beside, above
 * or below any revealed location (`anyRevealed`, Cosmic Gate), or the topmost, bottommost or
 * leftmost revealed one (`topmostRevealed`, `bottommostRevealed`, `leftmostRevealed`, Flight into
 * Oblivion, Infinity of Darkness and Winding Gulf), several when they tie; or beside, above or
 * below the drawer's location on the side nearest the location printed `nearestTo` (Interstellar
 * Abyss's "in the direction nearest to The Black Throne"), any side while that one isn't on the
 * map.
 */
export type CosmosPlacement =
  | 'right'
  | 'above'
  | 'below'
  | 'anyDirection'
  | 'anyDirectionOntoEmptySpace'
  | 'anyRevealed'
  | 'topmostRevealed'
  | 'bottommostRevealed'
  | 'leftmostRevealed'
  | { readonly nearestTo: CardCode };

/**
 * What a Cosmos location's priced alternative costs its drawer: `amount` resources lost to the
 * pool ("lose 2 resources", Dancer's Mist), or that much horror or damage taken ("take 2 horror",
 * Flight into Oblivion; "take 2 damage", Infinity of Darkness).
 */
export interface CosmosPrice {
  readonly pay: Extract<TokenKind, 'resource' | 'horror' | 'damage'>;
  readonly amount: number;
}

/**
 * A location's "Cosmos –" instruction (`CardStats.cosmos`): where it connects, and the other
 * placement a card offers at a price ("You must either connect to the right, or lose 2 resources
 * and connect to an adjacent location in a direction of your choice"). Taking the priced
 * placement charges its drawer the price before the location enters play (`handleConnectFromCosmos`).
 */
export interface CosmosInstruction {
  readonly connect: CosmosPlacement;
  readonly otherwise?: { readonly connect: CosmosPlacement; readonly price: CosmosPrice };
}

/** A side of a location on the grid a Cosmos location may connect to. */
export type CosmosDirection = 'right' | 'left' | 'above' | 'below';

const DIRECTIONS: readonly CosmosDirection[] = ['right', 'left', 'above', 'below'];

/** The cell one card step from `cell` in `direction`; columns grow rightwards, rows downwards. */
const STEPS: Readonly<Record<CosmosDirection, GridCell>> = {
  right: { column: GRID_CELLS_PER_CARD, row: 0 },
  left: { column: -GRID_CELLS_PER_CARD, row: 0 },
  above: { column: 0, row: -GRID_CELLS_PER_CARD },
  below: { column: 0, row: GRID_CELLS_PER_CARD },
};

/**
 * One position a Cosmos location may take: the free cell `at` of map `mapId`, in `direction` of
 * the location `nextTo`; `atCost` when only the instruction's priced alternative allows it.
 */
export interface CosmosPosition {
  readonly mapId: MapId;
  readonly nextTo: InstanceId;
  readonly direction: CosmosDirection;
  readonly at: GridCell;
  readonly atCost: boolean;
}

/**
 * The positions the location `cardId` may take when `investigator` draws it from the Cosmos, by
 * its instruction (`CardStats.cosmos`), on the map of the investigator's location: each cell one
 * card step from the location the instruction names that holds no location ("A new location cannot
 * enter play in a position already occupied by a location"); empty space there gives way. The
 * Cosmos grows every way, so a cell may lie left of the first column or above the first row: the
 * connection shifts the map to make room (`MapLayoutShifted`). A position the free instruction
 * allows is never offered at a cost too. A priced one is offered even to a drawer who can't pay all
 * of its price: "must" (Rules Reference, "Must") allows any option that changes the game state,
 * and connecting does, so they lose what they hold. Empty when the instruction can't be followed,
 * or the card has none.
 */
export function cosmosPositions(
  ctx: EngineContext,
  state: GameState,
  investigator: Investigator,
  cardId: InstanceId,
): CosmosPosition[] {
  const instruction = cardStats(ctx.cards, requireCard(state.cards, cardId).code).cosmos;
  const here = investigator.locationId && state.cards[investigator.locationId];
  if (instruction === undefined || !here || here.zone.kind !== 'location') return [];
  const { mapId } = here.zone;
  const layout = state.board.maps[mapId]?.layout ?? {};
  const revealed = mapLocations(state, mapId).filter(
    (id) => state.cards[id]?.faceUp === true && layout[id] !== undefined,
  );
  const cellOf = (id: InstanceId) => layout[id];
  const revealedCells = revealed.flatMap((id) => {
    const cell = cellOf(id);
    return cell === undefined ? [] : [{ id, cell }];
  });
  /** The revealed locations whose `pick` of their cell is the `most` of all. */
  const extreme = (pick: (cell: GridCell) => number, most: (...values: number[]) => number) => {
    const best = most(...revealedCells.map(({ cell }) => pick(cell)));
    return revealedCells.filter(({ cell }) => pick(cell) === best).map(({ id }) => id);
  };
  const stepFrom = (from: GridCell, direction: CosmosDirection): GridCell => ({
    column: from.column + STEPS[direction].column,
    row: from.row + STEPS[direction].row,
  });
  /**
   * The sides of the drawer's location nearest to the location printed `code` on this map, by
   * the straight distance from the cell each side would take to that location's cell; both sides
   * when it lies diagonally between them. Every side while it isn't on the map.
   */
  const sidesNearest = (code: CardCode): readonly CosmosDirection[] => {
    const from = cellOf(here.id);
    const target = mapLocations(state, mapId).find((id) => state.cards[id]?.code === code);
    const goal = target === undefined ? undefined : cellOf(target);
    if (from === undefined || goal === undefined) return DIRECTIONS;
    const distance = (direction: CosmosDirection) => {
      const cell = stepFrom(from, direction);
      return (cell.column - goal.column) ** 2 + (cell.row - goal.row) ** 2;
    };
    const nearest = Math.min(...DIRECTIONS.map(distance));
    return DIRECTIONS.filter((direction) => distance(direction) === nearest);
  };
  const references = (placement: CosmosPlacement): [InstanceId, readonly CosmosDirection[]][] => {
    if (typeof placement === 'object') return [[here.id, sidesNearest(placement.nearestTo)]];
    switch (placement) {
      case 'right':
      case 'above':
      case 'below':
        return [[here.id, [placement]]];
      case 'anyDirection':
      case 'anyDirectionOntoEmptySpace':
        return [[here.id, DIRECTIONS]];
      case 'anyRevealed':
        return revealed.map((id) => [id, DIRECTIONS]);
      case 'topmostRevealed':
        return extreme((cell) => cell.row, Math.min).map((id) => [id, DIRECTIONS]);
      case 'bottommostRevealed':
        return extreme((cell) => cell.row, Math.max).map((id) => [id, DIRECTIONS]);
      case 'leftmostRevealed':
        return extreme((cell) => cell.column, Math.min).map((id) => [id, DIRECTIONS]);
      default:
        return assertNever(placement);
    }
  };
  const allows = (placement: CosmosPlacement, at: GridCell) =>
    locationAtCell(state, mapId, at) === undefined &&
    (placement !== 'anyDirectionOntoEmptySpace' || hasEmptySpace(state, mapId, at));
  const positions = (placement: CosmosPlacement, atCost: boolean): CosmosPosition[] =>
    references(placement).flatMap(([nextTo, directions]) => {
      const from = cellOf(nextTo);
      if (from === undefined) return [];
      return directions.flatMap((direction) => {
        const at = stepFrom(from, direction);
        return allows(placement, at) ? [{ mapId, nextTo, direction, at, atCost }] : [];
      });
    });
  const free = positions(instruction.connect, false);
  const { otherwise } = instruction;
  const priced = otherwise === undefined ? [] : positions(otherwise.connect, true);
  return [
    ...free,
    ...priced.filter(
      (position) =>
        !free.some(
          (other) => other.nextTo === position.nextTo && other.direction === position.direction,
        ),
    ),
  ];
}

/**
 * The command that charges `price` to `investigator` for the priced placement of `cardId`:
 * resources back to the pool, as many as they hold up to the price (`MoveTokens` moves no more),
 * or damage or horror the card deals, which they may assign to their
 * assets as any card's (`TakeDamageAndHorror` asks them).
 */
function priceCommand(investigator: Investigator, cardId: InstanceId, price: CosmosPrice): Command {
  switch (price.pay) {
    case 'resource':
      return {
        type: 'MoveTokens',
        token: 'resource',
        amount: price.amount,
        from: { investigator: investigator.id },
        to: 'pool',
      };
    case 'damage':
    case 'horror':
      return {
        type: 'TakeDamageAndHorror',
        investigatorId: investigator.id,
        damage: price.pay === 'damage' ? price.amount : 0,
        horror: price.pay === 'horror' ? price.amount : 0,
        source: { cardId, window: 'action' },
      };
    default:
      return assertNever(price.pay);
  }
}

/**
 * `DrawFromCosmos`: without a count, the investigator says how many clues they spend, at least 1
 * and at most what they hold and the deck has. With one, they spend it and look at that many cards
 * from the top; they choose one of them (`ConnectFromCosmos`), one option for copies alike, and
 * the rest stay in the deck, which the connection shuffles. A card whose instruction can't be
 * followed may be chosen too: it goes back and the investigator stays, which can be worth the
 * clues when entering would hurt. A single drawn card needs no question.
 */
export function handleDrawFromCosmos(
  ctx: EngineContext,
  state: GameState,
  cmd: DrawFromCosmos,
): Event[] {
  const investigator = activeInvestigator(state, cmd.investigatorId);
  const zone = scenarioDeck(cmd.deck);
  const deck = cardsInZone(state, zone);
  if (deck.length === 0) throw new CommandRejected({ code: 'nothingToDraw', zone });
  const held = heldTokens(investigator, 'clue');
  const tooFewClues = (wanted: number) =>
    new CommandRejected({
      code: 'tooFewTokens',
      investigatorId: investigator.id,
      token: 'clue',
      held,
      delta: -wanted,
    });
  if (cmd.count === undefined) {
    const most = Math.min(held, deck.length);
    if (most < 1) throw tooFewClues(1);
    return requestDecision(state, {
      id: decisionId(`cosmosCount:${investigator.id}`),
      kind: 'chooseOption',
      decider: { kind: 'investigator', investigatorId: investigator.id },
      prompt: 'decision.drawFromCosmos',
      options: [
        {
          id: optionId('draw'),
          label: 'decision.spendCluesToDraw',
          amounts: { amount: { min: 1, max: most, default: 1 } },
          commands: [{ ...cmd, count: { answer: 'amount' } }],
        },
      ],
    });
  }
  if (!isPositiveInteger(cmd.count) || cmd.count > deck.length)
    throw new CommandRejected({ code: 'invalidCosmosDraw', count: cmd.count, cards: deck.length });
  if (cmd.count > held) throw tooFewClues(cmd.count);
  const spent: TokensChanged = {
    type: 'TokensChanged',
    investigatorId: investigator.id,
    token: 'clue',
    delta: -cmd.count,
  };
  const paid = replay([spent], state);
  const drawn = uniqueBy(deck.slice(0, cmd.count), (id) => requireCard(state.cards, id).code);
  const connect = (cardId: InstanceId): ConnectFromCosmos => ({
    type: 'ConnectFromCosmos',
    investigatorId: investigator.id,
    deck: cmd.deck,
    cardId,
  });
  const [first] = drawn;
  if (first !== undefined && drawn.length === 1)
    return [spent, ...handleConnectFromCosmos(ctx, paid, connect(first))];
  const labels = cardOptionLabels(ctx, paid, drawn);
  return [
    spent,
    ...requestDecision(paid, {
      id: decisionId(`cosmosCard:${investigator.id}`),
      kind: 'chooseCard',
      decider: { kind: 'investigator', investigatorId: investigator.id },
      prompt: 'decision.chooseCosmosLocation',
      options: drawn.map((id, i) => ({
        id: targetOption(id),
        label: labels[i] ?? id,
        target: id,
        commands: [connect(id)],
        cosmos: { connects: cosmosPositions(ctx, paid, investigator, id).length > 0 },
      })),
    }),
  ];
}

/**
 * `ConnectFromCosmos`: the drawn location enters play in a position its instruction allows
 * (`cosmosPositions`), its drawer moves to it past any connection, paying a cost to enter as
 * any move the players choose does, and the Cosmos is shuffled. A position left of the first
 * column or above the first row shifts the map first (`MapLayoutShifted`). Without a position the
 * players choose: first the location it connects to when several are allowed, then the side. A
 * priced position is always taken through the side question, even alone, so its option charges
 * the price first (`priceCommand`) and then connects with `pricePaid`; a drawer the price defeated
 * moves nowhere, and the card goes back. An instruction that can't be followed shuffles the card
 * back and cancels the move (the guide's "The Cosmos").
 */
export function handleConnectFromCosmos(
  ctx: EngineContext,
  state: GameState,
  cmd: ConnectFromCosmos,
): Event[] {
  const zone = scenarioDeck(cmd.deck);
  if (!cardsInZone(state, zone).includes(cmd.cardId))
    throw new CommandRejected({ code: 'notInCosmos', cardId: cmd.cardId, deck: cmd.deck });
  const shuffled = (from: GameState) =>
    handleShuffleScenarioDeck(from, { type: 'ShuffleScenarioDeck', deck: cmd.deck });
  if (cmd.pricePaid === true && !isActiveInvestigator(state, cmd.investigatorId))
    return shuffled(state);
  const investigator = activeInvestigator(state, cmd.investigatorId);
  const pricePaid = cmd.pricePaid === true;
  const positions = cosmosPositions(ctx, state, investigator, cmd.cardId).filter(
    (position) =>
      (cmd.nextTo === undefined || position.nextTo === cmd.nextTo) &&
      (cmd.at === undefined || sameCell(position.at, cmd.at)),
  );
  const [only] = positions;
  if (only === undefined) {
    if (cmd.nextTo !== undefined || cmd.at !== undefined)
      throw new CommandRejected({
        code: 'cosmosPositionRefused',
        cardId: cmd.cardId,
        ...(cmd.nextTo === undefined ? {} : { nextTo: cmd.nextTo }),
        ...(cmd.at === undefined ? {} : { at: cmd.at }),
      });
    return shuffled(state);
  }
  if (positions.length === 1 && (!only.atCost || pricePaid)) {
    const events = connectionEvents(ctx, state, investigator, cmd.cardId, only);
    return [...events, ...shuffled(replay(events, state))];
  }
  const price = cardStats(ctx.cards, requireCard(state.cards, cmd.cardId).code).cosmos?.otherwise
    ?.price;
  const neighbours = unique(positions.map((position) => position.nextTo));
  if (neighbours.length > 1) {
    const labels = cardOptionLabels(ctx, state, neighbours);
    return requestDecision(state, {
      id: decisionId(`cosmosNextTo:${cmd.cardId}`),
      kind: 'chooseLocation',
      subject: cmd.cardId,
      decider: { kind: 'investigator', investigatorId: investigator.id },
      prompt: 'decision.chooseCosmosNeighbour',
      options: neighbours.map((id, i) => ({
        id: targetOption(id),
        label: labels[i] ?? id,
        target: id,
        commands: [{ ...cmd, nextTo: id }],
      })),
    });
  }
  return requestDecision(state, {
    id: decisionId(`cosmosSide:${cmd.cardId}`),
    kind: 'chooseOption',
    subject: cmd.cardId,
    decider: { kind: 'investigator', investigatorId: investigator.id },
    prompt: 'decision.chooseCosmosSide',
    options: positions.map((position) => ({
      id: optionId(position.direction),
      label: `decision.cosmosSide.${position.direction}${position.atCost ? 'AtCost' : ''}`,
      target: position.nextTo,
      place: { mapId: position.mapId, at: position.at, ...(position.atCost && { priced: true }) },
      commands: [
        ...(position.atCost && price !== undefined && !pricePaid
          ? [priceCommand(investigator, cmd.cardId, price)]
          : []),
        {
          ...cmd,
          nextTo: position.nextTo,
          at: position.at,
          ...(position.atCost && { pricePaid: true as const }),
        },
      ],
    })),
  });
}

/**
 * The card entering play at `position` and `investigator` moving onto it: the map shifted first
 * when the cell lies left of the first column or above the first row, so every cell stays a whole
 * number of 0 or more.
 */
function connectionEvents(
  ctx: EngineContext,
  state: GameState,
  investigator: Investigator,
  cardId: InstanceId,
  position: CosmosPosition,
): Event[] {
  const by = { column: Math.max(0, -position.at.column), row: Math.max(0, -position.at.row) };
  const shift: MapLayoutShifted[] =
    by.column === 0 && by.row === 0
      ? []
      : [{ type: 'MapLayoutShifted', mapId: position.mapId, by }];
  const shiftedState = replay(shift, state);
  const placed = handlePutLocationIntoPlay(ctx, shiftedState, {
    type: 'PutLocationIntoPlay',
    locationId: cardId,
    mapId: position.mapId,
    at: { column: position.at.column + by.column, row: position.at.row + by.row },
  });
  const moved = investigatorMoveEvents(ctx, replay(placed, shiftedState), {
    type: 'MoveInvestigator',
    investigatorId: investigator.id,
    to: cardId,
    ignoreConnections: true,
  });
  return [...shift, ...placed, ...moved];
}
