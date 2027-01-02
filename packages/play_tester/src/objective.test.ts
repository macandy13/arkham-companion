import { describe, expect, it } from 'vitest';
import {
  advanceAct,
  resignAction,
  keysControlled,
  you,
  whenEachUndefeatedInvestigatorResigned,
  atLocation,
  blankAct,
  blankAgenda,
  blankEnemy,
  defeatEachInvestigator,
  whenAdvanced,
  blankLocation,
  cardCode,
  type CardStats,
  dealDamageTo,
  fixed,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
  eachInvestigatorIsAt,
  rememberThat,
  rememberedOf,
  onlyCopy,
  placeTokens,
  trait,
  whenAnInvestigatorEnters,
  whenEnemyDefeated,
  whenVictoryDisplayHolds,
  whenTokensOnSelf,
} from '@arkham/engine';
import {
  actAdvancesOnlyByHand,
  actObjective,
  canEscape,
  objectivePoints,
  retreatsNow,
} from './objective';

const alice = investigatorId('alice');
const hall = instanceId('hall');
const crypt = instanceId('crypt');
const ghoul = instanceId('ghoul');

describe("the act's objective", () => {
  /** Alice in the hall, next to the crypt, where a ghoul with 3 health waits; `act` is current. */
  const tableWithAct = (act: CardStats) =>
    PlayTable.start(
      newGame()
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withLocation(crypt, blankLocation('crypt'), { revealed: true })
        .withConnection(hall, crypt)
        .withCard(ghoul, blankEnemy('ghoul', { health: fixed(3) }), atLocation(crypt))
        .withAct(instanceId('act'), act)
        .withAct(instanceId('next_act'), blankAct('next_act'))
        .withInvestigator(alice, { locationId: hall })
        .withTurnOf(alice),
    );
  const defeatTheGhoul = blankAct('defeat_the_ghoul', {
    abilities: [whenEnemyDefeated(cardCode('ghoul'), advanceAct())],
  });
  const reachTheCrypt = blankAct('reach_the_crypt', {
    abilities: [whenAnInvestigatorEnters(cardCode('crypt'), advanceAct())],
  });

  it.each([
    { act: defeatTheGhoul, objective: { locations: [], enemies: [{ code: 'ghoul' }] } },
    { act: reachTheCrypt, objective: { locations: [{ code: 'crypt' }], enemies: [] } },
    {
      act: blankAct('gather_ghouls', {
        abilities: [
          whenVictoryDisplayHolds(
            { ref: 'eachInZone', zone: { kind: 'victoryDisplay' }, trait: trait('Ghoul') },
            3,
            advanceAct(),
          ),
        ],
      }),
      objective: { locations: [], enemies: [{ trait: trait('Ghoul') }] },
    },
    {
      act: blankAct('search', { advance: { kind: 'spendClues', clues: fixed(2) } }),
      objective: undefined,
    },
  ])('of $act.name is $objective', ({ act, objective }) => {
    expect(actObjective(tableWithAct(act))).toEqual(objective);
  });

  it.each([
    { act: defeatTheGhoul, name: 'the ghoul' },
    { act: reachTheCrypt, name: 'the crypt' },
  ])('scores a move towards $name', ({ act }) => {
    const table = tableWithAct(act);
    const moved = table.fork();
    moved.moveTo(alice, crypt);

    // One move closer, at 6 points each.
    expect(objectivePoints(table, moved, [])).toBe(6);
  });

  it('scores each hit on the objective enemy, and its defeat on top of them', () => {
    const table = tableWithAct(defeatTheGhoul);
    const hit = table.fork();
    hit.play(dealDamageTo(ghoul, 2));
    const defeated = table.fork();
    const logged = defeated.events.length;
    defeated.play(dealDamageTo(ghoul, 3));

    // 2 hits at 10 points each.
    expect(objectivePoints(table, hit, [])).toBe(20);
    // 5 hits for the defeat (50), and with the ghoul gone Alice has no move left to make (6).
    expect(objectivePoints(table, defeated, defeated.events.slice(logged))).toBe(56);
  });

  it('scores nothing for an act its clues advance', () => {
    const table = tableWithAct(
      blankAct('search', { advance: { kind: 'spendClues', clues: fixed(2) } }),
    );
    const moved = table.fork();
    moved.moveTo(alice, crypt);

    expect(objectivePoints(table, moved, [])).toBe(0);
  });
});

