import { describe, expect, it } from 'vitest';
import {
  blankLocation,
  byName,
  cardDbWith,
  encounterDeck,
  instanceId,
  investigatorCode,
  investigatorId,
  newGame,
  PlayTable,
  type InvestigatorSeat,
  type ScenarioContext,
} from '@arkham/engine';
import {
  cardIn,
  codesIn,
  onlyCopyOf,
  rejectionOf,
  standardInvestigatorCards,
} from '@arkham/engine/test/utils';
import {
  ESSEX_COUNTY_EXPRESS_CODES,
  RETURN_TO_THE_ESSEX_COUNTY_EXPRESS_CODES,
  returnToTheEssexCountyExpress,
  returnToTheEssexCountyExpressCards,
} from '../index';

const ctx: ScenarioContext = {
  cards: cardDbWith(returnToTheEssexCountyExpressCards, standardInvestigatorCards),
  scenario: returnToTheEssexCountyExpress,
};
const core = ESSEX_COUNTY_EXPRESS_CODES;
const codes = RETURN_TO_THE_ESSEX_COUNTY_EXPRESS_CODES;
const tank = investigatorId('tank');
/** A seed whose setup picks the Return to Engine Car out of the four. */
const seedWithTheNewEngineCar = 3;

/** The tank alone, as the only seat. */
const tankAlone: InvestigatorSeat[] = [{ id: tank, code: investigatorCode(tank) }];

/** A standalone game of Return to The Essex County Express for the tank, shuffled by `seed`. */
function started(seed: number): PlayTable {
  return PlayTable.setUp(ctx, { seed, investigators: tankAlone });
}

/** The codes of the locations in play. */
function locationsInPlay(table: PlayTable): string[] {
  return table.board.locations.map(({ id }) => table.state.cards[id]!.code);
}

describe('Return to The Essex County Express setup', () => {
  it('starts with agenda 0, Where There’s Smoke, then A Tear in Reality (v. II), then the original agendas 2 to 5', () => {
    const table = started(1);

    expect(returnToTheEssexCountyExpress.agendaDeck).toEqual([
      codes.whereTheresSmoke,
      codes.aTearInRealityV2,
      core.theMawWidens,
      core.rollingBackwards,
      core.drawnIn,
      core.outOfTime,
    ]);
    expect(table.state.cards[table.state.agenda.current!]?.code).toBe(codes.whereTheresSmoke);
  });

  it('puts the new Freight Car, Baggage Car and Engine Car into play in some games and leaves them out in others', () => {
    const trains = [1, 2, 3, 4, 5, 6, 7, 8].map((seed) => locationsInPlay(started(seed)));

    for (const car of [codes.freightCar, codes.baggageCar, codes.engineCar]) {
      expect(trains.some((train) => train.includes(car))).toBe(true);
      expect(trains.some((train) => !train.includes(car))).toBe(true);
    }
    expect(trains.every((train) => train.length === 7)).toBe(true);
  });

  it('sets aside The Conductor and the Engineer', () => {
    const aside = codesIn(started(1).state, { kind: 'setAside' });

    expect(aside).toEqual(expect.arrayContaining([codes.theConductor, codes.engineer]));
  });

  it('builds the encounter deck from the Return to sets in place of the ones they replace', () => {
    const setsInTheDeck = new Set(
      codesIn(started(1).state, encounterDeck).map((code) => cardIn(ctx.cards, code).encounterCode),
    );

    expect([...setsInTheDeck].sort()).toEqual(
      [
        'beyond_the_threshold',
        'erratic_fear',
        'essex_county_express',
        'pentagram',
        'resurgent_evils',
      ].sort(),
    );
  });
});

describe('Where There’s Smoke, agenda 0', () => {
  it('spawns The Conductor in the leftmost car as it advances', () => {
    const table = started(1);
    const leftmost = table.board.locationOf(tank);

    table.play({ type: 'Advance', deck: 'agenda' });

    expect(table.state.cards[table.state.agenda.current!]?.code).toBe(codes.aTearInRealityV2);
    expect(table.board.enemy(byName('The Conductor')).at).toBe(
      table.board.location(leftmost!).name,
    );
  });
});

describe('the new cars', () => {
  const alice = investigatorId('alice');
  const frontCar = instanceId('front_car');
  const engineCar = instanceId('engine_car');
  /** Alice in a clear front car, the new Engine Car unrevealed to its right, the Engineer set aside. */
  const aliceBesideTheEngineCar = () =>
    PlayTable.start(
      newGame()
        .withLocation(frontCar, blankLocation('front_car'), {
          revealed: true,
          clues: 0,
          at: { column: 0, row: 0 },
        })
        .withLocation(engineCar, cardIn(ctx.cards, codes.engineCar), { at: { column: 3, row: 0 } })
        .withConnection(frontCar, engineCar)
        .withCard(instanceId('engineer'), cardIn(ctx.cards, codes.engineer), { kind: 'setAside' })
        .withInvestigator(alice, { locationId: frontCar })
        .withTurnOf(alice),
    );

  it('puts the Engineer into play in the Engine Car as alice reveals it', () => {
    const table = aliceBesideTheEngineCar();

    table.moveTo(alice, engineCar);

    expect(table.state.cards[instanceId('engineer')]?.zone).toEqual({
      kind: 'atLocation',
      locationId: engineCar,
    });
  });

  it.each([
    { car: 'Engine Car', code: codes.engineCar },
    { car: 'Baggage Car', code: codes.baggageCar },
  ])('refuses alice an investigation of the $car', ({ code }) => {
    const car = instanceId('car');
    const table = PlayTable.start(
      newGame()
        .withLocation(car, cardIn(ctx.cards, code), { revealed: true })
        .withInvestigator(alice, { locationId: car })
        .withTurnOf(alice),
    );

    expect(rejectionOf(() => table.investigate(alice))).toMatchObject({
      code: 'restricted',
      cannot: 'investigate',
    });
  });
});

describe('Run!, act 1', () => {
  it('advances as the tank enters the new Engine Car', () => {
    const table = started(seedWithTheNewEngineCar);
    const engineCar = onlyCopyOf(table.state, codes.engineCar);

    table.play({
      type: 'MoveInvestigator',
      investigatorId: tank,
      to: engineCar,
      ignoreConnections: true,
    });

    expect(table.state.cards[table.state.act.current!]?.code).toBe(core.getTheEngineRunning);
  });
});
