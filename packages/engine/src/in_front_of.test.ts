import { describe, expect, it } from 'vitest';
import {
  blankAct,
  blankEnemy,
  blankLocation,
  checkInvariants,
  instanceId,
  investigatorId,
  mapId,
  neighbours,
  newGame,
  PlayTable,
  replay,
  setAside,
  type Command,
} from './index';
import { rejectionFrom, rejectionOf, runFrom, stateAfter } from '../test/utils';

const alice = investigatorId('alice');
const bob = investigatorId('bob');
const main = mapId('main');
const circle = instanceId('witches_circle');
const mine = instanceId('abandoned_mine');
const barn = instanceId('overgrown_barn');
const house = instanceId('hermits_house');
const act = instanceId('lost_in_the_woods');
const ghoul = instanceId('ghoul');

/**
 * The Witching Hour's act 1: "Locations in front of you are connected to one another. You cannot
 * enter locations in front of other investigators."
 */
const lostInTheWoods = blankAct('lost_in_the_woods', {
  connections: { link: 'inFront' },
  restrictions: [{ cannot: 'moveInto', of: 'inFrontOfOthers' }],
});

/**
 * Alice and Bob at the revealed Witches' Circle, with three woods set aside and no connection
 * printed between any of them; with `withAct`, Lost in the Woods is the act.
 */
const woods = ({ withAct }: { withAct: boolean }) => {
  const table = newGame()
    .withLocation(circle, blankLocation('witches_circle'), { revealed: true })
    .withCard(mine, blankLocation('abandoned_mine'), setAside)
    .withCard(barn, blankLocation('overgrown_barn'), setAside)
    .withCard(house, blankLocation('hermits_house'), setAside)
    .withInvestigator(alice, { locationId: circle })
    .withInvestigator(bob, { locationId: circle });
  return withAct ? table.withAct(act, lostInTheWoods) : table;
};

/** The mine and the barn in front of Alice, the house in front of Bob. */
const aliceGetsMineAndBarnBobGetsHouse: Command[] = [
  { type: 'PutLocationIntoPlay', locationId: mine, mapId: main, inFrontOf: alice },
  { type: 'PutLocationIntoPlay', locationId: barn, mapId: main, inFrontOf: alice },
  { type: 'PutLocationIntoPlay', locationId: house, mapId: main, inFrontOf: bob },
];

describe('a location put into play in front of an investigator', () => {
  it('lies in front of them on its map, unrevealed', () => {
    const { context, state: initial } = woods({ withAct: false }).start();

    const { state, events } = runFrom(context, initial, [
      { type: 'PutLocationIntoPlay', locationId: mine, mapId: main, inFrontOf: alice },
    ]);

    expect(state.cards[mine]).toMatchObject({
      zone: { kind: 'location', mapId: main },
      faceUp: false,
      inFrontOf: alice,
    });
    expect(events.map((event) => event.type)).toEqual(['CardMoved', 'LocationPutInFrontOf']);
    expect(checkInvariants(state)).toEqual([]);
    expect(replay(events, initial)).toEqual(state);
  });

  it('is in front of no one any more once it leaves play', () => {
    const { context, state } = woods({ withAct: false }).start();

    const removed = stateAfter(context, state, ...aliceGetsMineAndBarnBobGetsHouse, {
      type: 'RemoveLocation',
      locationId: barn,
      moveTo: circle,
      to: setAside,
    });

    expect(removed.cards[barn]?.inFrontOf).toBeUndefined();
  });

  it('is refused in front of an investigator who is not in the game', () => {
    const { context, state } = woods({ withAct: false }).start();
    const carol = investigatorId('carol');

    expect(
      rejectionFrom(context, state, {
        type: 'PutLocationIntoPlay',
        locationId: mine,
        mapId: main,
        inFrontOf: carol,
      }),
    ).toEqual({ code: 'unknownInvestigator', investigatorId: carol });
  });

  it('is refused in front of an investigator who resigned', () => {
    const { context, state } = woods({ withAct: false }).start();
    const resigned = stateAfter(context, state, {
      type: 'Resign',
      investigatorId: bob,
      immediately: true,
    });

    expect(
      rejectionFrom(context, resigned, {
        type: 'PutLocationIntoPlay',
        locationId: house,
        mapId: main,
        inFrontOf: bob,
      }),
    ).toEqual({ code: 'investigatorNotActive', investigatorId: bob });
  });

  it('shows whom it lies in front of on the board', () => {
    const table = PlayTable.start(woods({ withAct: false }));
    aliceGetsMineAndBarnBobGetsHouse.forEach((command) => table.play(command));

    expect(table.board.location(house).inFrontOf).toBe(bob);
    expect(table.board.location(circle).inFrontOf).toBeUndefined();
  });
});

