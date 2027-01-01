import { describe, expect, it } from 'vitest';
import {
  blankEnemy,
  blankLocation,
  campaign,
  cardDbWith,
  decisionId,
  encounterDeck,
  encounterDiscard,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
  scenarioDeck,
  setAside,
  skillTestSuggestion,
  yes,
  type CardCode,
  type DecisionId,
  type Difficulty,
  type InstanceId,
  type ScenarioContext,
  type ScenarioOutcome,
  type Zone,
} from '@arkham/engine';
import {
  cardIn,
  codesIn,
  idsIn,
  rejectionOf,
  daisyMember,
  makeCampaignLog,
  resolutionSummary,
  rolandMember,
  wendyMember,
} from '@arkham/engine/test/utils';
import {
  HORROR_IN_HIGH_GEAR_CODES,
  HORROR_IN_HIGH_GEAR_RESOLUTIONS,
  INNSMOUTH_CODES,
  INNSMOUTH_STORY,
  REARMOST,
  THE_ROAD,
  horrorInHighGear,
  horrorInHighGearCards,
  horrorInHighGearResolutions,
  roadDeck,
} from '../index';
import { daisyWalker, rolandBanks, wendyAdams, zealotInvestigatorCards } from '../investigators';

const ctx: ScenarioContext = {
  cards: cardDbWith(horrorInHighGearCards, zealotInvestigatorCards),
  scenario: horrorInHighGear,
};
const codes = HORROR_IN_HIGH_GEAR_CODES;
const roland = investigatorId('roland');
const daisy = investigatorId('daisy');
const wendy = investigatorId('wendy');
const secondRoland = investigatorId('second_roland');
const rolandAlone = [{ id: roland, code: rolandBanks.code }];
const rolandAndDaisy = [...rolandAlone, { id: daisy, code: daisyWalker.code }];
const threePlayers = [...rolandAndDaisy, { id: wendy, code: wendyAdams.code }];
const fourPlayers = [...threePlayers, { id: secondRoland, code: rolandBanks.code }];
const thomasDawsonsCar = instanceId(`${codes.thomasDawsonsCarRunning}#1`);
const elinaHarpersCar = instanceId(`${codes.elinaHarpersCarRunning}#1`);
const setupKey = 'scenario.horrorInHighGear.setup';
const vehiclesKey = `${setupKey}.vehicles`;
const whoRidesAlone = `${setupKey}.whoRidesAlone`;
const whoRidesWithTheLead = `${setupKey}.whoRidesWithTheLead`;
/** The players' answer `answer` to the seating question it belongs to. */
const seated = (answer: string) => ({
  [`${answer.slice(0, answer.lastIndexOf('.'))}.question`]: answer,
});
/** An answer to each seating question, for tests about something else than the seating. */
const anySeating = {
  ...seated(`${vehiclesKey}.thomas`),
  ...seated(`${whoRidesAlone}.third`),
  ...seated(`${whoRidesWithTheLead}.second`),
};
const driversStep = decisionId('setupByHand:scenario.horrorInHighGear.setup.drivers');
/** The road seed 1 lays out: the front one is Cliffside Road, whose Road 1 puts one more ahead. */
const rearRoad = instanceId(`${codes.tightTurnC}#1`);
const middleRoad = instanceId(`${codes.dimlyLitRoadC}#1`);
const cliffsideRoad = instanceId(`${codes.cliffsideRoadB}#1`);
const dimlyLitRoad = instanceId(`${codes.dimlyLitRoadA}#1`);
const intersection = instanceId(`${codes.intersectionB}#1`);

/** Roland alone on Standard with seed 1, driving Thomas Dawson's Car. */
function rolandDrivingAlone(): PlayTable {
  return PlayTable.setUp(ctx, {
    seed: 1,
    investigators: rolandAlone,
    choices: seated(`${vehiclesKey}.thomas`),
  });
}

