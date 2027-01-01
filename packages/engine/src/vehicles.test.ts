import { describe, expect, it } from 'vitest';
import { rejectionOf } from '../test/utils';
import {
  advanceAct,
  blankAct,
  whenAnInvestigatorEnters,
  aLocation,
  aLocationOfTheDriversChoice,
  cardCode,
  eachInPlay,
  forEachCard,
  locationOf,
  thatCard,
  turnOver,
  youDriveIt,
  timesValueOf,
  yourFloodLevel,
  yourLocationIsFlooded,
  atLocation,
  blankAsset,
  blankEnemy,
  engagedWith,
  blankLocation,
  blankTreachery,
  direct,
  eachInvestigator,
  enterVehicle,
  instanceId,
  investigatorId,
  leaveYourVehicle,
  move,
  newGame,
  outOfGame,
  PlayTable,
  self,
  takeDamage,
  takeHorror,
  thisLocation,
  type CardAction,
  type CardStats,
  type FloodedFilter,
  type GameBuilder,
  type InvestigatorId,
} from './index';

const dock = instanceId('dock');
const saltMarshes = instanceId('salt_marshes');
const hiddenCove = instanceId('hidden_cove');
const fishingVessel = instanceId('fishing_vessel');
const draggedUnder = instanceId('dragged_under');
const rowboat = instanceId('rowboat');
const crate = instanceId('crate');
const deepOne = instanceId('deep_one');
const alice = investigatorId('alice');
const bob = investigatorId('bob');

/** "[action]: Move Fishing Vessel to a connecting location", as Devil Reef's boat prints it. */
const sailAway = {
  effects: [move(self(), atLocation(aLocation({ connectedTo: thisLocation() })))],
};

/** Devil Reef's boat: a vehicle for any number of investigators that sails to a connecting location. */
const theFishingVessel = blankAsset('fishing_vessel', { vehicle: {}, actions: [sailAway] });

/**
 * Alice and Bob at the Dock (`dockCard`), connected to the Salt Marshes, with the Fishing Vessel
 * there; the Hidden Cove is in play but connected to nothing.
 */
function harbour(
  vessel: CardStats = theFishingVessel,
  dockCard = blankLocation('dock'),
): GameBuilder {
  return newGame()
    .withLocation(dock, dockCard, { revealed: true })
    .withLocation(saltMarshes, blankLocation('salt_marshes'), { revealed: true })
    .withLocation(hiddenCove, blankLocation('hidden_cove'), { revealed: true })
    .withConnection(dock, saltMarshes)
    .withCard(fishingVessel, vessel, atLocation(dock))
    .withInvestigator(alice, { locationId: dock })
    .withInvestigator(bob, { locationId: dock });
}

/** `game` in round 1's investigation phase, on Alice's turn. */
function onAlicesTurn(game: GameBuilder = harbour()): PlayTable {
  const table = PlayTable.start(game);
  table.nextPhase();
  table.startTurn(alice);
  return table;
}

/** The card effect that puts `investigator` in the Fishing Vessel ("begins play in the Fishing Vessel"). */
function putInTheVessel(investigator: InvestigatorId) {
  return { type: 'EnterVehicle', investigatorId: investigator, vehicleId: fishingVessel } as const;
}

