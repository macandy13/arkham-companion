import { describe, expect, it } from 'vitest';
import {
  blankLocation,
  byName,
  encounterDeck,
  engagedWith,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
  type CardStats,
} from '@arkham/engine';
import { cardIn, deferredCommands, rejectionOf } from '@arkham/engine/test/utils';
import { ESSEX_COUNTY_EXPRESS_CODES, theEssexCountyExpressCards } from './cards';

const codes = ESSEX_COUNTY_EXPRESS_CODES;
/** The card with `code` in the scenario's card data. */
const cardOf = (code: string): CardStats => cardIn(theEssexCountyExpressCards, code);

describe('The Essex County Express treacheries', () => {
  const alice = investigatorId('alice');
  const bob = investigatorId('bob');
  const carol = investigatorId('carol');
  const frontCar = instanceId('front_car');
  const backCar = instanceId('back_car');
  /** Alice and bob in the front car, carol in the back car, with the treachery `code` on top. */
  const drawnByAlice = (code: string, bobsDamage = 0): PlayTable => {
    const table = PlayTable.start(
      newGame()
        .withLocation(frontCar, blankLocation('front_car', { connectsTo: ['square'] }), {
          revealed: true,
        })
        .withLocation(backCar, blankLocation('back_car', { symbol: 'square' }), { revealed: true })
        .withInvestigator(alice, { locationId: frontCar })
        .withInvestigator(bob, { locationId: frontCar, tokens: { damage: bobsDamage } })
        .withInvestigator(carol, { locationId: backCar })
        .withCard(instanceId('treachery'), cardOf(code), encounterDeck)
        .withTurnOf(alice),
    );
    table.drawEncounterCard(alice);
    table.resolveRevelation(byName(cardOf(code).name));
    return table;
  };

  it('hands over the discard of the top 3 cards of alice’s deck as Across Space and Time is revealed', () => {
    const table = drawnByAlice(codes.acrossSpaceAndTime);

    expect(deferredCommands(table.events)).toMatchObject([
      { type: 'DiscardFromDeck', investigatorId: alice, amount: 3 },
    ]);
  });

  it('deals alice 2 damage and keeps her in the front car this round when she fails Claws of Steam', () => {
    const table = drawnByAlice(codes.clawsOfSteam);

    table.resolveTest('fail');
    table.takeWounds(alice);

    expect(table.board.investigator(alice).damage).toBe(2);
    expect(rejectionOf(() => table.moveTo(alice, byName('back_car')))).toMatchObject({
      cannot: 'move',
      what: 'self',
    });
  });

  it('leaves alice unhurt and free to move when she passes Claws of Steam', () => {
    const table = drawnByAlice(codes.clawsOfSteam);

    table.resolveTest('pass');
    table.moveTo(alice, byName('back_car'));

    expect(table.board.investigator(alice).damage).toBe(0);
    expect(table.board.investigator(alice).at).toBe('back_car');
  });

  it('takes 1 action from alice and bob in the front car as Broken Rails is revealed, not from carol in the back car', () => {
    const table = drawnByAlice(codes.brokenRails);

    expect(table.board.perInvestigator('actions')).toEqual({ alice: 2, bob: 2, carol: 3 });
  });

  it.each<{ bobsDamage: number; discards: number }>([
    { bobsDamage: 3, discards: 0 },
    { bobsDamage: 4, discards: 1 },
  ])(
    'asks bob, with $bobsDamage damage, for $discards asset discards as Broken Rails is revealed beside him',
    ({ bobsDamage, discards }) => {
      const table = drawnByAlice(codes.brokenRails, bobsDamage);

      const discarded = deferredCommands(table.events).filter(
        (command) => command.type === 'DiscardAsset' && command.investigatorId === bob,
      );

      expect(discarded).toHaveLength(discards);
    },
  );
});

describe('Grappling Horror', () => {
  const alice = investigatorId('alice');
  const frontCar = instanceId('front_car');
  const backCar = instanceId('back_car');

  it('keeps alice, engaged with it, from moving to the back car', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(frontCar, blankLocation('front_car'), { revealed: true })
        .withLocation(backCar, blankLocation('back_car'), { revealed: true })
        .withConnection(frontCar, backCar)
        .withInvestigator(alice, { locationId: frontCar })
        .withCard(instanceId('grappling_horror'), cardOf(codes.grapplingHorror), engagedWith(alice))
        .withTurnOf(alice),
    );

    expect(rejectionOf(() => table.moveTo(alice, backCar))).toMatchObject({
      cannot: 'move',
      what: 'self',
    });
  });
});

describe('a Train Car’s lock', () => {
  const alice = investigatorId('alice');
  const frontCar = instanceId('front_car');
  const engineCar = instanceId('engine_car');
  /** Alice in the front car with `clues` clues left there, the unrevealed Engine Car to its right. */
  const aliceInTheFrontCarWith = (clues: number) =>
    PlayTable.start(
      newGame()
        .withLocation(frontCar, blankLocation('front_car'), {
          revealed: true,
          clues,
          at: { column: 0, row: 0 },
        })
        .withLocation(engineCar, cardOf(codes.engineCar), { at: { column: 3, row: 0 } })
        .withConnection(frontCar, engineCar)
        .withInvestigator(alice, { locationId: frontCar })
        .withTurnOf(alice),
    );

  it('keeps alice out of the Engine Car while a clue is left in the car to its left', () => {
    const table = aliceInTheFrontCarWith(1);

    expect(rejectionOf(() => table.moveTo(alice, engineCar))).toMatchObject({
      code: 'restricted',
      cannot: 'moveInto',
    });
  });

  it('lets alice into the Engine Car once the clues in the car to its left are discovered', () => {
    const table = aliceInTheFrontCarWith(0);

    table.moveTo(alice, engineCar);

    expect(table.board.investigator(alice).at).toBe('Engine Car');
  });
});
