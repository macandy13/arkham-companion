import { describe, expect, it } from 'vitest';
import {
  campaign,
  cardDbWith,
  cardCode,
  cardStats,
  emptyState,
  execute,
  nextToDeck,
  scenario,
  type CampaignInvestigator,
  type CampaignLog,
  type CardCode,
  type GameState,
  type ProposedChange,
  type ResolutionId,
  type ScenarioContext,
} from '@arkham/engine';
import {
  answer,
  campaignMember,
  codesIn,
  investigators,
  investigatorSeats,
  makeCampaignLog,
  onlyCopyOf,
  runFrom,
  standardInvestigatorCards,
} from '@arkham/engine/test/utils';
import { RETURN_TO_THE_CIRCLE_UNDONE_SETS } from '../return_to_the_circle_undone/encounter_sets';
import { CIRCLE_STORY } from '../the_circle_undone/story';
import { SECRET_NAME_CODES } from '../the_secret_name/cards';
import {
  UNION_AND_DISILLUSION_CODES,
  UNION_AND_DISILLUSION_RESOLUTIONS,
  UNION_AND_DISILLUSION_SETS,
  UNVISITED_ISLE_MAP,
  UNVISITED_ISLES,
} from '../union_and_disillusion/cards';
import {
  RETURN_TO_UNION_AND_DISILLUSION_CODES,
  RETURN_TO_UNION_AND_DISILLUSION_RESOLUTIONS,
  returnToUnionAndDisillusionCards,
} from './cards';
import { returnToUnionAndDisillusionResolutions } from './resolutions';
import { returnToUnionAndDisillusion } from './scenario';

const ctx: ScenarioContext = {
  cards: cardDbWith(returnToUnionAndDisillusionCards, standardInvestigatorCards),
  scenario: returnToUnionAndDisillusion,
};
const codes = UNION_AND_DISILLUSION_CODES;
const returnTo = RETURN_TO_UNION_AND_DISILLUSION_CODES;
const yes = { kind: 'flag', value: true } as const;
const sidedWithTheLodge = { [CIRCLE_STORY.sidedWithTheLodge]: yes };
const sidedWithTheCoven = { [CIRCLE_STORY.sidedWithTheCoven]: yes };
const erynnJoined = { [CIRCLE_STORY.erynnJoinedTheInvestigators]: yes };

/**
 * A campaign game of Return to Union and Disillusion for `players` investigators, from a log with
 * `story`, past the setup's missing persons step.
 */
function started(story: CampaignLog['story'], players: number): GameState {
  const setup = scenario.compileSetup(ctx, {
    seed: 1,
    investigators: investigatorSeats(players),
    campaign: makeCampaignLog({
      investigators: investigators(players).map(({ code, name, health, sanity }) =>
        campaignMember(code, name, health, sanity),
      ),
      story,
      scenarioIds: [returnToUnionAndDisillusion.id],
      position: 0,
    }),
  });
  const setUp = execute(ctx, emptyState(), setup).state;
  return runFrom(ctx, setUp, [
    answer('setupByHand:scenario.unionAndDisillusion.setup.missingPersons', 'done'),
  ]).state;
}