/** Roland's first round up to the end of his turn, then the car drives on to Dimly Lit Road. */
function rolandDrivesOn(table: PlayTable): void {
  table.nextPhase();
  table.startTurn(roland);
  table.endTurn(roland);
  table.nextPhase();
  // The two unrevealed road locations both read "Old Innsmouth Road"; the second is the one ahead.
  table.answerOnly('Old Innsmouth Road 2');
}

/** The ids of the cards in `zone`, in zone order. */
function cardsInZoneOrder(table: PlayTable, zone: Zone): InstanceId[] {
  return idsIn(table.state, zone).map(instanceId);
}

/** The codes of the cards at `location`. */
function codesAt(table: PlayTable, location: InstanceId): string[] {
  return codesIn(table.state, { kind: 'atLocation', locationId: location });
}

/** The road's locations in play from the rear to the front, each with whether it is revealed. */
function theRoad(table: PlayTable): [InstanceId, boolean][] {
  const layout = table.state.board.maps[THE_ROAD]?.layout ?? {};
  return Object.entries(layout)
    .map(([id, cell]) => ({ id: instanceId(id), column: cell.column }))
    .filter(({ id }) => table.state.cards[id]?.zone.kind === 'location')
    .sort((left, right) => left.column - right.column)
    .map(({ id }) => [id, table.state.cards[id]?.faceUp ?? false]);
}

describe('Horror in High Gear setup', () => {
  it('lays out the top three of the Road deck from the rear to the front and reveals the front one, whose Road 1 puts one more ahead', () => {
    expect(theRoad(rolandDrivingAlone())).toEqual([
      [rearRoad, false],
      [middleRoad, false],
      [cliffsideRoad, true],
      [dimlyLitRoad, false],
    ]);
  });

  it('keeps Falcon Point Approach among the bottom three of the Road deck and sets the six Long Way Arounds aside', () => {
    const table = rolandDrivingAlone();
    const roadCodes = codesIn(table.state, scenarioDeck(roadDeck));

    expect(roadCodes.slice(-3)).toContain(codes.falconPointApproach);
    expect(
      codesIn(table.state, setAside).filter((code) => code === codes.longWayAround),
    ).toHaveLength(6);
  });

  it('puts the car the players picked at the front road location, with Roland in it', () => {
    const table = rolandDrivingAlone();

    expect(codesAt(table, cliffsideRoad)).toEqual([codes.thomasDawsonsCarRunning]);
    expect(
      table.state.investigators.map(({ locationId, vehicle }) => [locationId, vehicle]),
    ).toEqual([[cliffsideRoad, thomasDawsonsCar]]);
  });

  it.each<{ investigators: typeof fourPlayers; answer: string; cars: InstanceId[] }>([
    {
      investigators: rolandAndDaisy,
      answer: `${vehiclesKey}.oneEach`,
      cars: [thomasDawsonsCar, elinaHarpersCar],
    },
    {
      investigators: threePlayers,
      answer: `${whoRidesAlone}.lead`,
      cars: [elinaHarpersCar, thomasDawsonsCar, thomasDawsonsCar],
    },
    {
      investigators: fourPlayers,
      answer: `${whoRidesWithTheLead}.third`,
      cars: [thomasDawsonsCar, elinaHarpersCar, thomasDawsonsCar, elinaHarpersCar],
    },
  ])('seats the players as their answer $answer says', ({ investigators, answer, cars }) => {
    const table = PlayTable.setUp(ctx, {
      seed: 1,
      investigators,
      choices: seated(answer),
    });

    expect(table.state.investigators.map(({ vehicle }) => vehicle)).toEqual(cars);
  });

  it.each<{ answer: string; asked: DecisionId[] }>([
    { answer: `${vehiclesKey}.thomas`, asked: [driversStep] },
    { answer: `${vehiclesKey}.oneEach`, asked: [] },
  ])(
    'asks two players to pick the driver by hand only when they share a car ($answer)',
    ({ answer, asked }) => {
      const table = PlayTable.setUp(ctx, {
        seed: 1,
        investigators: rolandAndDaisy,
        choices: seated(answer),
      });

      expect(table.state.pending.map(({ id }) => id)).toEqual(asked);
    },
  );

  it.each<{ players: number; investigators: typeof fourPlayers; vehicleEnemies: number }>([
    { players: 1, investigators: rolandAlone, vehicleEnemies: 0 },
    { players: 2, investigators: rolandAndDaisy, vehicleEnemies: 1 },
    { players: 3, investigators: threePlayers, vehicleEnemies: 1 },
    { players: 4, investigators: fourPlayers, vehicleEnemies: 2 },
  ])(
    'with $players players spawns $vehicleEnemies random Vehicle enemies at the rearmost location',
    ({ investigators, vehicleEnemies }) => {
      const table = PlayTable.setUp(ctx, {
        seed: 1,
        investigators,
        choices: anySeating,
      });

      expect(table.state.board.maps[THE_ROAD]?.layout[rearRoad]).toEqual(REARMOST.at);
      expect(codesAt(table, rearRoad)).toHaveLength(vehicleEnemies);
    },
  );

  it.each<{ terror: string; agenda: CardCode; terrorSetAside: boolean }>([
    { terror: 'dead', agenda: codes.theChaseIsOnTwo, terrorSetAside: false },
    { terror: 'still alive', agenda: codes.theChaseIsOnOne, terrorSetAside: true },
  ])(
    'uses The Chase is On! $agenda when the Terror of Devil Reef is $terror',
    ({ terror, agenda, terrorSetAside }) => {
      const table = PlayTable.setUp(ctx, {
        seed: 1,
        investigators: rolandAndDaisy,
        choices: seated(`${vehiclesKey}.oneEach`),
        campaign: makeCampaignLog({
          investigators: [rolandMember, daisyMember],
          scenarioIds: [horrorInHighGear.id],
          story: terror === 'dead' ? { [INNSMOUTH_STORY.theTerrorOfDevilReefIsDead]: yes } : {},
        }),
      });

      expect(codesIn(table.state, { kind: 'agendaDeck' })).toEqual([agenda, codes.hotPursuit]);
      expect(codesIn(table.state, setAside).includes(codes.theTerror)).toBe(terrorSetAside);
    },
  );
});

