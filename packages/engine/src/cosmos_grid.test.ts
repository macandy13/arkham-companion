import { describe, expect, it } from 'vitest';
import {
  atLocation,
  blankAgenda,
  blankEnemy,
  blankLocation,
  boardView,
  cardCode,
  checkInvariants,
  instanceId,
  investigatorId,
  mapId,
  neighbours,
  newGame,
  replay,
  setAside,
  zoneOf,
  type Command,
  type InstanceId,
  type GridCell,
  type Rejection,
} from './index';
import { rejectionFrom, runFrom, stateAfter } from '../test/utils';
import { distance } from './board';

const alice = investigatorId('alice');
const main = mapId('main');
const ingress = instanceId('cosmic_ingress');
const gate = instanceId('cosmic_gate');
const pathway = instanceId('pathway_into_void');
const agenda = instanceId('wheel_of_fortune');

/** One card step on the grid: 3 cells. */
const step = 3;
const at = (column: number, row: number): GridCell => ({ column: column * step, row: row * step });

/** "Each location is connected to each location adjacent to it." */
const wheelOfFortune = blankAgenda('wheel_of_fortune', null, { connections: { link: 'adjacent' } });

describe('locations connected to each adjacent location (connections adjacent)', () => {
  /**
   * Alice at the Cosmic Ingress in the middle cell (1, 1), no printed connections; the Cosmic Gate
   * at `gateAt` and the Pathway into Void set aside; with `withAgenda`, Wheel of Fortune is the
   * agenda.
   */
  const cosmos = ({ gateAt, withAgenda }: { gateAt: GridCell; withAgenda: boolean }) => {
    const table = newGame()
      .withLocation(ingress, blankLocation('cosmic_ingress'), { revealed: true, at: at(1, 1) })
      .withLocation(gate, blankLocation('cosmic_gate'), { revealed: true, at: gateAt })
      .withCard(pathway, blankLocation('pathway_into_void'), setAside)
      .withInvestigator(alice, { locationId: ingress });
    return withAgenda ? table.withAgenda(agenda, wheelOfFortune) : table;
  };

  it.each<{ where: string; gateAt: GridCell; connected: boolean }>([
    { where: 'to the right', gateAt: at(2, 1), connected: true },
    { where: 'to the left', gateAt: at(0, 1), connected: true },
    { where: 'above', gateAt: at(1, 0), connected: true },
    { where: 'below', gateAt: at(1, 2), connected: true },
    { where: 'diagonally', gateAt: at(2, 2), connected: false },
    { where: 'two steps away', gateAt: at(3, 1), connected: false },
  ])(
    'connects the Cosmic Ingress to the Cosmic Gate $where: $connected',
    ({ gateAt, connected }) => {
      const { context, state } = cosmos({ gateAt, withAgenda: true }).start();

      expect(neighbours(context, state, ingress)).toEqual(connected ? [gate] : []);
    },
  );

  it('connects nothing across empty space, which is no location', () => {
    const { context, state: initial } = cosmos({ gateAt: at(3, 1), withAgenda: true }).start();

    const { state } = runFrom(context, initial, [
      { type: 'PlaceEmptySpace', mapId: main, at: at(2, 1) },
    ]);

    expect(neighbours(context, state, ingress)).toEqual([]);
  });

  it('connects nothing without the agenda in play', () => {
    const { context, state } = cosmos({ gateAt: at(2, 1), withAgenda: false }).start();

    expect(neighbours(context, state, ingress)).toEqual([]);
  });

  it('keeps connecting after The Final Countdown has advanced and left no agenda', () => {
    const finalCountdown = blankAgenda('the_final_countdown', null, {
      connections: { link: 'adjacent' },
      goesOnWithoutAgenda: { doomOn: cardCode('azathoth') },
    });
    const { context, state: initial } = cosmos({ gateAt: at(2, 1), withAgenda: false })
      .withAgenda(instanceId('the_final_countdown'), finalCountdown)
      .start();

    const { state } = runFrom(context, initial, [{ type: 'Advance', deck: 'agenda' }]);

    expect(neighbours(context, state, ingress)).toEqual([gate]);
  });

  it('connects a location put into play next to another at once', () => {
    const { context, state: initial } = cosmos({ gateAt: at(2, 2), withAgenda: true }).start();

    const { state } = runFrom(context, initial, [
      { type: 'PutLocationIntoPlay', locationId: pathway, mapId: main, at: at(1, 0) },
    ]);

    expect(neighbours(context, state, ingress)).toEqual([pathway]);
  });
});

