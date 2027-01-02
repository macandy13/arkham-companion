import { describe, expect, it } from 'vitest';
import {
  blankLocation,
  blankTreachery,
  cardDbFrom,
  encounterDeck,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
  type FloodLevel,
} from '@arkham/engine';
import { cardIn } from '@arkham/engine/test/utils';
import { INTO_THE_MAELSTROM_CODES, intoTheMaelstromCardDefs } from '../into_the_maelstrom/cards';
import { INNSMOUTH_CODES, innsmouthEncounterCardDefs } from './encounter_sets';

const innsmouthCards = cardDbFrom(innsmouthEncounterCardDefs);
const itmCards = cardDbFrom(intoTheMaelstromCardDefs);
const alice = investigatorId('alice');
const bob = investigatorId('bob');
const drawn = instanceId('drawn');
const nextCard = instanceId('next_card');
const dock = instanceId('dock');
const pier = instanceId('pier');
const lighthouse = instanceId('lighthouse');

/**
 * Alice on her turn at the dock, bob at the pier, the lighthouse beyond it, in a row dock – pier –
 * lighthouse, with `code` on top of the encounter deck and a plain treachery below it.
 */
const drawing = (card: Parameters<typeof cardIn>[0], code: Parameters<typeof cardIn>[1]) =>
  newGame()
    .withFloods()
    .withLocation(dock, blankLocation('Dock'), { revealed: true })
    .withLocation(pier, blankLocation('Pier'), { revealed: true })
    .withLocation(lighthouse, blankLocation('Lighthouse'), { revealed: true })
    .withConnection(dock, pier)
    .withConnection(pier, lighthouse)
    .withInvestigator(alice, { locationId: dock })
    .withInvestigator(bob, { locationId: pier })
    .withCard(drawn, cardIn(card, code), encounterDeck)
    .withCard(nextCard, blankTreachery('next card'), encounterDeck)
    .withTurnOf(alice);

/** The table `drawing` builds with the dock, pier and lighthouse flooded as `floods` says. */
function withFloods(
  builder: ReturnType<typeof drawing>,
  floods: { dock?: FloodLevel; pier?: FloodLevel; lighthouse?: FloodLevel },
): PlayTable {
  const table = PlayTable.start(builder);
  for (const [location, level] of [
    [dock, floods.dock],
    [pier, floods.pier],
    [lighthouse, floods.lighthouse],
  ] as const)
    if (level !== undefined && level !== 'unflooded')
      table.play({ type: 'ChangeFloodLevel', locationId: location, change: level });
  return table;
}

/** How many encounter cards were drawn: 2 when the first one surged. */
const encounterDraws = (table: PlayTable) =>
  table.events.filter(({ type }) => type === 'EncounterCardDrawn').length;

describe('Rising Tides', () => {
  const risingTides = () => drawing(innsmouthCards, INNSMOUTH_CODES.risingTides);

  it.each<{
    floods: { dock?: FloodLevel; pier?: FloodLevel };
    dockAfter: FloodLevel | undefined;
    pierAfter: FloodLevel | undefined;
  }>([
    { floods: {}, dockAfter: 'partial', pierAfter: undefined },
    { floods: { dock: 'full' }, dockAfter: 'full', pierAfter: 'partial' },
    { floods: { dock: 'full', pier: 'partial' }, dockAfter: 'full', pierAfter: 'full' },
  ])(
    'leaves the dock $dockAfter and the pier $pierAfter, raising the nearest to alice that can rise, from the dock $floods.dock and the pier $floods.pier',
    ({ floods, dockAfter, pierAfter }) => {
      const table = withFloods(risingTides(), floods);

      table.drawEncounterCard(alice);
      table.resolveRevelation(drawn);

      expect([dock, pier, lighthouse].map((id) => table.board.location(id).flood)).toEqual([
        dockAfter,
        pierAfter,
        undefined,
      ]);
      expect(encounterDraws(table)).toBe(1);
    },
  );

  it('gains surge with every location fully flooded, alice drawing the next card', () => {
    const table = withFloods(risingTides(), { dock: 'full', pier: 'full', lighthouse: 'full' });

    table.drawEncounterCard(alice);
    table.resolveRevelation(drawn);

    expect(encounterDraws(table)).toBe(2);
  });

  it('draws no more with a location left to rise', () => {
    const table = withFloods(risingTides(), { dock: 'full', pier: 'full' });

    table.drawEncounterCard(alice);
    table.resolveRevelation(drawn);

    expect(table.board.location(lighthouse).flood).toBe('partial');
    expect(encounterDraws(table)).toBe(1);
  });
});

describe('Tidal Alignment', () => {
  const tidalAlignment = () => drawing(innsmouthCards, INNSMOUTH_CODES.tidalAlignment);

  it('raises the pier alice picks, where bob is, and deals bob 1 damage', () => {
    const table = withFloods(tidalAlignment(), {});

    table.drawEncounterCard(alice);
    table.resolveRevelation(drawn);
    table.answerOnly('Pier');
    table.takeWounds(bob, { damage: 1 });

    expect(table.board.location(pier).flood).toBe('partial');
    expect(table.board.investigator(bob).damage).toBe(1);
    expect(table.board.investigator(alice).damage).toBe(0);
    expect(encounterDraws(table)).toBe(1);
  });

  it('offers only the dock and the pier, where investigators are, not the empty lighthouse', () => {
    const table = withFloods(tidalAlignment(), {});

    table.drawEncounterCard(alice);
    table.resolveRevelation(drawn);

    expect(table.board.decisions).toMatchObject([{ for: alice, options: ['Dock', 'Pier'] }]);
  });

  it('gains surge as alice picks the fully flooded pier, bob still taking 1 damage', () => {
    const table = withFloods(tidalAlignment(), { pier: 'full' });

    table.drawEncounterCard(alice);
    table.resolveRevelation(drawn);
    table.answerOnly('Pier');
    table.takeWounds(bob, { damage: 1 });

    expect(table.board.investigator(bob).damage).toBe(1);
    expect(encounterDraws(table)).toBe(2);
  });
});

describe('Thalassophobia', () => {
  const thalassophobia = () => drawing(itmCards, INTO_THE_MAELSTROM_CODES.thalassophobia);

  it('gives alice at the partially flooded dock 1 horror and bob at the fully flooded pier 1 direct horror', () => {
    const table = withFloods(thalassophobia(), { dock: 'partial', pier: 'full' });

    table.drawEncounterCard(alice);
    table.resolveRevelation(drawn);
    table.takeWounds(alice, { horror: 1 });

    expect([alice, bob].map((id) => table.board.investigator(id).horror)).toEqual([1, 1]);
    expect(encounterDraws(table)).toBe(1);
  });

  it('gains surge with nobody at a flooded location, though the lighthouse is flooded', () => {
    const table = withFloods(thalassophobia(), { lighthouse: 'full' });

    table.drawEncounterCard(alice);
    table.resolveRevelation(drawn);

    expect([alice, bob].map((id) => table.board.investigator(id).horror)).toEqual([0, 0]);
    expect(encounterDraws(table)).toBe(2);
  });
});