describe('Return to Union and Disillusion setup', () => {
  it.each<{ log: string; story: CampaignLog['story']; act3: CardCode; act4: CardCode }>([
    {
      log: 'sided with the Lodge and Erynn joined',
      story: { ...sidedWithTheLodge, ...erynnJoined },
      act3: returnTo.beyondTheMistFive,
      act4: codes.theBindingRite,
    },
    {
      log: 'sided with the Lodge without Erynn',
      story: sidedWithTheLodge,
      act3: codes.beyondTheMistOne,
      act4: codes.theBindingRite,
    },
    {
      log: 'sided with the coven and Erynn joined',
      story: { ...sidedWithTheCoven, ...erynnJoined },
      act3: codes.beyondTheMistFour,
      act4: codes.theBrokenRite,
    },
  ])('plays act 3 $act3 and act 4 $act4 when the investigators $log', ({ story, act3, act4 }) => {
    const acts = codesIn(started(story, 2), { kind: 'actDeck' });

    expect(acts.slice(-2)).toEqual([act3, act4]);
  });

  it('builds the encounter deck with the new sets and the two Brazier Enchantments instead of Inexorable Fate, the Realm of Death, Ancient Evils and Chilling Cold', () => {
    const state = started(sidedWithTheLodge, 2);
    const deck = codesIn(state, { kind: 'encounterDeck' });
    const setsInDeck = new Set(
      deck.map((code) => cardStats(ctx.cards, cardCode(code)).encounterCode),
    );
    const replaced = [
      UNION_AND_DISILLUSION_SETS.inexorableFate,
      UNION_AND_DISILLUSION_SETS.realmOfDeath,
      UNION_AND_DISILLUSION_SETS.ancientEvils,
      UNION_AND_DISILLUSION_SETS.chillingCold,
    ];
    const sets = RETURN_TO_THE_CIRCLE_UNDONE_SETS;

    expect(replaced.filter((set) => setsInDeck.has(set))).toEqual([]);
    expect(
      [sets.unspeakableFate, sets.unstableRealm, sets.impendingEvils, sets.chillingMists].filter(
        (set) => !setsInDeck.has(set),
      ),
    ).toEqual([]);
    expect(deck.filter((code) => code === returnTo.brazierEnchantment)).toHaveLength(2);
  });

  it('puts the scenario card next to the agenda deck as the reminder of its Watcher’s Grasp rule', () => {
    const state = started(sidedWithTheLodge, 2);

    expect(codesIn(state, nextToDeck('agenda'))).toEqual([returnTo.scenarioCard]);
  });
});

describe("Return to Union and Disillusion's new act 3", () => {
  /**
   * A game of `players` investigators whom Erynn joined on the Lodge's side, past Fated Souls, in
   * which the first investigator went to an Unvisited Isle in play before act 3 (v. V) advances.
   */
  function advancedFromAnIsle(players: number): GameState {
    const initial = started({ ...sidedWithTheLodge, ...erynnJoined }, players);
    const watcher = onlyCopyOf(initial, codes.theSpectralWatcher);
    const isle = UNVISITED_ISLES.find((code) =>
      codesIn(initial, { kind: 'location', mapId: UNVISITED_ISLE_MAP }).includes(code),
    )!;
    return runFrom(ctx, initial, [
      { type: 'Advance', deck: 'act', to: onlyCopyOf(initial, codes.fatedSouls) },
      { type: 'Advance', deck: 'act' },
      answer(`engage:${watcher}`, initial.investigators[0]!.id),
      {
        type: 'MoveInvestigator',
        investigatorId: initial.investigators[0]!.id,
        to: onlyCopyOf(initial, isle),
        ignoreConnections: true,
      },
      { type: 'Advance', deck: 'act' },
    ]).state;
  }

  it('reveals The Geist-Trap and moves the investigator at an Unvisited Isle there when Beyond the Mist (v. V) advances', () => {
    const state = advancedFromAnIsle(2);
    const trap = onlyCopyOf(state, codes.theGeistTrap);

    expect([state.cards[trap]!.faceUp, state.investigators[0]!.locationId]).toEqual([true, trap]);
  });

  it.each<{ players: number; damage: number }>([
    { players: 2, damage: 4 },
    { players: 3, damage: 6 },
  ])(
    'spawns Anette Mason at The Geist-Trap, engaged with the investigator moved there, with $damage damage for $players investigators when Beyond the Mist (v. V) advances',
    ({ players, damage }) => {
      const state = advancedFromAnIsle(players);
      const anette = state.cards[onlyCopyOf(state, codes.anetteMason)]!;

      expect([anette.zone, anette.tokens.damage]).toEqual([
        { kind: 'engaged', investigatorId: state.investigators[0]!.id },
        damage,
      ]);
    },
  );
});

