import { describe, expect, it } from 'vitest';
import {
  atLocation,
  blankAct,
  blankAgenda,
  attachedTo,
  blankAsset,
  blankEnemy,
  blankLocation,
  blankTreachery,
  engagedWith,
  checkInvariants,
  emptyState,
  encounterDeck,
  explorationDeck,
  scenarioDeck,
  encounterDiscard,
  fixed,
  cardCode,
  instanceId,
  investigatorId,
  mapId,
  moveLocationOnMap,
  neighbours,
  newGame,
  openConnections,
  perInvestigator,
  replay,
  requireInvestigator,
  shortestPaths,
  trait,
  type CardStats,
  type Command,
  PlayTable,
  type InstanceId,
  type Rejection,
  type Zone,
} from './index';
import { edge, idsIn, rejectionFrom, rejectionOf, runFrom, stateAfter } from '../test/utils';

const main = mapId('main');
const annex = mapId('annex');
const study = instanceId('study');
const hall = instanceId('hall');
const cellar = instanceId('cellar');
const attic = instanceId('attic');
const ghoul = instanceId('ghoul');

const studyCard = blankLocation('study');
/** Shows 2 clues per investigator when revealed. */
const hallCard = blankLocation('hall', { clues: perInvestigator(2) });
/** Shows 1 clue when revealed, whatever the player count. */
const cellarCard = blankLocation('cellar', { clues: fixed(1) });
const atticCard = blankLocation('attic');
const ghoulCard = blankEnemy('ghoul');

const setAside: Zone = { kind: 'setAside' };

/** Two maps: study and hall on main, cellar on annex; attic and a ghoul set aside; two investigators. */
const table = newGame()
  .withLocation(study, studyCard)
  .withLocation(hall, hallCard)
  .withLocation(cellar, cellarCard, { map: annex })
  .withCard(attic, atticCard, setAside)
  .withCard(ghoul, ghoulCard, setAside)
  .withInvestigator(investigatorId('alice'))
  .withInvestigator(investigatorId('bob'));

describe('AddConnection', () => {
  it('adds an undirected edge that works in both directions', () => {
    const { context, state } = table.start();

    const next = stateAfter(context, state, {
      type: 'AddConnection',
      mapId: main,
      from: study,
      to: hall,
    });

    expect(neighbours(context, next, study)).toEqual([hall]);
    expect(neighbours(context, next, hall)).toEqual([study]);
  });

  it('adds a one-way edge that only works from its source', () => {
    const { context, state } = table.start();

    const next = stateAfter(context, state, {
      type: 'AddConnection',
      mapId: main,
      from: study,
      to: hall,
      oneWay: true,
    });

    expect(neighbours(context, next, study)).toEqual([hall]);
    expect(neighbours(context, next, hall)).toEqual([]);
  });

  it('stores the edge on the map named by the command, even when it ends on another map', () => {
    const { context, state } = table.start();

    const next = stateAfter(context, state, {
      type: 'AddConnection',
      mapId: annex,
      from: hall,
      to: cellar,
    });

    expect(next.board.maps[annex]?.connections).toEqual([edge('hall', 'cellar')]);
    expect(next.board.maps[main]?.connections).toEqual([]);
  });

  it.each([
    ['an edge that already exists', { from: study, to: hall }],
    ['the same edge reversed', { from: hall, to: study }],
    ['the same edge on another map', { from: study, to: hall, mapId: annex }],
  ] as const)('rejects %s', (_name, command) => {
    const { context, state } = table.withConnection(study, hall).start();

    const rejection = rejectionFrom(context, state, {
      type: 'AddConnection',
      mapId: main,
      ...command,
    });

    expect(rejection).toEqual({
      code: 'duplicateConnection',
      from: command.from,
      to: command.to,
    });
  });

  it.each([
    ['a location to itself', { from: study, to: study }, { code: 'selfConnection', cardId: study }],
    [
      'a card that is not a location',
      { from: study, to: ghoul },
      { code: 'notALocation', cardId: ghoul },
    ],
    [
      'an unknown card',
      { from: study, to: instanceId('nowhere') },
      { code: 'unknownCard', cardId: 'nowhere' },
    ],
  ] as const)('rejects connecting %s', (_name, ends, expected) => {
    const { context, state } = table.start();

    const rejection = rejectionFrom(context, state, {
      type: 'AddConnection',
      mapId: main,
      ...ends,
    });

    expect(rejection).toEqual(expected);
  });

  it('rejects an edge for an unknown map', () => {
    const { context, state } = table.start();

    const rejection = rejectionFrom(context, state, {
      type: 'AddConnection',
      mapId: mapId('nowhere'),
      from: study,
      to: hall,
    });

    expect(rejection).toEqual({ code: 'unknownMap', mapId: 'nowhere' });
  });

  it('keeps an edge to a set-aside location inactive until it enters play', () => {
    const { context, state } = table.start();

    const connected = stateAfter(context, state, {
      type: 'AddConnection',
      mapId: main,
      from: study,
      to: attic,
    });

    const inPlay = stateAfter(context, connected, {
      type: 'ManualAdjust',
      adjustment: { kind: 'moveCard', cardId: attic, to: { kind: 'location', mapId: annex } },
    });

    expect(neighbours(context, connected, study)).toEqual([]);
    expect(neighbours(context, inPlay, study)).toEqual([attic]);
  });
});

