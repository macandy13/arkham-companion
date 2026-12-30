import { describe, expect, it } from 'vitest';
import {
  blankAct,
  blankLocation,
  cardCode,
  boardView,
  cosmosDeck,
  cosmosPositions,
  drawFromCosmosAction,
  execute,
  GRID_CELLS_PER_CARD,
  instanceId,
  investigatorId,
  mapId,
  newGame,
  perInvestigator,
  scenarioDeck,
  setAside,
  type InstanceId,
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

/** The cell `column` card steps right and `row` card steps down of the grid's corner. */
const at = (column: number, row: number): GridCell => ({
  column: column * GRID_CELLS_PER_CARD,
  row: row * GRID_CELLS_PER_CARD,
});

/** A Cosmos location printing `instruction`, unrevealed until someone enters it. */
const cosmosLocation = (code: string, instruction: CosmosInstruction) =>
  blankLocation(code, { cosmos: instruction });

/** "Cosmos – You must either connect to the right, or lose 2 resources and connect … in a direction of your choice." */
const dancersMist = cosmosLocation('dancers_mist', {
  connect: 'right',
  otherwise: { connect: 'anyDirection', price: { pay: 'resource', amount: 2 } },
});
/** "Cosmos – Connect to the right": Dancer's Mist without its priced alternative. */
const rightOnly = cosmosLocation('dancers_mist', { connect: 'right' });
/** "Cosmos – Connect above": Flight into Oblivion without its priced alternative. */
const aboveOnly = cosmosLocation('flight_into_oblivion', { connect: 'above' });
/** "Cosmos – You must either connect above, or take 2 horror and connect to the topmost revealed location …" */
const flightIntoOblivion = cosmosLocation('flight_into_oblivion', {
  connect: 'above',
  otherwise: { connect: 'topmostRevealed', price: { pay: 'horror', amount: 2 } },
});

/**
 * Alice at the Cosmic Ingress in cell `ingressAt` of the main map, holding `clues` clues and
 * `resources` resources (5 unless named).
 */
const aliceAtIngress = ({
  clues,
  ingressAt,
  resources = 5,
}: {
  clues: number;
  ingressAt: GridCell;
  resources?: number;
}) =>
  newGame()
    .withLocation(ingress, blankLocation('cosmic_ingress'), { revealed: true, at: ingressAt })
    .withInvestigator(alice, { locationId: ingress, tokens: { clue: clues, resource: resources } })
    .withScenarioDecks([cosmosDeck]);

describe('drawing from the Cosmos (DrawFromCosmos)', () => {
  it('spends the clues, connects the only drawn location to the right and moves alice to it', () => {
    const { context, state } = aliceAtIngress({ clues: 3, ingressAt: at(1, 1) })
      .withCard(mist, rightOnly, cosmos)
      .start();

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

  it('makes alice pay the cost to enter the drawn location, as any move the players choose', () => {
    const guarded = blankLocation('dancers_mist', {
      cosmos: { connect: 'right' },
      enterCost: { spend: 'groupClues', amount: perInvestigator(1) },
    });
    const { context, state } = aliceAtIngress({ clues: 2, ingressAt: at(1, 1) })
      .withCard(mist, guarded, cosmos)
      .start();

    const after = stateAfter(context, state, {
      type: 'DrawFromCosmos',
      investigatorId: alice,
      deck: cosmosDeck,
      count: 1,
    });

    expect(investigatorOf(after, alice).locationId).toBe(mist);
    expect(tokensOf(after, alice).clue).toBe(0);
  });

  it('asks alice how many clues she spends, at most what she holds and the deck has', () => {
    const { context, state } = aliceAtIngress({ clues: 3, ingressAt: at(1, 1) })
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
        options: [expect.objectContaining({ amounts: { amount: { min: 1, max: 2, default: 1 } } })],
      }),
    ]);
  });

  it('lets alice choose among the drawn locations once she spent 2 clues for two cards', () => {
    const { context, state } = aliceAtIngress({ clues: 3, ingressAt: at(1, 1) })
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
    const { context, state } = aliceAtIngress({ clues: 1, ingressAt: at(1, 1) })
      .withCard(mist, dancersMist, cosmos)
      .start();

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

  it("makes alice lose 2 of her 5 resources before Dancer's Mist enters above, its priced side", () => {
    const { context, state } = aliceAtIngress({ clues: 1, ingressAt: at(1, 1), resources: 5 })
      .withCard(mist, dancersMist, cosmos)
      .start();
    const asked = stateAfter(context, state, {
      type: 'DrawFromCosmos',
      investigatorId: alice,
      deck: cosmosDeck,
      count: 1,
    });

    const connected = stateAfter(context, asked, answer('cosmosSide:dancers_mist', 'above'));

    expect(tokensOf(connected, alice).resource).toBe(3);
    expect(connected.board.maps[main]?.layout[mist]).toEqual(at(1, 0));
  });

  it("charges nothing when alice takes Dancer's Mist's free side, to the right", () => {
    const { context, state } = aliceAtIngress({ clues: 1, ingressAt: at(1, 1), resources: 5 })
      .withCard(mist, dancersMist, cosmos)
      .start();
    const asked = stateAfter(context, state, {
      type: 'DrawFromCosmos',
      investigatorId: alice,
      deck: cosmosDeck,
      count: 1,
    });

    const connected = stateAfter(context, asked, answer('cosmosSide:dancers_mist', 'right'));

    expect(tokensOf(connected, alice).resource).toBe(5);
    expect(connected.board.maps[main]?.layout[mist]).toEqual(at(2, 1));
  });

  it("offers alice, holding 1 resource, Dancer's Mist's priced sides too, and takes the 1 she has", () => {
    const { context, state } = aliceAtIngress({ clues: 1, ingressAt: at(1, 1), resources: 1 })
      .withCard(mist, dancersMist, cosmos)
      .start();
    const asked = stateAfter(context, state, {
      type: 'DrawFromCosmos',
      investigatorId: alice,
      deck: cosmosDeck,
      count: 1,
    });

    const connected = stateAfter(context, asked, answer('cosmosSide:dancers_mist', 'left'));

    expect(tokensOf(connected, alice).resource ?? 0).toBe(0);
    expect(connected.board.maps[main]?.layout[mist]).toEqual(at(0, 1));
    expect(investigatorOf(connected, alice).locationId).toBe(mist);
  });

  it("asks alice to confirm Dancer's Mist's one priced side, to the left, before it costs her 2 resources", () => {
    const { context, state } = aliceAtIngress({ clues: 1, ingressAt: at(1, 1), resources: 5 })
      .withLocation(instanceId('right_neighbour'), blankLocation('right_neighbour'), {
        revealed: true,
        at: at(2, 1),
      })
      .withLocation(instanceId('neighbour_above'), blankLocation('neighbour_above'), {
        revealed: true,
        at: at(1, 0),
      })
      .withLocation(instanceId('neighbour_below'), blankLocation('neighbour_below'), {
        revealed: true,
        at: at(1, 2),
      })
      .withCard(mist, dancersMist, cosmos)
      .start();

    const asked = stateAfter(context, state, {
      type: 'DrawFromCosmos',
      investigatorId: alice,
      deck: cosmosDeck,
      count: 1,
    });

    expect(asked.pending[0]?.options.map((option) => option.label)).toEqual([
      'decision.cosmosSide.leftAtCost',
    ]);
    expect(tokensOf(asked, alice).resource).toBe(5);
    const connected = stateAfter(context, asked, answer('cosmosSide:dancers_mist', 'left'));
    expect(tokensOf(connected, alice).resource).toBe(3);
    expect(investigatorOf(connected, alice).locationId).toBe(mist);
  });

  it('asks alice who takes the 2 horror of Flight into Oblivion before it enters above the Palace', () => {
    const { context, state } = aliceAtIngress({ clues: 1, ingressAt: at(1, 2) })
      .withLocation(palace, blankLocation('hideous_palace'), { revealed: true, at: at(1, 1) })
      .withCard(flight, flightIntoOblivion, cosmos)
      .start();
    const asked = stateAfter(context, state, {
      type: 'DrawFromCosmos',
      investigatorId: alice,
      deck: cosmosDeck,
      count: 1,
    });

    const priced = stateAfter(context, asked, answer('cosmosSide:flight_into_oblivion', 'above'));

    expect(priced.pending[0]?.id).toBe('wounds:flight_into_oblivion:alice');
    expect(priced.cards[flight]?.zone).toEqual(cosmos);
    const connected = stateAfter(context, priced, {
      ...answer('wounds:flight_into_oblivion:alice', 'take'),
      amounts: { horror: 2 },
    });
    expect(tokensOf(connected, alice).horror).toBe(2);
    expect(connected.board.maps[main]?.layout[flight]).toEqual(at(1, 0));
    expect(investigatorOf(connected, alice).locationId).toBe(flight);
  });

  it('asks alice who takes the 2 damage of Infinity of Darkness before it enters right of the Court, the bottommost location', () => {
    const court = instanceId('court_of_the_great_old_ones');
    const infinity = instanceId('infinity_of_darkness');
    const { context, state } = aliceAtIngress({ clues: 1, ingressAt: at(1, 1) })
      .withLocation(court, blankLocation('court_of_the_great_old_ones'), {
        revealed: true,
        at: at(1, 2),
      })
      .withCard(
        infinity,
        cosmosLocation('infinity_of_darkness', {
          connect: 'below',
          otherwise: { connect: 'bottommostRevealed', price: { pay: 'damage', amount: 2 } },
        }),
        cosmos,
      )
      .start();
    const asked = stateAfter(context, state, {
      type: 'DrawFromCosmos',
      investigatorId: alice,
      deck: cosmosDeck,
      count: 1,
    });

    const priced = stateAfter(context, asked, answer('cosmosSide:infinity_of_darkness', 'right'));

    expect(priced.pending[0]?.id).toBe('wounds:infinity_of_darkness:alice');
    const connected = stateAfter(context, priced, {
      ...answer('wounds:infinity_of_darkness:alice', 'take'),
      amounts: { damage: 2 },
    });
    expect(tokensOf(connected, alice).damage).toBe(2);
    expect(connected.board.maps[main]?.layout[infinity]).toEqual(at(2, 2));
  });

  it('shuffles Flight into Oblivion back when its 2 horror defeat alice, who had 1 sanity left', () => {
    const { context, state } = newGame()
      .withLocation(ingress, blankLocation('cosmic_ingress'), { revealed: true, at: at(1, 2) })
      .withLocation(palace, blankLocation('hideous_palace'), { revealed: true, at: at(1, 1) })
      .withInvestigator(alice, { locationId: ingress, sanity: 5, tokens: { clue: 1, horror: 4 } })
      .withScenarioDecks([cosmosDeck])
      .withCard(flight, flightIntoOblivion, cosmos)
      .start();
    const asked = stateAfter(context, state, {
      type: 'DrawFromCosmos',
      investigatorId: alice,
      deck: cosmosDeck,
      count: 1,
    });
    const priced = stateAfter(context, asked, answer('cosmosSide:flight_into_oblivion', 'above'));

    const after = stateAfter(context, priced, {
      ...answer('wounds:flight_into_oblivion:alice', 'take'),
      amounts: { horror: 2 },
    });

    expect(investigatorOf(after, alice).status).toBe('defeated');
    expect(after.cards[flight]?.zone).toEqual(cosmos);
  });

  it('hands the screen the cell each side puts the card in, the priced ones marked', () => {
    const { context, state } = aliceAtIngress({ clues: 1, ingressAt: at(1, 1) })
      .withCard(mist, dancersMist, cosmos)
      .start();

    const asked = stateAfter(context, state, {
      type: 'DrawFromCosmos',
      investigatorId: alice,
      deck: cosmosDeck,
      count: 1,
    });

    const [decision] = boardView(context, asked).decisions;
    expect(decision?.places).toEqual({
      'cosmos side.right': { mapId: main, at: at(2, 1) },
      'cosmos side.left at cost': { mapId: main, at: at(0, 1), priced: true },
      'cosmos side.above at cost': { mapId: main, at: at(1, 0), priced: true },
      'cosmos side.below at cost': { mapId: main, at: at(1, 2), priced: true },
    });
    expect(decision?.locations).toBeUndefined();
  });

  it('asks next to which revealed location a card connects when several are allowed', () => {
    const { context, state } = aliceAtIngress({ clues: 1, ingressAt: at(1, 1) })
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

  it('shuffles a card back and leaves alice where she is when the cell its instruction names is taken', () => {
    const { context, state } = aliceAtIngress({ clues: 1, ingressAt: at(1, 1) })
      .withLocation(palace, blankLocation('hideous_palace'), { revealed: true, at: at(1, 0) })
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

  it('offers a drawn card that cannot connect too: choosing it leaves alice where she is', () => {
    const { context, state } = aliceAtIngress({ clues: 2, ingressAt: at(1, 1) })
      .withLocation(palace, blankLocation('hideous_palace'), { revealed: true, at: at(1, 0) })
      .withCard(mist, rightOnly, cosmos)
      .withCard(flight, aboveOnly, cosmos)
      .start();
    const drawn = stateAfter(context, state, {
      type: 'DrawFromCosmos',
      investigatorId: alice,
      deck: cosmosDeck,
      count: 2,
    });

    const after = stateAfter(context, drawn, answer('cosmosCard:alice', 'flight_into_oblivion'));

    expect(investigatorOf(after, alice).locationId).toBe(ingress);
    expect([...idsIn(after, cosmos)].sort()).toEqual(['dancers_mist', 'flight_into_oblivion']);
  });

  it('hands the screen each drawn card and whether it connects, the Palace taking the cell above', () => {
    const { context, state } = aliceAtIngress({ clues: 2, ingressAt: at(1, 1) })
      .withLocation(palace, blankLocation('hideous_palace'), { revealed: true, at: at(1, 0) })
      .withCard(mist, rightOnly, cosmos)
      .withCard(flight, aboveOnly, cosmos)
      .start();

    const drawn = stateAfter(context, state, {
      type: 'DrawFromCosmos',
      investigatorId: alice,
      deck: cosmosDeck,
      count: 2,
    });

    const [decision] = boardView(context, drawn).decisions;
    expect(decision?.cosmos?.['dancers_mist']).toMatchObject({
      card: { id: mist },
      connects: true,
    });
    expect(decision?.cosmos?.['flight_into_oblivion']).toMatchObject({
      card: { id: flight },
      connects: false,
    });
  });

  it('counts a card as connecting through its priced alternative alone, the Palace taking the cell above', () => {
    const { context, state } = aliceAtIngress({ clues: 2, ingressAt: at(1, 1) })
      .withLocation(palace, blankLocation('hideous_palace'), { revealed: true, at: at(1, 0) })
      .withCard(mist, rightOnly, cosmos)
      .withCard(flight, flightIntoOblivion, cosmos)
      .start();

    const drawn = stateAfter(context, state, {
      type: 'DrawFromCosmos',
      investigatorId: alice,
      deck: cosmosDeck,
      count: 2,
    });

    const [decision] = boardView(context, drawn).decisions;
    expect(decision?.cosmos?.['flight_into_oblivion']).toMatchObject({ connects: true });
  });

  it('shifts the map down to connect above a location in the first row', () => {
    const { context, state } = aliceAtIngress({ clues: 1, ingressAt: at(1, 0) })
      .withCard(flight, aboveOnly, cosmos)
      .start();

    const after = stateAfter(context, state, {
      type: 'DrawFromCosmos',
      investigatorId: alice,
      deck: cosmosDeck,
      count: 1,
    });

    expect(after.board.maps[main]?.layout).toEqual({
      cosmic_ingress: at(1, 1),
      flight_into_oblivion: at(1, 0),
    });
    expect(investigatorOf(after, alice).locationId).toBe(flight);
  });

  it('shifts the map right, empty space along, to connect left of a location in the first column', () => {
    const pathway = instanceId('pathway_into_void');
    const { context, state: initial } = aliceAtIngress({ clues: 1, ingressAt: at(0, 1) })
      .withCard(pathway, cosmosLocation('pathway_into_void', { connect: 'anyDirection' }), cosmos)
      .start();
    const withEmptySpace = stateAfter(context, initial, {
      type: 'PlaceEmptySpace',
      mapId: main,
      at: at(1, 1),
    });

    const after = stateAfter(context, withEmptySpace, {
      type: 'ConnectFromCosmos',
      investigatorId: alice,
      deck: cosmosDeck,
      cardId: pathway,
      at: at(-1, 1),
    });

    expect(after.board.maps[main]).toMatchObject({
      layout: { cosmic_ingress: at(1, 1), pathway_into_void: at(0, 1) },
      emptySpace: [at(2, 1)],
    });
    expect(investigatorOf(after, alice).locationId).toBe(pathway);
  });

  it('offers copies alike once', () => {
    const { context, state } = aliceAtIngress({ clues: 3, ingressAt: at(1, 1) })
      .withCard(mist, rightOnly, cosmos)
      .withCard(instanceId('dancers_mist_2'), rightOnly, cosmos)
      .withCard(flight, aboveOnly, cosmos)
      .start();

    const asked = stateAfter(context, state, {
      type: 'DrawFromCosmos',
      investigatorId: alice,
      deck: cosmosDeck,
      count: 3,
    });

    expect(asked.pending[0]?.options.map((option) => option.id)).toEqual([
      'dancers_mist',
      'flight_into_oblivion',
    ]);
  });

  it.each<{ name: string; count?: number; clues: number; code: string }>([
    { name: 'no card', count: 0, clues: 1, code: 'invalidCosmosDraw' },
    { name: 'more cards than the Cosmos holds', count: 3, clues: 3, code: 'invalidCosmosDraw' },
    { name: 'more clues than alice holds', count: 2, clues: 1, code: 'tooFewTokens' },
    { name: 'a draw without a clue to spend', clues: 0, code: 'tooFewTokens' },
  ])('refuses $name ($code)', ({ count, clues, code }) => {
    const { context, state } = aliceAtIngress({ clues, ingressAt: at(1, 1) })
      .withCard(mist, rightOnly, cosmos)
      .withCard(flight, aboveOnly, cosmos)
      .start();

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
    const { context, state } = aliceAtIngress({ clues: 1, ingressAt: at(1, 1) }).start();

    expect(
      rejectionFrom(context, state, {
        type: 'DrawFromCosmos',
        investigatorId: alice,
        deck: cosmosDeck,
        count: 1,
      }),
    ).toMatchObject({ code: 'nothingToDraw' });
  });

  it.each<{ name: string; position: { nextTo?: InstanceId; at?: GridCell }; code: string }>([
    {
      name: 'into a cell the instruction does not allow',
      position: { at: at(1, 0) },
      code: 'cosmosPositionRefused',
    },
    {
      name: 'next to a location the instruction does not allow',
      position: { nextTo: palace },
      code: 'cosmosPositionRefused',
    },
  ])('refuses a connection $name ($code)', ({ position, code }) => {
    const { context, state } = aliceAtIngress({ clues: 1, ingressAt: at(1, 1) })
      .withLocation(palace, blankLocation('hideous_palace'), { revealed: true, at: at(3, 1) })
      .withCard(mist, rightOnly, cosmos)
      .start();

    expect(
      rejectionFrom(context, state, {
        type: 'ConnectFromCosmos',
        investigatorId: alice,
        deck: cosmosDeck,
        cardId: mist,
        ...position,
      }),
    ).toMatchObject({ code });
  });

  it('refuses to connect a card that is not in the Cosmos', () => {
    const { context, state } = aliceAtIngress({ clues: 1, ingressAt: at(1, 1) })
      .withCard(mist, rightOnly, setAside)
      .start();

    expect(
      rejectionFrom(context, state, {
        type: 'ConnectFromCosmos',
        investigatorId: alice,
        deck: cosmosDeck,
        cardId: mist,
      }),
    ).toMatchObject({ code: 'notInCosmos' });
  });

  it("is the act's action: taking it asks alice how many clues she spends", () => {
    const act = instanceId('the_cosmos_beckons');
    const { context, state } = aliceAtIngress({ clues: 2, ingressAt: at(1, 1) })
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
   * Alice at the Cosmic Ingress in cell (1, 2); the revealed Hideous Palace above it in (1, 1), so
   * the Ingress's cell above is taken and the Palace is the topmost revealed location; the revealed
   * Court in (3, 2), as low as the Ingress, so both are the bottommost.
   */
  const court = instanceId('court_of_the_great_old_ones');
  const infinity = instanceId('infinity_of_darkness');
  const { context, state } = aliceAtIngress({ clues: 1, ingressAt: at(1, 2) })
    .withLocation(palace, blankLocation('hideous_palace'), { revealed: true, at: at(1, 1) })
    .withLocation(court, blankLocation('court_of_the_great_old_ones'), {
      revealed: true,
      at: at(3, 2),
    })
    .withCard(flight, flightIntoOblivion, cosmos)
    .withCard(mist, dancersMist, cosmos)
    .withCard(
      infinity,
      cosmosLocation('infinity_of_darkness', {
        connect: 'below',
        otherwise: { connect: 'bottommostRevealed', price: { pay: 'damage', amount: 2 } },
      }),
      cosmos,
    )
    .start();
  const positionsOf = (cardId: InstanceId) =>
    cosmosPositions(context, state, investigatorOf(state, alice), cardId).map(
      ({ nextTo, direction, atCost }) => `${nextTo} ${direction}${atCost ? ' at cost' : ''}`,
    );

  it.each<{ card: string; cardId: InstanceId; positions: string[] }>([
    {
      card: "Flight into Oblivion: the Ingress's cell above is taken, so only beside or above the Palace, at a cost",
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
    {
      card: 'Infinity of Darkness: below for free, around both bottommost locations at a cost',
      cardId: infinity,
      positions: [
        'cosmic_ingress below',
        'cosmic_ingress right at cost',
        'cosmic_ingress left at cost',
        'court_of_the_great_old_ones right at cost',
        'court_of_the_great_old_ones left at cost',
        'court_of_the_great_old_ones above at cost',
        'court_of_the_great_old_ones below at cost',
      ],
    },
  ])('$card', ({ cardId, positions }) => {
    expect(positionsOf(cardId)).toEqual(positions);
  });
});

describe("where Return to Before the Black Throne's Cosmos locations may connect (cosmosPositions)", () => {
  /**
   * Alice at the Cosmic Ingress in cell (1, 1), with empty space left of it in (0, 1) and above it
   * in (1, 0); the revealed Hideous Palace in (0, 2), the leftmost location; The Black Throne
   * revealed in `throneAt` and the revealed Court in `courtAt` when named. The drawn card prints
   * `instruction`.
   */
  function positionsFor(
    instruction: CosmosInstruction,
    { throneAt, courtAt }: { throneAt?: GridCell; courtAt?: GridCell } = {},
  ): string[] {
    const court = instanceId('court_of_the_great_old_ones');
    const drawn = instanceId('drawn_location');
    const throne = instanceId('the_black_throne');
    const builder = aliceAtIngress({ clues: 1, ingressAt: at(1, 1) })
      .withLocation(palace, blankLocation('hideous_palace'), { revealed: true, at: at(0, 2) })
      .withCard(drawn, cosmosLocation('drawn_location', instruction), cosmos);
    const withThrone =
      throneAt === undefined
        ? builder
        : builder.withLocation(throne, blankLocation('the_black_throne'), {
            revealed: true,
            at: throneAt,
          });
    const { context, state: initial } = (
      courtAt === undefined
        ? withThrone
        : withThrone.withLocation(court, blankLocation('court_of_the_great_old_ones'), {
            revealed: true,
            at: courtAt,
          })
    ).start();
    const state = [at(0, 1), at(1, 0)].reduce(
      (before, cell) =>
        stateAfter(context, before, { type: 'PlaceEmptySpace', mapId: main, at: cell }),
      initial,
    );
    return cosmosPositions(context, state, investigatorOf(state, alice), drawn).map(
      ({ nextTo, direction }) => `${nextTo} ${direction}`,
    );
  }

  it('lets Nightmare Breach connect beside or above the Ingress only where empty space lies, not onto the free cell below', () => {
    expect(positionsFor({ connect: 'anyDirectionOntoEmptySpace' })).toEqual([
      'cosmic_ingress left',
      'cosmic_ingress above',
    ]);
  });

  it('lets Winding Gulf connect on every side of the Palace, the leftmost revealed location, empty space giving way', () => {
    expect(positionsFor({ connect: 'leftmostRevealed' })).toEqual([
      'hideous_palace right',
      'hideous_palace left',
      'hideous_palace above',
      'hideous_palace below',
    ]);
  });

  it.each<{ throne: string; throneAt?: GridCell; courtAt?: GridCell; positions: string[] }>([
    {
      throne: 'three cards right of the Ingress',
      throneAt: at(4, 1),
      positions: ['cosmic_ingress right'],
    },
    {
      throne: 'two cards right of and two below the Ingress, as near to both sides',
      throneAt: at(3, 3),
      positions: ['cosmic_ingress right', 'cosmic_ingress below'],
    },
    {
      throne: 'three cards right of the Ingress, the Court taking the cell right of it, so nowhere',
      throneAt: at(4, 1),
      courtAt: at(2, 1),
      positions: [],
    },
    {
      throne: 'not on the map',
      positions: [
        'cosmic_ingress right',
        'cosmic_ingress left',
        'cosmic_ingress above',
        'cosmic_ingress below',
      ],
    },
  ])(
    'lets Interstellar Abyss connect on the side of the Ingress nearest to The Black Throne, $throne',
    ({ throneAt, courtAt, positions }) => {
      expect(
        positionsFor(
          { connect: { nearestTo: cardCode('the_black_throne') } },
          { throneAt, courtAt },
        ),
      ).toEqual(positions);
    },
  );
});
