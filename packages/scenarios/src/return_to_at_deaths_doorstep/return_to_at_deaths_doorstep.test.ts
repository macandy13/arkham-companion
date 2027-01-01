import { describe, expect, it } from 'vitest';
import {
  cardDbWith,
  emptyState,
  execute,
  nextToDeck,
  PlayTable,
  scenario,
  type CardCode,
  type GameState,
  type ScenarioContext,
} from '@arkham/engine';
import {
  answer,
  codesIn,
  investigatorSeats,
  namesIn,
  onlyCopyOf,
  runFrom,
  standardInvestigatorCards,
} from '@arkham/engine/test/utils';
import { DEATHS_DOORSTEP_CODES } from '../at_deaths_doorstep/cards';
import { MEIGER_MANOR } from '../at_deaths_doorstep/scenario';
import { TWILIGHT_ESTATE_CODES } from '../disappearance_at_the_twilight_estate/cards';
import { RETURN_TO_THE_CIRCLE_UNDONE_CODES } from '../return_to_the_circle_undone/encounter_sets';
import { RETURN_TO_DEATHS_DOORSTEP_CODES, returnToDeathsDoorstepCards } from './cards';
import { returnToAtDeathsDoorstep } from './scenario';

const ctx: ScenarioContext = {
  cards: cardDbWith(returnToDeathsDoorstepCards, standardInvestigatorCards),
  scenario: returnToAtDeathsDoorstep,
};
const core = DEATHS_DOORSTEP_CODES;
const shared = RETURN_TO_THE_CIRCLE_UNDONE_CODES;
const returnTo = RETURN_TO_DEATHS_DOORSTEP_CODES;
/** The setup's by-hand step for the clues the missing persons left, answered before play. */
const missingPersons = 'setupByHand:scenario.atDeathsDoorstep.setup.missingPersons';

/** A standalone game of Return to At Death's Doorstep on standard with two players, tank and seeker. */
function started(): GameState {
  const setup = scenario.compileSetup(ctx, {
    seed: 1,
    difficulty: 'standard',
    investigators: investigatorSeats(2),
  });
  return execute(ctx, emptyState(), setup).state;
}

describe("Return to At Death's Doorstep setup", () => {
  it('lays out the eight rooms of the manor, the Wine Cellar among them, none of them Spectral', () => {
    expect(codesIn(started(), { kind: 'location', mapId: MEIGER_MANOR }).sort()).toEqual(
      [
        core.entryHall,
        core.victorianHalls,
        core.trophyRoom,
        core.billiardsRoom,
        core.masterBedroom,
        core.balcony,
        core.office,
        returnTo.wineCellar,
      ].sort(),
    );
  });

  it('puts Senator Nathaniel Rhodes into play in the Entry Hall with 1 clue per investigator', () => {
    const state = started();
    const senator = state.cards[onlyCopyOf(state, returnTo.senatorNathanielRhodes)];

    expect([senator?.zone, senator?.tokens.clue]).toEqual([
      { kind: 'atLocation', locationId: onlyCopyOf(state, core.entryHall) },
      2,
    ]);
  });

  it('sets aside the Spectral Wine Cellar and the Unstable Realm instead of the Realm of Death', () => {
    const setAside = codesIn(started(), { kind: 'setAside' });

    expect(setAside).toEqual(
      expect.arrayContaining([
        shared.spectralWineCellar,
        shared.unstableEnergies,
        shared.fromTheOtherSide,
      ]),
    );
    expect(
      setAside.filter((code) => [core.realmOfTorment, core.shapesInTheMist].includes(code)),
    ).toEqual([]);
  });

  it('builds the encounter deck with Dmitri Konstantinov and the new sets instead of Inexorable Fate, Trapped Spirits and Chilling Cold', () => {
    const deck = namesIn(ctx.cards, started(), { kind: 'encounterDeck' });

    expect(deck).toEqual(
      expect.arrayContaining([
        'Dmitri Konstantinov',
        'Unavoidable Demise',
        'Screeching Banshee',
        'Mists from Beyond',
      ]),
    );
    expect(
      deck.filter((name) =>
        ['Terror in the Night', 'Wraith', 'Obscuring Fog', 'Senator Nathaniel Rhodes'].includes(
          name,
        ),
      ),
    ).toEqual([]);
  });

  it('keeps the scenario card next to the agenda deck as the reminder of its Watcher rule', () => {
    const state = started();

    expect(state.cards[onlyCopyOf(state, returnTo.scenarioCard)]?.zone).toEqual(
      nextToDeck('agenda'),
    );
  });
});

