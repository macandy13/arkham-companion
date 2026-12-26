import { describe, expect, it } from 'vitest';
import {
  campaign,
  cardDbWith,
  cardStats,
  emptyState,
  execute,
  instanceId,
  nextToDeck,
  resolutionId,
  scenario,
  zoneKey,
  type CardCode,
  type GameState,
  type ScenarioContext,
  type Zone,
} from '@arkham/engine';
import {
  investigatorSeats,
  onlyCopyOf,
  runFrom,
  standardInvestigatorCards,
} from '@arkham/engine/test/utils';
import { CIRCLE_STORY } from '../the_circle_undone/story';
import { DEVOURER_BELOW_CODES } from '../the_devourer_below/cards';
import { RETURN_TO_THE_DEVOURER_BELOW_CODES } from '../return_to_the_devourer_below/cards';
import { WITCHING_HOUR_CODES } from '../the_witching_hour/cards';
import { WITCHING_HOUR_WOODS } from '../the_witching_hour/scenario';
import {
  RETURN_TO_THE_WITCHING_HOUR_CODES,
  RETURN_TO_THE_WITCHING_HOUR_RESOLUTIONS,
  returnToTheWitchingHourCards,
} from './cards';
import { returnToTheWitchingHourResolutions } from './resolutions';
import { returnToTheWitchingHour } from './scenario';

const ctx: ScenarioContext = {
  cards: cardDbWith(returnToTheWitchingHourCards, standardInvestigatorCards),
  scenario: returnToTheWitchingHour,
};
const returnTo = RETURN_TO_THE_WITCHING_HOUR_CODES;
const devourerWoods = RETURN_TO_THE_DEVOURER_BELOW_CODES;

const setupKey = 'scenario.returnToTheWitchingHour.setup';

/**
 * A standalone game of Return to The Witching Hour for tank and seeker, shuffled by `seed`,
 * without Return to the Devourer Below's Arkham Woods unless `devourerWoods` is 'with'.
 */
function started(seed = 1, devourerWoods: 'with' | 'without' = 'without'): GameState {
  const setup = scenario.compileSetup(ctx, {
    seed,
    difficulty: 'standard',
    investigators: investigatorSeats(2),
    choices: {
      [`${setupKey}.devourerWoods`]:
        devourerWoods === 'with'
          ? `${setupKey}.withDevourerWoods`
          : `${setupKey}.withoutDevourerWoods`,
    },
  });
  return execute(ctx, emptyState(), setup).state;
}

/** Card codes in `zone`, top first. */
function codesIn(state: GameState, zone: Zone): CardCode[] {
  return (state.order[zoneKey(zone)] ?? []).map((id) => state.cards[id]!.code);
}

/** Card names in `zone`, top first. */
function namesIn(state: GameState, zone: Zone): string[] {
  return codesIn(state, zone).map((code) => cardStats(ctx.cards, code).name);
}

describe('Return to The Witching Hour setup', () => {
  const woods = { kind: 'location', mapId: WITCHING_HOUR_WOODS } as const;

  it('deals 5 Witch-Haunted Woods, the 2 new ones among the 9 it picks from', () => {
    const dealt = [1, 2, 3, 4, 5, 6, 7, 8].map((seed) => codesIn(started(seed), woods));

    expect(dealt.every((codes) => codes.length === 5)).toBe(true);
    expect(dealt.some((codes) => codes.includes(returnTo.witchTree))).toBe(true);
    expect(dealt.some((codes) => codes.includes(returnTo.unmarkedGraveyard))).toBe(true);
  });

  it('sets aside the three new Arkham Woods and the new act 4, and removes Quiet Glade', () => {
    const setAside = codesIn(started(), { kind: 'setAside' });

    expect(setAside).toEqual(
      expect.arrayContaining([
        returnTo.hiddenPath,
        returnTo.placeOfPower,
        returnTo.bootleggingOperation,
        returnTo.aCircleUnbroken,
      ]),
    );
    expect(setAside).not.toContain(DEVOURER_BELOW_CODES.arkhamWoodsQuietGlade);
  });

  it('sets aside Return to the Devourer Below’s four Arkham Woods when the players choose them', () => {
    expect(codesIn(started(1, 'with'), { kind: 'setAside' })).toEqual(
      expect.arrayContaining([
        devourerWoods.arkhamWoodsGreatWillow,
        devourerWoods.arkhamWoodsLakeside,
        devourerWoods.arkhamWoodsCorpseRiddenClearing,
        devourerWoods.arkhamWoodsWoodenBridge,
      ]),
    );
  });

  it('leaves Return to the Devourer Below’s Arkham Woods out when the players play without them', () => {
    const setAside = codesIn(started(1, 'without'), { kind: 'setAside' });

    expect(
      [
        devourerWoods.arkhamWoodsGreatWillow,
        devourerWoods.arkhamWoodsLakeside,
        devourerWoods.arkhamWoodsCorpseRiddenClearing,
        devourerWoods.arkhamWoodsWoodenBridge,
      ].filter((code) => setAside.includes(code)),
    ).toEqual([]);
  });

  it('builds the encounter deck with the new sets instead of the City of Sins, Witchcraft and Ancient Evils', () => {
    const deck = namesIn(started(), { kind: 'encounterDeck' });

    expect(deck).toEqual(
      expect.arrayContaining([
        'Trespasser!',
        'Vice and Villainy',
        'Impending Evils',
        'Coven Initiate',
      ]),
    );
    expect(
      deck.filter((name) => ['Diabolic Voices', 'Evil Past', 'Ancient Evils'].includes(name)),
    ).toEqual([]);
  });
});

