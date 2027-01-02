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
import { LIGHT_IN_THE_FOG_CODES, lightInTheFogCardDefs } from '../a_light_in_the_fog/cards';
import { INTO_THE_MAELSTROM_CODES, intoTheMaelstromCardDefs } from '../into_the_maelstrom/cards';
import { INNSMOUTH_CODES, INNSMOUTH_DECISIONS, innsmouthEncounterCardDefs } from './encounter_sets';

const innsmouthCards = cardDbFrom(innsmouthEncounterCardDefs);
const itmCards = cardDbFrom(intoTheMaelstromCardDefs);
const fogCards = cardDbFrom(lightInTheFogCardDefs);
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
function startedWithFloods(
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

  it('fills the partially flooded pier, the last location that could rise, and gains no surge for it', () => {
    const table = startedWithFloods(risingTides(), {
      dock: 'full',
      pier: 'partial',
      lighthouse: 'full',
    });

    table.drawEncounterCard(alice);
    table.resolveRevelation(drawn);

    expect(table.board.location(pier).flood).toBe('full');
    expect(encounterDraws(table)).toBe(1);
  });

  it('gains surge with every location fully flooded, alice drawing the next card', () => {
    const table = startedWithFloods(risingTides(), {
      dock: 'full',
      pier: 'full',
      lighthouse: 'full',
    });

    table.drawEncounterCard(alice);
    table.resolveRevelation(drawn);

    expect(encounterDraws(table)).toBe(2);
  });
});

describe('Tidal Alignment', () => {
  const tidalAlignment = () => drawing(innsmouthCards, INNSMOUTH_CODES.tidalAlignment);

  it('raises the pier alice picks, where bob is, and deals bob 1 damage', () => {
    const table = startedWithFloods(tidalAlignment(), {});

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
    const table = startedWithFloods(tidalAlignment(), {});

    table.drawEncounterCard(alice);
    table.resolveRevelation(drawn);

    expect(table.board.decisions).toMatchObject([{ for: alice, options: ['Dock', 'Pier'] }]);
  });

  it('gains surge as alice picks the fully flooded pier, bob still taking 1 damage', () => {
    const table = startedWithFloods(tidalAlignment(), { pier: 'full' });

    table.drawEncounterCard(alice);
    table.resolveRevelation(drawn);
    table.answerOnly('Pier');
    table.takeWounds(bob, { damage: 1 });

    expect(table.board.investigator(bob).damage).toBe(1);
    expect(encounterDraws(table)).toBe(2);
  });
});

/**
 * Into the Maelstrom's own treachery, tested here beside the shared sets' flood treacheries as it
 * shares their table of flooded locations (so is A Light in the Fog's Totality).
 */
describe('Thalassophobia', () => {
  const thalassophobia = () => drawing(itmCards, INTO_THE_MAELSTROM_CODES.thalassophobia);

  it('gives alice at the partially flooded dock 1 horror and bob at the fully flooded pier 1 direct horror', () => {
    const table = startedWithFloods(thalassophobia(), { dock: 'partial', pier: 'full' });

    table.drawEncounterCard(alice);
    table.resolveRevelation(drawn);
    table.takeWounds(alice, { horror: 1 });

    expect([alice, bob].map((id) => table.board.investigator(id).horror)).toEqual([1, 1]);
    expect(encounterDraws(table)).toBe(1);
  });

  it('gains surge with nobody at a flooded location, though the lighthouse is flooded', () => {
    const table = startedWithFloods(thalassophobia(), { lighthouse: 'full' });

    table.drawEncounterCard(alice);
    table.resolveRevelation(drawn);

    expect([alice, bob].map((id) => table.board.investigator(id).horror)).toEqual([0, 0]);
    expect(encounterDraws(table)).toBe(2);
  });
});

describe('Riptide', () => {
  const riptide = () => drawing(innsmouthCards, INNSMOUTH_CODES.riptide);

  it('gains surge with alice at the unflooded dock, testing nothing', () => {
    const table = startedWithFloods(riptide(), {});

    table.drawEncounterCard(alice);
    table.resolveRevelation(drawn);

    expect(encounterDraws(table)).toBe(2);
    expect(table.state.pending.filter(({ kind }) => kind === 'skillTestResult')).toEqual([]);
  });

  it.each<{ dock: FloodLevel; difficulty: number }>([
    { dock: 'partial', difficulty: 3 },
    { dock: 'full', difficulty: 4 },
  ])('tests alice’s agility at $difficulty at the $dock dock', ({ dock, difficulty }) => {
    const table = startedWithFloods(riptide(), { dock });

    table.drawEncounterCard(alice);
    table.resolveRevelation(drawn);

    expect(table.state.pending).toMatchObject([{ skillTest: { skill: 'agility', difficulty } }]);
  });

  it.each([
    { answer: 'asset', resources: 5 },
    { answer: 'resources', resources: 3 },
  ])(
    'leaves alice $resources resources as she fails by 2 at the partially flooded dock and answers $answer',
    ({ answer, resources }) => {
      const table = startedWithFloods(riptide(), { dock: 'partial' });

      table.drawEncounterCard(alice);
      table.resolveRevelation(drawn);
      table.resolveTest({ failedBy: 2 });
      table.answerDecision(
        INNSMOUTH_DECISIONS.riptide,
        `scenario.theInnsmouthConspiracy.riptide.${answer}`,
      );

      expect(table.board.investigator(alice).resources).toBe(resources);
    },
  );
});