describe('ConnectUntil', () => {
  const connectStudyAndHall: Command = {
    type: 'ConnectUntil',
    from: study,
    to: hall,
    until: 'round',
  };

  it('connects the study and the hall both ways until the round ends', () => {
    const alice = investigatorId('alice');
    const played = PlayTable.start(
      newGame()
        .withLocation(study, studyCard, { revealed: true })
        .withLocation(hall, hallCard, { revealed: true })
        .withInvestigator(alice, { locationId: study })
        .withTurnOf(alice),
    );

    played.play(connectStudyAndHall);

    expect(neighbours(played.ctx, played.state, study)).toEqual([hall]);
    expect(neighbours(played.ctx, played.state, hall)).toEqual([study]);
    played.endTurn(alice);
    while (!played.events.some(({ type }) => type === 'RoundEnded')) played.nextPhase();
    expect(neighbours(played.ctx, played.state, study)).toEqual([]);
  });

  it('connects the study and the hall past the round’s end until the next act when it lasts for the act', () => {
    const alice = investigatorId('alice');
    const played = PlayTable.start(
      newGame()
        .withLocation(study, studyCard, { revealed: true })
        .withLocation(hall, hallCard, { revealed: true })
        .withAgenda(instanceId('agenda_one'), blankAgenda('agenda_one', fixed(9)))
        .withAgenda(instanceId('agenda_two'), blankAgenda('agenda_two', fixed(9)))
        .withAct(instanceId('act_one'), blankAct('act_one', { stage: { number: 1 } }))
        .withAct(instanceId('act_two'), blankAct('act_two', { stage: { number: 2 } }))
        .withInvestigator(alice, { locationId: study })
        .withTurnOf(alice),
    );
    played.play({ ...connectStudyAndHall, until: 'act' });

    played.endTurn(alice);
    while (!played.events.some(({ type }) => type === 'RoundEnded')) played.nextPhase();
    expect(neighbours(played.ctx, played.state, study)).toEqual([hall]);
    played.play({ type: 'Advance', deck: 'agenda' });
    expect(neighbours(played.ctx, played.state, hall)).toEqual([study]);
    played.play({ type: 'Advance', deck: 'act' });

    expect(neighbours(played.ctx, played.state, study)).toEqual([]);
  });

  it.each([
    { name: 'study', left: study },
    { name: 'hall', left: hall },
  ])(
    'is over once the $name leaves play, also when it comes back in the same round',
    ({ left }) => {
      const { context, state } = table.start();

      const back = stateAfter(
        context,
        state,
        connectStudyAndHall,
        { type: 'MoveCard', cardId: left, to: setAside },
        { type: 'PutLocationIntoPlay', locationId: left, mapId: main },
      );

      expect(neighbours(context, back, study)).toEqual([]);
    },
  );

  it.each([
    { name: 'the players connected by hand', printed: [], byHand: true },
    { name: 'the study prints one way', printed: ['square' as const], byHand: false },
  ])('is one connection with the one $name', ({ printed, byHand }) => {
    const unconnected = newGame()
      .withLocation(study, blankLocation('study', { symbol: 'circle', connectsTo: printed }))
      .withLocation(hall, blankLocation('hall', { symbol: 'square' }));
    const connected = byHand ? unconnected.withConnection(study, hall) : unconnected;
    const { context, state } = connected.start();

    const after = stateAfter(context, state, connectStudyAndHall);

    expect(openConnections(context, after)).toEqual([{ from: study, to: hall, oneWay: false }]);
  });

  it.each([
    { to: study, name: 'itself' },
    { to: attic, name: 'the attic, which is set aside' },
  ])('does nothing between the study and $name', ({ to }) => {
    const played = PlayTable.start(table);

    played.play({ ...connectStudyAndHall, to });

    expect(played.state.meta.lastingConnections).toBeUndefined();
  });
});

describe('RemoveConnection', () => {
  it('removes an undirected edge given in the opposite direction', () => {
    const { context, state } = table.withConnection(study, hall).start();

    const next = stateAfter(context, state, {
      type: 'RemoveConnection',
      from: hall,
      to: study,
    });

    expect(next.board.maps[main]?.connections).toEqual([]);
  });

  it('removes a cross-map edge from the map that owns it', () => {
    const { context, state } = table.withConnection(hall, cellar).start();

    const next = stateAfter(context, state, {
      type: 'RemoveConnection',
      from: cellar,
      to: hall,
    });

    expect(next.board.maps[main]?.connections).toEqual([]);
  });

  it('does not remove a one-way edge with an undirected command', () => {
    const { context, state } = table.withConnection(study, hall, { oneWay: true }).start();

    const rejection = rejectionFrom(context, state, {
      type: 'RemoveConnection',
      from: study,
      to: hall,
    });

    expect(rejection).toEqual({ code: 'connectionNotFound', from: study, to: hall });
  });
});

describe('connections at start', () => {
  it('rejects starting connections that repeat an edge, even across maps', () => {
    const rejection = rejectionOf(() =>
      table.withConnection(study, hall).withConnection(hall, study, { map: annex }).start(),
    );

    expect(rejection).toEqual({ code: 'duplicateConnection', from: hall, to: study });
  });

  it('keeps the book layout cells of the starting locations, per map', () => {
    const { state } = newGame()
      .withLocation(study, studyCard, { at: { column: 0, row: 0 } })
      .withLocation(cellar, cellarCard, { map: annex, at: { column: 1, row: 2 } })
      .start();

    expect(state.board.maps[main]?.layout).toEqual({ [study]: { column: 0, row: 0 } });
    expect(state.board.maps[annex]?.layout).toEqual({ [cellar]: { column: 1, row: 2 } });
  });

  it('rejects a starting layout cell for a location of another map', () => {
    const command = table.startCommand();
    const maps = {
      ...command.maps,
      [main]: { name: 'Main', layout: { [cellar]: { column: 0, row: 0 } } },
    };

    const rejection = rejectionFrom(table.context(), emptyState(), { ...command, maps });

    expect(rejection).toEqual({ code: 'layoutNotOnMap', cardId: cellar, mapId: main });
  });

  it('allows a starting connection to a location on another map', () => {
    const { context, state } = table.withConnection(hall, cellar).start();

    expect(neighbours(context, state, hall)).toEqual([cellar]);
  });
});

describe('PutLocationIntoPlay', () => {
  it('puts a set-aside location onto a map on the board, unrevealed, in its layout cell', () => {
    const { context, state: initial } = table.start();

    const { state, events } = runFrom(context, initial, [
      { type: 'PutLocationIntoPlay', locationId: attic, mapId: main, at: { column: 3, row: 0 } },
    ]);

    expect(state.cards[attic]).toMatchObject({
      zone: { kind: 'location', mapId: main },
      faceUp: false,
    });
    expect(state.board.maps[main]?.layout[attic]).toEqual({ column: 3, row: 0 });
    expect(events.map((event) => event.type)).toEqual(['CardMoved', 'LayoutCellSet']);
    expect(checkInvariants(state)).toEqual([]);
    expect(replay(events, initial)).toEqual(state);
  });

  it.each<{ name: string; command: Command; rejection: Rejection }>([
    {
      name: 'a map that is not on the board',
      command: { type: 'PutLocationIntoPlay', locationId: attic, mapId: mapId('wing') },
      rejection: { code: 'unknownMap', mapId: mapId('wing') },
    },
    {
      name: 'a location that is already in play',
      command: { type: 'PutLocationIntoPlay', locationId: study, mapId: main },
      rejection: { code: 'cardAlreadyInPlay', cardId: study },
    },
    {
      name: 'a card that is not a location',
      command: { type: 'PutLocationIntoPlay', locationId: ghoul, mapId: main },
      rejection: { code: 'notALocation', cardId: ghoul },
    },
    {
      name: 'a cell off the grid',
      command: {
        type: 'PutLocationIntoPlay',
        locationId: attic,
        mapId: main,
        at: { column: -1, row: 0 },
      },
      rejection: { code: 'invalidGridCell', cardId: attic, column: -1, row: 0 },
    },
  ])('rejects $name', ({ command, rejection }) => {
    const { context, state } = table.start();

    expect(rejectionFrom(context, state, command)).toEqual(rejection);
  });
});

