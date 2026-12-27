import { describe, expect, it } from 'vitest';
import {
  blankEnemy,
  blankLocation,
  engagedWith,
  instanceId,
  investigatorId,
  newGame,
  victoryPoints,
} from './index';
import { vengeanceInDisplay, vengeancePoints } from './victory';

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

describe('vengeance of a location that counts as in the victory display while an enemy is there (Underground Ruins)', () => {
  const ruins = instanceId('ruins');
  /** Alice in the study; the revealed ruins print Vengeance 1 and still hold 1 clue. */
  const table = newGame()
    .withLocation(study, blankLocation('study'), { revealed: true })
    .withLocation(ruins, blankLocation('ruins', { vengeance: 1, vengeanceWhileEnemyHere: true }), {
      revealed: true,
      clues: 1,
    })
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
        blankLocation('ruins', { vengeance: 1, vengeanceWhileEnemyHere: true }),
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
        blankLocation('ruins', { vengeance: 1, vengeanceWhileEnemyHere: true }),
        { revealed: true, clues: 0 },
      )
      .withInvestigator(alice, { locationId: ruins })
      .withCard(instanceId('ghoul'), blankEnemy('ghoul'), { kind: 'atLocation', locationId: ruins })
      .start();

    expect(vengeancePoints(context, state)).toBe(1);
  });
});
