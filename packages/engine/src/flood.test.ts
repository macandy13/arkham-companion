import { describe, expect, it } from 'vitest';
import { rejectionOf } from '../test/utils';
import {
  blankAgenda,
  blankEnemy,
  blankLocation,
  cannotBeFloodedForTheRestOfTheGame,
  cardCode,
  changeFloodLevel,
  eachInPlay,
  fixed,
  forEachCard,
  instanceId,
  investigatorId,
  mapId,
  placeDoomOn,
  newGame,
  NEVER_FLOODED,
  onlyCopy,
  PlayTable,
  atLocation,
  thatCard,
  whenAdvanced,
  whenRevealed,
  type FloodChange,
  type GameBuilder,
  type FloodedFilter,
  type FloodLevel,
} from './index';

const harbour = instanceId('harbour');
const slums = instanceId('slums');
const alice = investigatorId('alice');

/** Alice at the revealed Harbour, which is set to `level` by hand, directly. */
const harbourAt = (level: FloodLevel) => {
  const table = PlayTable.start(
    newGame()
      .withLocation(harbour, blankLocation('harbour'), { revealed: true })
      .withInvestigator(alice, { locationId: harbour }),
  );
  if (level !== 'unflooded')
    table.play({ type: 'ChangeFloodLevel', locationId: harbour, change: level });
  return table;
};

describe('changing a location’s flood level', () => {
  it.each<{ from: FloodLevel; change: FloodChange; to: FloodLevel }>([
    { from: 'unflooded', change: 'increase', to: 'partial' },
    { from: 'partial', change: 'increase', to: 'full' },
    { from: 'full', change: 'increase', to: 'full' },
    { from: 'full', change: 'decrease', to: 'partial' },
    { from: 'partial', change: 'decrease', to: 'unflooded' },
    { from: 'unflooded', change: 'decrease', to: 'unflooded' },
    { from: 'unflooded', change: 'full', to: 'full' },
    { from: 'full', change: 'unflooded', to: 'unflooded' },
  ])('leaves the Harbour $to after a $change from $from', ({ from, change, to }) => {
    const table = harbourAt(from);

    table.play({ type: 'ChangeFloodLevel', locationId: harbour, change });

    expect(table.board.location(harbour).flood ?? 'unflooded').toBe(to);
  });

  it('refuses to flood an enemy, which is no location', () => {
    const ghoul = instanceId('ghoul');
    const table = PlayTable.start(
      newGame()
        .withLocation(harbour, blankLocation('harbour'), { revealed: true })
        .withInvestigator(alice, { locationId: harbour })
        .withCard(ghoul, blankEnemy('ghoul'), atLocation(harbour)),
    );

    const rejection = rejectionOf(() =>
      table.play({ type: 'ChangeFloodLevel', locationId: ghoul, change: 'increase' }),
    );

    expect(rejection).toEqual({ code: 'notALocation', cardId: ghoul });
  });
});

describe('a card effect that floods', () => {
  it('partially floods the Slums as Alice reveals it ("After it is revealed: Increase its flood level")', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(harbour, blankLocation('harbour'), { revealed: true })
        .withLocation(
          slums,
          blankLocation('slums', { abilities: [whenRevealed(changeFloodLevel('increase'))] }),
          { revealed: false },
        )
        .withInvestigator(alice, { locationId: harbour }),
    );

    table.play({ type: 'RevealLocation', locationId: slums });

    expect(table.board.location(slums).flood).toBe('partial');
  });

  it('raises only the flooded Harbour as the agenda advances ("Increase the flood level of each flooded location")', () => {
    const risingTide = blankAgenda('rising_tide', fixed(1), {
      abilities: [
        whenAdvanced(
          forEachCard(
            eachInPlay({ typeCode: 'location', flooded: 'any' }),
            changeFloodLevel('increase', thatCard()),
          ),
        ),
      ],
    });
    const table = PlayTable.start(
      newGame()
        .withLocation(harbour, blankLocation('harbour'), { revealed: true })
        .withLocation(slums, blankLocation('slums'), { revealed: true })
        .withInvestigator(alice, { locationId: harbour })
        .withAgenda(instanceId('rising_tide'), risingTide)
        .withAgenda(instanceId('high_tide'), blankAgenda('high_tide', fixed(9))),
    );
    table.play({ type: 'ChangeFloodLevel', locationId: harbour, change: 'partial' });

    table.play({ type: 'Advance', deck: 'agenda' });

    expect([table.board.location(harbour).flood, table.board.location(slums).flood]).toEqual([
      'full',
      undefined,
    ]);
  });
});