describe('a card that has the players ignore all connections (connections replacesPrinted)', () => {
  /**
   * Study, hall and cellar on main: study and hall connected by their printed symbols, hall and
   * cellar by a connection the map declares; an act in play that ignores all connections.
   */
  const ignoring = (act: CardStats) =>
    newGame()
      .withAct(instanceId('act'), act)
      .withLocation(study, blankLocation('study', { symbol: 'circle', connectsTo: ['square'] }))
      .withLocation(hall, blankLocation('hall', { symbol: 'square', connectsTo: ['circle'] }))
      .withLocation(cellar, cellarCard)
      .withConnection(hall, cellar)
      .start();

  it.each([
    {
      name: 'an act that ignores them',
      act: blankAct('lost_ways', { connections: { replacesPrinted: true } }),
      hall: [],
    },
    { name: 'an ordinary act', act: blankAct('plain_act'), hall: [cellar, study] },
  ])('leaves the hall connected to $hall under $name', ({ act, hall: connected }) => {
    const { context, state } = ignoring(act);

    expect([...neighbours(context, state, hall)].sort()).toEqual(connected);
  });

  it('ignores a connection an effect made for the round as well', () => {
    const { context, state } = ignoring(
      blankAct('lost_ways', { connections: { replacesPrinted: true } }),
    );

    const after = stateAfter(context, state, {
      type: 'ConnectUntil',
      from: study,
      to: cellar,
      until: 'round',
    });

    expect(neighbours(context, after, study)).toEqual([]);
  });
});

describe('a card that connects each location to its neighbours in its row (connections sameRow)', () => {
  /**
   * An act connecting rows: study at column 0, hall at column 6 and cellar at column 3 of row 0,
   * the attic alone in row 3 below the study.
   */
  const rows = () =>
    newGame()
      .withAct(instanceId('act'), blankAct('line_act', { connections: { link: 'sameRow' } }))
      .withLocation(study, studyCard, { at: { column: 0, row: 0 } })
      .withLocation(hall, hallCard, { at: { column: 6, row: 0 } })
      .withLocation(cellar, cellarCard, { at: { column: 3, row: 0 } })
      .withLocation(attic, atticCard, { at: { column: 0, row: 3 } })
      .start();

  it.each([
    { from: study, connected: [cellar] },
    { from: cellar, connected: [hall, study] },
    { from: hall, connected: [cellar] },
    { from: attic, connected: [] },
  ])('connects $from to $connected', ({ from, connected }) => {
    const { context, state } = rows();

    expect([...neighbours(context, state, from)].sort()).toEqual(connected);
  });
});

describe('a card that connects every location of a row to one another (connections wholeRow)', () => {
  /**
   * An agenda connecting whole rows: study at column 0, cellar at column 3 and hall at column 6 of
   * row 0, the attic alone in row 3 below the study.
   */
  const rows = () =>
    newGame()
      .withAgenda(
        instanceId('agenda'),
        blankAgenda('row_agenda', fixed(9), { connections: { link: 'wholeRow' } }),
      )
      .withLocation(study, studyCard, { at: { column: 0, row: 0 } })
      .withLocation(cellar, cellarCard, { at: { column: 3, row: 0 } })
      .withLocation(hall, hallCard, { at: { column: 6, row: 0 } })
      .withLocation(attic, atticCard, { at: { column: 0, row: 3 } })
      .start();

  it.each([
    { from: study, connected: [cellar, hall] },
    { from: cellar, connected: [hall, study] },
    { from: hall, connected: [cellar, study] },
    { from: attic, connected: [] },
  ])('connects $from to each other location of its row: $connected', ({ from, connected }) => {
    const { context, state } = rows();

    expect([...neighbours(context, state, from)].sort()).toEqual(connected);
  });

  it('keeps the printed connection between the study and the attic below it', () => {
    const { context, state } = newGame()
      .withAgenda(
        instanceId('agenda'),
        blankAgenda('row_agenda', fixed(9), { connections: { link: 'wholeRow' } }),
      )
      .withLocation(study, blankLocation('study', { symbol: 'circle', connectsTo: ['square'] }), {
        at: { column: 0, row: 0 },
      })
      .withLocation(hall, hallCard, { at: { column: 6, row: 0 } })
      .withLocation(attic, blankLocation('attic', { symbol: 'square', connectsTo: ['circle'] }), {
        at: { column: 0, row: 3 },
      })
      .start();

    expect([...neighbours(context, state, study)].sort()).toEqual([attic, hall]);
  });

  it('connects the attic to the whole row once a card puts it into play there', () => {
    const { context, state: initial } = newGame()
      .withAgenda(
        instanceId('agenda'),
        blankAgenda('row_agenda', fixed(9), { connections: { link: 'wholeRow' } }),
      )
      .withLocation(study, studyCard, { at: { column: 0, row: 0 } })
      .withLocation(hall, hallCard, { at: { column: 6, row: 0 } })
      .withCard(attic, atticCard, setAside)
      .start();

    const { state } = runFrom(context, initial, [
      { type: 'PutLocationIntoPlay', locationId: attic, mapId: main, at: { column: 3, row: 0 } },
    ]);

    expect([...neighbours(context, state, attic)].sort()).toEqual([hall, study]);
  });
});

describe('a location connected to each location with a trait (connections toEachWithTrait)', () => {
  /** The entryway, connected to each Cave; the grotto and the tunnel are Caves, the hall is not. */
  const entrywayCard = blankLocation('entryway', {
    connections: { toEachWithTrait: trait('Cave') },
  });
  const grottoCard = blankLocation('grotto', { traits: [trait('Cave')] });
  const tunnelCard = blankLocation('tunnel', { traits: [trait('Cave')] });
  const entryway = instanceId('entryway');
  const grotto = instanceId('grotto');
  const tunnel = instanceId('tunnel');

  it.each([
    { from: entryway, connected: [grotto] },
    { from: grotto, connected: [entryway] },
    { from: hall, connected: [] },
  ])('connects $from to $connected, the hall without the trait to none', ({ from, connected }) => {
    const { context, state } = newGame()
      .withLocation(entryway, entrywayCard, { at: { column: 0, row: 0 } })
      .withLocation(grotto, grottoCard, { at: { column: 6, row: 6 } })
      .withLocation(hall, hallCard, { at: { column: 3, row: 0 } })
      .start();

    expect([...neighbours(context, state, from)].sort()).toEqual(connected);
  });

  it('connects the entryway to the tunnel, a Cave, once a card puts it into play', () => {
    const { context, state: initial } = newGame()
      .withLocation(entryway, entrywayCard, { at: { column: 0, row: 0 } })
      .withCard(tunnel, tunnelCard, setAside)
      .start();

    const { state } = runFrom(context, initial, [
      { type: 'PutLocationIntoPlay', locationId: tunnel, mapId: main, at: { column: 9, row: 9 } },
    ]);

    expect([...neighbours(context, state, entryway)]).toEqual([tunnel]);
  });
});