describe('getting into and out of a vehicle', () => {
  it('shows Alice in the Fishing Vessel once she gets in', () => {
    const table = onAlicesTurn();

    table.enterVehicle(alice, fishingVessel);

    expect(table.board.investigator(alice).vehicle).toBe('fishing_vessel');
  });

  it('lists the Fishing Vessel at the Dock with Alice in it and Bob, who stayed out, not', () => {
    const table = onAlicesTurn();

    table.enterVehicle(alice, fishingVessel);

    expect(
      table.board.vehiclesAt(dock).map(({ card, passengers }) => ({ name: card.name, passengers })),
    ).toEqual([{ name: 'fishing_vessel', passengers: [alice] }]);
  });

  it('lets Alice, engaged with a ready Deep One, get in without spending an action or provoking its attack', () => {
    const table = onAlicesTurn(
      harbour().withCard(deepOne, blankEnemy('deep_one', { damage: 1 }), engagedWith(alice)),
    );

    table.enterVehicle(alice, fishingVessel);

    expect(table.board.investigator(alice)).toMatchObject({ actions: 3, damage: 0 });
  });

  it('refuses Alice to get out in the round she got in, while Bob still gets in', () => {
    const table = onAlicesTurn();
    table.enterVehicle(alice, fishingVessel);

    table.enterVehicle(bob, fishingVessel);

    expect(rejectionOf(() => table.leaveVehicle(alice))?.code).toBe('vehicleAbilityUsed');
    expect(table.board.investigator(bob).vehicle).toBe('fishing_vessel');
  });

  it('lets Alice get out in round 2 after getting in in round 1', () => {
    const table = onAlicesTurn();
    table.enterVehicle(alice, fishingVessel);
    table.endTurn(alice);
    table.startTurn(bob);
    table.endTurn(bob);
    table.nextPhase();
    table.nextPhase();
    table.nextPhase();
    table.nextPhase();
    expect(table.board).toMatchObject({ round: 2, phase: 'investigation' });

    table.leaveVehicle(alice);

    expect(table.board.investigator(alice).vehicle).toBeUndefined();
  });

  it('lets Alice still get out by her ability after a card effect put her in', () => {
    const table = onAlicesTurn();
    table.play(putInTheVessel(alice));

    table.leaveVehicle(alice);

    expect(table.board.investigator(alice).vehicle).toBeUndefined();
  });

  it('takes Alice out of her vehicle by a card effect, and does nothing to Bob who is in none', () => {
    const throwOverboard = { effects: [leaveYourVehicle(eachInvestigator())] };
    const table = onAlicesTurn(
      harbour(theFishingVessel, blankLocation('dock', { actions: [throwOverboard] })),
    );
    table.enterVehicle(alice, fishingVessel);

    table.useCardAction(alice, dock);

    expect(table.board.investigators.map(({ vehicle }) => vehicle)).toEqual([undefined, undefined]);
  });

  it('refuses Bob, in no vehicle, the ability to get out of one', () => {
    const table = onAlicesTurn();

    expect(rejectionOf(() => table.leaveVehicle(bob))?.code).toBe('notInVehicle');
  });
});

describe('vehicles an investigator cannot get into', () => {
  it('refuses Alice the Fishing Vessel at the Dock once she stands at the Salt Marshes', () => {
    const table = onAlicesTurn();
    table.moveTo(alice, saltMarshes);

    expect(rejectionOf(() => table.enterVehicle(alice, fishingVessel))?.code).toBe(
      'vehicleElsewhere',
    );
  });

  it('refuses Bob a rowboat for 1 investigator while Alice sits in it', () => {
    const table = onAlicesTurn(
      harbour().withCard(
        rowboat,
        blankAsset('rowboat', { vehicle: { limit: 1 } }),
        atLocation(dock),
      ),
    );
    table.enterVehicle(alice, rowboat);

    expect(rejectionOf(() => table.enterVehicle(bob, rowboat))?.code).toBe('vehicleFull');
  });

  it('refuses Alice the Fishing Vessel she is in already', () => {
    const table = onAlicesTurn();
    table.play(putInTheVessel(alice));

    expect(rejectionOf(() => table.enterVehicle(alice, fishingVessel))?.code).toBe(
      'alreadyInVehicle',
    );
  });

  it('refuses Alice a crate at the Dock, which is no vehicle', () => {
    const table = onAlicesTurn(harbour().withCard(crate, blankAsset('crate'), atLocation(dock)));

    expect(rejectionOf(() => table.enterVehicle(alice, crate))?.code).toBe('notAVehicle');
  });

  it('refuses Alice the Fishing Vessel, even by a card effect, while Dragged Under says she cannot enter vehicles', () => {
    const table = onAlicesTurn(
      harbour().withCard(
        draggedUnder,
        blankTreachery('dragged_under', {
          restrictions: [{ cannot: ['enter'], what: 'vehicles', of: 'threatArea' }],
        }),
        { kind: 'threatArea', investigatorId: alice },
      ),
    );

    expect(rejectionOf(() => table.play(putInTheVessel(alice)))?.code).toBe('restrictedFor');
  });
});

