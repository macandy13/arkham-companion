import { describe, expect, it } from 'vitest';
import {
  blankLocation,
  gainResources,
  instanceId,
  investigatorId,
  mapId,
  newGame,
  PlayTable,
  revealLocation,
  type Command,
} from '@arkham/engine';
import { newLocations } from './newLocations';

const study = instanceId('study');
const hallway = instanceId('hallway');
const attic = instanceId('attic');
const alder = investigatorId('alder');

/** What `step` does to `table`: the board before it, the entries it logged and the board after it. */
const stepOn = (table: PlayTable, step: () => void) => {
  const before = table.board;
  const logged = table.entries.length;
  step();
  return { before, entries: table.entries.slice(logged), after: table.board };
};

describe('newLocations', () => {
  /**
   * Alder's turn in the revealed Study, connected to the unrevealed Hallway on the main map; the
   * Attic lies set aside.
   */
  const aldersTurn = () =>
    PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'), { revealed: true })
        .withLocation(hallway, blankLocation('hallway'))
        .withConnection(study, hallway)
        .withCard(attic, blankLocation('attic'), { kind: 'setAside' })
        .withInvestigator(alder, { locationId: study })
        .withTurnOf(alder),
    );

  it('tells the Hallway that moving into it revealed', () => {
    const table = aldersTurn();

    const { before, entries, after } = stepOn(table, () => table.moveTo(alder, hallway));

    expect(newLocations(before, after, entries)).toEqual([{ id: hallway, came: 'revealed' }]);
  });

  it.each<{ step: string; command: Command }>([
    { step: 'the Hallway the players revealed by hand', command: revealLocation(hallway) },
    {
      step: 'the Attic the players put into play by hand',
      command: { type: 'PutLocationIntoPlay', locationId: attic, mapId: mapId('main') },
    },
    { step: 'a step that leaves the locations as they were', command: gainResources(1, alder) },
  ])('tells nothing for $step', ({ command }) => {
    const table = aldersTurn();

    const { before, entries, after } = stepOn(table, () => table.play(command));

    expect(newLocations(before, after, entries)).toEqual([]);
  });

  it('tells no location laid out in the setup', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(study, blankLocation('study'), { revealed: true })
        .withLocation(hallway, blankLocation('hallway'))
        .withConnection(study, hallway)
        .withInvestigator(alder, { locationId: study }),
    );

    const { before, entries, after } = stepOn(table, () => table.moveTo(alder, hallway));

    expect(after.phase).toBe('setup');
    expect(newLocations(before, after, entries)).toEqual([]);
  });
});