describe('Horror in High Gear on the road', () => {
  it('drives the running car on to the road location its driver picks at the end of the investigation phase, whose Road 1 puts one more ahead', () => {
    const table = rolandDrivingAlone();

    rolandDrivesOn(table);

    expect(table.state.investigators.map(({ locationId }) => locationId)).toEqual([dimlyLitRoad]);
    expect(codesAt(table, dimlyLitRoad)).toEqual([codes.thomasDawsonsCarRunning]);
    expect(theRoad(table).at(-1)).toEqual([intersection, false]);
  });

  it('lets Roland, the driver, keep the car on Long Way Around, which can hold it, at the end of the investigation phase', () => {
    const table = rolandDrivingAlone();
    const longWayAround = instanceId(`${codes.longWayAround}#1`);
    table.play({
      type: 'PutLocationIntoPlay',
      locationId: longWayAround,
      mapId: THE_ROAD,
      at: { column: 12, row: 0 },
    });
    table.play({ type: 'RevealLocation', locationId: longWayAround });
    table.play({
      type: 'MoveCard',
      cardId: thomasDawsonsCar,
      to: { kind: 'atLocation', locationId: longWayAround },
    });
    table.nextPhase();
    table.startTurn(roland);
    table.endTurn(roland);
    table.nextPhase();

    table.answerOnly('Long Way Around');

    expect(codesAt(table, longWayAround)).toEqual([codes.thomasDawsonsCarRunning]);
  });

  it("lets Roland, the driver, draw the top encounter card and drive on with the car's action, once a round", () => {
    const table = rolandDrivingAlone();
    table.nextPhase();
    table.startTurn(roland);

    table.useCardAction(roland, thomasDawsonsCar, 0);
    table.answerOnly('done by hand');
    table.answerOnly('Old Innsmouth Road 2');

    expect(
      table.events.filter(({ type }) => type === 'EncounterCardDrawn').map(({ type }) => type),
    ).toEqual(['EncounterCardDrawn']);
    expect(codesAt(table, dimlyLitRoad)).toEqual([codes.thomasDawsonsCarRunning]);
    expect(rejectionOf(() => table.useCardAction(roland, thomasDawsonsCar, 0))?.code).toBe(
      'cardActionLimitReached',
    );
  });

  it('lets Roland stop the car with its action, which turns it to its stopped side', () => {
    const table = rolandDrivingAlone();
    table.nextPhase();
    table.startTurn(roland);

    table.useCardAction(roland, thomasDawsonsCar, 1);

    expect(codesAt(table, cliffsideRoad)).toEqual([codes.thomasDawsonsCarStopped]);
  });

  it('sets the empty road more than one location behind Roland aside at the end of the round', () => {
    const table = rolandDrivingAlone();
    rolandDrivesOn(table);

    table.nextPhase();
    table.nextPhase();

    expect(theRoad(table).map(([id]) => id)).toEqual([cliffsideRoad, dimlyLitRoad, intersection]);
    expect(table.state.cards[rearRoad]?.zone).toEqual(setAside);
  });
});