describe('an escape by resigning', () => {
  const station = instanceId('station');
  const square = instanceId('square');
  /**
   * Alice in the square, next to the station that offers "[action] Resign."; the act advances once
   * each undefeated investigator resigned (In Too Deep); `barriers` stand between the two.
   */
  const escape = (barriers: number) => {
    const game = newGame()
      .withLocation(square, blankLocation('square'), { revealed: true })
      .withLocation(station, blankLocation('station', { actions: [resignAction()] }), {
        revealed: true,
      })
      .withConnection(square, station)
      .withAct(
        instanceId('act'),
        blankAct('through_the_labyrinth', {
          abilities: [whenEachUndefeatedInvestigatorResigned(advanceAct())],
        }),
      )
      .withAct(instanceId('next_act'), blankAct('next_act'))
      .withInvestigator(alice, { locationId: square })
      .withTurnOf(alice);
    return PlayTable.start(barriers > 0 ? game.withBarriers([square, station], barriers) : game);
  };

  it('has the station as its objective', () => {
    expect(actObjective(escape(0))).toEqual({ locations: [{ code: 'station' }], enemies: [] });
  });

  it('scores a barrier removed on the way like a move closer', () => {
    const table = escape(1);
    const cleared = table.fork();
    cleared.play({ type: 'ChangeBarriers', between: [square, station], delta: -1 });

    // From two moves (one move past one barrier) to one, at 6 points each.
    expect(objectivePoints(table, cleared, [])).toBe(6);
  });

  it('scores resigning at the station as the escape', () => {
    const table = escape(0);
    table.moveTo(alice, station);
    const resigned = table.fork();
    const logged = resigned.events.length;
    resigned.play({ type: 'Resign', investigatorId: alice });

    // 100 for the escape; the act advancing is the look ahead's own progress, not the objective's.
    expect(objectivePoints(table, resigned, resigned.events.slice(logged))).toBe(100);
  });
});

describe('an escape locked by a key', () => {
  const exit = instanceId('exit');
  const altar = instanceId('altar');
  const square = instanceId('square');
  /** "[action] If you control the green key: Resign.", as the Sealed Exit asks of an investigator there. */
  const lockedExit = blankLocation('exit', {
    actions: [
      {
        ...resignAction(),
        condition: {
          kind: 'valueOf',
          value: keysControlled(you(), { key: 'green' }),
          min: 1,
        },
      },
    ],
  });
  /** "[action] Take control of the green key.", as the Altar to Dagon. */
  const altarWithTheKey = blankLocation('altar', {
    actions: [
      {
        effects: [
          { type: 'MoveKey', key: 'green', to: { kind: 'investigator', investigatorId: you() } },
        ],
      },
    ],
  });
  /**
   * Alice in the square, next to the locked exit and the altar, the green key set aside; the act
   * advances as she resigns.
   */
  const aliceBeforeTheLockedExit = () =>
    PlayTable.start(
      newGame()
        .withLocation(square, blankLocation('square'), { revealed: true })
        .withLocation(exit, lockedExit, { revealed: true })
        .withLocation(altar, altarWithTheKey, { revealed: true })
        .withConnection(square, exit)
        .withConnection(square, altar)
        .withAct(
          instanceId('act'),
          blankAct('the_escape', {
            abilities: [whenEachUndefeatedInvestigatorResigned(advanceAct())],
          }),
        )
        .withAct(instanceId('next_act'), blankAct('next_act'))
        .withInvestigator(alice, { locationId: square })
        .withSetAsideKeys(['green']),
    );

  it('leads to the altar while nobody holds the green key, and clues still count', () => {
    const table = aliceBeforeTheLockedExit();

    expect(actObjective(table)).toEqual({ locations: [{ code: 'altar' }], enemies: [] });
    expect(canEscape(table)).toBe(false);
  });

  it('leads to the exit once alice holds the green key', () => {
    const table = aliceBeforeTheLockedExit();
    table.play({
      type: 'MoveKey',
      key: 'green',
      to: { kind: 'investigator', investigatorId: alice },
    });

    expect(actObjective(table)).toEqual({ locations: [{ code: 'exit' }], enemies: [] });
    expect(canEscape(table)).toBe(true);
  });
});

