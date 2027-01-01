import { describe, expect, it } from 'vitest';
import {
  atLocation,
  blankEnemy,
  blankLocation,
  instanceId,
  investigatorId,
  mapId,
  newGame,
  PlayTable,
  setAside,
} from './index';

const alice = investigatorId('alice');
const chamber = instanceId('chamber');
const entryway = instanceId('entryway');
const hall = instanceId('hall');
const pit = instanceId('pit');
const ruins = instanceId('ruins');

/** Where `table`'s one map draws each location. */
const layout = (table: PlayTable) => table.state.board.maps[mapId('main')]?.layout;

describe('laying a map’s locations out in a line by their doom (LayLocationsInLine)', () => {
  /** The entryway on top, the other four below it, alice at the pit; each with the doom given. */
  const ruinsWith = (doom: { hall: number; pit: number; ruins: number }) =>
    PlayTable.start(
      newGame()
        .withLocation(entryway, blankLocation('entryway'), { doom: 0, at: { column: 6, row: 0 } })
        .withLocation(chamber, blankLocation('chamber'), { doom: 5, at: { column: 0, row: 6 } })
        .withLocation(hall, blankLocation('hall'), { doom: doom.hall, at: { column: 3, row: 3 } })
        .withLocation(pit, blankLocation('pit'), { doom: doom.pit, at: { column: 6, row: 3 } })
        .withLocation(ruins, blankLocation('ruins'), {
          doom: doom.ruins,
          at: { column: 9, row: 3 },
        })
        .withInvestigator(alice, { locationId: pit }),
    );
  const fromChamberToEntryway = {
    type: 'LayLocationsInLine',
    left: chamber,
    right: entryway,
    fewestFirst: 'doom',
  } as const;

  it('puts the others between the two ends from the least doom to the most, whatever doom the ends hold', () => {
    const table = ruinsWith({ hall: 2, pit: 0, ruins: 1 });

    table.play(fromChamberToEntryway);

    expect(table.state.pending).toEqual([]);
    expect(layout(table)).toEqual({
      chamber: { column: 0, row: 0 },
      pit: { column: 3, row: 0 },
      ruins: { column: 6, row: 0 },
      hall: { column: 9, row: 0 },
      entryway: { column: 12, row: 0 },
    });
  });

  it('has the lead pick the order of the hall and the ruins, 1 doom each, behind the pit without doom', () => {
    const table = ruinsWith({ hall: 1, pit: 0, ruins: 1 });

    table.play(fromChamberToEntryway);
    expect(table.state.pending[0]).toMatchObject({
      decider: { kind: 'lead' },
      options: [{ target: hall }, { target: ruins }],
    });
    table.answerOnly('ruins');

    expect(layout(table)).toEqual({
      chamber: { column: 0, row: 0 },
      pit: { column: 3, row: 0 },
      ruins: { column: 6, row: 0 },
      hall: { column: 9, row: 0 },
      entryway: { column: 12, row: 0 },
    });
  });

  it('counts the doom on a location only, not the 3 on an enemy at the pit', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(entryway, blankLocation('entryway'), { at: { column: 6, row: 0 } })
        .withLocation(chamber, blankLocation('chamber'), { at: { column: 0, row: 6 } })
        .withLocation(hall, blankLocation('hall'), { doom: 1, at: { column: 3, row: 3 } })
        .withLocation(pit, blankLocation('pit'), { doom: 0, at: { column: 6, row: 3 } })
        .withCard(instanceId('cultist'), blankEnemy('cultist'), atLocation(pit), {
          tokens: { doom: 3 },
        })
        .withInvestigator(alice, { locationId: entryway }),
    );

    table.play(fromChamberToEntryway);

    expect(layout(table)).toEqual({
      chamber: { column: 0, row: 0 },
      pit: { column: 3, row: 0 },
      hall: { column: 6, row: 0 },
      entryway: { column: 9, row: 0 },
    });
  });

  it.each([
    { missing: 'left end', inPlay: entryway, outOfPlay: chamber },
    { missing: 'right end', inPlay: chamber, outOfPlay: entryway },
  ])('moves nothing while the $missing is set aside', ({ inPlay, outOfPlay }) => {
    const table = PlayTable.start(
      newGame()
        .withLocation(inPlay, blankLocation('end_in_play'), { at: { column: 6, row: 0 } })
        .withLocation(hall, blankLocation('hall'), { at: { column: 3, row: 3 } })
        .withCard(outOfPlay, blankLocation('end_out_of_play'), setAside)
        .withInvestigator(alice, { locationId: hall }),
    );

    table.play(fromChamberToEntryway);

    expect(layout(table)).toEqual({
      [inPlay]: { column: 6, row: 0 },
      hall: { column: 3, row: 3 },
    });
  });

  it('asks for one place at a time while all three are tied', () => {
    const table = ruinsWith({ hall: 0, pit: 0, ruins: 0 });

    table.play(fromChamberToEntryway);
    table.answerOnly('ruins');
    table.answerOnly('hall');

    expect(table.state.pending).toEqual([]);
    expect(layout(table)).toEqual({
      chamber: { column: 0, row: 0 },
      ruins: { column: 3, row: 0 },
      hall: { column: 6, row: 0 },
      pit: { column: 9, row: 0 },
      entryway: { column: 12, row: 0 },
    });
  });
});
