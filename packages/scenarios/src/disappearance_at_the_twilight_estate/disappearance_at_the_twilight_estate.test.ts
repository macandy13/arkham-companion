import { describe, expect, it } from 'vitest';
import {
  campaign,
  cardDbWith,
  cardStats,
  emptyState,
  execute,
  instanceId,
  investigatorCode,
  investigatorId,
  resolutionId,
  scenario,
  zoneKey,
  type GameState,
  type InvestigatorSeat,
  type ScenarioContext,
  type Zone,
} from '@arkham/engine';
import { answer, rejectionOf, runFrom, standardInvestigatorCards } from '@arkham/engine/test/utils';
import {
  disappearanceAtTheTwilightEstate,
  gavriellaMizrah,
  missingPersonsCards,
  pennyWhite,
  TWILIGHT_ESTATE,
  twilightEstateCards,
  twilightEstateResolutions,
} from '../index';

const ctx: ScenarioContext = {
  cards: cardDbWith(twilightEstateCards, [...missingPersonsCards, ...standardInvestigatorCards]),
  scenario: disappearanceAtTheTwilightEstate,
};

const theSpectralWatcher = instanceId('05086#1');
const entryHall = instanceId('05078#1');

/** Gavriella and Penny, two of the missing persons, played by two players. */
const gavriellaAndPenny: InvestigatorSeat[] = [
  { id: investigatorId('gavriella'), code: gavriellaMizrah.code },
  { id: investigatorId('penny'), code: pennyWhite.code },
];

/** A standalone game of the prologue with Gavriella and Penny, on standard. */
function started(): GameState {
  const setup = scenario.compileSetup(ctx, {
    seed: 1,
    difficulty: 'standard',
    investigators: gavriellaAndPenny,
  });
  return execute(ctx, emptyState(), setup).state;
}

/** Card names in `zone`, top first. */
function namesIn(state: GameState, zone: Zone): string[] {
  return (state.order[zoneKey(zone)] ?? []).map(
    (id) => cardStats(ctx.cards, state.cards[id]!.code).name,
  );
}

describe('Disappearance at the Twilight Estate setup', () => {
  it('puts the seven Spectral rooms into play', () => {
    expect(namesIn(started(), { kind: 'location', mapId: TWILIGHT_ESTATE }).sort()).toEqual([
      'Balcony',
      'Billiards Room',
      'Entry Hall',
      'Master Bedroom',
      'Office',
      'Trophy Room',
      'Victorian Halls',
    ]);
  });

  it('puts The Spectral Watcher into play in the Entry Hall', () => {
    expect(started().cards[theSpectralWatcher]?.zone).toEqual({
      kind: 'atLocation',
      locationId: entryHall,
    });
  });

  it('builds the encounter deck from the spectral sets and Chilling Cold, without the Watcher', () => {
    const deck = namesIn(started(), { kind: 'encounterDeck' });

    expect(deck).toHaveLength(25);
    expect(deck).toContain('Obscuring Fog');
    expect(deck).toContain('Fate of All Fools');
    expect(deck).not.toContain('The Spectral Watcher');
  });

  it("asks the players to do each missing person's own setup and No Way Out by hand", () => {
    const setup = scenario.compileSetup(ctx, {
      seed: 1,
      difficulty: 'standard',
      investigators: gavriellaAndPenny,
    });

    expect(setup.byHand).toEqual([
      'scenario.disappearanceAtTheTwilightEstate.setup.missingPersons',
      'scenario.disappearanceAtTheTwilightEstate.setup.noWayOut',
    ]);
  });

  it('refuses an investigator who is not one of the missing persons', () => {
    const seats: InvestigatorSeat[] = [
      { id: investigatorId('tank'), code: investigatorCode('tank') },
    ];

    expect(
      rejectionOf(() =>
        scenario.compileSetup(ctx, { seed: 1, difficulty: 'standard', investigators: seats }),
      ),
    ).toMatchObject({ code: 'notAStandIn' });
  });
});

describe('Disappearance at the Twilight Estate resolution', () => {
  it('leaves the evidence and the fates of the missing persons to the players', () => {
    const ended = runFrom(ctx, started(), [
      answer('setupByHand:scenario.disappearanceAtTheTwilightEstate.setup.missingPersons', 'done'),
      answer('setupByHand:scenario.disappearanceAtTheTwilightEstate.setup.noWayOut', 'done'),
      { type: 'EndScenario', resolution: resolutionId('R1') },
    ]).state;

    expect(
      campaign.proposeResolution(ctx, ended, twilightEstateResolutions, { kind: 'noResolution' }),
    ).toEqual([
      {
        kind: 'byHand',
        textKey: 'scenario.disappearanceAtTheTwilightEstate.resolution.piecesOfEvidence',
      },
      { kind: 'byHand', textKey: 'scenario.disappearanceAtTheTwilightEstate.resolution.fates' },
    ]);
  });
});