describe('objective enemies hidden beneath a location', () => {
  const cultist = instanceId('elite_cultist');
  const eliteCultist = blankEnemy('elite_cultist', { traits: [trait('Elite')] });
  /**
   * Alice in the hall, next to the crypt; the act advances once 6 Elite enemies are in the victory
   * display (Smoke and Mirrors), and an Elite cultist lies beneath the crypt or, drawn out, at it.
   */
  const table = (cultistAt: 'beneath' | 'drawn') =>
    PlayTable.start(
      newGame()
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withLocation(crypt, blankLocation('crypt'), { revealed: true })
        .withConnection(hall, crypt)
        .withCard(
          cultist,
          eliteCultist,
          cultistAt === 'beneath' ? { kind: 'beneath', hostId: crypt } : atLocation(crypt),
        )
        .withAct(
          instanceId('act'),
          blankAct('augurs', {
            abilities: [
              whenVictoryDisplayHolds(
                { ref: 'eachInZone', zone: { kind: 'victoryDisplay' }, trait: trait('Elite') },
                6,
                advanceAct(),
              ),
            ],
          }),
        )
        .withAct(instanceId('next_act'), blankAct('next_act'))
        .withInvestigator(alice, { locationId: hall })
        .withTurnOf(alice),
    );

  it('scores drawing the cultist out from beneath the crypt', () => {
    // 50 for the cultist uncovered; the crypt stays one move away, as its host or its location.
    expect(objectivePoints(table('beneath'), table('drawn'), [])).toBe(50);
  });

  it('scores a move towards the crypt the cultist lies beneath', () => {
    const before = table('beneath');
    const moved = before.fork();
    moved.moveTo(alice, crypt);

    expect(objectivePoints(before, moved, [])).toBe(6);
  });
});

describe('an act only the players advance', () => {
  /** Alice in the hall; `act` is current, followed by the next act when `last` is false. */
  const tableWithAct = (act: CardStats, last: boolean) => {
    const game = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withAct(instanceId('act'), act)
      .withInvestigator(alice, { locationId: hall });
    return PlayTable.start(
      last ? game : game.withAct(instanceId('next_act'), blankAct('next_act')),
    );
  };

  it.each([
    { act: blankAct('witch_hauntings'), last: false, byHand: true },
    { act: blankAct('the_final_act'), last: true, byHand: false },
    {
      act: blankAct('search', { advance: { kind: 'spendClues', clues: fixed(2) } }),
      last: false,
      byHand: false,
    },
    {
      act: blankAct('reach_the_hall', {
        abilities: [whenAnInvestigatorEnters(cardCode('hall'), advanceAct())],
      }),
      last: false,
      byHand: false,
    },
  ])('says $act.code advances only by hand: $byHand (last act: $last)', ({ act, last, byHand }) => {
    expect(actAdvancesOnlyByHand(tableWithAct(act, last))).toBe(byHand);
  });
});

