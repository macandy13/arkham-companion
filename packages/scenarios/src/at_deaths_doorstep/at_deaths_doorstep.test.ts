import { describe, expect, it } from 'vitest';
import {
  campaign,
  cardDbWith,
  cardStats,
  emptyState,
  execute,
  instanceId,
  investigatorId,
  PlayTable,
  perInvestigator,
  resignAction,
  resolutionId,
  scenario,
  type Command,
  zoneKey,
  type CardCode,
  type GameState,
  type ScenarioContext,
} from '@arkham/engine';
import {
  answer,
  codesIn,
  investigatorSeats,
  namesIn,
  runFrom,
  standardInvestigatorCards,
} from '@arkham/engine/test/utils';
import {
  atDeathsDoorstep,
  CIRCLE_STORY,
  DEATHS_DOORSTEP_CODES,
  DEATHS_DOORSTEP_RESOLUTIONS,
  deathsDoorstepCards,
  deathsDoorstepResolutions,
  MANOR_ROOMS,
  MEIGER_MANOR,
  TROPHY_ROOM_DECISION,
  TWILIGHT_ESTATE_CODES,
} from '../index';

const ctx: ScenarioContext = {
  cards: cardDbWith(deathsDoorstepCards, standardInvestigatorCards),
  scenario: atDeathsDoorstep,
};

/** A standalone game of At Death's Doorstep on standard with two players, tank and seeker. */
function started(): GameState {
  const setup = scenario.compileSetup(ctx, {
    seed: 1,
    difficulty: 'standard',
    investigators: investigatorSeats(2),
  });
  return execute(ctx, emptyState(), setup).state;
}

describe("At Death's Doorstep setup", () => {
  it('lays out the seven rooms of the manor, none of them Spectral', () => {
    const state = started();
    const rooms = (state.order[zoneKey({ kind: 'location', mapId: MEIGER_MANOR })] ?? []).map(
      (id) => state.cards[id]!.code,
    );

    expect(rooms.sort()).toEqual(MANOR_ROOMS.map(({ room }) => room).sort());
  });

  it('starts each investigator in the Entry Hall', () => {
    const state = started();

    for (const investigator of state.investigators) {
      expect(state.cards[investigator.locationId!]?.code).toBe(DEATHS_DOORSTEP_CODES.entryHall);
    }
  });

  it('sets aside the Spectral rooms, Josef Meiger and the Watcher and Realm of Death sets', () => {
    expect(namesIn(ctx.cards, started(), { kind: 'setAside' }).sort()).toEqual([
      'Balcony',
      'Billiards Room',
      'Entry Hall',
      'Josef Meiger',
      'Master Bedroom',
      'Office',
      'Realm of Torment',
      'Realm of Torment',
      'Shapes in the Mist',
      'Shapes in the Mist',
      'The Spectral Watcher',
      'Trophy Room',
      'Victorian Halls',
      "Watcher's Grasp",
      "Watcher's Grasp",
    ]);
  });

  it('builds the encounter deck of the lodge, the spectral predators and spirits, Inexorable Fate and Chilling Cold', () => {
    const deck = namesIn(ctx.cards, started(), { kind: 'encounterDeck' });

    expect(deck).toHaveLength(25);
    expect(deck).toContain('Lodge Neophyte');
    expect(deck).toContain('Mysteries of the Lodge');
    expect(deck).toContain('Shadow Hound');
    expect(deck).toContain('Wraith');
    expect(deck).toContain('Fate of All Fools');
    expect(deck).toContain('Crypt Chill');
    expect(deck).not.toContain('Josef Meiger');
    expect(deck).not.toContain('Realm of Torment');
  });

  it("asks the players to place the missing persons' clues by hand", () => {
    const setup = scenario.compileSetup(ctx, {
      seed: 1,
      difficulty: 'standard',
      investigators: investigatorSeats(2),
    });

    expect(setup.byHand).toEqual(['scenario.atDeathsDoorstep.setup.missingPersons']);
  });
});