describe('Horror in High Gear endings', () => {
  it("ends with R1 once Thomas Dawson's Car drives Roland to Falcon Point Approach", () => {
    const table = rolandDrivingAlone();
    const falconPoint = instanceId(`${codes.falconPointApproach}#1`);
    table.play({
      type: 'PutLocationIntoPlay',
      locationId: falconPoint,
      mapId: THE_ROAD,
      at: { column: 12, row: 0 },
    });

    table.play({
      type: 'MoveCard',
      cardId: thomasDawsonsCar,
      to: { kind: 'atLocation', locationId: falconPoint },
    });

    expect(table.state.meta.resolution).toBe(HORROR_IN_HIGH_GEAR_RESOLUTIONS.safeAtLast);
  });

  it("ends with R1 once Thomas Dawson's Car drives Roland and Daisy to Falcon Point Approach together", () => {
    const table = PlayTable.setUp(ctx, {
      seed: 1,
      investigators: rolandAndDaisy,
      choices: seated(`${vehiclesKey}.thomas`),
    });
    table.doSetupByHand();
    const falconPoint = instanceId(`${codes.falconPointApproach}#1`);
    table.play({
      type: 'PutLocationIntoPlay',
      locationId: falconPoint,
      mapId: THE_ROAD,
      at: { column: 12, row: 0 },
    });

    table.play({
      type: 'MoveCard',
      cardId: thomasDawsonsCar,
      to: { kind: 'atLocation', locationId: falconPoint },
    });

    expect(table.state.meta.resolution).toBe(HORROR_IN_HIGH_GEAR_RESOLUTIONS.safeAtLast);
  });

  it.each<{ name: string; outcome: ScenarioOutcome; recorded: string }>([
    {
      name: 'R1',
      outcome: { kind: 'resolution', id: HORROR_IN_HIGH_GEAR_RESOLUTIONS.safeAtLast },
      recorded: INNSMOUTH_STORY.reachedFalconPointBeforeSunrise,
    },
    {
      name: 'no resolution',
      outcome: { kind: 'noResolution' },
      recorded: INNSMOUTH_STORY.reachedFalconPointAfterSunrise,
    },
  ])('$name records when the investigators reached Falcon Point', ({ outcome, recorded }) => {
    const table = rolandDrivingAlone();
    const ended = { ...table.state, meta: { ...table.state.meta, ended: true as const } };

    expect(
      resolutionSummary(
        campaign.proposeResolution(ctx, ended, horrorInHighGearResolutions, outcome),
      ),
    ).toEqual([`${recorded}: true`]);
  });
});

