import { describe, expect, it } from 'vitest';
import { rejectionOf } from '../test/utils';
import {
  blankAgenda,
  blankEnemy,
  blankLocation,
  changeFloodLevel,
  eachInPlay,
  fixed,
  forEachCard,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
  atLocation,
  thatCard,
  whenAdvanced,
  whenRevealed,
  type FloodChange,
  type FloodLevel,
} from './index';

const harbour = instanceId('harbour');
const slums = instanceId('slums');
const alice = investigatorId('alice');

/** Alice at the revealed Harbour and the revealed Slums beside it, both unflooded. */
const innsmouth = () =>
  PlayTable.start(
    newGame()
      .withLocation(harbour, blankLocation('harbour'), { revealed: true })
      .withLocation(slums, blankLocation('slums'), { revealed: true })
      .withInvestigator(alice, { locationId: harbour }),
  );

/** The Harbour brought to `level` by hand, one step at a time. */
const harbourAt = (level: FloodLevel) => {
  const table = innsmouth();
  if (level !== 'unflooded')
    table.play({ type: 'ChangeFloodLevel', locationId: harbour, change: level });
  return table;
};

describe('changing a location’s flood level', () => {
  it.each<{ from: FloodLevel; change: FloodChange; to: FloodLevel | undefined }>([
    { from: 'unflooded', change: 'increase', to: 'partial' },
    { from: 'partial', change: 'increase', to: 'full' },
    { from: 'full', change: 'increase', to: 'full' },
    { from: 'full', change: 'decrease', to: 'partial' },
    { from: 'partial', change: 'decrease', to: undefined },
    { from: 'unflooded', change: 'decrease', to: undefined },
    { from: 'unflooded', change: 'full', to: 'full' },
    { from: 'full', change: 'unflooded', to: undefined },
  ])('leaves the Harbour $to after a $change from $from', ({ from, change, to }) => {
    const table = harbourAt(from);

    table.play({ type: 'ChangeFloodLevel', locationId: harbour, change });

    expect(table.board.location(harbour).flood).toBe(to);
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

describe('a flooded location leaving play', () => {
  it('takes its flood token off the Slums as it is set aside, so it comes back unflooded', () => {
    const table = innsmouth();
    table.play({ type: 'ChangeFloodLevel', locationId: slums, change: 'full' });

    table.play({ type: 'MoveCard', cardId: slums, to: { kind: 'setAside' } });

    expect(table.state.cards[slums]?.flood).toBeUndefined();
  });
});