// Printed values are held to ArkhamDB by `arkhamdb_check.test.ts`; these are the rules the
// cards carry beyond them.
describe("At Death's Doorstep acts, Entry Hall and reference", () => {
  const codes = DEATHS_DOORSTEP_CODES;
  const printed = (code: CardCode) => cardStats(ctx.cards, code);

  it.each([
    { card: 'Hidden Agendas', code: codes.hiddenAgendas, advance: undefined },
    {
      card: 'The Spectral Realm',
      code: codes.theSpectralRealm,
      advance: { kind: 'spendClues', clues: perInvestigator(4) },
    },
    { card: 'Escape the Cage', code: codes.escapeTheCage, advance: undefined },
  ])('advances $card by $advance', ({ code, advance }) => {
    expect(printed(code).advance).toEqual(advance);
  });

  it('lets the investigators resign in the Entry Hall', () => {
    expect(printed(codes.entryHall).actions).toEqual([resignAction()]);
  });

  it.each([
    { side: 'easyStandard', skull: -1, tablet: -2, elderThing: -2 },
    { side: 'hardExpert', skull: -2, tablet: -3, elderThing: -4 },
  ] as const)('modifies skull $skull, tablet $tablet, elder thing $elderThing on $side', (side) => {
    const tokens = atDeathsDoorstep.reference?.[side.side];

    expect([tokens?.skull, tokens?.tablet, tokens?.elderThing].map((t) => t?.modifier)).toEqual([
      side.skull,
      side.tablet,
      side.elderThing,
    ]);
  });
});