describe('locations in front of you are connected to one another (Lost in the Woods)', () => {
  it.each([
    { act: 'Lost in the Woods', withAct: true, fromMine: [barn] },
    { act: 'no such act', withAct: false, fromMine: [] },
  ])(
    'connects the mine to the barn in front of Alice, never to Bob’s house, with $act',
    ({ withAct, fromMine }) => {
      const { context, state } = woods({ withAct }).start();

      const lanes = stateAfter(context, state, ...aliceGetsMineAndBarnBobGetsHouse);

      expect(neighbours(context, lanes, mine)).toEqual(fromMine);
    },
  );
});

describe('you cannot enter locations in front of other investigators (Lost in the Woods)', () => {
  it('refuses Alice the move action into Bob’s house, connected to her place', () => {
    const table = PlayTable.start(
      woods({ withAct: true }).withConnection(circle, house).withTurnOf(alice),
    );
    aliceGetsMineAndBarnBobGetsHouse.forEach((command) => table.play(command));

    expect(rejectionOf(() => table.moveTo(alice, house))).toEqual({
      code: 'restricted',
      cannot: 'moveInto',
      locationId: house,
      cardId: act,
    });
  });

  it('refuses Alice a card effect that moves her into Bob’s house', () => {
    const { context, state } = woods({ withAct: true }).start();
    const lanes = stateAfter(context, state, ...aliceGetsMineAndBarnBobGetsHouse);

    expect(
      rejectionFrom(context, lanes, {
        type: 'MoveInvestigator',
        investigatorId: alice,
        to: house,
        ignoreConnections: true,
      }),
    ).toEqual({ code: 'restricted', cannot: 'moveInto', locationId: house, cardId: act });
  });

  it.each([
    { who: 'Alice', mover: alice, to: barn, lane: 'her own barn' },
    { who: 'Bob', mover: bob, to: house, lane: 'his own house' },
  ])('lets $who into $lane', ({ mover, to }) => {
    const { context, state } = woods({ withAct: true }).start();

    const moved = stateAfter(context, state, ...aliceGetsMineAndBarnBobGetsHouse, {
      type: 'MoveInvestigator',
      investigatorId: mover,
      to,
      ignoreConnections: true,
    });

    expect(moved.investigators.find((inv) => inv.id === mover)?.locationId).toBe(to);
  });

  it('lets Alice back from her barn into the Witches’ Circle, in front of no one', () => {
    const { context, state } = woods({ withAct: true }).start();
    const inBarn = stateAfter(context, state, ...aliceGetsMineAndBarnBobGetsHouse, {
      type: 'MoveInvestigator',
      investigatorId: alice,
      to: barn,
      ignoreConnections: true,
    });

    const back = stateAfter(context, inBarn, {
      type: 'MoveInvestigator',
      investigatorId: alice,
      to: circle,
      ignoreConnections: true,
    });

    expect(back.investigators.find((inv) => inv.id === alice)?.locationId).toBe(circle);
  });

  it('lets an enemy a card moves into Bob’s house go there', () => {
    const table = PlayTable.start(
      woods({ withAct: true }).withCard(ghoul, blankEnemy('ghoul'), setAside),
    );
    aliceGetsMineAndBarnBobGetsHouse.forEach((command) => table.play(command));
    table.play({ type: 'SpawnEnemy', enemyId: ghoul, at: mine });

    table.moveEnemy(ghoul, house);

    expect(table.state.cards[ghoul]?.zone).toEqual({ kind: 'atLocation', locationId: house });
  });

  it('lets Alice into Bob’s house once no card forbids it', () => {
    const { context, state } = woods({ withAct: false }).start();

    const moved = stateAfter(context, state, ...aliceGetsMineAndBarnBobGetsHouse, {
      type: 'MoveInvestigator',
      investigatorId: alice,
      to: house,
      ignoreConnections: true,
    });

    expect(moved.investigators.find((inv) => inv.id === alice)?.locationId).toBe(house);
  });

  it('shows the move into Bob’s house forbidden on Alice’s turn, not into her own woods', () => {
    const table = PlayTable.start(woods({ withAct: true }).withTurnOf(alice));
    aliceGetsMineAndBarnBobGetsHouse.forEach((command) => table.play(command));

    expect(table.board.location(house).forbidden).toEqual(['moveInto']);
    expect(table.board.location(barn).forbidden).toBeUndefined();
  });
});
