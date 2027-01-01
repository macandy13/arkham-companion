import { describe, expect, it } from 'vitest';
import {
  blankEnemy,
  blankLocation,
  cardCode,
  engagedWith,
  instanceId,
  investigatorId,
  modify,
  newGame,
  PlayTable,
  self,
  victoryPoints,
  type InstanceId,
} from './index';
import { vengeanceInDisplay, vengeancePoints, victoryPointCards } from './victory';

const alice = investigatorId('alice');
const study = instanceId('study');
const victoryDisplay = { kind: 'victoryDisplay' } as const;

describe('victoryPoints', () => {
  const table = newGame()
    .withLocation(study, blankLocation('study'))
    .withInvestigator(alice, { locationId: study });

  it('adds up the victory of the cards in the victory display', () => {
    const { context, state } = table
      .withCard(
        instanceId('ghoul_priest'),
        blankEnemy('ghoul_priest', { victory: 2 }),
        victoryDisplay,
      )
      .withCard(
        instanceId('ghoul_minion'),
        blankEnemy('ghoul_minion', { victory: 1 }),
        victoryDisplay,
      )
      .start();

    expect(victoryPoints(context, state)).toBe(3);
  });

  it('counts a revealed location with victory and no clues left', () => {
    const { context, state } = table
      .withLocation(instanceId('parlor'), blankLocation('parlor', { victory: 1 }), {
        revealed: true,
        clues: 0,
      })
      .start();

    expect(victoryPoints(context, state)).toBe(1);
  });

  it.each([
    ['still has clues', { revealed: true, clues: 1 }],
    ['is unrevealed', { revealed: false, clues: 0 }],
  ])('leaves out a location with victory that %s', (_, options) => {
    const { context, state } = table
      .withLocation(instanceId('parlor'), blankLocation('parlor', { victory: 1 }), options)
      .start();

    expect(victoryPoints(context, state)).toBe(0);
  });
});

describe('victoryPointCards', () => {
  it('lists each card of the victory display, then each cleared location, with its points and none worth 0', () => {
    const { context, state } = newGame()
      .withLocation(study, blankLocation('study'))
      .withInvestigator(alice, { locationId: study })
      .withCard(
        instanceId('ghoul_priest'),
        blankEnemy('ghoul_priest', { victory: 2 }),
        victoryDisplay,
      )
      .withCard(instanceId('ghoul_minion'), blankEnemy('ghoul_minion'), victoryDisplay)
      .withLocation(instanceId('parlor'), blankLocation('parlor', { victory: 1 }), {
        revealed: true,
        clues: 0,
      })
      .start();

    expect(victoryPointCards(context, state)).toEqual([
      { card: cardCode('ghoul_priest'), points: 2 },
      { card: cardCode('parlor'), points: 1 },
    ]);
  });
});

describe('victory and vengeance points an effect changes for the game (Grand Chamber)', () => {
  const vault = instanceId('vault');

  /** Alice in the cleared vault, worth Vengeance 1, whose action takes that vengeance and gives `victory`. */
  const aliceUsesTheVault = (victory: number) => {
    const table = PlayTable.start(
      newGame()
        .withLocation(
          vault,
          blankLocation('vault', {
            vengeance: 1,
            actions: [
              {
                effects: [
                  modify(self(), 'vengeance', -1, 'game'),
                  modify(self(), 'victory', victory, 'game'),
                ],
              },
            ],
          }),
          { revealed: true, clues: 0 },
        )
        .withInvestigator(alice, { locationId: vault })
        .withTurnOf(alice),
    );
    table.useCardAction(alice, vault);
    return table.board;
  };

  it('lists the cleared vault with Victory 2 and no vengeance once it lost its Vengeance 1 and gained Victory 2', () => {
    const board = aliceUsesTheVault(2);

    expect(board).toMatchObject({ victoryPoints: 2, vengeancePoints: 0 });
    expect(board.location(vault)).toMatchObject({ victory: 2, cleared: true });
    expect(board.encounter.clearedLocations).toMatchObject([{ id: vault, victory: 2 }]);
    expect(board.encounter.clearedLocations[0]).not.toHaveProperty('vengeance');
  });

  it('no longer sends the cleared vault to the victory display once it only lost its Vengeance 1', () => {
    const board = aliceUsesTheVault(0);

    expect(board.vengeancePoints).toBe(0);
    expect(board.encounter.clearedLocations).toEqual([]);
  });
});