describe('Horror in High Gear agendas and act', () => {
  it('spawns The Terror of Devil Reef at the rearmost location as The Chase is On! (v. I) advances', () => {
    const table = rolandDrivingAlone();

    table.play({ type: 'Advance', deck: 'agenda' });

    expect(codesAt(table, rearRoad)).toEqual([codes.theTerror]);
  });

  it('with three investigators, Wendy riding alone, The Chase is On! (v. II) stops both cars, shuffles the encounter discard pile back and has Roland draw the first Vehicle enemy or Malfunction discarded', () => {
    const table = PlayTable.setUp(ctx, {
      seed: 1,
      investigators: threePlayers,
      choices: seated(`${whoRidesAlone}.third`),
      campaign: makeCampaignLog({
        investigators: [rolandMember, daisyMember, wendyMember],
        scenarioIds: [horrorInHighGear.id],
        story: { [INNSMOUTH_STORY.theTerrorOfDevilReefIsDead]: yes },
      }),
    });
    table.doSetupByHand();
    // Every Vehicle enemy and Malfunction goes to the discard pile first, so Roland can only draw
    // one after the pile is shuffled back.
    const sought: string[] = [
      codes.pursuingMotorcar,
      codes.hitVan,
      codes.hybridAssassin,
      INNSMOUTH_CODES.malfunction,
    ];
    const discarded = [
      ...idsIn(table.state, encounterDeck),
      ...idsIn(table.state, { kind: 'atLocation', locationId: rearRoad }),
    ].filter((id) => sought.includes(table.state.cards[instanceId(id)]?.code ?? ''));
    for (const id of discarded)
      table.play({ type: 'MoveCard', cardId: instanceId(id), to: encounterDiscard });

    table.play({ type: 'Advance', deck: 'agenda' });

    expect(codesAt(table, cliffsideRoad)).toEqual([
      codes.thomasDawsonsCarStopped,
      codes.elinaHarpersCarStopped,
    ]);
    const drawn = table.events.flatMap((event) =>
      event.type === 'EncounterCardDrawn'
        ? [[event.investigatorId, table.state.cards[event.cardId]?.code]]
        : [],
    );
    expect(drawn).toHaveLength(1);
    expect(drawn[0]?.[0]).toBe(roland);
    expect(sought).toContain(drawn[0]?.[1]);
  });

  it('with two investigators, The Chase is On! (v. II) stops the car but draws nothing', () => {
    const table = PlayTable.setUp(ctx, {
      seed: 1,
      investigators: rolandAndDaisy,
      choices: seated(`${vehiclesKey}.thomas`),
      campaign: makeCampaignLog({
        investigators: [rolandMember, daisyMember],
        scenarioIds: [horrorInHighGear.id],
        story: { [INNSMOUTH_STORY.theTerrorOfDevilReefIsDead]: yes },
      }),
    });
    table.doSetupByHand();
    const eventsBefore = table.events.length;

    table.play({ type: 'Advance', deck: 'agenda' });

    expect(codesAt(table, cliffsideRoad)).toEqual([codes.thomasDawsonsCarStopped]);
    expect(idsIn(table.state, encounterDiscard)).toEqual([]);
    expect(
      table.events.slice(eventsBefore).filter((event) => event.type === 'EncounterCardDrawn'),
    ).toEqual([]);
  });

  it('defeats each investigator with 1 physical trauma as Hot Pursuit advances', () => {
    const table = rolandDrivingAlone();
    table.play({ type: 'Advance', deck: 'agenda' });

    table.play({ type: 'Advance', deck: 'agenda' });

    expect(table.state.investigators.map(({ status, defeat }) => ({ status, defeat }))).toEqual([
      { status: 'defeated', defeat: { cause: 'cardEffect', trauma: 'physical' } },
    ]);
  });

  it('gives hunter to an enemy that prints none while Pedal to the Metal is the current act', () => {
    const street = instanceId('street');
    const unhurriedRat = instanceId('unhurried_rat');
    const table = PlayTable.start(
      newGame()
        .withLocation(street, blankLocation('street'), { revealed: true })
        .withInvestigator(roland, { locationId: street })
        .withAct(instanceId('pedal_to_the_metal'), cardIn(ctx.cards, codes.pedalToTheMetal))
        .withCard(unhurriedRat, blankEnemy('unhurried_rat'), {
          kind: 'atLocation',
          locationId: street,
        }),
    );

    expect(table.board.enemyStats(unhurriedRat).keywords).toEqual([{ name: 'hunter' }]);
  });

  it('makes a move out of the car cost Roland 2 more actions', () => {
    const table = rolandDrivingAlone();
    table.play({ type: 'FlipCard', cardId: thomasDawsonsCar });
    table.leaveVehicle(roland);
    table.nextPhase();
    table.startTurn(roland);

    table.moveTo(roland, middleRoad);

    expect(table.state.investigators.map(({ actionsRemaining }) => actionsRemaining)).toEqual([0]);
  });
});