describe('empty space', () => {
  /** Alice at the Cosmic Ingress in cell (1, 1), the Pathway into Void set aside. */
  const cosmos = () =>
    newGame()
      .withLocation(ingress, blankLocation('cosmic_ingress'), { revealed: true, at: at(1, 1) })
      .withCard(pathway, blankLocation('pathway_into_void'), setAside)
      .withInvestigator(alice, { locationId: ingress });

  it('lies in the cell it is placed in, and replays to the same state', () => {
    const { context, state: initial } = cosmos().start();

    const { state, events } = runFrom(context, initial, [
      { type: 'PlaceEmptySpace', mapId: main, at: at(0, 0) },
      { type: 'PlaceEmptySpace', mapId: main, at: at(1, 0) },
    ]);

    expect(state.board.maps[main]?.emptySpace).toEqual([at(0, 0), at(1, 0)]);
    expect(checkInvariants(state)).toEqual([]);
    expect(replay(events, initial)).toEqual(state);
  });

  it('shows in its cells on the map the screen draws', () => {
    const { context, state: initial } = cosmos().start();

    const { state } = runFrom(context, initial, [
      { type: 'PlaceEmptySpace', mapId: main, at: at(0, 0) },
      { type: 'PlaceEmptySpace', mapId: main, at: at(2, 1) },
    ]);

    const [map] = boardView(context, state).maps;
    expect(map?.emptySpace).toEqual([at(0, 0), at(2, 1)]);
  });

  it('is taken away again', () => {
    const { context, state: initial } = cosmos().start();

    const { state } = runFrom(context, initial, [
      { type: 'PlaceEmptySpace', mapId: main, at: at(0, 0) },
      { type: 'RemoveEmptySpace', mapId: main, at: at(0, 0) },
    ]);

    expect(state.board.maps[main]?.emptySpace).toEqual([]);
  });

  it('gives way to a location put into play in its cell', () => {
    const { context, state: initial } = cosmos().start();

    const { state, events } = runFrom(context, initial, [
      { type: 'PlaceEmptySpace', mapId: main, at: at(1, 0) },
      { type: 'PutLocationIntoPlay', locationId: pathway, mapId: main, at: at(1, 0) },
    ]);

    expect(state.board.maps[main]?.emptySpace).toEqual([]);
    expect(state.board.maps[main]?.layout[pathway]).toEqual(at(1, 0));
    expect(events.map((event) => event.type).slice(-3)).toEqual([
      'CardMoved',
      'EmptySpaceRemoved',
      'LayoutCellSet',
    ]);
  });

  it.each<{ name: string; command: Command; rejection: Rejection }>([
    {
      name: 'empty space where a location is',
      command: { type: 'PlaceEmptySpace', mapId: main, at: at(1, 1) },
      rejection: { code: 'cellOccupied', mapId: main, column: 3, row: 3 },
    },
    {
      name: 'a location where a location is',
      command: { type: 'PutLocationIntoPlay', locationId: pathway, mapId: main, at: at(1, 1) },
      rejection: { code: 'cellOccupied', mapId: main, column: 3, row: 3 },
    },
    {
      name: 'empty space in a cell off the grid',
      command: { type: 'PlaceEmptySpace', mapId: main, at: { column: -3, row: 0 } },
      rejection: { code: 'invalidEmptySpaceCell', mapId: main, column: -3, row: 0 },
    },
    {
      name: 'taking away empty space where there is none',
      command: { type: 'RemoveEmptySpace', mapId: main, at: at(0, 0) },
      rejection: { code: 'noEmptySpace', mapId: main, column: 0, row: 0 },
    },
  ])('refuses $name', ({ command, rejection }) => {
    const { context, state } = cosmos().start();

    expect(rejectionFrom(context, state, command)).toEqual(rejection);
  });

  it('refuses empty space where empty space already is', () => {
    const { context, state: initial } = cosmos().start();
    const { state } = runFrom(context, initial, [
      { type: 'PlaceEmptySpace', mapId: main, at: at(0, 0) },
    ]);

    expect(
      rejectionFrom(context, state, { type: 'PlaceEmptySpace', mapId: main, at: at(0, 0) }),
    ).toEqual({ code: 'cellOccupied', mapId: main, column: 0, row: 0 });
  });
});

