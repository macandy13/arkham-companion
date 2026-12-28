import { describe, expect, it } from 'vitest';
import {
  blankEnemy,
  blankLocation,
  blankTreachery,
  byName,
  encounterDeck,
  engagedWith,
  fixed,
  haunted,
  instanceId,
  investigatorId,
  loseResources,
  newGame,
  PlayTable,
  resolveHauntedAbilities,
  whenRevealed,
} from './index';

const alice = investigatorId('alice');
const hall = instanceId('hall');
/** A haunted hall: "Haunted – Lose 1 resource." */
const hauntedHall = blankLocation('haunted_hall', {
  shroud: 2,
  clues: fixed(2),
  abilities: [haunted(loseResources(1))],
});
/** A plain hall without any haunted ability. */
const plainHall = blankLocation('plain_hall', { shroud: 2, clues: fixed(2) });
/** A treachery: "Revelation – Resolve each haunted ability on your location." */
const shapes = blankTreachery('shapes', {
  name: 'Shapes',
  abilities: [whenRevealed(resolveHauntedAbilities())],
});

describe('a haunted location', () => {
  it.each<{ result: 'pass' | 'fail'; resources: number }>([
    { result: 'fail', resources: 2 },
    { result: 'pass', resources: 3 },
  ])(
    'leaves alice $resources resources after she investigates it with a $result',
    ({ result, resources }) => {
      const table = PlayTable.start(
        newGame()
          .withLocation(hall, hauntedHall, { revealed: true })
          .withInvestigator(alice, { locationId: hall, tokens: { resource: 3 } })
          .withTurnOf(alice),
      );

      table.investigate(alice, { result });

      expect(table.board.investigator(alice).resources).toBe(resources);
    },
  );
});

describe('a failed test in the haunted hall that is no investigation', () => {
  it('leaves alice her 3 resources after she fails to fight a ghoul there', () => {
    const ghoul = instanceId('ghoul');
    const table = PlayTable.start(
      newGame()
        .withLocation(hall, hauntedHall, { revealed: true })
        .withInvestigator(alice, { locationId: hall, tokens: { resource: 3 } })
        .withCard(ghoul, blankEnemy('ghoul'), engagedWith(alice))
        .withTurnOf(alice),
    );

    table.fight(alice, ghoul, { result: 'fail' });

    expect(table.board.investigator(alice).resources).toBe(3);
  });
});

describe('resolving each haunted ability on your location', () => {
  it.each([
    { name: 'the haunted hall', location: hauntedHall, resources: 2, resolved: 1 },
    { name: 'a plain hall', location: plainHall, resources: 3, resolved: 0 },
  ])('leaves alice $resources resources in $name', ({ location, resources, resolved }) => {
    const table = PlayTable.start(
      newGame()
        .withLocation(hall, location, { revealed: true })
        .withInvestigator(alice, { locationId: hall, tokens: { resource: 3 } })
        .withCard(instanceId('shapes'), shapes, encounterDeck),
    );

    table.drawEncounterCard(alice);
    table.resolveRevelation(byName('Shapes'));

    expect(table.board.investigator(alice).resources).toBe(resources);
    expect(table.events.filter(({ type }) => type === 'HauntedResolved')).toHaveLength(resolved);
  });
});