describe('an objective on the tokens of a location', () => {
  const mouth = instanceId('mouth');
  /** "When there are 6 resources on the mouth, advance", as Heart of the Elders' pillars. */
  const mouthWithPillars = blankLocation('mouth', {
    abilities: [whenTokensOnSelf('resource', fixed(6), advanceAct())],
  });
  /** "[action] Spend 1 clue: Place 1 resource on the mouth", as Heart of the Elders' act 2. */
  const openingTheMaw = blankAct('opening_the_maw', {
    actions: [
      {
        cost: { spend: 'groupClues', amount: fixed(1) },
        effects: [placeTokens(onlyCopy(cardCode('mouth')), 'resource', 1)],
      },
    ],
  });
  /** Alice in the hall, next to the mouth, with `act` current. */
  const aliceNextToTheMouth = (act: CardStats) =>
    PlayTable.start(
      newGame()
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withLocation(mouth, mouthWithPillars, { revealed: true })
        .withConnection(hall, mouth)
        .withAct(instanceId('act'), act)
        .withAct(instanceId('next_act'), blankAct('next_act'))
        .withInvestigator(alice, { locationId: hall }),
    );

  it('makes the mouth an objective location while the act places its resources', () => {
    expect(actObjective(aliceNextToTheMouth(openingTheMaw))).toEqual({
      locations: [{ code: cardCode('mouth') }],
      enemies: [],
    });
  });

  it('makes the mouth no objective under an act that places nothing', () => {
    expect(actObjective(aliceNextToTheMouth(blankAct('search_for_the_pattern')))).toBeUndefined();
  });

  it('scores each resource placed on the mouth at 20', () => {
    const table = aliceNextToTheMouth(openingTheMaw);
    const placed = table.fork();
    placed.play(placeTokens(mouth, 'resource', 2));

    expect(objectivePoints(table, placed, [])).toBe(40);
  });

  it('leaves clues on an act that advances by its own clues to the look ahead', () => {
    const act = instanceId('act');
    const cluesOnTheAct = blankAct('clues_on_the_act', {
      abilities: [whenTokensOnSelf('clue', fixed(2), advanceAct())],
    });
    const table = aliceNextToTheMouth(cluesOnTheAct);
    const placed = table.fork();
    placed.play(placeTokens(act, 'clue', 1));

    expect(objectivePoints(table, placed, [])).toBe(0);
  });
});

describe('an objective on facts the table remembers', () => {
  const library = instanceId('library');
  /** "[action] Remember that you found the process.", as the Great Library's test does on a pass. */
  const libraryOfTheProcess = blankLocation('library', {
    actions: [{ effects: [rememberThat('found_the_process')] }],
  });
  /** "Objective – If the table remembers that you found the process, advance." */
  const theTasks = blankAct('restricted_access', {
    abilities: [
      {
        window: { on: 'remembered' },
        condition: { kind: 'valueOf', value: rememberedOf('found_the_process'), min: 1 },
        effects: [advanceAct()],
      },
    ],
  });
  /** Alice in the hall, next to the library, with `act` current and `next` after it. */
  const aliceNextToTheLibrary = (act: CardStats, next = blankAct('next_act')) =>
    PlayTable.start(
      newGame()
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withLocation(library, libraryOfTheProcess, { revealed: true })
        .withConnection(hall, library)
        .withAct(instanceId('act'), act)
        .withAct(instanceId('next_act'), next)
        .withInvestigator(alice, { locationId: hall }),
    );

  it('makes the library an objective location while the act waits for its fact', () => {
    expect(actObjective(aliceNextToTheLibrary(theTasks))).toEqual({
      locations: [{ code: cardCode('library') }],
      enemies: [],
    });
  });

  it('scores the fact remembered at 50', () => {
    const table = aliceNextToTheLibrary(theTasks);
    const remembered = table.fork();
    remembered.play({
      type: 'AddReminder',
      on: 'table',
      text: 'found_the_process',
      textIsKey: true,
      ends: 'scenario',
    });

    // 50 for the fact; the act advancing on it is the look ahead's own progress.
    expect(objectivePoints(table, remembered, [])).toBe(50);
  });

  it('charges nothing for the facts the next act waits for when the act advances', () => {
    const table = aliceNextToTheLibrary(blankAct('exploring'), theTasks);
    const advanced = table.fork();
    // PlayTable has no verb to advance the act outside its clue spend.
    advanced.play({ type: 'Advance', deck: 'act' });

    expect(objectivePoints(table, advanced, [])).toBe(0);
  });
});