describe("At Death's Doorstep acts' backs", () => {
  const codes = DEATHS_DOORSTEP_CODES;
  const missingPersonsDone = answer(
    'setupByHand:scenario.atDeathsDoorstep.setup.missingPersons',
    'done',
  );
  /** The game after act 1, Hidden Agendas, advanced with tank and seeker still in the Entry Hall. */
  const afterAct1 = () =>
    runFrom(ctx, started(), [missingPersonsDone, { type: 'Advance', deck: 'act' }]).state;
  const codeWhere = (state: GameState, investigator: string) =>
    state.cards[state.investigators.find(({ id }) => id === investigator)!.locationId!]?.code;

  it('swaps every room for its Spectral version as Hidden Agendas advances', () => {
    const state = afterAct1();
    const rooms = (state.order[zoneKey({ kind: 'location', mapId: MEIGER_MANOR })] ?? []).map(
      (id) => state.cards[id]!.code,
    );

    expect(rooms.sort()).toEqual(MANOR_ROOMS.map(({ spectral }) => spectral).sort());
  });

  it('moves tank and seeker out of the Entry Hall into the revealed Spectral Victorian Halls', () => {
    const state = afterAct1();
    const halls = Object.values(state.cards).find(
      ({ code, zone }) => code === TWILIGHT_ESTATE_CODES.victorianHalls && zone.kind === 'location',
    )!.id;

    expect([codeWhere(state, 'tank'), codeWhere(state, 'seeker')]).toEqual([
      TWILIGHT_ESTATE_CODES.victorianHalls,
      TWILIGHT_ESTATE_CODES.victorianHalls,
    ]);
    expect(state.cards[halls]?.faceUp).toBe(true);
  });

  it('spawns The Spectral Watcher in the Spectral Entry Hall and shuffles the Watcher and Realm of Death cards in', () => {
    const state = afterAct1();
    const watcher = Object.values(state.cards).find(
      ({ code }) => code === codes.theSpectralWatcher,
    )!;
    const entryHall = Object.values(state.cards).find(
      ({ code, zone }) => code === TWILIGHT_ESTATE_CODES.entryHall && zone.kind === 'location',
    )!;

    expect(watcher.zone).toEqual({ kind: 'atLocation', locationId: entryHall.id });
    expect(namesIn(ctx.cards, state, { kind: 'setAside' })).not.toContain("Watcher's Grasp");
    expect(codesIn(state, { kind: 'encounterDeck' })).toEqual(
      expect.arrayContaining([codes.watchersGrasp, codes.realmOfTorment, codes.shapesInTheMist]),
    );
  });

  it('leaves the Spectral Entry Hall unrevealed after Hidden Agendas, and reveals it as The Spectral Realm advances', () => {
    const spectralEntryHallOf = (state: GameState) =>
      Object.values(state.cards).find(
        ({ code, zone }) => code === TWILIGHT_ESTATE_CODES.entryHall && zone.kind === 'location',
      )!;
    const act1 = afterAct1();
    const state = runFrom(ctx, act1, [{ type: 'Advance', deck: 'act' }]).state;

    expect(spectralEntryHallOf(act1).faceUp).toBe(false);
    expect(spectralEntryHallOf(state).faceUp).toBe(true);
  });

  it.each([
    { act: 'Hidden Agendas', before: [] as Command[] },
    { act: 'The Spectral Realm', before: [{ type: 'Advance', deck: 'act' }] as Command[] },
  ])('shuffles the encounter discard pile back into the deck as $act advances', ({ before }) => {
    const ready = runFrom(ctx, started(), [missingPersonsDone, ...before]).state;
    const discarded = ready.order[zoneKey({ kind: 'encounterDeck' })]![0]!;
    const withDiscard = runFrom(ctx, ready, [
      { type: 'MoveCard', cardId: discarded, to: { kind: 'encounterDiscard' } },
    ]).state;

    const state = runFrom(ctx, withDiscard, [{ type: 'Advance', deck: 'act' }]).state;

    expect(state.cards[discarded]?.zone).toEqual({ kind: 'encounterDeck' });
  });

  it('puts the Lodge Neophyte in the Entry Hall beneath it and moves the one in the Victorian Halls toward it as the round on Escape the Cage ends', () => {
    const table = PlayTable.setUp(ctx, { seed: 1, investigators: investigatorSeats(2) });
    table.doSetupByHand();
    table.play({ type: 'Advance', deck: 'act' });
    table.play({ type: 'Advance', deck: 'act' });
    const inPlay = (code: CardCode) =>
      Object.values(table.state.cards).find(
        (card) => card.code === code && card.zone.kind === 'location',
      )!.id;
    const inPlayEnemy = (code: CardCode) =>
      Object.values(table.state.cards).find(
        (card) => card.code === code && card.zone.kind === 'atLocation',
      )!.id;
    const [escaping, approaching] = Object.values(table.state.cards)
      .filter(({ code }) => code === codes.lodgeNeophyte)
      .map(({ id }) => id);
    const entryHall = inPlay(TWILIGHT_ESTATE_CODES.entryHall);
    const halls = inPlay(TWILIGHT_ESTATE_CODES.victorianHalls);
    table.play({ type: 'SpawnEnemy', enemyId: escaping!, at: entryHall });
    table.play({ type: 'SpawnEnemy', enemyId: approaching!, at: halls });
    // The Spectral Watcher would hunt the investigators; this test is about the lodge alone.
    table.play({
      type: 'MoveCard',
      cardId: inPlayEnemy(codes.theSpectralWatcher),
      to: { kind: 'setAside' },
    });

    table.nextPhase();
    for (const investigator of table.state.investigators) {
      table.startTurn(investigator.id);
      table.endTurn(investigator.id);
    }
    const round = table.state.meta.round;
    while (table.state.meta.round === round) table.nextPhase();

    expect(table.state.cards[escaping!]?.zone).toEqual({ kind: 'beneath', hostId: entryHall });
    expect(table.state.cards[approaching!]?.zone).toEqual({
      kind: 'atLocation',
      locationId: entryHall,
    });
  });

  it('ends in R1 as Escape the Cage advances once each undefeated investigator has resigned', () => {
    const state = runFrom(ctx, started(), [
      missingPersonsDone,
      { type: 'Advance', deck: 'act', to: instanceId(`${codes.escapeTheCage}#1`) },
      { type: 'Resign', investigatorId: investigatorId('tank'), immediately: true },
      { type: 'Resign', investigatorId: investigatorId('seeker'), immediately: true },
    ]).state;

    expect(state.meta.resolution).toBe(DEATHS_DOORSTEP_RESOLUTIONS.escaped);
  });
});