describe('Horror in High Gear reference card', () => {
  /** The change the skull makes to Roland's test at Cliffside Road. */
  function skullChange(table: PlayTable): number {
    const suggestion = skillTestSuggestion(
      ctx,
      table.state,
      { investigatorId: roland, skill: 'intellect', difficulty: 3, locationId: cliffsideRoad },
      { tokens: ['skull'] },
    );
    return suggestion.trace.find((step) => step.source.kind === 'chaosToken')?.change ?? 0;
  }

  it.each<{ difficulty: Difficulty; roadLeft: number; change: number }>([
    { difficulty: 'standard', roadLeft: 11, change: -1 },
    { difficulty: 'standard', roadLeft: 7, change: -1 },
    { difficulty: 'standard', roadLeft: 6, change: -3 },
    { difficulty: 'hard', roadLeft: 7, change: -2 },
    { difficulty: 'hard', roadLeft: 6, change: -4 },
  ])(
    'reads the skull as $change on $difficulty with $roadLeft cards left in the Road deck',
    ({ difficulty, roadLeft, change }) => {
      const table = PlayTable.setUp(ctx, {
        seed: 1,
        difficulty,
        investigators: rolandAlone,
        choices: anySeating,
      });
      const road = cardsInZoneOrder(table, scenarioDeck(roadDeck));
      for (const card of road.slice(roadLeft))
        table.play({ type: 'MoveCard', cardId: card, to: setAside });

      expect(skullChange(table)).toBe(change);
    },
  );
});

describe('Horror in High Gear Road X', () => {
  it.each<{ name: string; location: CardCode; ahead: number }>([
    { name: 'Dimly Lit Road', location: codes.dimlyLitRoadB, ahead: 1 },
    { name: 'Cliffside Road', location: codes.cliffsideRoadA, ahead: 1 },
    { name: 'Fork in the Road', location: codes.forkInTheRoadA, ahead: 2 },
    { name: 'Intersection', location: codes.intersectionA, ahead: 3 },
    { name: 'Tight Turn', location: codes.tightTurnA, ahead: 1 },
    { name: 'Desolate Road', location: codes.desolateRoadA, ahead: 1 },
    { name: 'Long Way Around', location: codes.longWayAround, ahead: 1 },
    { name: 'Falcon Point Approach', location: codes.falconPointApproach, ahead: 0 },
  ])(
    'puts $ahead road locations ahead as $name is revealed at the front',
    ({ location, ahead }) => {
      const table = rolandDrivingAlone();
      const revealed = instanceId(`${location}#1`);
      table.play({
        type: 'PutLocationIntoPlay',
        locationId: revealed,
        mapId: THE_ROAD,
        at: { column: 12, row: 0 },
      });

      table.play({ type: 'RevealLocation', locationId: revealed });

      const layout = table.state.board.maps[THE_ROAD]?.layout ?? {};
      const frontColumn = layout[revealed]?.column ?? 0;
      expect(theRoad(table).filter(([id]) => (layout[id]?.column ?? 0) > frontColumn)).toHaveLength(
        ahead,
      );
    },
  );
});