describe('distance across empty space', () => {
  /**
   * Alice at the Cosmic Ingress in cell (0, 1) and the Cosmic Gate in `gateAt`, empty space in
   * `emptySpace`; with `withAgenda`, Wheel of Fortune connects adjacent locations.
   */
  const cosmos = ({
    gateAt,
    emptySpace,
    withAgenda,
  }: {
    gateAt: GridCell;
    emptySpace: GridCell[];
    withAgenda: boolean;
  }) => {
    const table = newGame()
      .withLocation(ingress, blankLocation('cosmic_ingress'), { revealed: true, at: at(0, 1) })
      .withLocation(gate, blankLocation('cosmic_gate'), { revealed: true, at: gateAt })
      .withInvestigator(alice, { locationId: ingress });
    const { context, state } = (
      withAgenda ? table.withAgenda(agenda, wheelOfFortune) : table
    ).start();
    return {
      context,
      state: runFrom(
        context,
        state,
        emptySpace.map((cell): Command => ({ type: 'PlaceEmptySpace', mapId: main, at: cell })),
      ).state,
    };
  };

  it.each<{
    name: string;
    gateAt: GridCell;
    emptySpace: GridCell[];
    withAgenda: boolean;
    distance: number;
  }>([
    { name: 'next to it', gateAt: at(1, 1), emptySpace: [], withAgenda: true, distance: 1 },
    {
      name: 'one empty space between',
      gateAt: at(2, 1),
      emptySpace: [at(1, 1)],
      withAgenda: true,
      distance: 2,
    },
    {
      name: 'two empty spaces between',
      gateAt: at(3, 1),
      emptySpace: [at(1, 1), at(2, 1)],
      withAgenda: true,
      distance: 3,
    },
    {
      name: 'around a corner of empty space',
      gateAt: at(1, 0),
      emptySpace: [at(0, 0)],
      withAgenda: true,
      distance: 2,
    },
    {
      name: 'a gap with no empty space',
      gateAt: at(2, 1),
      emptySpace: [],
      withAgenda: true,
      distance: Infinity,
    },
    {
      name: 'empty space between without the agenda',
      gateAt: at(2, 1),
      emptySpace: [at(1, 1)],
      withAgenda: false,
      distance: Infinity,
    },
  ])(
    'counts the Cosmic Gate $distance away from the Ingress: $name',
    ({ gateAt, emptySpace, withAgenda, distance: expected }) => {
      const { context, state } = cosmos({ gateAt, emptySpace, withAgenda });

      expect(distance(context, state, ingress, gate)).toBe(expected);
    },
  );

  it('counts empty space after The Final Countdown has advanced and left no agenda', () => {
    const finalCountdown = blankAgenda('the_final_countdown', null, {
      connections: { link: 'adjacent' },
      goesOnWithoutAgenda: { doomOn: cardCode('azathoth') },
    });
    const { context, state: initial } = newGame()
      .withLocation(ingress, blankLocation('cosmic_ingress'), { revealed: true, at: at(0, 1) })
      .withLocation(gate, blankLocation('cosmic_gate'), { revealed: true, at: at(2, 1) })
      .withInvestigator(alice, { locationId: ingress })
      .withAgenda(instanceId('the_final_countdown'), finalCountdown)
      .start();

    const { state } = runFrom(context, initial, [
      { type: 'PlaceEmptySpace', mapId: main, at: at(1, 1) },
      { type: 'Advance', deck: 'agenda' },
    ]);

    expect(distance(context, state, ingress, gate)).toBe(2);
  });

  it('lets nobody move into empty space: the move between still needs a connection', () => {
    const { context, state } = cosmos({
      gateAt: at(2, 1),
      emptySpace: [at(1, 1)],
      withAgenda: true,
    });

    expect(neighbours(context, state, ingress)).toEqual([]);
  });
});

describe('a hunter in the Cosmos', () => {
  const palace = instanceId('hideous_palace');
  const court = instanceId('court_of_the_great_old_ones');
  const throne = instanceId('the_black_throne');
  const bob = investigatorId('bob');
  const hunter = instanceId('hunter');

  /**
   * Under Wheel of Fortune: alice at the Cosmic Ingress (0, 1), the hunter at the Cosmic Gate
   * (2, 1), and a way round from the Gate down through the Hideous Palace (2, 2) and the Court
   * (1, 2) to bob at the Black Throne (0, 2), just below alice. With `emptySpace`, empty space lies
   * in (1, 1) between the Ingress and the Gate: alice is then 2 away, bob still 3.
   */
  const cosmos = ({ emptySpace }: { emptySpace: boolean }) => {
    const { context, state } = newGame()
      .withAgenda(agenda, wheelOfFortune)
      .withLocation(ingress, blankLocation('cosmic_ingress'), { revealed: true, at: at(0, 1) })
      .withLocation(gate, blankLocation('cosmic_gate'), { revealed: true, at: at(2, 1) })
      .withLocation(palace, blankLocation('hideous_palace'), { revealed: true, at: at(2, 2) })
      .withLocation(court, blankLocation('court_of_the_great_old_ones'), {
        revealed: true,
        at: at(1, 2),
      })
      .withLocation(throne, blankLocation('the_black_throne'), { revealed: true, at: at(0, 2) })
      .withInvestigator(alice, { locationId: ingress })
      .withInvestigator(bob, { locationId: throne })
      .withCard(hunter, blankEnemy('hunter', { keywords: [{ name: 'hunter' }] }), atLocation(gate))
      .start();
    if (!emptySpace) return { context, state };
    return {
      context,
      state: stateAfter(context, state, { type: 'PlaceEmptySpace', mapId: main, at: at(1, 1) }),
    };
  };

  it.each<{ name: string; emptySpace: boolean; endsAt: InstanceId }>([
    {
      name: 'heads for bob along the locations while no empty space lies between',
      emptySpace: false,
      endsAt: palace,
    },
    {
      name: 'picks alice, nearer across empty space, and stays, as no location step brings it nearer',
      emptySpace: true,
      endsAt: gate,
    },
  ])('$name', ({ emptySpace, endsAt }) => {
    const { context, state } = cosmos({ emptySpace });

    const after = stateAfter(context, state, { type: 'MoveHunters' });

    expect(zoneOf(after, hunter)).toEqual(atLocation(endsAt));
  });
});
