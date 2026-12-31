import { describe, expect, it } from 'vitest';
import {
  blankLocation,
  byName,
  cardDbWith,
  emptyState,
  encounterDeck,
  engagedWith,
  execute,
  instanceId,
  investigatorCode,
  investigatorId,
  newGame,
  PlayTable,
  resolutionId,
  scenario,
  scenarioId,
  type CampaignLog,
  type GameState,
  type InvestigatorSeat,
  type ScenarioContext,
} from '@arkham/engine';
import {
  cardIn,
  codesIn,
  deferredCommands,
  makeCampaignLog,
  rolandMember,
  standardInvestigatorCards,
} from '@arkham/engine/test/utils';
import {
  EXTRACURRICULAR_ACTIVITY_CODES,
  RETURN_TO_EXTRACURRICULAR_ACTIVITY_CODES,
  returnToExtracurricularActivity,
  returnToExtracurricularActivityCards,
} from '../index';

const ctx: ScenarioContext = {
  cards: cardDbWith(returnToExtracurricularActivityCards, standardInvestigatorCards),
  scenario: returnToExtracurricularActivity,
};
const core = EXTRACURRICULAR_ACTIVITY_CODES;
const codes = RETURN_TO_EXTRACURRICULAR_ACTIVITY_CODES;
const tank = investigatorId('tank');

/** The tank alone, as the only seat. */
const tankAlone: InvestigatorSeat[] = [{ id: tank, code: investigatorCode(tank) }];

/** A standalone game of Return to Extracurricular Activity for the tank, shuffled by `seed`. */
function started(seed = 1): GameState {
  const setup = scenario.compileSetup(ctx, {
    seed,
    difficulty: 'standard',
    investigators: tankAlone,
  });
  return execute(ctx, emptyState(), setup).state;
}

/** The tank's campaign game, the campaign having played `played` to Resolution 1 before. */
function startedAfter(played: string): GameState {
  const playedScenarios: CampaignLog['playedScenarios'] = [
    { scenarioId: scenarioId(played), outcome: { kind: 'resolution', id: resolutionId('R1') } },
  ];
  const setup = scenario.compileSetup(ctx, {
    seed: 1,
    investigators: tankAlone,
    campaign: makeCampaignLog({
      investigators: [{ ...rolandMember, code: investigatorCode(tank), name: 'Tank' }],
      playedScenarios,
      scenarioIds: [scenarioId(played), returnToExtracurricularActivity.id],
      position: 1,
    }),
  });
  return execute(ctx, emptyState(), setup).state;
}

describe('Return to Extracurricular Activity setup', () => {
  it.each([
    { seed: 1, library: 'Warren Observatory', removed: core.orneLibrary },
    { seed: 3, library: 'Orne Library', removed: codes.warrenObservatory },
  ])(
    'puts $library into play with seed $seed and leaves the other one out of the game',
    ({ seed, library, removed }) => {
      const state = started(seed);
      const names = Object.values(state.cards).flatMap(({ code, zone }) =>
        zone.kind === 'location' ? [cardIn(ctx.cards, code).name] : [],
      );

      expect(names).toContain(library);
      expect(Object.values(state.cards).map(({ code }) => code)).not.toContain(removed);
    },
  );

  it('builds the encounter deck from the Return to sets in place of the ones they replace', () => {
    const setsInTheDeck = new Set(
      codesIn(started(), encounterDeck).map((code) => cardIn(ctx.cards, code).encounterCode),
    );

    expect([...setsInTheDeck].sort()).toEqual(
      [
        'beyond_the_threshold',
        'bishops_thralls',
        'resurgent_evils',
        'return_to_extracurricular_activities',
        'secret_doors',
        'sorcery',
        'whippoorwills',
        'yog_sothoths_emissaries',
      ].sort(),
    );
  });

  it('shuffles both Enthralled Security Guards into the encounter deck of a standalone game', () => {
    const deck = codesIn(started(), encounterDeck);

    expect(deck.filter((code) => code === codes.enthralledSecurityGuard)).toHaveLength(2);
  });

  it.each([
    { played: 'return-to-the-house-always-wins', atTheBuilding: 1, inTheDeck: 1 },
    { played: 'the-house-always-wins', atTheBuilding: 0, inTheDeck: 2 },
  ])(
    'spawns $atTheBuilding Enthralled Security Guard at the Administration Building after $played',
    ({ played, atTheBuilding, inTheDeck }) => {
      const state = startedAfter(played);
      const building = Object.values(state.cards).find(
        ({ code }) => code === core.administrationBuilding,
      )!;
      const guardsThere = Object.values(state.cards).filter(
        ({ code, zone }) =>
          code === codes.enthralledSecurityGuard &&
          zone.kind === 'atLocation' &&
          zone.locationId === building.id,
      );

      expect(guardsThere).toHaveLength(atTheBuilding);
      expect(
        codesIn(state, encounterDeck).filter((code) => code === codes.enthralledSecurityGuard),
      ).toHaveLength(inTheDeck);
    },
  );
});

describe('Enthralled Security Guard', () => {
  const alice = investigatorId('alice');
  const hall = instanceId('hall');
  const guard = instanceId('guard');
  /** Alice in her turn at a hall, engaged with an Enthralled Security Guard. */
  const engaged = (): PlayTable =>
    PlayTable.start(
      newGame()
        .withLocation(hall, blankLocation('hall'), { revealed: true })
        .withInvestigator(alice, { locationId: hall })
        .withCard(guard, cardIn(ctx.cards, codes.enthralledSecurityGuard), engagedWith(alice))
        .withTurnOf(alice),
    );

  it('is defeated once alice evades it', () => {
    const table = engaged();

    table.evade(alice, byName('Enthralled Security Guard'));

    expect(table.state.cards[guard]?.zone).toEqual({ kind: 'encounterDiscard' });
  });

  it('has alice discard the top 2 cards of her deck after it attacks her', () => {
    const table = engaged();

    table.endTurn(alice);
    table.nextPhase();
    table.resolveEnemyAttacks();

    expect(deferredCommands(table.events)).toMatchObject([
      { type: 'DiscardFromDeck', investigatorId: alice, amount: 2 },
    ]);
  });
});