describe('moving while in a vehicle', () => {
  it('refuses Alice a move action away from the Dock while she sits in the Fishing Vessel', () => {
    const table = onAlicesTurn();
    table.enterVehicle(alice, fishingVessel);

    expect(rejectionOf(() => table.moveTo(alice, saltMarshes))?.code).toBe('movesInVehicle');
  });

  it('refuses a card effect that moves Alice alone to the Hidden Cove while she sits in the Fishing Vessel', () => {
    const table = onAlicesTurn();
    table.enterVehicle(alice, fishingVessel);

    expect(
      rejectionOf(() =>
        table.play({
          type: 'MoveInvestigator',
          investigatorId: alice,
          to: hiddenCove,
          ignoreConnections: true,
        }),
      )?.code,
    ).toBe('movesInVehicle');
  });

  it('takes Alice out of the Fishing Vessel as the Dock leaves play, moving her to the Salt Marshes', () => {
    const table = onAlicesTurn();
    table.enterVehicle(alice, fishingVessel);

    table.play({ type: 'RemoveLocation', locationId: dock, moveTo: saltMarshes });

    expect(table.board.investigator(alice)).toMatchObject({ at: 'salt_marshes' });
    expect(table.board.investigator(alice).vehicle).toBeUndefined();
  });
});

describe('getting into another vehicle', () => {
  it('refuses Alice the rowboat by her ability while she sits in the Fishing Vessel, as she must get out first', () => {
    const table = onAlicesTurn(
      harbour().withCard(rowboat, blankAsset('rowboat', { vehicle: {} }), atLocation(dock)),
    );
    table.play(putInTheVessel(alice));

    expect(rejectionOf(() => table.enterVehicle(alice, rowboat))?.code).toBe('inAnotherVehicle');
  });

  it('moves Alice from the Fishing Vessel into the rowboat by a card effect', () => {
    const table = onAlicesTurn(
      harbour().withCard(rowboat, blankAsset('rowboat', { vehicle: {} }), atLocation(dock)),
    );
    table.play(putInTheVessel(alice));

    table.play({ type: 'EnterVehicle', investigatorId: alice, vehicleId: rowboat });

    expect(table.board.investigator(alice).vehicle).toBe('rowboat');
  });
});

describe('moving with a vehicle', () => {
  it('carries Alice and Bob in the Fishing Vessel along to the Salt Marshes, each with a move of their own', () => {
    const table = onAlicesTurn();
    table.play(putInTheVessel(alice));
    table.play(putInTheVessel(bob));

    table.useCardAction(alice, fishingVessel);

    expect(table.board.investigators.map(({ at, vehicle }) => ({ at, vehicle }))).toEqual([
      { at: 'salt_marshes', vehicle: 'fishing_vessel' },
      { at: 'salt_marshes', vehicle: 'fishing_vessel' },
    ]);
    expect(table.events.filter(({ type }) => type === 'InvestigatorMoved')).toHaveLength(2);
  });

  it('advances the act once, to the second act, as the Fishing Vessel carries Alice and Bob into the Salt Marshes its objective names', () => {
    const firstAct = instanceId('first_act');
    const secondAct = instanceId('second_act');
    /** "If an investigator enters the Salt Marshes, advance." */
    const saltMarshesObjective = blankAct('salt_marshes_objective', {
      abilities: [whenAnInvestigatorEnters(cardCode('salt_marshes'), advanceAct())],
    });
    const table = onAlicesTurn(
      harbour()
        .withAct(firstAct, saltMarshesObjective)
        .withAct(secondAct, blankAct('second_act', { stage: { number: 2 } }))
        .withAct(instanceId('third_act'), blankAct('third_act', { stage: { number: 3 } })),
    );
    table.play(putInTheVessel(alice));
    table.play(putInTheVessel(bob));

    table.useCardAction(alice, fishingVessel);

    expect(table.state.act.current).toBe(secondAct);
  });

  it('leaves Bob, who stayed out of the Fishing Vessel, at the Dock as it sails off with Alice', () => {
    const table = onAlicesTurn();
    table.enterVehicle(alice, fishingVessel);

    table.useCardAction(alice, fishingVessel);

    expect(table.board.investigators.map(({ at }) => at)).toEqual(['salt_marshes', 'dock']);
  });

  it('has the ready Deep One at the Salt Marshes engage Alice as the Fishing Vessel carries her there', () => {
    const table = onAlicesTurn(
      harbour().withCard(deepOne, blankEnemy('deep_one'), atLocation(saltMarshes)),
    );
    table.enterVehicle(alice, fishingVessel);

    table.useCardAction(alice, fishingVessel);

    expect(table.board.enemy(deepOne)).toMatchObject({ engagedWith: 'alice' });
  });

  it('takes Alice out of the Fishing Vessel as a card puts it into her play area, leaving her at the Dock', () => {
    const table = onAlicesTurn();
    table.enterVehicle(alice, fishingVessel);

    table.play(move(fishingVessel, { kind: 'playArea', investigatorId: alice }));

    expect(table.board.investigator(alice)).toMatchObject({ at: 'dock' });
    expect(table.board.investigator(alice).vehicle).toBeUndefined();
  });

  it('takes Alice out of the Fishing Vessel as it leaves play, leaving her at the Dock', () => {
    const table = onAlicesTurn();
    table.enterVehicle(alice, fishingVessel);

    table.play(move(fishingVessel, outOfGame));

    expect(table.board.investigator(alice)).toMatchObject({ at: 'dock' });
    expect(table.board.investigator(alice).vehicle).toBeUndefined();
  });
});