describe('vengeance of a location that counts as in the victory display while an enemy is there (Underground Ruins)', () => {
  const ruins = instanceId('ruins');
  /** Alice in the study; the revealed ruins print Vengeance 1 and still hold 1 clue. */
  const table = newGame()
    .withLocation(study, blankLocation('study'), { revealed: true })
    .withLocation(
      ruins,
      blankLocation('ruins', { vengeance: 1, vengeanceInDisplayWhile: 'enemyHere' }),
      {
        revealed: true,
        clues: 1,
      },
    )
    .withInvestigator(alice, { locationId: study })
    .withCard(instanceId('serpent'), blankEnemy('serpent', { vengeance: 2 }), victoryDisplay);

  it.each([
    { ghoulIn: 'the ruins', ghoulAt: ruins, during: 3, atTheEnd: 3 },
    { ghoulIn: 'the study', ghoulAt: study, during: 2, atTheEnd: 2 },
  ])(
    'counts $during vengeance during play and $atTheEnd at the end with a ghoul in $ghoulIn',
    ({ ghoulAt, during, atTheEnd }) => {
      const { context, state } = table
        .withCard(instanceId('ghoul'), blankEnemy('ghoul'), {
          kind: 'atLocation',
          locationId: ghoulAt,
        })
        .start();

      expect(vengeanceInDisplay(context, state)).toBe(during);
      expect(vengeancePoints(context, state)).toBe(atTheEnd);
    },
  );

  it('counts the ruins, with their clue, while the ghoul there is engaged with alice', () => {
    const { context, state } = newGame()
      .withLocation(
        ruins,
        blankLocation('ruins', { vengeance: 1, vengeanceInDisplayWhile: 'enemyHere' }),
        { revealed: true, clues: 1 },
      )
      .withInvestigator(alice, { locationId: ruins })
      .withCard(instanceId('ghoul'), blankEnemy('ghoul'), engagedWith(alice))
      .start();

    expect(vengeanceInDisplay(context, state)).toBe(1);
    expect(vengeancePoints(context, state)).toBe(1);
  });

  it('counts the cleared ruins with a ghoul there once at the end', () => {
    const { context, state } = newGame()
      .withLocation(
        ruins,
        blankLocation('ruins', { vengeance: 1, vengeanceInDisplayWhile: 'enemyHere' }),
        { revealed: true, clues: 0 },
      )
      .withInvestigator(alice, { locationId: ruins })
      .withCard(instanceId('ghoul'), blankEnemy('ghoul'), { kind: 'atLocation', locationId: ruins })
      .start();

    expect(vengeancePoints(context, state)).toBe(1);
  });
});

describe('vengeance of a location that counts as in the victory display while it has doom (Throne Room)', () => {
  const throneRoom = instanceId('throne_room');

  it.each([
    { doom: 1, clues: 1, vengeance: 1 },
    { doom: 1, clues: 0, vengeance: 1 },
    { doom: 0, clues: 1, vengeance: 0 },
  ])(
    'counts $vengeance vengeance during play and at the end with $doom doom and $clues clues on the throne room',
    ({ doom, clues, vengeance }) => {
      const { context, state } = newGame()
        .withLocation(
          throneRoom,
          blankLocation('throne_room', { vengeance: 1, vengeanceInDisplayWhile: 'doomHere' }),
          { revealed: true, clues, doom },
        )
        .withInvestigator(alice, { locationId: throneRoom })
        .start();

      expect(vengeanceInDisplay(context, state)).toBe(vengeance);
      expect(vengeancePoints(context, state)).toBe(vengeance);
    },
  );
});

describe('vengeance of a location that counts as in the victory display while an investigator is there or while it has no clues', () => {
  const hall = instanceId('hall');
  const city = instanceId('city');
  /** Counts for vengeance while an investigator is there (Hall of Heresy); it keeps 1 clue. */
  const hallCard = blankLocation('hall', {
    vengeance: 2,
    vengeanceInDisplayWhile: 'investigatorHere',
  });
  /** Counts for vengeance while it has no clues (City of the Serpents). */
  const cityCard = blankLocation('city', { vengeance: 1, vengeanceInDisplayWhile: 'noClues' });
  type Row = {
    table: string;
    aliceAt: InstanceId;
    city: { clues: number; revealed: boolean };
    during: number;
  };

  it.each<Row>([
    {
      table: 'alice in the hall, the city with 1 clue',
      aliceAt: hall,
      city: { clues: 1, revealed: true },
      during: 2,
    },
    {
      table: 'alice in the study, the city with 1 clue',
      aliceAt: study,
      city: { clues: 1, revealed: true },
      during: 0,
    },
    {
      table: 'alice in the study, the city cleared',
      aliceAt: study,
      city: { clues: 0, revealed: true },
      during: 1,
    },
    {
      table: 'alice in the study, the city unrevealed',
      aliceAt: study,
      city: { clues: 0, revealed: false },
      during: 0,
    },
  ])('counts $during vengeance during play with $table', ({ aliceAt, city: cityState, during }) => {
    const { context, state } = newGame()
      .withLocation(study, blankLocation('study'), { revealed: true })
      .withLocation(hall, hallCard, { revealed: true, clues: 1 })
      .withLocation(city, cityCard, cityState)
      .withInvestigator(alice, { locationId: aliceAt })
      .start();

    expect(vengeanceInDisplay(context, state)).toBe(during);
  });

  it('counts 3 at the end with alice in the hall and the city cleared, the city once', () => {
    const { context, state } = newGame()
      .withLocation(hall, hallCard, { revealed: true, clues: 1 })
      .withLocation(city, cityCard, { revealed: true, clues: 0 })
      .withInvestigator(alice, { locationId: hall })
      .start();

    expect(vengeancePoints(context, state)).toBe(3);
  });
});