describe('Return to Union and Disillusion resolutions', () => {
  type Changes = readonly ProposedChange[] | undefined;
  /** The story keys the changes record. */
  const recordedIn = (changes: Changes) =>
    (changes ?? []).flatMap((change) =>
      change.kind === 'command' && change.command.type === 'RecordStory'
        ? [change.command.key]
        : [],
    );
  const endsTheCampaign = (changes: Changes) =>
    (changes ?? []).some(
      (change) => change.kind === 'command' && change.command.type === 'EndCampaign',
    );
  const brokenRite = {
    kind: 'resolution',
    id: UNION_AND_DISILLUSION_RESOLUTIONS.brokenRite,
  } as const;

  /**
   * Resolution 4 for two investigators whose log holds `story`, the first of them holding
   * `earned`, with the players' `answers`.
   */
  function brokenRiteWith(
    story: CampaignLog['story'],
    earned: readonly CardCode[],
    answers: readonly number[],
  ) {
    const [first, second] = investigators(2).map(({ code, name, health, sanity }) =>
      campaignMember(code, name, health, sanity),
    );
    const holder: CampaignInvestigator = { ...first!, earnedCards: [...earned] };
    const setup = scenario.compileSetup(ctx, {
      seed: 1,
      investigators: investigatorSeats(2),
      campaign: makeCampaignLog({
        investigators: [holder, second!],
        story,
        scenarioIds: [returnToUnionAndDisillusion.id],
        position: 0,
      }),
    });
    const ended = runFrom(ctx, execute(ctx, emptyState(), setup).state, [
      answer('setupByHand:scenario.unionAndDisillusion.setup.missingPersons', 'done'),
      { type: 'EndScenario', resolution: UNION_AND_DISILLUSION_RESOLUTIONS.brokenRite },
    ]).state;
    return campaign.askResolution(
      ctx,
      ended,
      returnToUnionAndDisillusionResolutions,
      brokenRite,
      answers,
    );
  }

  it('asks whether to accept Keziah’s offer when an investigator has The Black Book and Erynn joined the investigators', () => {
    const proposal = brokenRiteWith(erynnJoined, [SECRET_NAME_CODES.theBlackBook], []);

    expect(proposal).toEqual({
      kind: 'question',
      question: {
        questionKey: 'scenario.returnToUnionAndDisillusion.resolution.keziahsOffer.question',
        options: [
          'scenario.returnToUnionAndDisillusion.resolution.keziahsOffer.accept',
          'scenario.returnToUnionAndDisillusion.resolution.keziahsOffer.escape',
        ],
      },
    });
  });

  it.each<{
    log: string;
    story: CampaignLog['story'];
    earned: CardCode[];
    answers: number[];
    records: string[];
    endsCampaign: boolean;
  }>([
    {
      log: 'accepting Keziah’s offer (Resolution 9)',
      story: erynnJoined,
      earned: [SECRET_NAME_CODES.theBlackBook],
      answers: [0],
      records: [CIRCLE_STORY.covenOfKeziahHoldsTheWorldInItsGrasp],
      endsCampaign: true,
    },
    {
      log: 'escaping with Sanford (Resolution 10)',
      story: erynnJoined,
      earned: [SECRET_NAME_CODES.theBlackBook],
      answers: [1],
      records: [CIRCLE_STORY.anetteMasonIsPossessedByEvil],
      endsCampaign: false,
    },
    {
      log: 'not asked without The Black Book',
      story: erynnJoined,
      earned: [],
      answers: [],
      records: [CIRCLE_STORY.anetteMasonIsPossessedByEvil],
      endsCampaign: false,
    },
    {
      log: 'not asked when Erynn did not join',
      story: {},
      earned: [SECRET_NAME_CODES.theBlackBook],
      answers: [],
      records: [CIRCLE_STORY.anetteMasonIsPossessedByEvil],
      endsCampaign: false,
    },
  ])(
    'Resolution 4 records $records, ending the campaign: $endsCampaign, $log',
    ({ story, earned, answers, records, endsCampaign }) => {
      const proposal = brokenRiteWith(story, earned, answers);
      const changes = proposal?.kind === 'changes' ? proposal.changes : undefined;

      expect([recordedIn(changes), endsTheCampaign(changes)]).toEqual([records, endsCampaign]);
    },
  );

  it.each<{ resolution: ResolutionId; records: string[] }>([
    {
      resolution: RETURN_TO_UNION_AND_DISILLUSION_RESOLUTIONS.keziahsOffer,
      records: [CIRCLE_STORY.covenOfKeziahHoldsTheWorldInItsGrasp],
    },
    {
      resolution: RETURN_TO_UNION_AND_DISILLUSION_RESOLUTIONS.escapeWithSanford,
      records: [CIRCLE_STORY.anetteMasonIsPossessedByEvil],
    },
  ])('Resolution $resolution, chosen by hand, records $records', ({ resolution, records }) => {
    const ended = runFrom(ctx, started({}, 2), [
      { type: 'EndScenario', resolution: UNION_AND_DISILLUSION_RESOLUTIONS.brokenRite },
    ]).state;
    const changes = campaign.proposeResolution(ctx, ended, returnToUnionAndDisillusionResolutions, {
      kind: 'resolution',
      id: resolution,
    });

    expect(recordedIn(changes)).toEqual(records);
  });
});