describe('effects on the investigators in a vehicle or in none', () => {
  it.each([
    { inVehicle: true, hurt: 'Alice, in the Fishing Vessel', damage: [1, 0] },
    { inVehicle: false, hurt: 'Bob, in no vehicle', damage: [0, 1] },
  ])('deals 1 damage to $hurt', ({ inVehicle, damage }) => {
    const waves = { effects: [direct(takeDamage(1, eachInvestigator({ inVehicle })))] };
    const table = onAlicesTurn(
      harbour(theFishingVessel, blankLocation('dock', { actions: [waves] })),
    );
    table.enterVehicle(alice, fishingVessel);

    table.useCardAction(alice, dock);

    expect(table.board.investigators.map((inv) => inv.damage)).toEqual(damage);
  });

  it('puts Bob, the other investigator, in the Fishing Vessel by a card effect Alice set off', () => {
    const boarding = { effects: [enterVehicle(self(), eachInvestigator({ others: true }))] };
    const table = onAlicesTurn(
      harbour(blankAsset('fishing_vessel', { vehicle: {}, actions: [boarding] })),
    );

    table.useCardAction(alice, fishingVessel);

    expect(table.board.investigators.map(({ vehicle }) => vehicle)).toEqual([
      undefined,
      'fishing_vessel',
    ]);
  });
});

