import { describe, expect, it } from 'vitest';
import {
  campaign,
  cardDbWith,
  emptyState,
  execute,
  instanceId,
  investigatorId,
  scenario,
  type GameState,
  type ScenarioContext,
} from '@arkham/engine';
import {
  answer,
  codesIn,
  makeCampaignLog,
  namesIn,
  rolandMember,
  daisyMember,
  stateAfter,
} from '@arkham/engine/test/utils';
import {
  CITY_OF_ARCHIVES_CODES,
  CITY_OF_ARCHIVES_RESOLUTIONS,
  FORGOTTEN_AGE_STORY,
  PNAKOTUS,
  RETURN_TO_THE_CITY_OF_ARCHIVES_CODES,
  returnToTheCityOfArchives,
  returnToTheCityOfArchivesCards,
  returnToTheCityOfArchivesResolutions,
} from '../index';
import { daisyWalker, rolandBanks, zealotInvestigatorCards } from '../investigators';
import { cardCell } from '../the_city_of_archives/cards';

const ctx: ScenarioContext = {
  cards: cardDbWith(returnToTheCityOfArchivesCards, zealotInvestigatorCards),
  scenario: returnToTheCityOfArchives,
};
const original = CITY_OF_ARCHIVES_CODES;
const codes = RETURN_TO_THE_CITY_OF_ARCHIVES_CODES;
const story = FORGOTTEN_AGE_STORY;
const investigators = [
  { id: investigatorId('roland'), code: rolandBanks.code },
  { id: investigatorId('daisy'), code: daisyWalker.code },
];
const setupKey = 'scenario.theCityOfArchives.setup';
const pnakotus = { kind: 'location', mapId: PNAKOTUS } as const;
const southernCorridors = instanceId(`${codes.southernCorridors}#1`);
const cyclopeanVaults = instanceId(`${codes.cyclopeanVaults}#1`);
const alienConservatory = instanceId(`${codes.alienConservatory}#1`);

/**
 * Roland's and Daisy's campaign game once its setup has run, the players having resisted; `seed`
 * decides what the game picks at random.
 */
function started(seed = 1): GameState {
  const setup = scenario.compileSetup(ctx, {
    seed,
    investigators,
    campaign: makeCampaignLog({
      investigators: [rolandMember, daisyMember],
      scenarioIds: [returnToTheCityOfArchives.id],
    }),
    choices: { [`${setupKey}.captivity`]: `${setupKey}.resist` },
  });
  return stateAfter(
    ctx,
    execute(ctx, emptyState(), setup).state,
    ...(setup.byHand ?? []).map((key) => answer(`setupByHand:${key}`, 'done')),
  );
}

describe('Return to The City of Archives setup', () => {
  it('puts the four Halls of Pnakotus into play, the Southern Corridors below the gap between the Western and Eastern ones', () => {
    const state = started();

    expect(namesIn(ctx.cards, state, pnakotus).sort()).toEqual([
      'Halls of Pnakotus',
      'Halls of Pnakotus',
      'Halls of Pnakotus',
      'Halls of Pnakotus',
      'Interview Room',
      'Interview Room',
      'Interview Room',
    ]);
    expect(state.board.maps[PNAKOTUS]?.layout[southernCorridors]).toEqual(cardCell(1, 3));
  });

  it('sets aside Cyclopean Vaults and the Alien Conservatory with the other five locations and The Custodian', () => {
    expect(namesIn(ctx.cards, started(), { kind: 'setAside' }).sort()).toEqual([
      'Alien Conservatory',
      'Cyclopean Vaults',
      'Deconstruction Room',
      'Great Library',
      'Laboratory of the Great Race',
      'The Custodian',
      'Towers of Pnakotus',
      'Yithian Orrery',
    ]);
  });

  it('shuffles the two Captive Subjects into the encounter deck, but none of the new locations', () => {
    const deck = namesIn(ctx.cards, started(), { kind: 'encounterDeck' });

    expect(deck.filter((name) => name === 'Captive Subjects')).toHaveLength(2);
    expect(deck).not.toContain('Cyclopean Vaults');
    expect(deck).not.toContain('Alien Conservatory');
    expect(deck).not.toContain('Halls of Pnakotus');
  });

  it('replaces act 2, Restricted Access, with Unrestricted Access', () => {
    expect(codesIn(started(), { kind: 'actDeck' })).toEqual([
      original.exploringPnakotus,
      codes.unrestrictedAccess,
      original.repossession,
    ]);
  });
});

describe('Return to The City of Archives act 1', () => {
  it('puts Cyclopean Vaults and the Alien Conservatory into play beside the Southern Corridors with the others', () => {
    const state = stateAfter(ctx, started(), { type: 'Advance', deck: 'act' });
    const layout = state.board.maps[PNAKOTUS]?.layout;

    expect(codesIn(state, { kind: 'setAside' })).toEqual([]);
    expect(layout?.[cyclopeanVaults]).toEqual(cardCell(1, 4));
    expect(layout?.[alienConservatory]).toEqual(cardCell(2, 3));
  });

  it('puts The Custodian into play at one of the seven new locations at random: the Towers of Pnakotus with seed 1', () => {
    const state = stateAfter(ctx, started(1), { type: 'Advance', deck: 'act' });

    expect(state.cards[instanceId(`${original.theCustodian}#1`)]?.zone).toEqual({
      kind: 'atLocation',
      locationId: instanceId(`${original.towersOfPnakotus}#1`),
    });
  });
});

describe('Return to The City of Archives resolutions', () => {
  it('asks how many of act 2’s eight tasks were completed, 8 to 3, for Resolution 1', () => {
    const state = started();
    const ended: GameState = { ...state, meta: { ...state.meta, ended: true } };

    const proposal = campaign.proposeResolution(ctx, ended, returnToTheCityOfArchivesResolutions, {
      kind: 'resolution',
      id: CITY_OF_ARCHIVES_RESOLUTIONS.backToTheFuture,
    });

    expect(proposal?.find((change) => change.kind === 'choice')).toEqual({
      kind: 'choice',
      options: [8, 7, 6, 5, 4, 3].map((value) => ({
        type: 'RecordStory',
        key: story.tasksCompleted,
        value: { kind: 'count', value },
      })),
    });
  });
});
