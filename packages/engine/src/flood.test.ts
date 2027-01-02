import { describe, expect, it } from 'vitest';
import { rejectionOf } from '../test/utils';
import {
  advanceAct,
  blankAct,
  blankAgenda,
  blankEnemy,
  blankLocation,
  blankTreachery,
  cannotBeFloodedForTheRestOfTheGame,
  cardCode,
  changeFloodLevel,
  eachInPlay,
  encounterDeck,
  fixed,
  forEachCard,
  instanceId,
  investigatorId,
  nearestLocationWhere,
  onChosen,
  mapId,
  placeDoomOn,
  placeDoomOnSelf,
  newGame,
  NEVER_FLOODED,
  onlyCopy,
  PlayTable,
  atLocation,
  thatCard,
  thereAre,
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

describe('which locations cannot have their flood levels increased (floodable: false)', () => {
  it.each<{ level: FloodLevel; doom: number | undefined }>([
    { level: 'unflooded', doom: undefined },
    { level: 'partial', doom: undefined },
    { level: 'full', doom: 1 },
  ])(
    'places $doom doom on a $level Harbour, one doom only when its flood cannot rise',
    ({ level, doom }) => {
      const lowTide = blankAgenda('low_tide', fixed(1), {
        abilities: [
          whenAdvanced(
            forEachCard(
              eachInPlay({ typeCode: 'location', floodable: false }),
              placeDoomOn(thatCard(), 1),
            ),
          ),
        ],
      });
      const table = PlayTable.start(
        newGame()
          .withLocation(harbour, blankLocation('harbour'), { revealed: true })
          .withInvestigator(alice, { locationId: harbour })
          .withAgenda(instanceId('low_tide'), lowTide)
          .withAgenda(instanceId('ebb_tide'), blankAgenda('ebb_tide', fixed(9))),
      );
      if (level !== 'unflooded')
        table.play({ type: 'ChangeFloodLevel', locationId: harbour, change: level });

      table.play({ type: 'Advance', deck: 'agenda' });

      expect(table.board.location(harbour).doom).toBe(doom);
    },
  );
});

describe('the nearest location whose flood can rise (nearestLocationWhere)', () => {
  const pier = instanceId('pier');
  const lighthouse = instanceId('lighthouse');

  it.each<{
    harbourLevel: FloodLevel;
    raised: string;
    harbourAfter: FloodLevel;
    pierAfter: FloodLevel | undefined;
  }>([
    { harbourLevel: 'unflooded', raised: 'Harbour', harbourAfter: 'partial', pierAfter: undefined },
    { harbourLevel: 'full', raised: 'Pier', harbourAfter: 'full', pierAfter: 'partial' },
  ])(
    'raises the $raised with alice at a $harbourLevel Harbour, next to the Pier, the Lighthouse beyond',
    ({ harbourLevel, harbourAfter, pierAfter }) => {
      const springTide = blankTreachery('spring_tide', {
        abilities: [
          whenRevealed(
            onChosen(
              nearestLocationWhere({ floodable: true }),
              changeFloodLevel('increase', thatCard()),
            ),
          ),
        ],
      });
      const table = PlayTable.start(
        newGame()
          .withLocation(harbour, blankLocation('harbour'), { revealed: true })
          .withLocation(pier, blankLocation('pier'), { revealed: true })
          .withLocation(lighthouse, blankLocation('lighthouse'), { revealed: true })
          .withConnection(harbour, pier)
          .withConnection(pier, lighthouse)
          .withInvestigator(alice, { locationId: harbour })
          .withCard(instanceId('spring_tide'), springTide, encounterDeck)
          .withTurnOf(alice),
      );
      if (harbourLevel !== 'unflooded')
        table.play({ type: 'ChangeFloodLevel', locationId: harbour, change: harbourLevel });

      table.drawEncounterCard(alice);
      table.resolveRevelation(instanceId('spring_tide'));

      expect([harbour, pier, lighthouse].map((id) => table.board.location(id).flood)).toEqual([
        harbourAfter,
        pierAfter,
        undefined,
      ]);
    },
  );
});

describe('equally near locations whose flood can rise', () => {
  it('has the lead investigator pick between the Pier and the Quay, both next to alice at the fully flooded Harbour', () => {
    const pier = instanceId('pier');
    const quay = instanceId('quay');
    const springTide = blankTreachery('spring_tide', {
      abilities: [
        whenRevealed(
          onChosen(
            nearestLocationWhere({ floodable: true }),
            changeFloodLevel('increase', thatCard()),
          ),
        ),
      ],
    });
    const table = PlayTable.start(
      newGame()
        .withLocation(harbour, blankLocation('harbour'), { revealed: true })
        .withLocation(pier, blankLocation('pier'), { revealed: true })
        .withLocation(quay, blankLocation('quay'), { revealed: true })
        .withConnection(harbour, pier)
        .withConnection(harbour, quay)
        .withInvestigator(alice, { locationId: harbour })
        .withCard(instanceId('spring_tide'), springTide, encounterDeck)
        .withTurnOf(alice),
    );
    table.play({ type: 'ChangeFloodLevel', locationId: harbour, change: 'full' });

    table.drawEncounterCard(alice);
    table.resolveRevelation(instanceId('spring_tide'));

    expect(table.state.pending).toMatchObject([
      { decider: { kind: 'lead' }, options: [{ label: 'pier' }, { label: 'quay' }] },
    ]);
    table.answerOnly('quay');

    expect([pier, quay].map((id) => table.board.location(id).flood)).toEqual([
      undefined,
      'partial',
    ]);
  });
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

describe('a flood level raised or lowered (the floodChanged window)', () => {
  const chamber = instanceId('chamber');
  /**
   * Alice in the Chamber: "Forced – After any location's flood value is increased: Place 1 doom
   * on this location." Act 1: "If each location in play is unflooded, advance." The Harbour is
   * partially flooded, the Chamber unflooded.
   */
  const withTheHarbourFlooded = () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(
          chamber,
          blankLocation('chamber', {
            abilities: [
              { window: { on: 'floodChanged', change: 'raised' }, effects: [placeDoomOnSelf(1)] },
            ],
          }),
          { revealed: true },
        )
        .withLocation(harbour, blankLocation('harbour'), { revealed: true })
        .withInvestigator(alice, { locationId: chamber })
        .withAct(
          instanceId('drain_the_city'),
          blankAct('drain_the_city', {
            abilities: [
              {
                window: { on: 'floodChanged', change: 'lowered', of: 'currentActOrAgenda' },
                condition: thereAre(eachInPlay({ typeCode: 'location', flooded: 'any' }), {
                  max: 0,
                }),
                effects: [advanceAct()],
              },
            ],
          }),
        )
        .withAct(instanceId('the_deep'), blankAct('the_deep')),
    );
    table.play({ type: 'ChangeFloodLevel', locationId: harbour, change: 'partial' });
    return table;
  };

  it.each<{ change: FloodChange; doom: number }>([
    { change: 'increase', doom: 2 },
    { change: 'decrease', doom: 1 },
  ])(
    'places $doom doom in all on the Chamber, one for the Harbour flooding first, after a $change of the Harbour',
    ({ change, doom }) => {
      const table = withTheHarbourFlooded();

      table.play({ type: 'ChangeFloodLevel', locationId: harbour, change });

      expect(table.board.location(chamber).doom).toBe(doom);
    },
  );

  it('places no more doom on the Chamber after an increase of the fully flooded Harbour', () => {
    const table = withTheHarbourFlooded();
    table.play({ type: 'ChangeFloodLevel', locationId: harbour, change: 'full' });

    table.play({ type: 'ChangeFloodLevel', locationId: harbour, change: 'increase' });

    expect(table.board.location(chamber).doom).toBe(2);
  });

  it.each<{ change: FloodChange; act: string }>([
    { change: 'decrease', act: 'the_deep' },
    { change: 'increase', act: 'drain_the_city' },
  ])('leaves act $act current after a $change of the Harbour', ({ change, act }) => {
    const table = withTheHarbourFlooded();

    table.play({ type: 'ChangeFloodLevel', locationId: harbour, change });

    expect(table.board.act?.name).toBe(act);
  });
});