describe('a scenario whose locations connect to the next column behind and ahead (connectsNextColumns)', () => {
  /**
   * A road: the study alone in column 0 (the rear), the hall and the cellar one above the other in
   * column 3, the attic alone in column 6 (the front).
   */
  const road = () =>
    newGame()
      .withColumnConnections()
      .withLocation(study, studyCard, { at: { column: 0, row: 3 } })
      .withLocation(hall, hallCard, { at: { column: 3, row: 0 } })
      .withLocation(cellar, cellarCard, { at: { column: 3, row: 6 } })
      .withLocation(attic, atticCard, { at: { column: 6, row: 3 } })
      .start();

  it.each([
    { from: study, connected: [cellar, hall] },
    { from: hall, connected: [attic, study] },
    { from: cellar, connected: [attic, study] },
    { from: attic, connected: [cellar, hall] },
  ])('connects $from to $connected, none in its own column', ({ from, connected }) => {
    const { context, state } = road();

    expect([...neighbours(context, state, from)].sort()).toEqual(connected);
  });

  it('connects the study to the attic when no column lies between them', () => {
    const { context, state } = newGame()
      .withColumnConnections()
      .withLocation(study, studyCard, { at: { column: 0, row: 3 } })
      .withLocation(attic, atticCard, { at: { column: 6, row: 3 } })
      .start();

    expect(neighbours(context, state, study)).toEqual([attic]);
  });
});

describe('MoveLocationOnMap', () => {
  const alice = investigatorId('alice');
  const fire = instanceId('fire');
  /** Study in cell 0,0 with alice, 2 clues and Fire! attached; hall in cell 3,0; empty space in cell 0,3. */
  const laidOut = () =>
    newGame()
      .withLocation(study, studyCard, { revealed: true, clues: 2, at: { column: 0, row: 0 } })
      .withLocation(hall, hallCard, { revealed: true, at: { column: 3, row: 0 } })
      .withMap(main, { emptySpace: [{ column: 0, row: 3 }] })
      .withInvestigator(alice, { locationId: study })
      .withCard(fire, blankTreachery('fire'), attachedTo(study))
      .start();

  it('moves a location to a free cell of its map, keeping what is there', () => {
    const { context, state: initial } = laidOut();

    const { state, events } = runFrom(context, initial, [
      moveLocationOnMap(study, { column: 6, row: 0 }),
    ]);

    expect(events).toEqual([
      { type: 'LayoutCellSet', mapId: main, cardId: study, at: { column: 6, row: 0 } },
    ]);
    expect(state.board.maps[main]?.layout[study]).toEqual({ column: 6, row: 0 });
    expect(state.cards[study]?.tokens.clue).toBe(2);
    expect(state.cards[fire]?.zone).toEqual(attachedTo(study));
    expect(state.investigators.find(({ id }) => id === alice)?.locationId).toBe(study);
    expect(replay(events, initial)).toEqual(state);
  });

  it.each<{ name: string; command: Command; rejection: Rejection }>([
    {
      name: 'a cell another location holds',
      command: { type: 'MoveLocationOnMap', locationId: study, at: { column: 3, row: 0 } },
      rejection: { code: 'cellOccupied', mapId: main, column: 3, row: 0 },
    },
    {
      name: 'a cell holding empty space',
      command: { type: 'MoveLocationOnMap', locationId: study, at: { column: 0, row: 3 } },
      rejection: { code: 'cellOccupied', mapId: main, column: 0, row: 3 },
    },
    {
      name: 'a cell off the grid',
      command: { type: 'MoveLocationOnMap', locationId: study, at: { column: -3, row: 0 } },
      rejection: { code: 'invalidGridCell', cardId: study, column: -3, row: 0 },
    },
    {
      name: 'a card that is not a location in play',
      command: { type: 'MoveLocationOnMap', locationId: fire, at: { column: 6, row: 0 } },
      rejection: { code: 'notALocation', cardId: fire },
    },
  ])('rejects $name', ({ command, rejection }) => {
    const { context, state } = laidOut();

    expect(rejectionFrom(context, state, command)).toEqual(rejection);
  });
});

