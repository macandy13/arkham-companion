import { describe, expect, it } from 'vitest';
import {
  blankAct,
  blankLocation,
  cosmosDeck,
  cosmosPositions,
  drawFromCosmosAction,
  execute,
  instanceId,
  investigatorId,
  mapId,
  newGame,
  scenarioDeck,
  type CosmosInstruction,
  type GridCell,
} from './index';
import { answer, idsIn, investigatorOf, rejectionFrom, stateAfter, tokensOf } from '../test/utils';

const alice = investigatorId('alice');
const main = mapId('main');
const cosmos = scenarioDeck(cosmosDeck);
const ingress = instanceId('cosmic_ingress');
const palace = instanceId('hideous_palace');
const mist = instanceId('dancers_mist');
const flight = instanceId('flight_into_oblivion');

/** One card step on the grid: 3 cells. */
const step = 3;
const at = (column: number, row: number): GridCell => ({ column: column * step, row: row * step });

/** A Cosmos location printing `instruction`, unrevealed until someone enters it. */
const cosmosLocation = (code: string, instruction: CosmosInstruction) =>
  blankLocation(code, { cosmos: instruction });

/** "Cosmos – You must either connect to the right, or lose 2 resources and connect … in a direction of your choice." */
const dancersMist = cosmosLocation('dancers_mist', { connect: 'right', otherwise: 'anyDirection' });
/** "Cosmos – Connect to the right": Dancer's Mist without its priced alternative. */
const rightOnly = cosmosLocation('dancers_mist', { connect: 'right' });
/** "Cosmos – Connect above": Flight into Oblivion without its priced alternative. */
const aboveOnly = cosmosLocation('flight_into_oblivion', { connect: 'above' });
/** "Cosmos – You must either connect above, or take 2 horror and connect to the topmost revealed location …" */
const flightIntoOblivion = cosmosLocation('flight_into_oblivion', {
  connect: 'above',
  otherwise: 'topmostRevealed',
});

/**
 * Alice at the Cosmic Ingress in cell (1, 1) of the main map, holding `clues` clues; the Cosmos
 * deck still empty.
 */
const aliceAtIngress = (clues: number, ingressAt: GridCell = at(1, 1)) =>
  newGame()
    .withLocation(ingress, blankLocation('cosmic_ingress'), { revealed: true, at: ingressAt })
    .withInvestigator(alice, { locationId: ingress, tokens: { clue: clues } })
    .withScenarioDecks([cosmosDeck]);