describe("At Death's Doorstep agendas", () => {
  it('defeats each investigator and ends the game without a resolution when Over the Threshold advances', () => {
    const state = runFrom(ctx, started(), [
      answer('setupByHand:scenario.atDeathsDoorstep.setup.missingPersons', 'done'),
      {
        type: 'Advance',
        deck: 'act',
        to: instanceId(`${DEATHS_DOORSTEP_CODES.theSpectralRealm}#1`),
      },
      {
        type: 'Advance',
        deck: 'agenda',
        to: instanceId(`${DEATHS_DOORSTEP_CODES.overTheThreshold}#1`),
      },
      { type: 'Advance', deck: 'agenda' },
    ]).state;

    expect(state.meta.ended).toBe(true);
    expect(state.meta.resolution).toBeUndefined();
    expect(Object.values(state.investigators).map((inv) => inv.status)).toEqual([
      'defeated',
      'defeated',
    ]);
  });

  it('defeats tank but leaves seeker resigned when Over the Threshold advances on act 3', () => {
    const state = runFrom(ctx, started(), [
      answer('setupByHand:scenario.atDeathsDoorstep.setup.missingPersons', 'done'),
      { type: 'Advance', deck: 'act', to: instanceId(`${DEATHS_DOORSTEP_CODES.escapeTheCage}#1`) },
      { type: 'Resign', investigatorId: investigatorId('seeker'), immediately: true },
      {
        type: 'Advance',
        deck: 'agenda',
        to: instanceId(`${DEATHS_DOORSTEP_CODES.overTheThreshold}#1`),
      },
      { type: 'Advance', deck: 'agenda' },
    ]).state;

    expect(state.meta.ended).toBe(true);
    expect(Object.values(state.investigators).map((inv) => [inv.id, inv.status])).toEqual([
      ['tank', 'defeated'],
      ['seeker', 'resigned'],
    ]);
  });
});

describe("At Death's Doorstep rooms", () => {
  it.each(MANOR_ROOMS.map(({ room, spectral }) => ({ room, spectral })))(
    'gives room $room the symbol and connections of its Spectral version $spectral',
    ({ room, spectral }) => {
      const [own, ghost] = [cardStats(ctx.cards, room), cardStats(ctx.cards, spectral)];

      expect([own.name, own.symbol, own.connectsTo]).toEqual([
        ghost.name,
        ghost.symbol,
        ghost.connectsTo,
      ]);
    },
  );
});