describe('a vehicle that keeps its investigators dry', () => {
  /**
   * A Dock action: "Take 1 horror, then 1 damage for each flood level of your location"
   * (`yourFloodLevel`); the horror lets the action change something for a dry investigator too.
   */
  const soaked = {
    effects: [direct(takeHorror(1)), timesValueOf(yourFloodLevel(), direct(takeDamage(1)))],
  };
  /** The Fishing Vessel as printed: "While you are in this vehicle, treat your location as if it were unflooded." */
  const dryVessel = blankAsset('fishing_vessel', { vehicle: { keepsDry: true } });

  it.each([
    { vessel: 'the dry Fishing Vessel', stats: dryVessel, damage: 0 },
    {
      vessel: 'a Fishing Vessel without the dry rule',
      stats: blankAsset('fishing_vessel', { vehicle: {} }),
      damage: 2,
    },
  ])('deals Alice, in $vessel at the fully flooded Dock, $damage damage', ({ stats, damage }) => {
    const table = onAlicesTurn(
      harbour(stats, blankLocation('dock', { actions: [soaked] })).withFloods(),
    );
    table.play({ type: 'ChangeFloodLevel', locationId: dock, change: 'full' });
    table.enterVehicle(alice, fishingVessel);

    table.useCardAction(alice, dock);

    expect(table.board.investigator(alice).damage).toBe(damage);
  });

  /** Alice in the dry Fishing Vessel at the partially flooded Dock, Bob beside it, on `who`'s turn. */
  const atThePartiallyFloodedDock = (wade: CardAction, who: InvestigatorId) => {
    const table = PlayTable.start(
      harbour(dryVessel, blankLocation('dock', { actions: [wade] })).withFloods(),
    );
    table.play({ type: 'ChangeFloodLevel', locationId: dock, change: 'partial' });
    table.play(putInTheVessel(alice));
    table.nextPhase();
    table.startTurn(who);
    return table;
  };
  /** A Dock action only an investigator whose location counts as flooded at `level` may take. */
  const wadeIf = (level: FloodedFilter): CardAction => ({
    condition: yourLocationIsFlooded(level),
    effects: [direct(takeDamage(1))],
  });

  it.each<{ level: FloodedFilter }>([{ level: 'any' }, { level: 'partial' }])(
    'lets Bob, beside the vessel at the partially flooded Dock, take an action "if your location is $level flooded"',
    ({ level }) => {
      const table = atThePartiallyFloodedDock(wadeIf(level), bob);

      table.useCardAction(bob, dock);

      expect(table.board.investigator(bob).damage).toBe(1);
    },
  );

  it.each<{ level: FloodedFilter; investigator: InvestigatorId; floodedFor: string }>([
    { level: 'any', investigator: alice, floodedFor: 'Alice, in the vessel' },
    { level: 'full', investigator: bob, floodedFor: 'Bob, beside the vessel' },
  ])(
    'refuses $floodedFor at the partially flooded Dock an action "if your location is $level flooded"',
    ({ level, investigator }) => {
      const table = atThePartiallyFloodedDock(wadeIf(level), investigator);

      expect(rejectionOf(() => table.useCardAction(investigator, dock)).code).toBe(
        'cardActionConditionUnmet',
      );
    },
  );
});

