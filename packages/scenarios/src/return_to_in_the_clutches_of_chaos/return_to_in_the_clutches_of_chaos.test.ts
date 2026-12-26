import { describe, expect, it } from 'vitest';
import {
  cardCode,
  cardDbWith,
  cardStats,
  emptyState,
  execute,
  scenario,
  type CampaignLog,
  type CardCode,
  type GameState,
  type ScenarioContext,
} from '@arkham/engine';
import {
  campaignMember,
  codesIn,
  investigators,
  investigatorSeats,
  makeCampaignLog,
  standardInvestigatorCards,
} from '@arkham/engine/test/utils';
import { CLUTCHES_OF_CHAOS_CODES, CLUTCHES_OF_CHAOS_SETS } from '../in_the_clutches_of_chaos/cards';
import { CLUTCHES_OF_CHAOS_MAP } from '../in_the_clutches_of_chaos/scenario';
import { RETURN_TO_THE_CIRCLE_UNDONE_SETS } from '../return_to_the_circle_undone/encounter_sets';
import { CIRCLE_STORY } from '../the_circle_undone/story';
import {
  RETURN_TO_IN_THE_CLUTCHES_OF_CHAOS_CODES,
  returnToInTheClutchesOfChaosCards,
} from './cards';
import { returnToInTheClutchesOfChaos } from './scenario';

const ctx: ScenarioContext = {
  cards: cardDbWith(returnToInTheClutchesOfChaosCards, standardInvestigatorCards),
  scenario: returnToInTheClutchesOfChaos,
};
const codes = CLUTCHES_OF_CHAOS_CODES;
const returnTo = RETURN_TO_IN_THE_CLUTCHES_OF_CHAOS_CODES;
const seeds = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

/** "Anette Mason is possessed by evil." in the log: her version of the scenario. */
const anettePossessed: CampaignLog['story'] = {
  [CIRCLE_STORY.anetteMasonIsPossessedByEvil]: { kind: 'flag', value: true },
};

/**
 * A campaign game of Return to In the Clutches of Chaos for two investigators, from a log with
 * `story`, shuffled by `seed`.
 */
function started(story: CampaignLog['story'], seed: number): GameState {
  const setup = scenario.compileSetup(ctx, {
    seed,
    investigators: investigatorSeats(2),
    campaign: makeCampaignLog({
      investigators: investigators(2).map(({ code, name, health, sanity }) =>
        campaignMember(code, name, health, sanity),
      ),
      story,
      scenarioIds: [returnToInTheClutchesOfChaos.id],
      position: 0,
    }),
  });
  return execute(ctx, emptyState(), setup).state;
}

/** The codes of the cards on the map printed with `name`. */
function onTheMapNamed(state: GameState, name: string): string[] {
  return codesIn(state, { kind: 'location', mapId: CLUTCHES_OF_CHAOS_MAP }).filter(
    (code) => cardStats(ctx.cards, cardCode(code)).name === name,
  );
}

describe('Return to In the Clutches of Chaos setup', () => {
  it.each<{ name: string; copies: CardCode[] }>([
    { name: 'French Hill', copies: [codes.frenchHill, codes.frenchHillTwo, returnTo.frenchHill] },
    { name: 'Rivertown', copies: [codes.rivertown, codes.rivertownTwo, returnTo.rivertown] },
    { name: 'Southside', copies: [codes.southside, codes.southsideTwo, returnTo.southside] },
    { name: 'Uptown', copies: [codes.uptown, codes.uptownTwo, returnTo.uptown] },
    {
      name: 'South Church',
      copies: [codes.southChurch, codes.southChurchTwo, returnTo.southChurch],
    },
    {
      name: 'Merchant District',
      copies: [codes.merchantDistrict, codes.merchantDistrictTwo, returnTo.merchantDistrict],
    },
  ])(
    'puts one of the three copies of $name into play, each of them over 12 seeds',
    ({ name, copies }) => {
      const inPlay = seeds.map((seed) => onTheMapNamed(started({}, seed), name));

      expect(inPlay.every((copiesInPlay) => copiesInPlay.length === 1)).toBe(true);
      expect([...new Set(inPlay.flat())].sort()).toEqual([...copies].sort());
    },
  );

  it('starts each investigator at the Southside it picked', () => {
    const state = started({}, 1);
    const [southside] = onTheMapNamed(state, 'Southside');

    expect(
      state.investigators.map((investigator) => state.cards[investigator.locationId!]?.code),
    ).toEqual([southside, southside]);
  });

  it("builds Anette's encounter deck with the City of the Damned and Hexcraft instead of the City of Sins and Witchcraft", () => {
    const state = started(anettePossessed, 1);
    const setsInDeck = new Set(
      codesIn(state, { kind: 'encounterDeck' }).map(
        (code) => cardStats(ctx.cards, cardCode(code)).encounterCode,
      ),
    );
    const sets = RETURN_TO_THE_CIRCLE_UNDONE_SETS;

    expect(
      [CLUTCHES_OF_CHAOS_SETS.cityOfSins, CLUTCHES_OF_CHAOS_SETS.witchcraft].filter((set) =>
        setsInDeck.has(set),
      ),
    ).toEqual([]);
    expect([sets.cityOfTheDamned, sets.hexcraft].filter((set) => !setsInDeck.has(set))).toEqual([]);
  });
});
