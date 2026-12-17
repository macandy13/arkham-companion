import { describe, expect, it } from 'vitest';
import {
  byName,
  campaign,
  cardDbWith,
  encounterDeck,
  instanceId,
  PlayTable,
  victoryDisplay,
  type ScenarioContext,
} from '@arkham/engine';
import { codesIn, investigatorSeats, standardInvestigatorCards } from '@arkham/engine/test/utils';
import { ZEALOT_STORY } from '../night_of_the_zealot/story';
import { MIDNIGHT_MASKS_CODES, MIDNIGHT_MASKS_RESOLUTIONS } from '../the_midnight_masks/cards';
import {
  RETURN_TO_THE_MIDNIGHT_MASKS_CODES,
  RETURN_TO_THE_MIDNIGHT_MASKS_SETS,
  returnToTheMidnightMasksCards,
} from './cards';
import { returnToTheMidnightMasks, returnToTheMidnightMasksResolutions } from './scenario';

const ctx: ScenarioContext = {
  cards: cardDbWith(returnToTheMidnightMasksCards, standardInvestigatorCards),
  scenario: returnToTheMidnightMasks,
};
const cultistDeck = { kind: 'scenarioDeck', deck: 'cultist' } as const;
const returnTo = RETURN_TO_THE_MIDNIGHT_MASKS_CODES;
const coreSet = MIDNIGHT_MASKS_CODES;

/** Two investigators at a table shuffled with `seed`. */
function twoPlayerTable(seed: number): PlayTable {
  return PlayTable.setUp(ctx, { investigators: investigatorSeats(2), seed });
}

describe('Return to the Midnight Masks setup', () => {
  it.each([
    { seed: 1, agenda: returnTo.predatorOrPrey, setAside: ['Narôgath'] },
    { seed: 3, agenda: coreSet.predatorOrPrey, setAside: ['The Masked Hunter'] },
  ])(
    'starts with the agenda 1 version $agenda with seed $seed and sets aside $setAside behind it',
    ({ seed, agenda, setAside }) => {
      const table = twoPlayerTable(seed);
      const [first] = codesIn(table.state, { kind: 'agendaDeck' });

      expect(first).toBe(agenda);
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
    { seed: 1, returnToVersions: ['Easttown', 'Miskatonic University', 'Rivertown'] },
    { seed: 3, returnToVersions: ['Northside', 'Rivertown'] },
  ])(
    'puts the Return to $returnToVersions and the Core Set others into play with seed $seed',
    ({ seed, returnToVersions }) => {
      const table = twoPlayerTable(seed);
      const isReturnToVersion = (name: string) =>
        table.board.location(byName(name)).encounterSet ===
        RETURN_TO_THE_MIDNIGHT_MASKS_SETS.returnToTheMidnightMasks;

      expect(
        ['Easttown', 'Northside', 'Miskatonic University', 'Rivertown'].filter(isReturnToVersion),
      ).toEqual(returnToVersions);
    },
  );

  it('spawns a Disciple of the Devourer with 1 doom for the second investigator, no Acolyte', () => {
    const table = twoPlayerTable(1);

    expect(
      table.board
        .enemiesAt(table.board.location(byName('Southside')).id)
        .map((enemy) => ({ name: enemy.name, doom: enemy.doom })),
    ).toEqual([{ name: 'Disciple of the Devourer', doom: 1 }]);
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
  it('records the five Cultists seed 1 keeps, and Narôgath, as got away when R1 ends at its agenda 1', () => {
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

  it('records Alma Hill and Narôgath in the victory display as interrogated after R2', () => {
    const table = twoPlayerTable(1);
    for (const code of [returnTo.almaHill, returnTo.narogath]) {
      // The play table has no verb to defeat a set-aside enemy, so a board edit puts it there.
      table.play({
        type: 'ManualAdjust',
        adjustment: { kind: 'moveCard', cardId: instanceId(`${code}#1`), to: victoryDisplay },
      });
    }
    table.play({ type: 'EndScenario', resolution: MIDNIGHT_MASKS_RESOLUTIONS.pastMidnight });

    expect(
      campaign.proposeResolution(ctx, table.state, returnToTheMidnightMasksResolutions),
    ).toContainEqual({
      kind: 'command',
      command: {
        type: 'RecordStory',
        key: ZEALOT_STORY.cultistsWeInterrogated,
        value: { kind: 'list', entries: ['Alma Hill', 'Narôgath'] },
      },
    });
  });
});