describe('drawing from the Cosmos (DrawFromCosmos)', () => {
  it('spends the clues, connects the only drawn location to the right and moves alice to it', () => {
    const { context, state } = aliceAtIngress(3).withCard(mist, rightOnly, cosmos).start();

    const after = stateAfter(context, state, {
      type: 'DrawFromCosmos',
      investigatorId: alice,
      deck: cosmosDeck,
      count: 1,
    });

    expect(investigatorOf(after, alice)).toMatchObject({
      locationId: mist,
      tokens: expect.objectContaining({ clue: 2 }),
    });
    expect(after.cards[mist]).toMatchObject({ zone: { kind: 'location', mapId: main } });
    expect(after.board.maps[main]?.layout[mist]).toEqual(at(2, 1));
  });

  it('asks alice how many clues she spends, at most what she holds and the deck has', () => {
    const { context, state } = aliceAtIngress(3)
      .withCard(mist, rightOnly, cosmos)
      .withCard(flight, flightIntoOblivion, cosmos)
      .start();

    const asked = stateAfter(context, state, {
      type: 'DrawFromCosmos',
      investigatorId: alice,
      deck: cosmosDeck,
    });

    expect(asked.pending).toEqual([
      expect.objectContaining({
        id: 'cosmosCount:alice',
        options: [expect.objectContaining({ amount: { min: 1, max: 2, default: 1 } })],
      }),
    ]);
  });

  it('lets alice choose among the drawn locations once she spent 2 clues for two cards', () => {
    const { context, state } = aliceAtIngress(3)
      .withCard(mist, rightOnly, cosmos)
      .withCard(flight, aboveOnly, cosmos)
      .start();
    const asked = stateAfter(context, state, {
      type: 'DrawFromCosmos',
      investigatorId: alice,
      deck: cosmosDeck,
    });

    const drawn = stateAfter(context, asked, answer('cosmosCount:alice', 'draw', 2));

    expect(investigatorOf(drawn, alice).tokens.clue).toBe(1);
    expect(drawn.pending).toEqual([
      expect.objectContaining({
        id: 'cosmosCard:alice',
        options: [
          expect.objectContaining({ id: 'dancers_mist' }),
          expect.objectContaining({ id: 'flight_into_oblivion' }),
        ],
      }),
    ]);
    const connected = stateAfter(
      context,
      drawn,
      answer('cosmosCard:alice', 'flight_into_oblivion'),
    );
    expect(investigatorOf(connected, alice).locationId).toBe(flight);
    expect(connected.board.maps[main]?.layout[flight]).toEqual(at(1, 0));
    expect(idsIn(connected, cosmos)).toEqual(['dancers_mist']);
  });

  it('asks for the side, the priced ones marked, and connects above when alice picks it', () => {
    const { context, state } = aliceAtIngress(1).withCard(mist, dancersMist, cosmos).start();

    const asked = stateAfter(context, state, {
      type: 'DrawFromCosmos',
      investigatorId: alice,
      deck: cosmosDeck,
      count: 1,
    });

    expect(asked.pending[0]?.options.map((option) => option.label)).toEqual([
      'decision.cosmosSide.right',
      'decision.cosmosSide.leftAtCost',
      'decision.cosmosSide.aboveAtCost',
      'decision.cosmosSide.belowAtCost',
    ]);
    const connected = stateAfter(context, asked, answer('cosmosSide:dancers_mist', 'above'));
    expect(connected.board.maps[main]?.layout[mist]).toEqual(at(1, 0));
    expect(investigatorOf(connected, alice).locationId).toBe(mist);
  });

  it('asks next to which revealed location a card connects when several are allowed', () => {
    const { context, state } = aliceAtIngress(1)
      .withLocation(palace, blankLocation('hideous_palace'), { revealed: true, at: at(3, 1) })
      .withCard(
        instanceId('cosmic_gate'),
        cosmosLocation('cosmic_gate', { connect: 'anyRevealed' }),
        cosmos,
      )
      .start();

    const asked = stateAfter(context, state, {
      type: 'DrawFromCosmos',
      investigatorId: alice,
      deck: cosmosDeck,
      count: 1,
    });

    expect(asked.pending).toEqual([
      expect.objectContaining({
        id: 'cosmosNextTo:cosmic_gate',
        options: [
          expect.objectContaining({ id: 'cosmic_ingress' }),
          expect.objectContaining({ id: 'hideous_palace' }),
        ],
      }),
    ]);
  });

  it('shuffles a card back and leaves alice where she is when its instruction cannot be followed', () => {
    const { context, state } = aliceAtIngress(1, at(1, 0))
      .withCard(flight, aboveOnly, cosmos)
      .start();

    const { state: after, events } = execute(context, state, {
      type: 'DrawFromCosmos',
      investigatorId: alice,
      deck: cosmosDeck,
      count: 1,
    });

    expect(investigatorOf(after, alice).locationId).toBe(ingress);
    expect(tokensOf(after, alice).clue).toBe(0);
    expect(idsIn(after, cosmos)).toEqual(['flight_into_oblivion']);
    expect(events.map((event) => event.type)).toContain('DeckShuffled');
  });

  it.each<{ name: string; count?: number; clues: number; code: string }>([
    { name: 'no card', count: 0, clues: 1, code: 'invalidCosmosDraw' },
    { name: 'more clues than alice holds', count: 2, clues: 1, code: 'tooFewTokens' },
    { name: 'a draw without a clue to spend', clues: 0, code: 'tooFewTokens' },
  ])('refuses $name ($code)', ({ count, clues, code }) => {
    const { context, state } = aliceAtIngress(clues).withCard(mist, rightOnly, cosmos).start();

    expect(
      rejectionFrom(context, state, {
        type: 'DrawFromCosmos',
        investigatorId: alice,
        deck: cosmosDeck,
        ...(count === undefined ? {} : { count }),
      }),
    ).toMatchObject({ code });
  });

  it('refuses a draw from an empty Cosmos', () => {
    const { context, state } = aliceAtIngress(1).start();

    expect(
      rejectionFrom(context, state, {
        type: 'DrawFromCosmos',
        investigatorId: alice,
        deck: cosmosDeck,
        count: 1,
      }),
    ).toMatchObject({ code: 'nothingToDraw' });
  });

  it('refuses a connection into a cell the instruction does not allow', () => {
    const { context, state } = aliceAtIngress(1).withCard(mist, rightOnly, cosmos).start();

    expect(
      rejectionFrom(context, state, {
        type: 'ConnectFromCosmos',
        investigatorId: alice,
        deck: cosmosDeck,
        cardId: mist,
        at: at(1, 0),
      }),
    ).toMatchObject({ code: 'cosmosPositionRefused' });
  });

  it("is the act's action: taking it asks alice how many clues she spends", () => {
    const act = instanceId('the_cosmos_beckons');
    const { context, state } = aliceAtIngress(2)
      .withAct(act, blankAct('the_cosmos_beckons', { actions: [drawFromCosmosAction()] }))
      .withCard(mist, rightOnly, cosmos)
      .withTurnOf(alice)
      .start();

    const asked = stateAfter(context, state, {
      type: 'UseCardAction',
      investigatorId: alice,
      cardId: act,
      action: 0,
    });

    expect(asked.pending.map((decision) => decision.id)).toEqual(['cosmosCount:alice']);
  });
});

describe('where a Cosmos location may connect (cosmosPositions)', () => {
  /**
   * Alice at the Cosmic Ingress in cell (1, 2), the revealed Hideous Palace above it in (1, 1), so
   * the Ingress's own cell above is taken and the Palace is the topmost revealed location.
   */
  const { context, state } = aliceAtIngress(1, at(1, 2))
    .withLocation(palace, blankLocation('hideous_palace'), { revealed: true, at: at(1, 1) })
    .withCard(flight, flightIntoOblivion, cosmos)
    .withCard(mist, dancersMist, cosmos)
    .start();
  const positionsOf = (cardId: typeof flight) =>
    cosmosPositions(context, state, investigatorOf(state, alice), cardId).map(
      ({ nextTo, direction, atCost }) => `${nextTo} ${direction}${atCost ? ' at cost' : ''}`,
    );

  it.each<{ card: string; cardId: typeof flight; positions: string[] }>([
    {
      card: "Flight into Oblivion: the Ingress's cell above is taken, so only beside the Palace, at a cost",
      cardId: flight,
      positions: [
        'hideous_palace right at cost',
        'hideous_palace left at cost',
        'hideous_palace above at cost',
      ],
    },
    {
      card: "Dancer's Mist: right for free, left and below at a cost, above taken",
      cardId: mist,
      positions: [
        'cosmic_ingress right',
        'cosmic_ingress left at cost',
        'cosmic_ingress below at cost',
      ],
    },
  ])('$card', ({ cardId, positions }) => {
    expect(positionsOf(cardId)).toEqual(positions);
  });
});