describe('drivers and running cars', () => {
  /** "[action] If you are this vehicle's driver: You stop the car. Flip this vehicle over." */
  const stopTheCar = { condition: youDriveIt(), effects: [turnOver(self())] };
  /** Horror in High Gear's car, running side: 2 investigators, nobody gets in or out. */
  const runningCar = blankAsset('running_car', {
    vehicle: { limit: 2, driven: true, running: true },
    actions: [stopTheCar],
    back: cardCode('stopped_car'),
  });
  /** Its stopped side, where investigators get in and out again. */
  const stoppedCar = blankAsset('stopped_car', { vehicle: { limit: 2, driven: true } });
  const car = instanceId('car');
  /** The car at the Dock, beside the Fishing Vessel. */
  const carAt = (table: PlayTable) =>
    table.board.vehiclesAt(dock).find(({ card }) => card.id === car);
  /** Alice and Bob at the Dock with a stopped car, the running side's data known for a flip. */
  const stoppedAtTheDock = harbour()
    .withCard(car, stoppedCar, atLocation(dock))
    .withCardData(runningCar);
  /** The same with the car running, Alice and Bob put in it as the setup boards them. */
  const runningAtTheDock = harbour()
    .withCard(car, runningCar, atLocation(dock))
    .withCardData(stoppedCar);

  /** The setup's "Each investigator begins play in the vehicle they chose to board": a card effect. */
  const putInTheCar = (investigator: InvestigatorId) =>
    ({ type: 'EnterVehicle', investigatorId: investigator, vehicleId: car }) as const;

  it('keeps Bob, who got into the empty car first, at the wheel as Alice gets in after him', () => {
    const table = onAlicesTurn(stoppedAtTheDock);
    table.enterVehicle(bob, car);

    table.enterVehicle(alice, car);

    expect(carAt(table)?.driver).toBe(bob);
  });

  it('lets the players make Bob the driver of the car Alice and Bob boarded together', () => {
    const table = onAlicesTurn(stoppedAtTheDock);
    table.play(putInTheCar(alice));
    table.play(putInTheCar(bob));

    table.chooseDriver(bob, car);

    expect(carAt(table)?.driver).toBe(bob);
  });

  it('has no driver for the Fishing Vessel, a vehicle without drivers', () => {
    const table = onAlicesTurn(stoppedAtTheDock);
    table.enterVehicle(alice, fishingVessel);

    expect(rejectionOf(() => table.chooseDriver(alice, fishingVessel))?.code).toBe('notDriven');
    expect(
      table.board.vehiclesAt(dock).find(({ card }) => card.id === fishingVessel)?.driver,
    ).toBeUndefined();
  });

  it('hands the wheel back to Alice once Bob, the chosen driver, gets out', () => {
    const table = onAlicesTurn(stoppedAtTheDock);
    table.play(putInTheCar(alice));
    table.play(putInTheCar(bob));
    table.chooseDriver(bob, car);

    table.leaveVehicle(bob);

    expect(carAt(table)?.driver).toBe(alice);
  });

  it('keeps Bob at the wheel Alice handed him by getting out as she gets back in a round later', () => {
    const table = onAlicesTurn(stoppedAtTheDock);
    table.play(putInTheCar(alice));
    table.play(putInTheCar(bob));
    table.leaveVehicle(alice);
    table.endTurn(alice);
    table.startTurn(bob);
    table.endTurn(bob);
    table.nextPhase();
    table.nextPhase();
    table.nextPhase();
    table.nextPhase();
    expect(table.board).toMatchObject({ round: 2, phase: 'investigation' });

    table.enterVehicle(alice, car);

    expect(carAt(table)?.driver).toBe(bob);
  });

  it('hands the wheel to Alice once Bob, the chosen driver, is defeated', () => {
    const table = onAlicesTurn(stoppedAtTheDock);
    table.play(putInTheCar(alice));
    table.play(putInTheCar(bob));
    table.chooseDriver(bob, car);

    table.play({ type: 'DefeatInvestigator', investigatorId: bob });

    expect(carAt(table)).toMatchObject({ passengers: [alice], driver: alice });
  });

  it('refuses Bob as the driver of a car he is not in', () => {
    const table = onAlicesTurn(stoppedAtTheDock);
    table.enterVehicle(alice, car);

    expect(rejectionOf(() => table.chooseDriver(bob, car))?.code).toBe('notInThatVehicle');
  });

  it('refuses Alice the running car by her ability', () => {
    const table = onAlicesTurn(runningAtTheDock);

    expect(rejectionOf(() => table.enterVehicle(alice, car))?.code).toBe('vehicleRunning');
  });

  it('refuses Alice to get out of the running car by her ability after the setup boarded her', () => {
    const table = PlayTable.start(runningAtTheDock);
    table.play(putInTheCar(alice));
    table.nextPhase();
    table.startTurn(alice);

    expect(rejectionOf(() => table.leaveVehicle(alice))?.code).toBe('vehicleRunning');
  });

  it("refuses Bob, who only rides along, the running car's action and lets Alice, the driver, stop it", () => {
    const table = PlayTable.start(runningAtTheDock);
    table.play(putInTheCar(alice));
    table.play(putInTheCar(bob));
    table.nextPhase();
    table.startTurn(bob);

    expect(rejectionOf(() => table.useCardAction(bob, car))?.code).toBe('cardActionConditionUnmet');
    table.endTurn(bob);
    table.startTurn(alice);
    table.useCardAction(alice, car);

    expect(carAt(table)?.card.code).toBe('stopped_car');
  });

  it('asks Bob, the driver, where each running car goes as a card moves it to a connecting location', () => {
    const pedalToTheMetal = {
      effects: [
        forEachCard(
          eachInPlay({ code: cardCode('running_car') }),
          move(
            thatCard(),
            atLocation(aLocationOfTheDriversChoice({ connectedTo: locationOf(thatCard()) })),
          ),
        ),
      ],
    };
    const table = PlayTable.start(
      harbour(theFishingVessel, blankLocation('dock', { actions: [pedalToTheMetal] }))
        .withConnection(dock, hiddenCove)
        .withCard(car, runningCar, atLocation(dock))
        .withCardData(stoppedCar),
    );
    table.play(putInTheCar(alice));
    table.play(putInTheCar(bob));
    table.chooseDriver(bob, car);
    table.nextPhase();
    table.startTurn(alice);

    table.useCardAction(alice, dock);

    expect(table.state.pending.map(({ decider }) => decider)).toEqual([
      { kind: 'investigator', investigatorId: bob },
    ]);
  });
});
