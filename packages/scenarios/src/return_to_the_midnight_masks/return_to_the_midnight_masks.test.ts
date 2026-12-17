import { describe, expect, it } from 'vitest';
import {
  byName,
  campaign,
  cardDbWith,
  encounterDeck,
  PlayTable,
  type ScenarioContext,
} from '@arkham/engine';
import { codesIn, investigatorSeats, standardInvestigatorCards } from '@arkham/engine/test/utils';
import { ZEALOT_STORY } from '../night_of_the_zealot/story';
import { MIDNIGHT_MASKS_RESOLUTIONS } from '../the_midnight_masks/cards';
import { returnToTheMidnightMasksCards } from './cards';
import { returnToTheMidnightMasks, returnToTheMidnightMasksResolutions } from './scenario';

const ctx: ScenarioContext = {
  cards: cardDbWith(returnToTheMidnightMasksCards, standardInvestigatorCards),
  scenario: returnToTheMidnightMasks,
};
const cultistDeck = { kind: 'scenarioDeck', deck: 'cultist' } as const;

/** Two investigators at a table shuffled with `seed`. */
function twoPlayerTable(seed: number): PlayTable {
  return PlayTable.setUp(ctx, { investigators: investigatorSeats(2), seed });
}

describe('Return to the Midnight Masks setup', () => {
  it.each([
    { seed: 1, agenda: 'Predator or Prey? (50026a)', setAside: ['Narôgath'] },
    { seed: 3, agenda: 'Predator or Prey? (01121a)', setAside: ['The Masked Hunter'] },
  ])(
    'starts with the agenda 1 version of seed $seed and sets aside $setAside behind it',
    ({ seed, agenda, setAside }) => {
      const table = twoPlayerTable(seed);
      const [first] = codesIn(table.state, { kind: 'agendaDeck' });

      expect(`Predator or Prey? (${first})`).toBe(agenda);
      expect(table.board.namesIn({ kind: 'setAside' })).toEqual(setAside);
    },
  );

  it('keeps 5 of the 8 Cultists in the Cultist deck with seed 1, the other 3 out of the game', () => {
    const table = twoPlayerTable(1);

    expect(table.board.namesIn(cultistDeck)).toEqual([
      'Victoria Devereux',
      '"Wolf-Man" Drew',
      'Jeremiah Pierce',
      'Alma Hill',
      'Peter Warren',
    ]);
    expect(table.board.namesIn({ kind: 'outOfGame' })).toEqual([
      'Billy Cooper',
      'Herman Collins',
      'Ruth Turner',
    ]);
  });

  it.each([
    {
      seed: 1,
      returnTo: ['Easttown', 'Miskatonic University', 'Rivertown'],
      versions: ['50027#1', '01134#1', '50029#1', '50030#1'],
    },
    {
      seed: 3,
      returnTo: ['Northside', 'Rivertown'],
      versions: ['01132#1', '50028#1', '01129#1', '50030#1'],
    },
  ])(
    'puts the Return to $returnTo and the Core Set others into play with seed $seed',
    ({ seed, versions }) => {
      const table = twoPlayerTable(seed);
      const versionOf = (name: string) => table.board.location(byName(name)).id;

      expect(
        ['Easttown', 'Northside', 'Miskatonic University', 'Rivertown'].map(versionOf),
      ).toEqual(versions);
    },
  );

  it('spawns a Disciple of the Devourer for the second investigator, no Acolyte', () => {
    const table = twoPlayerTable(1);

    expect(
      table.board
        .enemiesAt(table.board.location(byName('Southside')).id)
        .map((enemy) => enemy.name),
    ).toEqual(['Disciple of the Devourer']);
  });

  it("builds the encounter deck with the Devourer's Cult and Masked Horrors, without the Dark Cult", () => {
    const deck = new Set<string>(twoPlayerTable(1).board.namesIn(encounterDeck));

    expect([...deck].filter((name) => ['Acolyte', 'Wizard of the Order'].includes(name))).toEqual(
      [],
    );
    expect(
      ['Disciple of the Devourer', 'Corpse-Taker', 'Mask of Umôrdhoth', 'Masked Horrors'].every(
        (name) => deck.has(name),
      ),
    ).toBe(true);
    expect(deck.has('Narôgath') || deck.has('The Masked Hunter')).toBe(false);
  });
});

describe('Return to the Midnight Masks resolutions', () => {
  it('records Narôgath with the Cultists who got away when R1 ends at its agenda 1', () => {
    const table = twoPlayerTable(1);
    table.play({ type: 'EndScenario', resolution: MIDNIGHT_MASKS_RESOLUTIONS.conspiracyUncovered });

    expect(
      campaign.proposeResolution(ctx, table.state, returnToTheMidnightMasksResolutions),
    ).toContainEqual({
      kind: 'command',
      command: {
        type: 'RecordStory',
        key: ZEALOT_STORY.cultistsWhoGotAway,
        value: {
          kind: 'list',
          entries: [
            '"Wolf-Man" Drew',
            'Peter Warren',
            'Victoria Devereux',
            'Jeremiah Pierce',
            'Alma Hill',
            'Narôgath',
          ],
        },
      },
    });
  });
});
