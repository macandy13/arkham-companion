import { describe, expect, it } from 'vitest';
import {
  blankLocation,
  instanceId,
  investigatorId,
  mapId,
  newGame,
  PlayTable,
} from '@arkham/engine';
import { controlsPlace } from './controlsPlace';

const study = instanceId('study');

/** A table with the study at the map's top, a cellar in `cellarRow`, and `team` investigators. */
function tableWith({ cellarRow, team }: { cellarRow: number; team: readonly string[] }) {
  const game = newGame()
    .withMap(mapId('main'), { name: 'House' })
    .withLocation(study, blankLocation('study'), { at: { column: 0, row: 0 } })
    .withLocation(instanceId('cellar'), blankLocation('cellar'), {
      at: { column: 0, row: cellarRow },
    });
  return PlayTable.start(
    team.reduce((soFar, name) => soFar.withInvestigator(investigatorId(name)), game),
  ).board;
}

// A card is three cells high, so a cellar in row 6 makes a map of three rows of locations, one in
// row 9 a map of four.
describe('controlsPlace', () => {
  const alone = ['alder'];
  const pair = ['alder', 'brook'];
  const three = ['alder', 'brook', 'cleo'];

  it.each([
    { map: 'three rows', cellarRow: 6, team: alone, room: 'wide', place: 'foot' },
    { map: 'four rows', cellarRow: 9, team: alone, room: 'wide', place: 'side' },
    { map: 'three rows', cellarRow: 6, team: pair, room: 'wide', place: 'foot' },
    { map: 'three rows', cellarRow: 6, team: three, room: 'wide', place: 'foot' },
    { map: 'three rows', cellarRow: 6, team: alone, room: 'low', place: 'side' },
    { map: 'four rows', cellarRow: 9, team: three, room: 'upright', place: 'foot' },
  ] as const)(
    'puts the controls of $team at the $place beside a map of $map on a $room screen',
    ({ cellarRow, team, room, place }) => {
      expect(controlsPlace(tableWith({ cellarRow, team }), room, 'fit')).toBe(place);
    },
  );

  it.each([
    { map: 'three rows', cellarRow: 6, room: 'wide', chosen: 'side', place: 'side' },
    { map: 'four rows', cellarRow: 9, room: 'wide', chosen: 'foot', place: 'foot' },
    { map: 'three rows', cellarRow: 6, room: 'upright', chosen: 'side', place: 'foot' },
    { map: 'four rows', cellarRow: 9, room: 'low', chosen: 'foot', place: 'side' },
  ] as const)(
    'puts the controls at the $place beside a map of $map on a $room screen when the players chose the $chosen',
    ({ cellarRow, room, chosen, place }) => {
      expect(controlsPlace(tableWith({ cellarRow, team: alone }), room, chosen)).toBe(place);
    },
  );
});