describe('a location that cannot be fully flooded', () => {
  /** "Underground River cannot be fully flooded." */
  const river = instanceId('river');
  const undergroundRiver = blankLocation('river', { floodsAtMost: 'partial' });

  it.each<{ from: FloodLevel; change: FloodChange; to: FloodLevel }>([
    { from: 'unflooded', change: 'full', to: 'partial' },
    { from: 'partial', change: 'increase', to: 'partial' },
    { from: 'unflooded', change: 'increase', to: 'partial' },
    { from: 'partial', change: 'decrease', to: 'unflooded' },
  ])('leaves the river $to after a $change from $from', ({ from, change, to }) => {
    const table = PlayTable.start(
      newGame()
        .withLocation(river, undergroundRiver, { revealed: true })
        .withInvestigator(alice, { locationId: river }),
    );
    if (from !== 'unflooded')
      table.play({ type: 'ChangeFloodLevel', locationId: river, change: from });

    table.play({ type: 'ChangeFloodLevel', locationId: river, change });

    expect(table.board.location(river).flood ?? 'unflooded').toBe(to);
  });
});

describe('a location that cannot be flooded', () => {
  /** "Lantern Room cannot be flooded." */
  const lanternRoom = instanceId('lantern_room');
  const lanternRoomCard = blankLocation('lantern_room', { floodsAtMost: 'unflooded' });

  it.each<{ change: FloodChange; name: string }>([
    { change: 'increase', name: 'an increase' },
    { change: 'partial', name: 'becoming partially flooded' },
    { change: 'full', name: 'becoming fully flooded' },
  ])('leaves the Lantern Room unflooded after $name', ({ change }) => {
    const table = PlayTable.start(
      newGame()
        .withLocation(lanternRoom, lanternRoomCard, { revealed: true })
        .withInvestigator(alice, { locationId: lanternRoom }),
    );

    table.play({ type: 'ChangeFloodLevel', locationId: lanternRoom, change });

    expect(table.board.location(lanternRoom).flood ?? 'unflooded').toBe('unflooded');
  });
});

describe('the scenarios that flood', () => {
  it.each<{ scenario: string; game: GameBuilder; floods: boolean }>([
    {
      scenario: 'an Innsmouth scenario',
      game: newGame().withLocation(harbour, blankLocation('harbour')).withFloods(),
      floods: true,
    },
    {
      scenario: 'a scenario without flood tokens',
      game: newGame().withLocation(harbour, blankLocation('harbour')),
      floods: false,
    },
  ])('offers flood levels by hand in $scenario: $floods', ({ game, floods }) => {
    const table = PlayTable.start(game.withInvestigator(alice, { locationId: harbour }));

    expect(table.board.floods).toBe(floods);
  });
});

describe('which locations count as flooded', () => {
  it.each<{
    level: FloodLevel;
    flooded: FloodedFilter;
    doom: number | undefined;
    found: 'yes' | 'no';
  }>([
    { level: 'partial', flooded: 'any', doom: 1, found: 'yes' },
    { level: 'full', flooded: 'any', doom: 1, found: 'yes' },
    { level: 'unflooded', flooded: 'any', doom: undefined, found: 'no' },
    { level: 'full', flooded: 'full', doom: 1, found: 'yes' },
    { level: 'partial', flooded: 'full', doom: undefined, found: 'no' },
    { level: 'partial', flooded: 'partial', doom: 1, found: 'yes' },
    { level: 'unflooded', flooded: 'unflooded', doom: 1, found: 'yes' },
  ])(
    'counts a $level Harbour among the locations flooded $flooded: $found',
    ({ level, flooded, doom }) => {
      const highTide = blankAgenda('high_tide', fixed(1), {
        abilities: [
          whenAdvanced(
            forEachCard(eachInPlay({ typeCode: 'location', flooded }), placeDoomOn(thatCard(), 1)),
          ),
        ],
      });
      const table = PlayTable.start(
        newGame()
          .withLocation(harbour, blankLocation('harbour'), { revealed: true })
          .withInvestigator(alice, { locationId: harbour })
          .withAgenda(instanceId('high_tide'), highTide)
          .withAgenda(instanceId('ebb_tide'), blankAgenda('ebb_tide', fixed(9))),
      );
      if (level !== 'unflooded')
        table.play({ type: 'ChangeFloodLevel', locationId: harbour, change: level });

      table.play({ type: 'Advance', deck: 'agenda' });

      expect(table.board.location(harbour).doom).toBe(doom);
    },
  );
});