describe('Return to The Witching Hour acts', () => {
  it('puts the new act 4 next to the act deck as act 3 advances to the original act 4', () => {
    const state = runFrom(ctx, started(), [
      {
        type: 'Advance',
        deck: 'act',
        to: instanceId(`${WITCHING_HOUR_CODES.pathsIntoTwilight}#1`),
      },
      { type: 'Advance', deck: 'act' },
    ]).state;

    expect(state.cards[onlyCopyOf(state, returnTo.aCircleUnbroken)]?.zone).toEqual(
      nextToDeck('act'),
    );
    expect(codesIn(state, { kind: 'actDeck' })[0]).toBe(WITCHING_HOUR_CODES.aCircleUnbroken);
  });
});

describe('Return to The Witching Hour resolutions', () => {
  it('casts the spell, records that Erynn wants to meet you and finds the flute and the incantation for 3 experience each (R5)', () => {
    const ended = runFrom(ctx, started(), [
      { type: 'EndScenario', resolution: resolutionId('R5') },
    ]).state;
    const changes = campaign.proposeResolution(ctx, ended, returnToTheWitchingHourResolutions, {
      kind: 'resolution',
      id: RETURN_TO_THE_WITCHING_HOUR_RESOLUTIONS.erynnWantsToMeet,
    });
    const records = Object.fromEntries(
      (changes ?? []).flatMap((change) =>
        change.kind === 'command' && change.command.type === 'RecordStory'
          ? [[change.command.key, change.command.value]]
          : [],
      ),
    );

    expect(
      (changes ?? []).flatMap((change) =>
        change.kind === 'command' && change.command.type === 'AwardXp' ? [change.command] : [],
      ),
    ).toEqual([
      { type: 'AwardXp', code: 'tank', amount: 3 },
      { type: 'AwardXp', code: 'seeker', amount: 3 },
    ]);
    expect(records).toEqual({
      [CIRCLE_STORY.witchesSpellWasBroken]: { kind: 'flag', value: false },
      [CIRCLE_STORY.erynnWantsToMeet]: { kind: 'flag', value: true },
      [CIRCLE_STORY.mementosDiscovered]: {
        kind: 'list',
        entries: ['Mesmerizing Flute', 'Strange Incantation'],
      },
    });
  });
});

describe('Return to The Witching Hour locations', () => {
  it.each([
    {
      name: 'Witch Tree',
      code: returnTo.witchTree,
      symbol: 'tilde',
      connectsTo: ['tilde', 'plus'],
    },
    {
      name: 'Unmarked Graveyard',
      code: returnTo.unmarkedGraveyard,
      symbol: 'tilde',
      connectsTo: ['tilde', 'plus'],
    },
    {
      name: 'Hidden Path',
      code: returnTo.hiddenPath,
      symbol: 'spade',
      connectsTo: ['tilde', 'clover'],
    },
    {
      name: 'Place of Power',
      code: returnTo.placeOfPower,
      symbol: 'clover',
      connectsTo: ['tilde', 'spade'],
    },
    {
      name: 'Bootlegging Operation',
      code: returnTo.bootleggingOperation,
      symbol: 'moon',
      connectsTo: ['tilde', 'double_slash', 'hourglass'],
    },
  ])(
    'gives $name ($code) its symbol $symbol and connections to $connectsTo, as its picture prints them',
    ({ code, symbol, connectsTo }) => {
      const stats = cardStats(ctx.cards, code);

      expect([stats.symbol, stats.connectsTo]).toEqual([symbol, connectsTo]);
    },
  );
});