describe("At Death's Doorstep room actions, tank in the room in round 1", () => {
  const tank = investigatorId('tank');
  const billiardsRoom = instanceId(`${DEATHS_DOORSTEP_CODES.billiardsRoom}#1`);
  const trophyRoom = instanceId(`${DEATHS_DOORSTEP_CODES.trophyRoom}#1`);

  /** Tank, with 5 resources from setup, walks into `room` by hand and starts the turn. */
  function tankIn(room: typeof billiardsRoom): PlayTable {
    const setup = scenario.compileSetup(ctx, {
      seed: 1,
      difficulty: 'standard',
      investigators: investigatorSeats(2),
    });
    const table = PlayTable.from(ctx, setup);
    table.doSetupByHand();
    table.play({
      type: 'MoveInvestigator',
      investigatorId: tank,
      to: room,
      ignoreConnections: true,
    });
    table.nextPhase();
    table.startTurn(tank);
    return table;
  }

  it.each<{ result: 'pass' | 'fail'; clues: number }>([
    { result: 'pass', clues: 1 },
    { result: 'fail', clues: 0 },
  ])(
    'gives tank $clues clue for a $result of the Billiards Room’s agility test (3)',
    ({ result, clues }) => {
      const table = tankIn(billiardsRoom);
      table.useCardAction(tank, billiardsRoom);
      table.resolveTest(result);

      expect(table.board.investigator(tank).clues).toBe(clues);
    },
  );

  it('lets tank compete in the Billiards Room only once in the round', () => {
    const table = tankIn(billiardsRoom);
    table.useCardAction(tank, billiardsRoom);
    table.resolveTest('fail');

    expect(() => table.useCardAction(tank, billiardsRoom)).toThrow();
  });

  it.each<{ option: string; resources: number; clues: number }>([
    { option: 'resources', resources: 7, clues: 0 },
    { option: 'clue', resources: 3, clues: 1 },
  ])(
    'leaves tank with $resources resources and $clues clue after picking $option in the Trophy Room',
    ({ option, resources, clues }) => {
      const table = tankIn(trophyRoom);
      table.useCardAction(tank, trophyRoom);
      table.play(answer(TROPHY_ROOM_DECISION, option));

      expect(table.board.investigator(tank)).toMatchObject({ resources, clues });
    },
  );

  it('gives tank, down to 1 resource, 2 resources in the Trophy Room without asking', () => {
    const table = tankIn(trophyRoom);
    table.spendResources(tank, 4);
    table.useCardAction(tank, trophyRoom);

    expect(table.state.pending).toEqual([]);
    expect(table.board.investigator(tank).resources).toBe(3);
  });
});