describe('a location sealed against the flood for the rest of the game', () => {
  /**
   * The Temple, fully flooded, beside the Slums. Agenda 1's reverse side reads like a Sanctum's
   * action: "Unflood this location. For the remainder of the game, this location cannot be flooded."
   */
  const temple = instanceId('temple');
  const sealTheTemple = blankAgenda('seal_the_temple', fixed(1), {
    abilities: [
      whenAdvanced(
        changeFloodLevel('unflooded', onlyCopy(cardCode('temple'))),
        cannotBeFloodedForTheRestOfTheGame(onlyCopy(cardCode('temple'))),
      ),
    ],
  });
  const sealedTemple = () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(temple, blankLocation('temple'), { revealed: true })
        .withLocation(slums, blankLocation('slums'), { revealed: true })
        .withInvestigator(alice, { locationId: temple })
        .withAgenda(instanceId('seal_the_temple'), sealTheTemple)
        .withAgenda(instanceId('the_flood'), blankAgenda('the_flood', fixed(9))),
    );
    table.play({ type: 'ChangeFloodLevel', locationId: temple, change: 'full' });
    table.play({ type: 'Advance', deck: 'agenda' });
    return table;
  };

  it('unfloods the fully flooded Temple and marks it as agenda 1 advances', () => {
    const table = sealedTemple();

    expect(table.board.location(temple).flood ?? 'unflooded').toBe('unflooded');
    expect(table.state.cards[temple]?.flags[NEVER_FLOODED]).toBe(true);
  });

  it.each<{ change: FloodChange; name: string }>([
    { change: 'increase', name: 'an increase' },
    { change: 'partial', name: 'becoming partially flooded' },
    { change: 'full', name: 'becoming fully flooded' },
  ])('leaves the sealed Temple unflooded after $name', ({ change }) => {
    const table = sealedTemple();

    table.play({ type: 'ChangeFloodLevel', locationId: temple, change });

    expect(table.board.location(temple).flood ?? 'unflooded').toBe('unflooded');
  });

  it('still floods the Slums beside it', () => {
    const table = sealedTemple();

    table.play({ type: 'ChangeFloodLevel', locationId: slums, change: 'increase' });

    expect(table.board.location(slums).flood).toBe('partial');
  });
});

describe('which locations can have their flood levels increased (floodable)', () => {
  it.each<{ level: FloodLevel; highest: 'full' | 'partial'; floodable: boolean }>([
    { level: 'unflooded', highest: 'full', floodable: true },
    { level: 'partial', highest: 'full', floodable: true },
    { level: 'full', highest: 'full', floodable: false },
    { level: 'partial', highest: 'partial', floodable: false },
  ])(
    'counts a $level Harbour that floods at most $highest as floodable: $floodable',
    ({ level, highest, floodable }) => {
      const highTide = blankAgenda('high_tide', fixed(1), {
        abilities: [
          whenAdvanced(
            forEachCard(
              eachInPlay({ typeCode: 'location', floodable: true }),
              placeDoomOn(thatCard(), 1),
            ),
          ),
        ],
      });
      const harbourCard = blankLocation(
        'harbour',
        highest === 'partial' ? { floodsAtMost: 'partial' } : {},
      );
      const table = PlayTable.start(
        newGame()
          .withLocation(harbour, harbourCard, { revealed: true })
          .withInvestigator(alice, { locationId: harbour })
          .withAgenda(instanceId('high_tide'), highTide)
          .withAgenda(instanceId('ebb_tide'), blankAgenda('ebb_tide', fixed(9))),
      );
      if (level !== 'unflooded')
        table.play({ type: 'ChangeFloodLevel', locationId: harbour, change: level });

      table.play({ type: 'Advance', deck: 'agenda' });

      expect(table.board.location(harbour).doom).toBe(floodable ? 1 : undefined);
    },
  );
});

describe('a flooded location leaving play', () => {
  it('takes its flood token off the Slums as it is set aside, so it comes back unflooded', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(harbour, blankLocation('harbour'), { revealed: true })
        .withLocation(slums, blankLocation('slums'), { revealed: true })
        .withInvestigator(alice, { locationId: harbour }),
    );
    table.play({ type: 'ChangeFloodLevel', locationId: slums, change: 'full' });
    table.play({ type: 'MoveCard', cardId: slums, to: { kind: 'setAside' } });

    table.play({ type: 'PutLocationIntoPlay', locationId: slums, mapId: mapId('main') });

    expect(table.board.location(slums).flood).toBeUndefined();
  });
});
