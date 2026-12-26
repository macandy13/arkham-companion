import { describe, expect, it } from 'vitest';
import {
  cardDbWith,
  cardStats,
  investigatorId,
  nextToDeck,
  PlayTable,
  zoneKey,
  type InvestigatorSeat,
  type ScenarioContext,
  type Zone,
} from '@arkham/engine';
import { onlyCopyOf, standardInvestigatorCards } from '@arkham/engine/test/utils';
import { TWILIGHT_ESTATE_CODES } from '../disappearance_at_the_twilight_estate/cards';
import {
  gavriellaMizrah,
  missingPersonsCards,
  pennyWhite,
} from '../disappearance_at_the_twilight_estate/missing_persons';
import { TWILIGHT_ESTATE } from '../disappearance_at_the_twilight_estate/scenario';
import { RETURN_TO_THE_CIRCLE_UNDONE_CODES } from '../return_to_the_circle_undone/encounter_sets';
import { RETURN_TO_TWILIGHT_ESTATE_CODE, returnToTwilightEstateCards } from './cards';
import { returnToDisappearanceAtTheTwilightEstate } from './scenario';

const ctx: ScenarioContext = {
  cards: cardDbWith(returnToTwilightEstateCards, [
    ...missingPersonsCards,
    ...standardInvestigatorCards,
  ]),
  scenario: returnToDisappearanceAtTheTwilightEstate,
};
const codes = TWILIGHT_ESTATE_CODES;
const wineCellar = RETURN_TO_THE_CIRCLE_UNDONE_CODES.spectralWineCellar;

/** Gavriella and Penny, two of the missing persons, played by two players. */
const gavriellaAndPenny: InvestigatorSeat[] = [
  { id: investigatorId('gavriella'), code: gavriellaMizrah.code },
  { id: investigatorId('penny'), code: pennyWhite.code },
];

/** A standalone game of the Return to prologue with Gavriella and Penny. */
function started(): PlayTable {
  return PlayTable.setUp(ctx, { investigators: gavriellaAndPenny, seed: 1 });
}

/** Card names in `zone` of the game at `table`, top first. */
function namesIn(table: PlayTable, zone: Zone): string[] {
  return (table.state.order[zoneKey(zone)] ?? []).map(
    (id) => cardStats(ctx.cards, table.state.cards[id]!.code).name,
  );
}

describe('Return to Disappearance at the Twilight Estate setup', () => {
  it('puts the eight Spectral rooms into play, the Wine Cellar among them', () => {
    expect(namesIn(started(), { kind: 'location', mapId: TWILIGHT_ESTATE }).sort()).toEqual([
      'Balcony',
      'Billiards Room',
      'Entry Hall',
      'Master Bedroom',
      'Office',
      'Trophy Room',
      'Victorian Halls',
      'Wine Cellar',
    ]);
  });

  it('connects the Wine Cellar and the Victorian Halls both ways, and the cellar to nothing else', () => {
    const table = started();
    const codesNextTo = (code: typeof wineCellar) =>
      table.board
        .connectedTo(onlyCopyOf(table.state, code))
        .map((id) => table.state.cards[id]?.code);

    expect(codesNextTo(wineCellar)).toEqual([codes.victorianHalls]);
    expect(codesNextTo(codes.victorianHalls)).toContain(wineCellar);
  });

  it('builds the encounter deck from the new sets instead of Inexorable Fate, the Realm of Death, Trapped Spirits and Chilling Cold', () => {
    const deck = namesIn(started(), { kind: 'encounterDeck' });

    expect(deck).toEqual(
      expect.arrayContaining([
        'Unavoidable Demise',
        'From the Other Side',
        'Screeching Banshee',
        'Mists from Beyond',
        'Shadow Hound',
        "Watcher's Grasp",
      ]),
    );
    expect(
      deck.filter((name) =>
        ['Terror in the Night', 'Realm of Torment', 'Wraith', 'Obscuring Fog'].includes(name),
      ),
    ).toEqual([]);
  });

  it('keeps the scenario card next to the agenda deck as the reminder of its Watcher rule', () => {
    const table = started();

    expect(
      table.state.cards[onlyCopyOf(table.state, RETURN_TO_TWILIGHT_ESTATE_CODE)]?.zone,
    ).toEqual(nextToDeck('agenda'));
  });
});