describe("At Death's Doorstep Silver Twilight doom, in round 1", () => {
  const tank = investigatorId('tank');
  const seeker = investigatorId('seeker');
  const masterBedroom = instanceId(`${DEATHS_DOORSTEP_CODES.masterBedroom}#1`);
  const balcony = instanceId(`${DEATHS_DOORSTEP_CODES.balcony}#1`);
  const office = instanceId(`${DEATHS_DOORSTEP_CODES.office}#1`);
  const victorianHalls = instanceId(`${DEATHS_DOORSTEP_CODES.victorianHalls}#1`);
  const neophyteOnTheBalcony = instanceId(`${DEATHS_DOORSTEP_CODES.lodgeNeophyte}#1`);
  const neophyteInTheOffice = instanceId(`${DEATHS_DOORSTEP_CODES.lodgeNeophyte}#2`);
  const keeperOfSecrets = instanceId(`${DEATHS_DOORSTEP_CODES.keeperOfSecrets}#1`);

  /** Round 1's investigation phase, both investigators in the Entry Hall, setup done by hand. */
  function roundOne(): PlayTable {
    const setup = scenario.compileSetup(ctx, {
      seed: 1,
      difficulty: 'standard',
      investigators: investigatorSeats(2),
    });
    const table = PlayTable.from(ctx, setup);
    table.doSetupByHand();
    table.nextPhase();
    return table;
  }

  /** Both investigators take their turns without acting, then the round runs to its end. */
  function endTheRound(table: PlayTable): void {
    for (const investigator of [tank, seeker]) {
      table.startTurn(investigator);
      table.endTurn(investigator);
    }
    while (table.state.meta.round === 1) table.nextPhase();
  }

  const intoTheBedroom: Command = {
    type: 'MoveInvestigator',
    investigatorId: tank,
    to: masterBedroom,
    ignoreConnections: true,
  };
  const outToTheVictorianHalls: Command = {
    type: 'MoveInvestigator',
    investigatorId: tank,
    to: victorianHalls,
    ignoreConnections: true,
  };

  it.each<{ tankAt: string; reachIt: Command[]; balconyDoom: number }>([
    { tankAt: 'the Master Bedroom', reachIt: [intoTheBedroom], balconyDoom: 1 },
    {
      tankAt: 'the Victorian Halls, having revealed the bedroom',
      reachIt: [intoTheBedroom, outToTheVictorianHalls],
      balconyDoom: 0,
    },
  ])(
    'leaves the Lodge Neophyte on the Balcony, the nearest to the Master Bedroom, with 1 + $balconyDoom doom (1 from entering play) and the one in the Office with 1 as the round ends with tank in $tankAt',
    ({ reachIt, balconyDoom }) => {
      const table = roundOne();
      reachIt.forEach((command) => table.play(command));
      table.play({ type: 'SpawnEnemy', enemyId: neophyteOnTheBalcony, at: balcony });
      table.play({ type: 'SpawnEnemy', enemyId: neophyteInTheOffice, at: office });
      endTheRound(table);

      expect({
        balcony: table.state.cards[neophyteOnTheBalcony]?.tokens.doom ?? 0,
        office: table.state.cards[neophyteInTheOffice]?.tokens.doom ?? 0,
      }).toEqual({ balcony: 1 + balconyDoom, office: 1 });
    },
  );

  /** Round 2's mythos phase to its end, the players resolving each drawn card by hand. */
  function playTheMythosPhase(table: PlayTable): void {
    while (table.state.meta.phase === 'mythos') {
      const drawn = table.state.pending.find(({ id }) => id.startsWith('byHand:'));
      if (drawn === undefined) table.nextPhase();
      else table.play(answer(drawn.id, 'done'));
    }
  }

  it('places 1 doom on the Keeper of Secrets as the mythos phase of round 2 ends', () => {
    const table = roundOne();
    table.play({ type: 'SpawnEnemy', enemyId: keeperOfSecrets, at: balcony });
    endTheRound(table);
    playTheMythosPhase(table);

    expect(table.state.cards[keeperOfSecrets]?.tokens.doom).toBe(1);
  });

  it.each<{ result: 'pass' | 'fail'; doom: number }>([
    { result: 'pass', doom: 0 },
    { result: 'fail', doom: 2 },
  ])(
    'leaves $doom doom on the Keeper of Secrets, which held 2, after a $result of tank’s Parley (intellect 3)',
    ({ result, doom }) => {
      const table = roundOne();
      table.play({ type: 'SpawnEnemy', enemyId: keeperOfSecrets, at: balcony });
      table.play({
        type: 'MoveTokens',
        token: 'doom',
        amount: 2,
        from: 'pool',
        to: { card: keeperOfSecrets },
      });
      table.play({
        type: 'MoveInvestigator',
        investigatorId: tank,
        to: balcony,
        ignoreConnections: true,
      });
      table.startTurn(tank);
      table.useCardAction(tank, keeperOfSecrets);
      table.resolveTest(result);

      expect(table.state.cards[keeperOfSecrets]?.tokens.doom ?? 0).toBe(doom);
    },
  );
});

describe("At Death's Doorstep Lodge Neophyte, spawned on the Balcony", () => {
  const tank = investigatorId('tank');
  const balcony = instanceId(`${DEATHS_DOORSTEP_CODES.balcony}#1`);
  const neophyte = instanceId(`${DEATHS_DOORSTEP_CODES.lodgeNeophyte}#1`);

  /** Round 1's investigation phase, the Neophyte spawned on the Balcony and tank moved there by hand, tank's turn begun. */
  function tankMeetsTheNeophyte(): PlayTable {
    const setup = scenario.compileSetup(ctx, {
      seed: 1,
      difficulty: 'standard',
      investigators: investigatorSeats(2),
    });
    const table = PlayTable.from(ctx, setup);
    table.doSetupByHand();
    table.nextPhase();
    table.play({ type: 'SpawnEnemy', enemyId: neophyte, at: balcony });
    table.play({
      type: 'MoveInvestigator',
      investigatorId: tank,
      to: balcony,
      ignoreConnections: true,
    });
    table.startTurn(tank);
    return table;
  }

  it('places 1 doom on itself as it enters play', () => {
    expect(tankMeetsTheNeophyte().state.cards[neophyte]?.tokens.doom).toBe(1);
  });

  it.each<{ result: 'pass' | 'fail'; doom: number }>([
    { result: 'pass', doom: 0 },
    { result: 'fail', doom: 1 },
  ])('keeps $doom doom after a $result of tank’s Parley (willpower 2)', ({ result, doom }) => {
    const table = tankMeetsTheNeophyte();
    table.useCardAction(tank, neophyte);
    table.resolveTest(result);

    expect(table.state.cards[neophyte]?.tokens.doom ?? 0).toBe(doom);
  });
});