describe("Return to At Death's Doorstep's Wine Cellar", () => {
  /** The codes of the locations connected to the one with `code`, at `table`. */
  const codesNextTo = (table: PlayTable, code: CardCode) =>
    table.board.connectedTo(onlyCopyOf(table.state, code)).map((id) => table.state.cards[id]?.code);

  it('connects the Wine Cellar and the Victorian Halls both ways', () => {
    const table = PlayTable.setUp(ctx, { investigators: investigatorSeats(2), seed: 1 });

    expect(codesNextTo(table, returnTo.wineCellar)).toEqual([core.victorianHalls]);
    expect(codesNextTo(table, core.victorianHalls)).toContain(returnTo.wineCellar);
  });

  it('keeps the connection once act 1 swaps both rooms for their Spectral versions', () => {
    const table = PlayTable.setUp(ctx, { investigators: investigatorSeats(2), seed: 1 });
    table.play(answer(missingPersons, 'done'));
    const swap = (room: CardCode, spectral: CardCode) =>
      table.play({
        type: 'SwapCard',
        cardId: onlyCopyOf(table.state, room),
        versionId: onlyCopyOf(table.state, spectral),
        tokens: 'move',
      });
    swap(returnTo.wineCellar, shared.spectralWineCellar);
    swap(core.victorianHalls, TWILIGHT_ESTATE_CODES.victorianHalls);

    expect(codesNextTo(table, shared.spectralWineCellar)).toEqual([
      TWILIGHT_ESTATE_CODES.victorianHalls,
    ]);
    expect(codesNextTo(table, TWILIGHT_ESTATE_CODES.victorianHalls)).toContain(
      shared.spectralWineCellar,
    );
  });
});

describe("Return to At Death's Doorstep's act 1 back", () => {
  it('swaps the Wine Cellar for its Spectral version and shuffles the Unstable Realm in as Hidden Agendas advances', () => {
    const state = runFrom(ctx, started(), [
      answer(missingPersons, 'done'),
      { type: 'Advance', deck: 'act' },
    ]).state;

    expect(codesIn(state, { kind: 'location', mapId: MEIGER_MANOR })).toContain(
      shared.spectralWineCellar,
    );
    expect(codesIn(state, { kind: 'location', mapId: MEIGER_MANOR })).not.toContain(
      returnTo.wineCellar,
    );
    expect(codesIn(state, { kind: 'encounterDeck' })).toEqual(
      expect.arrayContaining([shared.unstableEnergies, shared.fromTheOtherSide]),
    );
  });
});

describe("Return to At Death's Doorstep's act 1 back, the Senator", () => {
  it('moves Senator Nathaniel Rhodes from the Entry Hall to the Victorian Halls with his clues, still unengaged', () => {
    const before = runFrom(ctx, started(), [answer(missingPersons, 'done')]).state;
    const senator = onlyCopyOf(before, returnTo.senatorNathanielRhodes);
    const clues = before.cards[senator]!.tokens.clue;

    const state = runFrom(ctx, before, [{ type: 'Advance', deck: 'act' }]).state;

    expect(state.cards[senator]).toMatchObject({
      zone: {
        kind: 'atLocation',
        locationId: onlyCopyOf(state, TWILIGHT_ESTATE_CODES.victorianHalls),
      },
      tokens: { clue: clues },
    });
  });
});

describe('Dmitri Konstantinov', () => {
  it('places 2 doom on himself as he enters play', () => {
    const initial = started();
    const dmitri = onlyCopyOf(initial, returnTo.dmitriKonstantinov);
    const state = runFrom(ctx, initial, [
      answer(missingPersons, 'done'),
      {
        type: 'MoveCard',
        cardId: dmitri,
        to: { kind: 'atLocation', locationId: onlyCopyOf(initial, core.office) },
      },
    ]).state;

    expect(state.cards[dmitri]?.tokens.doom).toBe(2);
  });
});