describe('an act that advances once everyone is at one location', () => {
  const descent = instanceId('descent');
  /** Alice in the hall, next to the descent, with `act` current. */
  const aliceNextToTheDescent = (act: CardStats) =>
    PlayTable.start(
      newGame()
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withLocation(descent, blankLocation('descent'), { revealed: true })
        .withConnection(hall, descent)
        .withAct(instanceId('act'), act)
        .withAct(instanceId('next_act'), blankAct('next_act'))
        .withInvestigator(alice, { locationId: hall }),
    );

  it('makes the descent the objective of "[fast] If each investigator is at the descent: advance"', () => {
    const descentIntoDark = blankAct('descent_into_dark', {
      actions: [
        {
          free: true,
          condition: eachInvestigatorIsAt(cardCode('descent')),
          effects: [advanceAct()],
        },
      ],
    });

    expect(actObjective(aliceNextToTheDescent(descentIntoDark))).toEqual({
      locations: [{ code: cardCode('descent') }],
      enemies: [],
    });
  });

  it('names no location for an act action that advances with no such condition', () => {
    const advanceAtWill = blankAct('advance_at_will', {
      actions: [{ free: true, effects: [advanceAct()] }],
    });

    expect(actObjective(aliceNextToTheDescent(advanceAtWill))).toBeUndefined();
  });
});

describe('resigning before the last agenda defeats everyone (retreatsNow)', () => {
  /** "Each surviving investigator is defeated", as Threads of Fate's Hidden Entanglements. */
  const hiddenEntanglements = blankAgenda('hidden_entanglements', fixed(6), {
    abilities: [whenAdvanced(defeatEachInvestigator())],
  });
  /**
   * Alice's turn in the hall, next to the crypt, with `actionsLeft` of her 3 actions left (she spends the rest moving there and back); `agenda` with
   * `doom` on it is current, followed by `next_agenda` when `last` is false.
   */
  const aliceUnder = (agenda: CardStats, doom: number, last: boolean, actionsLeft: number) => {
    let game = newGame()
      .withLocation(hall, blankLocation('hall'), { revealed: true })
      .withLocation(crypt, blankLocation('crypt'), { revealed: true })
      .withConnection(hall, crypt)
      .withCard(
        instanceId('agenda'),
        agenda,
        { kind: 'agendaDeck' },
        {
          faceUp: true,
          tokens: { doom },
        },
      )
      .withAct(instanceId('act'), blankAct('act'))
      .withInvestigator(alice, { locationId: hall })
      .withTurnOf(alice);
    if (!last)
      game = game.withAgenda(instanceId('next_agenda'), blankAgenda('next_agenda', fixed(6)));
    const table = PlayTable.start(game);
    for (let move = 0; move < 3 - actionsLeft; move++)
      table.moveTo(alice, move % 2 === 0 ? crypt : hall);
    return table;
  };

  it.each([
    { agenda: hiddenEntanglements, doom: 5, last: true, actionsLeft: 1, retreats: true },
    { agenda: hiddenEntanglements, doom: 4, last: true, actionsLeft: 1, retreats: false },
    { agenda: hiddenEntanglements, doom: 5, last: false, actionsLeft: 1, retreats: false },
    { agenda: hiddenEntanglements, doom: 5, last: true, actionsLeft: 2, retreats: false },
    {
      agenda: blankAgenda('plain_agenda', fixed(6)),
      doom: 5,
      last: true,
      actionsLeft: 1,
      retreats: false,
    },
  ])(
    'says $retreats under $agenda.code with $doom of 6 doom (last agenda: $last) with $actionsLeft actions left',
    ({ agenda, doom, last, actionsLeft, retreats }) => {
      expect(retreatsNow(aliceUnder(agenda, doom, last, actionsLeft))).toBe(retreats);
    },
  );
});