describe('RemoveLocation', () => {
  const alice = investigatorId('alice');
  const bob = investigatorId('bob');
  const rat = instanceId('rat');
  const fire = instanceId('fire');
  /**
   * The study (2 clues, Fire! attached) about to be removed: alice there with a rat engaged with
   * her, bob in the hall; hall and study are connected.
   */
  const studyAboutToGo = () =>
    newGame()
      .withLocation(study, studyCard, { revealed: true, clues: 2 })
      .withLocation(hall, hallCard, { revealed: true })
      .withConnection(study, hall)
      .withInvestigator(alice, { locationId: study })
      .withInvestigator(bob, { locationId: hall })
      .withCard(rat, blankEnemy('rat'), engagedWith(alice))
      .withCard(fire, blankTreachery('fire'), attachedTo(study))
      .start();
  const removeStudyToHall: Command = { type: 'RemoveLocation', locationId: study, moveTo: hall };

  it('moves alice and the rat engaged with her to the hall', () => {
    const { context, state } = studyAboutToGo();

    const after = stateAfter(context, state, removeStudyToHall);

    expect(after.investigators.find(({ id }) => id === alice)?.locationId).toBe(hall);
    expect(after.cards[rat]?.zone).toEqual(engagedWith(alice));
  });

  it('moves the ghoul from the empty study to the hall, where it engages alice', () => {
    const { context, state } = newGame()
      .withLocation(study, studyCard, { revealed: true })
      .withLocation(hall, hallCard, { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withCard(ghoul, ghoulCard, atLocation(study))
      .start();

    const after = stateAfter(context, state, removeStudyToHall);

    expect(after.cards[ghoul]?.zone).toEqual(engagedWith(alice));
  });

  it('discards the lita_chantler story asset standing in the study', () => {
    const lita = instanceId('lita_chantler');
    const { context, state } = newGame()
      .withLocation(study, studyCard, { revealed: true })
      .withLocation(hall, hallCard, { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withCard(lita, blankAsset('lita_chantler'), atLocation(study))
      .start();

    const after = stateAfter(context, state, removeStudyToHall);

    expect(after.cards[lita]?.zone).toEqual({ kind: 'encounterDiscard' });
  });

  it('reveals the unrevealed cistern as alice arrives, without the 2 clues per investigator it costs to enter', () => {
    const cistern = instanceId('cistern');
    const { context, state } = newGame()
      .withLocation(study, studyCard, { revealed: true })
      .withLocation(
        cistern,
        blankLocation('cistern', {
          enterCost: { spend: 'groupClues', amount: perInvestigator(2) },
        }),
        { revealed: false },
      )
      .withInvestigator(alice, { locationId: study, tokens: { clue: 0 } })
      .start();

    const after = stateAfter(context, state, {
      type: 'RemoveLocation',
      locationId: study,
      moveTo: cistern,
    });

    expect(after.investigators.find(({ id }) => id === alice)?.locationId).toBe(cistern);
    expect(after.cards[cistern]?.faceUp).toBe(true);
  });

  it('removes the study from the game with its clues, and discards the Fire! on it', () => {
    const { context, state } = studyAboutToGo();

    const after = stateAfter(context, state, removeStudyToHall);

    expect(after.cards[study]).toMatchObject({ zone: { kind: 'outOfGame' }, tokens: {} });
    expect(after.cards[fire]?.zone).toEqual({ kind: 'encounterDiscard' });
    expect(checkInvariants(after)).toEqual([]);
  });

  it('discards the study on top of the encounter discard pile without its clues, for a scenario that drew it from the encounter deck', () => {
    const { context, state } = newGame()
      .withLocation(study, studyCard, { revealed: true, clues: 2 })
      .withLocation(hall, hallCard, { revealed: true })
      .withInvestigator(alice, { locationId: hall })
      .withCard(
        instanceId('discarded_earlier'),
        blankTreachery('discarded_earlier'),
        encounterDiscard,
      )
      .start();

    const after = stateAfter(context, state, { ...removeStudyToHall, to: encounterDiscard });

    expect(after.cards[study]?.tokens).toEqual({});
    expect(idsIn(after, encounterDiscard)).toEqual(['study', 'discarded_earlier']);
  });

  it('shuffles the study face down into the encounter deck, holding a fire already, without its clues, for a scenario that drew it from there', () => {
    const deckFire = instanceId('deck_fire');
    const { context, state } = newGame()
      .withLocation(study, studyCard, { revealed: true, clues: 2 })
      .withLocation(hall, hallCard, { revealed: true })
      .withConnection(study, hall)
      .withCard(deckFire, blankTreachery('fire'), encounterDeck)
      .start();

    const after = runFrom(context, state, [{ ...removeStudyToHall, to: encounterDeck }]);

    expect(after.state.cards[study]).toMatchObject({
      zone: encounterDeck,
      faceUp: false,
      tokens: {},
    });
    expect(after.events).toContainEqual(
      expect.objectContaining({
        type: 'DeckShuffled',
        zone: encounterDeck,
        order: expect.arrayContaining([study, deckFire]),
      }),
    );
  });

  it('shuffles the study face down into the exploration deck without its clues, for a scenario that explored it', () => {
    const cavern = instanceId('cavern');
    const { context, state } = newGame()
      .withLocation(study, studyCard, { revealed: true, clues: 2 })
      .withLocation(hall, hallCard, { revealed: true })
      .withScenarioDecks([explorationDeck])
      .withCard(cavern, blankLocation('cavern'), scenarioDeck(explorationDeck))
      .start();

    const after = runFrom(context, state, [
      { ...removeStudyToHall, to: scenarioDeck(explorationDeck) },
    ]);

    expect(after.state.cards[study]).toMatchObject({
      zone: scenarioDeck(explorationDeck),
      faceUp: false,
      tokens: {},
    });
    expect(after.events).toContainEqual(
      expect.objectContaining({
        type: 'DeckShuffled',
        zone: scenarioDeck(explorationDeck),
        order: expect.arrayContaining([study, cavern]),
      }),
    );
  });

  it('sets the study aside instead, for a scenario that brings it back', () => {
    const { context, state } = studyAboutToGo();

    const after = stateAfter(context, state, { ...removeStudyToHall, to: { kind: 'setAside' } });

    expect(after.cards[study]?.zone).toEqual({ kind: 'setAside' });
  });

  it('puts the study beneath the hall, face up without its clues, for a card that collects locations', () => {
    const { context, state } = studyAboutToGo();

    const after = stateAfter(context, state, {
      ...removeStudyToHall,
      to: { kind: 'beneath', hostId: hall },
    });

    expect(after.cards[study]).toMatchObject({
      zone: { kind: 'beneath', hostId: hall },
      faceUp: true,
      tokens: {},
    });
    expect(checkInvariants(after)).toEqual([]);
  });

  it('moves alice into the parlor although it prints "You cannot move into the parlor", as she would be at no location', () => {
    const parlor = instanceId('parlor');
    const { context, state } = newGame()
      .withLocation(study, studyCard, { revealed: true })
      .withLocation(
        parlor,
        blankLocation('parlor', { restrictions: [{ cannot: 'moveInto', of: 'self' }] }),
        { revealed: true },
      )
      .withInvestigator(alice, { locationId: study })
      .start();

    const after = stateAfter(context, state, {
      type: 'RemoveLocation',
      locationId: study,
      moveTo: parlor,
    });

    expect(requireInvestigator(after, alice).locationId).toBe(parlor);
  });

  describe('with nowhere to move to, as The Essex County Express removes its train cars', () => {
    const lastCar = instanceId('last_car');
    const nextCar = instanceId('next_car');
    /** Victory 1, so it scores once it has no clues left. */
    const parlorCarCard = blankLocation('parlor_car', { victory: 1 });
    const removeLastCar: Command = { type: 'RemoveLocation', locationId: lastCar };

    it('defeats alice in the last car by the card and discards the rat engaged with her, leaving bob in the next car', () => {
      const { context, state } = newGame()
        .withLocation(lastCar, blankLocation('car'), { revealed: true })
        .withLocation(nextCar, blankLocation('next'), { revealed: true })
        .withInvestigator(alice, { locationId: lastCar })
        .withInvestigator(bob, { locationId: nextCar })
        .withCard(rat, blankEnemy('rat'), engagedWith(alice))
        .start();

      const after = stateAfter(context, state, removeLastCar);

      expect(after.investigators.map(({ id, status, defeat }) => ({ id, status, defeat }))).toEqual(
        [
          { id: alice, status: 'defeated', defeat: { cause: 'cardEffect' } },
          { id: bob, status: 'active', defeat: undefined },
        ],
      );
      expect(after.cards[rat]?.zone).toEqual({ kind: 'encounterDiscard' });
      expect(after.cards[lastCar]?.zone).toEqual({ kind: 'outOfGame' });
    });

    it('discards the ghoul waiting in the empty last car instead of moving it', () => {
      const { context, state } = newGame()
        .withLocation(lastCar, blankLocation('car'), { revealed: true })
        .withLocation(nextCar, blankLocation('next'), { revealed: true })
        .withInvestigator(alice, { locationId: nextCar })
        .withCard(ghoul, ghoulCard, atLocation(lastCar))
        .start();

      const after = stateAfter(context, state, removeLastCar);

      expect(after.cards[ghoul]?.zone).toEqual({ kind: 'encounterDiscard' });
    });

    it.each([
      {
        car: 'revealed Parlor Car with no clues',
        revealed: true,
        clues: 0,
        goesTo: 'victoryDisplay',
      },
      { car: 'revealed Parlor Car with 1 clue', revealed: true, clues: 1, goesTo: 'outOfGame' },
      { car: 'unrevealed Parlor Car', revealed: false, clues: 0, goesTo: 'outOfGame' },
    ])(
      'puts the $car into the $goesTo, for "or place it in the victory display if it has Victory X and no clues"',
      ({ revealed, clues, goesTo }) => {
        const { context, state } = newGame()
          .withLocation(lastCar, parlorCarCard, { revealed, clues })
          .withLocation(nextCar, blankLocation('next'), { revealed: true })
          .withInvestigator(alice, { locationId: nextCar })
          .start();

        const after = stateAfter(context, state, { ...removeLastCar, victory: true });

        expect(after.cards[lastCar]?.zone).toEqual({ kind: goesTo });
      },
    );

    it('puts the cleared Parlor Car into the victory display though alice, defeated there, held 2 clues', () => {
      const { context, state } = newGame()
        .withLocation(lastCar, parlorCarCard, { revealed: true, clues: 0 })
        .withLocation(nextCar, blankLocation('next'), { revealed: true })
        .withInvestigator(alice, { locationId: lastCar, tokens: { clue: 2 } })
        .withInvestigator(bob, { locationId: nextCar })
        .start();

      const after = stateAfter(context, state, { ...removeLastCar, victory: true });

      expect(after.cards[lastCar]?.zone).toEqual({ kind: 'victoryDisplay' });
    });
  });

  describe('into a hall a card keeps enemies out of, as Barricade does', () => {
    const barricadedHall = blankLocation('barricaded_hall', {
      restrictions: [{ cannot: 'enemiesMoveInto', of: 'self', exceptTraits: [trait('Elite')] }],
    });

    it('moves alice to the hall with the rat engaged with her, as it would be at no location', () => {
      const { context, state } = newGame()
        .withLocation(study, studyCard, { revealed: true })
        .withLocation(hall, barricadedHall, { revealed: true })
        .withInvestigator(alice, { locationId: study })
        .withCard(rat, blankEnemy('rat'), engagedWith(alice))
        .start();

      const after = stateAfter(context, state, removeStudyToHall);

      expect(after.investigators.find(({ id }) => id === alice)?.locationId).toBe(hall);
      expect(after.cards[rat]?.zone).toEqual(engagedWith(alice));
    });

    it('moves the ghoul alone in the study to the hall, where it engages alice, as it would be at no location', () => {
      const { context, state } = newGame()
        .withLocation(study, studyCard, { revealed: true })
        .withLocation(hall, barricadedHall, { revealed: true })
        .withInvestigator(alice, { locationId: hall })
        .withCard(ghoul, ghoulCard, atLocation(study))
        .start();

      const after = stateAfter(context, state, removeStudyToHall);

      expect(after.cards[ghoul]?.zone).toEqual(engagedWith(alice));
    });
  });

  describe('with a vault that takes moves into the hall instead', () => {
    const vault = instanceId('vault');
    /** "When a forced effect would move an investigator or enemy to the hall: Move them here instead." */
    const vaultCard = blankLocation('vault', { takesMovesInto: cardCode('hall') });
    /** The study about to go with alice and a ghoul in it, and the vault in play when `vaultIn`. */
    const studyAndVault = (vaultIn: 'play' | 'none') => {
      const table = newGame()
        .withLocation(study, studyCard, { revealed: true })
        .withLocation(hall, hallCard, { revealed: true })
        .withInvestigator(alice, { locationId: study })
        .withCard(ghoul, ghoulCard, atLocation(study));
      return (
        vaultIn === 'play' ? table.withLocation(vault, vaultCard, { revealed: true }) : table
      ).start();
    };

    it.each<{ vaultIn: 'play' | 'none'; goesTo: InstanceId }>([
      { vaultIn: 'play', goesTo: vault },
      { vaultIn: 'none', goesTo: hall },
    ])(
      'moves alice and the ghoul from the study to $goesTo with the vault in $vaultIn',
      ({ vaultIn, goesTo }) => {
        const { context, state } = studyAndVault(vaultIn);

        const after = stateAfter(context, state, removeStudyToHall);

        expect(after.investigators.find(({ id }) => id === alice)?.locationId).toBe(goesTo);
        expect(after.cards[ghoul]?.zone).toEqual(engagedWith(alice));
      },
    );

    it('moves alice from the vault itself to the hall as the vault is removed', () => {
      const { context, state } = newGame()
        .withLocation(vault, vaultCard, { revealed: true })
        .withLocation(hall, hallCard, { revealed: true })
        .withInvestigator(alice, { locationId: vault })
        .start();

      const after = stateAfter(context, state, {
        type: 'RemoveLocation',
        locationId: vault,
        moveTo: hall,
      });

      expect(after.investigators.find(({ id }) => id === alice)?.locationId).toBe(hall);
    });
  });

  it.each<{ name: string; command: Command; rejection: Rejection }>([
    {
      name: 'moving what is on the study onto the study',
      command: { type: 'RemoveLocation', locationId: study, moveTo: study },
      rejection: { code: 'removedLocationIsDestination', locationId: study },
    },
    {
      name: 'removing the rat, which is not a location',
      command: { type: 'RemoveLocation', locationId: rat, moveTo: hall },
      rejection: { code: 'notALocation', cardId: rat },
    },
    {
      name: 'moving onto the rat, which is not a location',
      command: { type: 'RemoveLocation', locationId: study, moveTo: rat },
      rejection: { code: 'notALocation', cardId: rat },
    },
  ])('rejects $name', ({ command, rejection }) => {
    const { context, state } = studyAboutToGo();

    expect(rejectionFrom(context, state, command)).toEqual(rejection);
  });
});

describe('AddMap', () => {
  const wing = mapId('wing');

  it('puts set-aside locations onto a new map with its connections', () => {
    const { context, state } = table.start();

    const next = stateAfter(context, state, {
      type: 'AddMap',
      mapId: wing,
      map: { name: 'Wing', connections: [edge('attic', 'hall')] },
      locations: [{ id: attic }],
    });

    expect(next.board.maps[wing]).toEqual({
      name: 'Wing',
      visible: true,
      connections: [edge('attic', 'hall')],
      layout: {},
    });
    expect(next.cards[attic]).toMatchObject({ zone: { kind: 'location', mapId: wing } });
    expect(neighbours(context, next, hall)).toEqual([attic]);
    expect(checkInvariants(next)).toEqual([]);
  });

  it('keeps the book layout cells of its locations', () => {
    const { context, state } = table.start();

    const next = stateAfter(context, state, {
      type: 'AddMap',
      mapId: wing,
      map: { name: 'Wing' },
      locations: [{ id: attic, at: { column: 1, row: 0 } }],
    });

    expect(next.board.maps[wing]?.layout).toEqual({ [attic]: { column: 1, row: 0 } });
  });

  it('keeps the invariants and replays to the same state', () => {
    const { context, state: initial } = table.start();

    const { state, events } = runFrom(context, initial, [
      { type: 'AddMap', mapId: wing, map: { name: 'Wing' }, locations: [{ id: attic }] },
    ]);

    expect(events.map((event) => event.type)).toEqual(['MapAdded', 'CardMoved']);
    expect(replay(events, initial)).toEqual(state);
  });

  it.each<{ name: string; command: Command; rejection: Rejection }>([
    {
      name: 'a map that is already on the board',
      command: { type: 'AddMap', mapId: main, map: { name: 'Main' }, locations: [] },
      rejection: { code: 'duplicateMap', mapId: main },
    },
    {
      name: 'a location that is already in play',
      command: { type: 'AddMap', mapId: wing, map: { name: 'Wing' }, locations: [{ id: study }] },
      rejection: { code: 'cardAlreadyInPlay', cardId: study },
    },
    {
      name: 'a card that is not a location',
      command: { type: 'AddMap', mapId: wing, map: { name: 'Wing' }, locations: [{ id: ghoul }] },
      rejection: { code: 'notALocation', cardId: ghoul },
    },
    {
      name: 'a location named twice',
      command: {
        type: 'AddMap',
        mapId: wing,
        map: { name: 'Wing' },
        locations: [{ id: attic }, { id: attic }],
      },
      rejection: { code: 'duplicateCard', cardId: attic },
    },
    {
      name: 'a connection that another map already has',
      command: {
        type: 'AddMap',
        mapId: wing,
        map: { name: 'Wing', connections: [edge('hall', 'study')] },
        locations: [],
      },
      rejection: { code: 'duplicateConnection', from: hall, to: study },
    },
    {
      name: 'a layout cell that is not a whole non-negative number',
      command: {
        type: 'AddMap',
        mapId: wing,
        map: { name: 'Wing' },
        locations: [{ id: attic, at: { column: -1, row: 0.5 } }],
      },
      rejection: { code: 'invalidGridCell', cardId: attic, column: -1, row: 0.5 },
    },
  ])('rejects $name', ({ command, rejection }) => {
    const { context, state } = table.withConnection(study, hall).start();

    expect(rejectionFrom(context, state, command)).toEqual(rejection);
  });
});

describe('connection events', () => {
  it('keep the invariants and replay to the same state', () => {
    const commands: Command[] = [
      { type: 'AddConnection', mapId: main, from: study, to: hall },
      { type: 'RemoveConnection', from: study, to: hall },
      { type: 'AddConnection', mapId: annex, from: hall, to: cellar, oneWay: true },
    ];
    const { context, state: initial } = table.start();

    const { state, events } = runFrom(context, initial, commands);

    expect(checkInvariants(state)).toEqual([]);
    expect(replay(events, initial)).toEqual(state);
  });
});

describe('neighbours', () => {
  const connected = table
    .withConnection(study, hall)
    .withConnection(hall, cellar, { oneWay: true });

  it.each([
    ['study', ['hall']],
    ['hall', ['study', 'cellar']],
    ['cellar', []],
  ])('lists the locations reachable from %s', (from, expected) => {
    const { context, state } = connected.start();

    expect(neighbours(context, state, instanceId(from))).toEqual(expected);
  });

  it.each([
    ['a set-aside location', 'attic'],
    ['a card that is not a location', 'ghoul'],
    ['an unknown card', 'nowhere'],
  ])('is empty for %s', (_name, from) => {
    const { context, state } = connected.withConnection(study, attic).start();

    expect(neighbours(context, state, instanceId(from))).toEqual([]);
  });
});

describe('neighbours along the printed connection symbols', () => {
  const path = instanceId('path');
  const woods = instanceId('woods');
  /** Prints the woods' unrevealed symbol (square) only, as the Main Path does. */
  const pathCard = blankLocation('path', { symbol: 'tilde', connectsTo: ['square'] });
  /** Square and back to the path unrevealed; triangle and back to the path once revealed. */
  const woodsCard = blankLocation('woods', {
    symbol: 'triangle',
    connectsTo: ['tilde'],
    unrevealedSymbol: 'square',
    unrevealedConnectsTo: ['tilde'],
  });
  const woodsByThePath = newGame().withLocation(path, pathCard).withLocation(woods, woodsCard);
  const revealed = (cardId: InstanceId): Command => ({
    type: 'RevealLocation',
    locationId: cardId,
  });

  it.each([
    { revealing: [], fromPath: [woods], fromWoods: [path] },
    { revealing: [woods], fromPath: [], fromWoods: [path] },
  ])(
    'lead from the path to $fromPath and back to $fromWoods with $revealing revealed',
    ({ revealing, fromPath, fromWoods }) => {
      const { context, state: started } = woodsByThePath.start();

      const state = stateAfter(context, started, ...revealing.map(revealed));

      expect(neighbours(context, state, path)).toEqual(fromPath);
      expect(neighbours(context, state, woods)).toEqual(fromWoods);
    },
  );

  it('wait until both locations are in play', () => {
    const { context, state } = newGame()
      .withLocation(path, pathCard)
      .withCard(woods, woodsCard, setAside)
      .start();

    expect(neighbours(context, state, path)).toEqual([]);
  });

  it('join locations on different maps', () => {
    const { context, state } = newGame()
      .withLocation(path, pathCard)
      .withLocation(woods, woodsCard, { map: annex })
      .start();

    expect(neighbours(context, state, path)).toEqual([woods]);
  });

  it.each([
    {
      declared: edge('path', 'woods', { oneWay: true }),
      revealing: [],
      open: [edge('path', 'woods')],
    },
    {
      declared: edge('path', 'woods', { oneWay: true }),
      revealing: [woods],
      open: [edge('woods', 'path')],
    },
    {
      declared: edge('path', 'study'),
      revealing: [],
      open: [edge('path', 'woods'), edge('path', 'study')],
    },
  ])(
    'come with $declared, declared, unless they already allow its moves, joined into one edge with the way back ($revealing revealed)',
    ({ declared, revealing, open }) => {
      const { context, state: started } = woodsByThePath
        .withLocation(study, studyCard)
        .withConnection(declared.from, declared.to, { oneWay: declared.oneWay })
        .start();

      const state = stateAfter(context, started, ...revealing.map(revealed));

      expect(openConnections(context, state)).toEqual(open);
    },
  );

  it.each([
    { cut: edge('woods', 'path'), fromPath: [], fromWoods: [] },
    { cut: edge('path', 'woods', { oneWay: true }), fromPath: [], fromWoods: [path] },
    { cut: edge('woods', 'path', { oneWay: true }), fromPath: [woods], fromWoods: [] },
  ])(
    'lead from the path to $fromPath and back to $fromWoods once an effect cuts $cut',
    ({ cut, fromPath, fromWoods }) => {
      const { context, state: started } = woodsByThePath.start();

      const state = stateAfter(context, started, { type: 'RemoveConnection', ...cut });

      expect(neighbours(context, state, path)).toEqual(fromPath);
      expect(neighbours(context, state, woods)).toEqual(fromWoods);
      expect(state.board.maps[main]?.cutConnections).toEqual([cut]);
    },
  );

  it('lose a move both declared and printed when an effect removes it', () => {
    const { context, state: started } = woodsByThePath
      .withConnection(path, woods, { oneWay: true })
      .start();

    const state = stateAfter(context, started, {
      type: 'RemoveConnection',
      from: path,
      to: woods,
      oneWay: true,
    });

    expect(neighbours(context, state, path)).toEqual([]);
    expect(neighbours(context, state, woods)).toEqual([path]);
    expect(state.board.maps[main]?.connections).toEqual([]);
  });

  it('stay cut when a revealed side prints the connection again', () => {
    const { context, state: started } = woodsByThePath.start();

    const state = stateAfter(
      context,
      started,
      { type: 'RemoveConnection', from: woods, to: path },
      revealed(woods),
    );

    expect(neighbours(context, state, woods)).toEqual([]);
  });

  it.each([
    {
      reason: 'already cut',
      before: [{ type: 'RemoveConnection', from: path, to: woods }] satisfies Command[],
      cut: edge('path', 'woods'),
    },
    {
      reason: 'printed only the other way',
      before: [revealed(woods)],
      cut: edge('path', 'woods', { oneWay: true }),
    },
  ])('cannot be cut where they are $reason', ({ before, cut }) => {
    const { context, state: started } = woodsByThePath.start();
    const state = stateAfter(context, started, ...before);

    const rejection = rejectionFrom(context, state, { type: 'RemoveConnection', ...cut });

    expect(rejection).toEqual({ code: 'connectionNotFound', from: path, to: woods });
  });
});

describe('shortestPaths', () => {
  const den = instanceId('den');
  const { context: ringContext, state: ringBoard } = newGame()
    .withLocation(study, studyCard)
    .withLocation(hall, hallCard)
    .withLocation(den, blankLocation('den'))
    .withLocation(cellar, cellarCard, { map: annex })
    .withCard(attic, atticCard, setAside)
    .withConnection(study, hall)
    .withConnection(hall, cellar)
    .withConnection(study, den)
    .withConnection(den, cellar)
    .withConnection(study, cellar, { oneWay: true })
    .start();
  const path = (...keys: string[]): InstanceId[] => keys.map(instanceId);

  it.each([
    ['the location itself when from equals to', 'study', 'study', [path('study')]],
    ['a direct one-way edge, ignoring longer routes', 'study', 'cellar', [path('study', 'cellar')]],
    [
      'every equally short path against the one-way edge',
      'cellar',
      'study',
      [path('cellar', 'hall', 'study'), path('cellar', 'den', 'study')],
    ],
    ['nothing for a location that is not on a map', 'study', 'attic', []],
    ['nothing for an unknown location', 'nowhere', 'study', []],
  ])('returns %s', (_name, from, to, expected) => {
    expect(shortestPaths(ringContext, ringBoard, instanceId(from), instanceId(to))).toEqual(
      expected,
    );
  });

  it('returns no path when the target cannot be reached', () => {
    const { context, state } = table.withConnection(study, hall).start();

    expect(shortestPaths(context, state, study, cellar)).toEqual([]);
  });

  it('crosses from one map to another', () => {
    const { context, state } = table.withConnection(hall, cellar).start();

    expect(shortestPaths(context, state, hall, cellar)).toEqual([[hall, cellar]]);
  });
});

describe('RevealLocation', () => {
  it.each([
    // The hall's 2 clues per investigator, for alice and bob of `table`.
    ['per investigator', hall, 4],
    ['as a fixed amount regardless of investigators', cellar, 1],
  ])('flips the location and places clues %s', (_name, locationId, clues) => {
    const { context, state } = table.start();

    const next = stateAfter(context, state, { type: 'RevealLocation', locationId });

    expect(next.cards[locationId]?.faceUp).toBe(true);
    expect(next.cards[locationId]?.tokens.clue).toBe(clues);
  });

  it('rejects revealing a location twice', () => {
    const { context, state } = table.start();
    const revealed = stateAfter(context, state, {
      type: 'RevealLocation',
      locationId: study,
    });

    const rejection = rejectionFrom(context, revealed, {
      type: 'RevealLocation',
      locationId: study,
    });

    expect(rejection).toEqual({ code: 'alreadyRevealed', cardId: study });
  });

  it("does nothing when a card's effect reveals a location that is face up already", () => {
    const { context, state } = table.start();
    const revealed = stateAfter(context, state, { type: 'RevealLocation', locationId: study });

    const next = stateAfter(context, revealed, {
      type: 'RevealLocation',
      locationId: study,
      source: { cardId: hall, window: 'revealed' },
    });

    // No second set of clues: the reveal has nothing left to do.
    expect(next.cards[study]).toEqual(revealed.cards[study]);
  });

  it.each([
    ['a card that is not on a map', attic, { code: 'notALocation', cardId: attic }],
    ['an unknown card', instanceId('nowhere'), { code: 'unknownCard', cardId: 'nowhere' }],
  ])('rejects revealing %s', (_name, locationId, expected) => {
    const { context, state } = table.start();

    const rejection = rejectionFrom(context, state, { type: 'RevealLocation', locationId });

    expect(rejection).toEqual(expected);
  });
});