describe("At Death's Doorstep resolutions", () => {
  /** The game ended (on act 1 unless `onAct` names a later act's card), the clues placed. */
  const ended = (onAct?: string) =>
    runFrom(ctx, started(), [
      answer('setupByHand:scenario.atDeathsDoorstep.setup.missingPersons', 'done'),
      ...(onAct ? [{ type: 'Advance', deck: 'act', to: instanceId(onAct) } as const] : []),
      { type: 'EndScenario', resolution: resolutionId('R1') },
    ]).state;
  /** The story records a resolution writes, by key. */
  const recordsOf = (changes: ReturnType<typeof campaign.proposeResolution>) =>
    Object.keys(
      Object.fromEntries(
        (changes ?? []).flatMap((change) =>
          change.kind === 'command' && change.command.type === 'RecordStory'
            ? [[change.command.key, change.command.value]]
            : [],
        ),
      ),
    );

  it.each<{ act: string; onAct: string | undefined; note: keyof typeof CIRCLE_STORY }>([
    {
      act: 'act 1, Hidden Agendas (R2)',
      onAct: undefined,
      note: 'learnedNothingOfTheLodgesSchemes',
    },
    {
      act: 'act 2, The Spectral Realm (R3)',
      onAct: `${DEATHS_DOORSTEP_CODES.theSpectralRealm}#1`,
      note: 'neverSeenOrHeardFromAgain',
    },
    {
      act: 'act 3, Escape the Cage (R1)',
      onAct: `${DEATHS_DOORSTEP_CODES.escapeTheCage}#1`,
      note: 'escapedTheSpectralRealm',
    },
  ])('writes "$note" without a resolution on $act', ({ onAct, note }) => {
    const changes = campaign.proposeResolution(ctx, ended(onAct), deathsDoorstepResolutions, {
      kind: 'noResolution',
    });

    expect(recordsOf(changes)).toEqual([CIRCLE_STORY[note]]);
  });

  it('kills tank, who did not resign, and spares seeker, who resigned, when they are trapped (R3)', () => {
    const seekerResigned = runFrom(ctx, started(), [
      answer('setupByHand:scenario.atDeathsDoorstep.setup.missingPersons', 'done'),
      { type: 'Resign', investigatorId: investigatorId('seeker'), immediately: true },
      { type: 'EndScenario', resolution: DEATHS_DOORSTEP_RESOLUTIONS.trapped },
    ]).state;
    const changes = campaign.proposeResolution(ctx, seekerResigned, deathsDoorstepResolutions, {
      kind: 'resolution',
      id: DEATHS_DOORSTEP_RESOLUTIONS.trapped,
    });

    const killed = (changes ?? []).flatMap((change) =>
      change.kind === 'command' && change.command.type === 'MarkKilled'
        ? [change.command.code]
        : [],
    );

    expect(killed).toEqual(['tank']);
  });

  it('reminds the players of Over the Threshold’s physical trauma on act 3', () => {
    const changes = campaign.proposeResolution(
      ctx,
      ended(`${DEATHS_DOORSTEP_CODES.escapeTheCage}#1`),
      deathsDoorstepResolutions,
      { kind: 'noResolution' },
    );

    expect(changes).toContainEqual({
      kind: 'byHand',
      textKey: 'scenario.atDeathsDoorstep.resolution.overTheThreshold',
    });
  });
});