describe('Undertow', () => {
  const undertow = () => drawing(innsmouthCards, INNSMOUTH_CODES.undertow);

  it('gains surge with alice at the unflooded dock, staying out of her threat area', () => {
    const table = startedWithFloods(undertow(), {});

    table.drawEncounterCard(alice);
    table.resolveRevelation(drawn);

    expect(encounterDraws(table)).toBe(2);
    expect(table.state.cards[drawn]?.zone).not.toEqual({
      kind: 'threatArea',
      investigatorId: alice,
    });
  });

  it('deals alice 2 damage and 2 horror as she moves from the flooded dock, then is discarded', () => {
    const table = startedWithFloods(undertow(), { dock: 'partial' });
    table.drawEncounterCard(alice);
    table.resolveRevelation(drawn);

    table.moveTo(alice, pier);
    table.takeWounds(alice, { damage: 2, horror: 2 });

    expect([
      table.board.investigator(alice).damage,
      table.board.investigator(alice).horror,
    ]).toEqual([2, 2]);
    expect(table.state.cards[drawn]?.zone).toEqual({ kind: 'encounterDiscard' });
  });

  it.each([
    { result: 'pass' as const, zone: { kind: 'encounterDiscard' } },
    { result: 'fail' as const, zone: { kind: 'threatArea', investigatorId: alice } },
  ])(
    'leaves the Undertow in $zone.kind as alice discards a card to test agility and the test is a $result',
    ({ result, zone }) => {
      const table = startedWithFloods(undertow(), { dock: 'partial' });
      table.drawEncounterCard(alice);
      table.resolveRevelation(drawn);

      table.useCardAction(alice, drawn);
      table.answerOnly('skill.agility');
      table.resolveTest(result);

      expect(table.state.cards[drawn]?.zone).toEqual(zone);
    },
  );
});

describe('Totality', () => {
  const totality = () => drawing(fogCards, LIGHT_IN_THE_FOG_CODES.totality);

  it.each([
    { result: 'pass' as const, inThreatArea: false },
    { result: 'fail' as const, inThreatArea: true },
  ])(
    'is in alice’s threat area: $inThreatArea, after her willpower test is a $result',
    ({ result, inThreatArea }) => {
      const table = startedWithFloods(totality(), {});

      table.drawEncounterCard(alice);
      table.resolveRevelation(drawn);
      table.resolveTest(result);

      expect(table.state.cards[drawn]?.zone.kind === 'threatArea').toBe(inThreatArea);
    },
  );

  it.each<{ pierFlood: FloodLevel }>([{ pierFlood: 'partial' }, { pierFlood: 'full' }])(
    'gives alice 1 horror as she enters the $pierFlood pier',
    ({ pierFlood }) => {
      const table = startedWithFloods(totality(), { pier: pierFlood });
      table.drawEncounterCard(alice);
      table.resolveRevelation(drawn);
      table.resolveTest('fail');

      table.moveTo(alice, pier);
      table.takeWounds(alice, { horror: 1 });

      expect(table.board.investigator(alice).horror).toBe(1);
    },
  );

  it('gives alice no horror as she enters the unflooded pier', () => {
    const table = startedWithFloods(totality(), {});
    table.drawEncounterCard(alice);
    table.resolveRevelation(drawn);
    table.resolveTest('fail');

    table.moveTo(alice, pier);

    expect(table.state.pending).toEqual([]);
    expect(table.board.investigator(alice).horror).toBe(0);
  });

  it('is discarded as alice ends her turn', () => {
    const table = startedWithFloods(totality(), {});
    table.drawEncounterCard(alice);
    table.resolveRevelation(drawn);
    table.resolveTest('fail');

    table.endTurn(alice);

    expect(table.state.cards[drawn]?.zone).toEqual({ kind: 'encounterDiscard' });
  });
});
