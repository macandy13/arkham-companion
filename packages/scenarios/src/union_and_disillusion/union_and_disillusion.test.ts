import { describe, expect, it } from 'vitest';
import {
  boardView,
  byName,
  campaign,
  cardDbWith,
  emptyState,
  execute,
  instanceId,
  investigatorId,
  PlayTable,
  scenario,
  type CampaignLog,
  type CardCode,
  type GameState,
  type InstanceId,
  type InvestigatorId,
  type ProposedChange,
  type ResolutionId,
  type ScenarioOutcome,
  type ScenarioContext,
  type SkillName,
  type Zone,
} from '@arkham/engine';
import {
  answer,
  campaignMember,
  codesIn,
  investigators,
  investigatorSeats,
  makeCampaignLog,
  namesIn,
  onlyCopyOf,
  runFrom,
  standardInvestigatorCards,
} from '@arkham/engine/test/utils';
import {
  CIRCLE_STORY,
  UNION_AND_DISILLUSION_CODES,
  UNION_AND_DISILLUSION_RESOLUTIONS,
  UNVISITED_ISLE_MAP,
  UNVISITED_ISLES,
  unionAndDisillusion,
  unionAndDisillusionCards,
  unionAndDisillusionResolutions,
} from '../index';

const ctx: ScenarioContext = {
  cards: cardDbWith(unionAndDisillusionCards, standardInvestigatorCards),
  scenario: unionAndDisillusion,
};
const codes = UNION_AND_DISILLUSION_CODES;
const islandMap: Zone = { kind: 'location', mapId: UNVISITED_ISLE_MAP };
const setAsideZone: Zone = { kind: 'setAside' };

/** Stands in `logWith`'s flags for "The witches' spell was cast.", the `false` record. */
const SPELL_CAST = 'spellCast';
const spellCast: CampaignLog['story'] = {
  [CIRCLE_STORY.witchesSpellWasBroken]: { kind: 'flag', value: false },
};

/**
 * A log holding each of `flags` as a true flag (`SPELL_CAST` as the spell's `false` record), and the
 * heretics unleashed when given.
 */
function logWith(flags: readonly string[], hereticsUnleashed?: number): CampaignLog['story'] {
  return {
    ...(flags.includes(SPELL_CAST) ? spellCast : {}),
    ...Object.fromEntries(
      flags
        .filter((key) => key !== SPELL_CAST)
        .map((key) => [key, { kind: 'flag', value: true } as const]),
    ),
    ...(hereticsUnleashed === undefined
      ? {}
      : { [CIRCLE_STORY.hereticsUnleashed]: { kind: 'count', value: hereticsUnleashed } as const }),
  };
}

/**
 * A game of Union and Disillusion with `players` investigators (2 unless given), set up with
 * seed 1: in a campaign whose log holds `story`, or standalone without one. The players have done
 * the setup's by-hand step, the missing persons' cards.
 */
function started({
  story,
  players = 2,
}: { story?: CampaignLog['story']; players?: number } = {}): GameState {
  const seats = investigatorSeats(players);
  const setup =
    story === undefined
      ? scenario.compileSetup(ctx, { seed: 1, difficulty: 'standard', investigators: seats })
      : scenario.compileSetup(ctx, {
          seed: 1,
          investigators: seats,
          campaign: makeCampaignLog({
            investigators: investigators(players).map(({ code, name, health, sanity }) =>
              campaignMember(code, name, health, sanity),
            ),
            story,
            scenarioIds: [unionAndDisillusion.id],
            position: 0,
          }),
        });
  const setUp = execute(ctx, emptyState(), setup).state;
  return runFrom(ctx, setUp, [
    answer('setupByHand:scenario.unionAndDisillusion.setup.missingPersons', 'done'),
  ]).state;
}

/** The codes in play at the location with code `at`, the location itself left out. */
function codesAt(state: GameState, at: CardCode): string[] {
  return codesIn(state, { kind: 'atLocation', locationId: onlyCopyOf(state, at) });
}

/**
 * The game after act 2, Fated Souls, advanced: The Spectral Watcher out, engaging the first
 * investigator at the Miskatonic River, and The Geist-Trap in.
 */
function pastFatedSouls(initial: GameState): GameState {
  const watcher = onlyCopyOf(initial, codes.theSpectralWatcher);
  return runFrom(ctx, initial, [
    { type: 'Advance', deck: 'act', to: onlyCopyOf(initial, codes.fatedSouls) },
    { type: 'Advance', deck: 'act' },
    answer(`engage:${watcher}`, initial.investigators[0]!.id),
  ]).state;
}

describe('Union and Disillusion setup', () => {
  it('puts the Miskatonic River, the Forbidding Shore and 2 random Unvisited Isles into play, with each investigator at the river', () => {
    const state = started();
    const inPlay = codesIn(state, islandMap);
    const islesInPlay = UNVISITED_ISLES.filter((isle) => inPlay.includes(isle));
    const islesSetAside = UNVISITED_ISLES.filter((isle) =>
      codesIn(state, setAsideZone).includes(isle),
    );

    expect([inPlay.length, islesInPlay.length, islesSetAside.length]).toEqual([4, 2, 4]);
    expect(inPlay).toEqual(expect.arrayContaining([codes.miskatonicRiver, codes.forbiddingShore]));
    expect(state.investigators.map(({ locationId }) => state.cards[locationId!]!.code)).toEqual([
      codes.miskatonicRiver,
      codes.miskatonicRiver,
    ]);
  });

  it('sets aside The Geist-Trap, Watcher’s Gaze, Anette Mason, Josef Meiger, The Watcher, Anette’s Coven, the Silver Twilight Lodge and the missing persons’ cards', () => {
    const setAside = new Set(namesIn(ctx.cards, started(), setAsideZone));

    expect(
      [
        'The Geist-Trap',
        "Watcher's Gaze",
        'Anette Mason',
        'Josef Meiger',
        'The Spectral Watcher',
        "Watcher's Grasp",
        'Coven Initiate',
        'Priestess of the Coven',
        'Lodge Neophyte',
        'Keeper of Secrets',
        'Mysteries of the Lodge',
        'Gavriella Mizrah',
        "Valentino's Fate",
      ].filter((name) => !setAside.has(name)),
    ).toEqual([]);
  });

  it('builds the encounter deck with Whippoorwills and Spectral Ravens but without the Fate cards’ Geists or a set-aside card', () => {
    const deck = new Set(namesIn(ctx.cards, started(), { kind: 'encounterDeck' }));

    expect([
      deck.has('Whippoorwill'),
      deck.has('Spectral Raven'),
      deck.has('Gavriella Mizrah'),
      deck.has("Watcher's Gaze"),
      deck.has('Coven Initiate'),
    ]).toEqual([true, true, false, false, false]);
  });

  it.each<{
    log: string;
    story: CampaignLog['story'] | undefined;
    act3: CardCode;
    act4: CardCode;
  }>([
    {
      log: 'sided with the Lodge',
      story: logWith([CIRCLE_STORY.sidedWithTheLodge, CIRCLE_STORY.deceivingTheLodge]),
      act3: codes.beyondTheMistOne,
      act4: codes.theBindingRite,
    },
    {
      log: 'sided with the coven, deceiving the Lodge and inducted into the Inner Circle',
      story: logWith([
        CIRCLE_STORY.sidedWithTheCoven,
        CIRCLE_STORY.deceivingTheLodge,
        CIRCLE_STORY.inductedIntoTheInnerCircle,
      ]),
      act3: codes.beyondTheMistTwo,
      act4: codes.theBrokenRite,
    },
    {
      log: 'sided with the coven, deceiving the Lodge and kept their mementos hidden',
      story: logWith([
        CIRCLE_STORY.sidedWithTheCoven,
        CIRCLE_STORY.deceivingTheLodge,
        CIRCLE_STORY.keptTheirMementosHidden,
      ]),
      act3: codes.beyondTheMistThree,
      act4: codes.theBrokenRite,
    },
    {
      log: 'sided with the coven, hid their knowledge of the coven and kept their mementos hidden',
      story: logWith([
        CIRCLE_STORY.sidedWithTheCoven,
        CIRCLE_STORY.hidTheirKnowledgeOfTheCoven,
        CIRCLE_STORY.keptTheirMementosHidden,
      ]),
      act3: codes.beyondTheMistThree,
      act4: codes.theBrokenRite,
    },
    {
      log: 'sided with the coven and only hid their knowledge of the coven',
      story: logWith([CIRCLE_STORY.sidedWithTheCoven, CIRCLE_STORY.hidTheirKnowledgeOfTheCoven]),
      act3: codes.beyondTheMistFour,
      act4: codes.theBrokenRite,
    },
    {
      log: 'standalone',
      story: undefined,
      act3: codes.beyondTheMistFour,
      act4: codes.theBrokenRite,
    },
  ])('uses act 3 $act3 and act 4 $act4 when $log', ({ story, act3, act4 }) => {
    expect(codesIn(started({ story }), { kind: 'actDeck' })).toEqual([
      codes.theUnvisitedIsle,
      codes.fatedSouls,
      act3,
      act4,
    ]);
  });

  it.each<{ side: string; story: CampaignLog['story']; lit: number }>([
    { side: 'the coven', story: logWith([CIRCLE_STORY.sidedWithTheCoven]), lit: 1 },
    { side: 'the Lodge', story: logWith([CIRCLE_STORY.sidedWithTheLodge]), lit: 0 },
  ])(
    'lights the braziers of the Forbidding Shore, each Unvisited Isle and The Geist-Trap with $lit resource when the investigators sided with $side',
    ({ story, lit }) => {
      const state = started({ story });
      const resourcesOn = (code: CardCode) =>
        state.cards[onlyCopyOf(state, code)]!.tokens.resource ?? 0;

      expect(
        [codes.forbiddingShore, ...UNVISITED_ISLES, codes.theGeistTrap].map(resourcesOn),
      ).toEqual(Array<number>(8).fill(lit));
    },
  );

  it.each<{ heretics: number; doom: number }>([
    { heretics: 0, doom: 0 },
    { heretics: 3, doom: 3 },
    { heretics: 6, doom: 4 },
  ])('places $doom doom on agenda 1 for $heretics heretics unleashed', ({ heretics, doom }) => {
    const state = started({ story: logWith([CIRCLE_STORY.sidedWithTheCoven], heretics) });

    expect(state.cards[onlyCopyOf(state, codes.theLovers)]!.tokens.doom ?? 0).toBe(doom);
  });
});

describe("Union and Disillusion's acts advancing", () => {
  it('spawns The Spectral Watcher engaged with an investigator at the Miskatonic River, shuffles in the Grasps and the Gaze and puts The Geist-Trap into play when Fated Souls advances', () => {
    const state = pastFatedSouls(started());
    const deck = namesIn(ctx.cards, state, { kind: 'encounterDeck' });
    const engagingTheFirst = state.investigators[0]!;

    expect(state.cards[engagingTheFirst.locationId!]!.code).toBe(codes.miskatonicRiver);
    expect([
      codesIn(state, { kind: 'engaged', investigatorId: engagingTheFirst.id }),
      codesIn(state, islandMap).includes(codes.theGeistTrap),
      deck.filter((name) => name === "Watcher's Grasp" || name === "Watcher's Gaze").sort(),
    ]).toEqual([
      [codes.theSpectralWatcher],
      true,
      ["Watcher's Gaze", "Watcher's Grasp", "Watcher's Grasp"],
    ]);
  });

  /** Act 3, Beyond the Mist (v. I) for the Lodge, advancing. */
  const pastBeyondTheMist = (state: GameState) =>
    runFrom(ctx, state, [{ type: 'Advance', deck: 'act' }]).state;
  /** Agenda 1, The Lovers, advancing. */
  const pastTheLovers = (state: GameState) =>
    runFrom(ctx, state, [{ type: 'Advance', deck: 'agenda' }]).state;

  it.each<{
    act: string;
    from: (initial: GameState) => GameState;
    advance: (state: GameState) => GameState;
  }>([
    { act: 'agenda 1, The Lovers,', from: (initial) => initial, advance: pastTheLovers },
    { act: 'Fated Souls', from: (initial) => initial, advance: pastFatedSouls },
    { act: 'Beyond the Mist (v. I)', from: pastFatedSouls, advance: pastBeyondTheMist },
  ])(
    'shuffles a Whippoorwill from the encounter discard pile back into the encounter deck when $act advances',
    ({ from, advance }) => {
      const current = from(started({ story: logWith([CIRCLE_STORY.sidedWithTheLodge]) }));
      const whippoorwill = Object.values(current.cards).find(
        (card) => card.code === codes.whippoorwill && card.zone.kind === 'encounterDeck',
      )!.id;
      const discarded = runFrom(ctx, current, [
        { type: 'MoveCard', cardId: whippoorwill, to: { kind: 'encounterDiscard' } },
      ]).state;
      const state = advance(discarded);

      expect([
        codesIn(state, { kind: 'encounterDiscard' }),
        state.cards[whippoorwill]!.zone,
      ]).toEqual([[], { kind: 'encounterDeck' }]);
    },
  );

  it('connects the Forbidding Shore and The Geist-Trap to each Unvisited Isle in play once Fated Souls advances', () => {
    const state = pastFatedSouls(started());
    const board = boardView(ctx, state);
    const islesInPlay = UNVISITED_ISLES.filter((isle) => codesIn(state, islandMap).includes(isle));
    const nextTo = (code: CardCode) =>
      board
        .connectedTo(onlyCopyOf(state, code))
        .map((id) => state.cards[id]!.code)
        .sort();

    expect([
      nextTo(codes.miskatonicRiver),
      nextTo(codes.forbiddingShore),
      nextTo(codes.theGeistTrap),
    ]).toEqual([
      [codes.forbiddingShore],
      [codes.miskatonicRiver, ...islesInPlay].sort(),
      [...islesInPlay].sort(),
    ]);
  });

  it('keeps the coven’s lit brazier on The Geist-Trap when Fated Souls puts it into play', () => {
    const state = pastFatedSouls(started({ story: logWith([CIRCLE_STORY.sidedWithTheCoven]) }));
    const trap = state.cards[onlyCopyOf(state, codes.theGeistTrap)]!;

    expect([trap.zone, trap.tokens.resource]).toEqual([islandMap, 1]);
  });

  it.each<{ spell: string; story: CampaignLog['story']; players: number; atTheTrap: CardCode[] }>([
    {
      spell: 'cast',
      story: logWith([CIRCLE_STORY.sidedWithTheLodge, SPELL_CAST]),
      players: 2,
      atTheTrap: [codes.anetteMason],
    },
    {
      spell: 'broken',
      story: logWith([CIRCLE_STORY.sidedWithTheLodge, CIRCLE_STORY.witchesSpellWasBroken]),
      players: 2,
      atTheTrap: [codes.covenInitiate],
    },
    {
      spell: 'broken',
      story: logWith([CIRCLE_STORY.sidedWithTheLodge, CIRCLE_STORY.witchesSpellWasBroken]),
      players: 3,
      atTheTrap: [codes.covenInitiate, codes.covenInitiate],
    },
  ])(
    'reveals The Geist-Trap and spawns $atTheTrap there when Beyond the Mist (v. I) advances with the spell $spell and $players investigators',
    ({ story, players, atTheTrap }) => {
      const state = runFrom(ctx, pastFatedSouls(started({ story, players })), [
        { type: 'Advance', deck: 'act' },
      ]).state;

      expect([
        state.cards[onlyCopyOf(state, codes.theGeistTrap)]!.faceUp,
        codesAt(state, codes.theGeistTrap),
      ]).toEqual([true, atTheTrap]);
    },
  );

  it('shuffles each set-aside Witch enemy into the encounter deck when Beyond the Mist (v. I) advances', () => {
    const story = logWith([CIRCLE_STORY.sidedWithTheLodge, CIRCLE_STORY.witchesSpellWasBroken]);
    const state = runFrom(ctx, pastFatedSouls(started({ story })), [
      { type: 'Advance', deck: 'act' },
    ]).state;
    const deck = namesIn(ctx.cards, state, { kind: 'encounterDeck' });

    expect([
      deck.filter((name) => name === 'Coven Initiate').length,
      deck.includes('Priestess of the Coven'),
      deck.includes('Anette Mason'),
      namesIn(ctx.cards, state, setAsideZone).includes('Coven Initiate'),
    ]).toEqual([2, true, true, false]);
  });

  it('moves each investigator at an Unvisited Isle to The Geist-Trap when act 3 advances', () => {
    const initial = pastFatedSouls(started());
    const isle = UNVISITED_ISLES.find((code) => codesIn(initial, islandMap).includes(code))!;
    const tank = initial.investigators[0]!.id;
    const state = runFrom(ctx, initial, [
      {
        type: 'MoveInvestigator',
        investigatorId: tank,
        to: onlyCopyOf(initial, isle),
        ignoreConnections: true,
      },
      { type: 'Advance', deck: 'act' },
    ]).state;

    expect(state.investigators.map(({ locationId }) => state.cards[locationId!]!.code)).toEqual([
      codes.theGeistTrap,
      codes.miskatonicRiver,
    ]);
  });

  it.each<{
    version: string;
    josef: string;
    story: CampaignLog['story'];
    atTheTrap: CardCode[];
    neophytesInDeck: number;
  }>([
    {
      version: 'III',
      josef: 'alive and well',
      story: logWith([
        CIRCLE_STORY.sidedWithTheCoven,
        CIRCLE_STORY.hidTheirKnowledgeOfTheCoven,
        CIRCLE_STORY.keptTheirMementosHidden,
        CIRCLE_STORY.josefIsAlive,
      ]),
      atTheTrap: [codes.lodgeNeophyte, codes.josefMeiger],
      neophytesInDeck: 2,
    },
    {
      version: 'III',
      josef: 'rescued',
      story: logWith([
        CIRCLE_STORY.sidedWithTheCoven,
        CIRCLE_STORY.hidTheirKnowledgeOfTheCoven,
        CIRCLE_STORY.keptTheirMementosHidden,
        CIRCLE_STORY.rescuedJosef,
      ]),
      atTheTrap: [codes.lodgeNeophyte],
      neophytesInDeck: 2,
    },
    {
      version: 'IV',
      josef: 'alive and well',
      story: logWith([CIRCLE_STORY.sidedWithTheCoven, CIRCLE_STORY.josefIsAlive]),
      atTheTrap: [codes.josefMeiger],
      neophytesInDeck: 3,
    },
  ])(
    'spawns $atTheTrap at The Geist-Trap and shuffles in the rest of the Lodge when Beyond the Mist (v. $version) advances with Josef $josef',
    ({ story, atTheTrap, neophytesInDeck }) => {
      const state = runFrom(ctx, pastFatedSouls(started({ story })), [
        { type: 'Advance', deck: 'act' },
      ]).state;
      const deck = namesIn(ctx.cards, state, { kind: 'encounterDeck' });

      expect([
        codesAt(state, codes.theGeistTrap),
        deck.filter((name) => name === 'Lodge Neophyte').length,
        deck.includes('Keeper of Secrets'),
        deck.filter((name) => name === 'Mysteries of the Lodge').length,
      ]).toEqual([atTheTrap, neophytesInDeck, true, 2]);
    },
  );

  it.each<{ side: string; story: CampaignLog['story']; resolution: string }>([
    {
      side: 'the Lodge',
      story: logWith([CIRCLE_STORY.sidedWithTheLodge]),
      resolution: UNION_AND_DISILLUSION_RESOLUTIONS.bindingRite,
    },
    {
      side: 'the coven',
      story: logWith([CIRCLE_STORY.sidedWithTheCoven]),
      resolution: UNION_AND_DISILLUSION_RESOLUTIONS.brokenRite,
    },
  ])(
    'ends with $resolution when act 4 advances for investigators who sided with $side',
    ({ story, resolution }) => {
      const initial = pastFatedSouls(started({ story }));
      const state = runFrom(ctx, initial, [
        { type: 'Advance', deck: 'act' },
        { type: 'Advance', deck: 'act' },
      ]).state;

      expect([state.meta.ended, state.meta.resolution]).toEqual([true, resolution]);
    },
  );
});

describe("Union and Disillusion's agendas advancing", () => {
  it('defeats each investigator with 1 physical trauma when Crossroads of Fate advances, which ends the game without a resolution', () => {
    const initial = started();
    const state = runFrom(ctx, initial, [
      { type: 'Advance', deck: 'agenda', to: onlyCopyOf(initial, codes.crossroadsOfFate) },
      { type: 'Advance', deck: 'agenda' },
    ]).state;

    expect([
      state.meta.ended,
      state.meta.resolution,
      state.investigators.map(({ status, defeat }) => [status, defeat]),
    ]).toEqual([
      true,
      undefined,
      [
        ['defeated', { cause: 'cardEffect', trauma: 'physical' }],
        ['defeated', { cause: 'cardEffect', trauma: 'physical' }],
      ],
    ]);
  });
});

describe('Union and Disillusion resolutions', () => {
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
  /** The by-hand steps of the changes, by the last part of their text key. */
  const byHandIn = (changes: Changes) =>
    (changes ?? []).flatMap((change) =>
      change.kind === 'byHand' ? [change.textKey.split('.').at(-1)] : [],
    );

  /** The changes of `outcome` for a game whose log holds `story`. */
  function changesOf(outcome: ScenarioOutcome, story: CampaignLog['story'] = {}): Changes {
    // The game ends the same way for each row; the outcome passed in picks the steps.
    const ended = runFrom(ctx, started({ story }), [
      { type: 'EndScenario', resolution: UNION_AND_DISILLUSION_RESOLUTIONS.brokenRite },
    ]).state;
    return campaign.proposeResolution(ctx, ended, unionAndDisillusionResolutions, outcome);
  }

  const resolution = (id: ResolutionId): ScenarioOutcome => ({ kind: 'resolution', id });

  it.each<{
    ending: ResolutionId;
    records: string[];
    endsCampaign: boolean;
    byHand: string[];
  }>([
    {
      ending: UNION_AND_DISILLUSION_RESOLUTIONS.lodgeWins,
      records: [CIRCLE_STORY.trueWorkOfTheLodgeHasBegun],
      endsCampaign: true,
      byHand: [],
    },
    {
      ending: UNION_AND_DISILLUSION_RESOLUTIONS.sanfordTrickedYou,
      records: [CIRCLE_STORY.carlSanfordPossessesTheSecretsOfTheUniverse],
      endsCampaign: false,
      byHand: ['removePuzzleBox', 'missingPersons', 'upgradeDecks'],
    },
    {
      ending: UNION_AND_DISILLUSION_RESOLUTIONS.brokenRite,
      records: [CIRCLE_STORY.anetteMasonIsPossessedByEvil],
      endsCampaign: false,
      byHand: ['removePuzzleBox', 'missingPersons', 'upgradeDecks'],
    },
  ])(
    'records $records after $ending, ending the campaign: $endsCampaign, by hand: $byHand',
    ({ ending, records, endsCampaign, byHand }) => {
      const changes = changesOf(resolution(ending));

      expect([recordedIn(changes), endsTheCampaign(changes), byHandIn(changes)]).toEqual([
        records,
        endsCampaign,
        byHand,
      ]);
    },
  );

  /** What Resolution 1 proposes for a game whose log holds `story`, with `answers` given. */
  function bindingRiteWith(story: CampaignLog['story'], answers: readonly number[]) {
    const ended = runFrom(ctx, started({ story }), [
      { type: 'EndScenario', resolution: UNION_AND_DISILLUSION_RESOLUTIONS.bindingRite },
    ]).state;
    return campaign.askResolution(
      ctx,
      ended,
      unionAndDisillusionResolutions,
      resolution(UNION_AND_DISILLUSION_RESOLUTIONS.bindingRite),
      answers,
    );
  }

  it('asks investigators inducted into the Inner Circle and not deceiving the Lodge whether Carl Sanford is good', () => {
    const story = logWith([CIRCLE_STORY.inductedIntoTheInnerCircle]);

    expect(bindingRiteWith(story, [])).toEqual({
      kind: 'question',
      question: {
        questionKey: 'scenario.unionAndDisillusion.resolution.isSanfordGood.question',
        options: [
          'scenario.unionAndDisillusion.resolution.isSanfordGood.yes',
          'scenario.unionAndDisillusion.resolution.isSanfordGood.no',
        ],
      },
    });
  });

  it.each<{
    log: string;
    story: CampaignLog['story'];
    answers: number[];
    records: string[];
    endsCampaign: boolean;
  }>([
    {
      log: 'inducted, not deceiving, answering "Yes"',
      story: logWith([CIRCLE_STORY.inductedIntoTheInnerCircle]),
      answers: [0],
      records: [CIRCLE_STORY.trueWorkOfTheLodgeHasBegun],
      endsCampaign: true,
    },
    {
      log: 'inducted, not deceiving, answering "No"',
      story: logWith([CIRCLE_STORY.inductedIntoTheInnerCircle]),
      answers: [1],
      records: [CIRCLE_STORY.carlSanfordPossessesTheSecretsOfTheUniverse],
      endsCampaign: false,
    },
    {
      log: 'inducted and deceiving the Lodge, not asked',
      story: logWith([CIRCLE_STORY.inductedIntoTheInnerCircle, CIRCLE_STORY.deceivingTheLodge]),
      answers: [],
      records: [CIRCLE_STORY.carlSanfordPossessesTheSecretsOfTheUniverse],
      endsCampaign: false,
    },
    {
      log: 'not inducted, not asked',
      story: logWith([CIRCLE_STORY.sidedWithTheLodge]),
      answers: [],
      records: [CIRCLE_STORY.carlSanfordPossessesTheSecretsOfTheUniverse],
      endsCampaign: false,
    },
  ])(
    'Resolution 1 records $records, ending the campaign: $endsCampaign, $log',
    ({ story, answers, records, endsCampaign }) => {
      const proposal = bindingRiteWith(story, answers);
      const changes = proposal?.kind === 'changes' ? proposal.changes : undefined;

      expect([recordedIn(changes), endsTheCampaign(changes)]).toEqual([records, endsCampaign]);
    },
  );

  it.each<{ log: string; story: CampaignLog['story']; records: string }>([
    {
      log: 'the spell broken and Josef rescued',
      story: logWith([CIRCLE_STORY.witchesSpellWasBroken, CIRCLE_STORY.rescuedJosef], 3),
      records: CIRCLE_STORY.carlSanfordPossessesTheSecretsOfTheUniverse,
    },
    {
      log: 'the spell cast, Josef alive and 1 heretic unleashed',
      story: logWith([SPELL_CAST, CIRCLE_STORY.josefIsAlive], 1),
      records: CIRCLE_STORY.carlSanfordPossessesTheSecretsOfTheUniverse,
    },
    {
      log: 'the spell broken, Josef in the mist and 2 heretics unleashed',
      story: logWith(
        [CIRCLE_STORY.witchesSpellWasBroken, CIRCLE_STORY.josefDisappearedIntoTheMist],
        2,
      ),
      records: CIRCLE_STORY.anetteMasonIsPossessedByEvil,
    },
    {
      log: 'the spell broken, no Josef record and 2 heretics unleashed',
      story: logWith([CIRCLE_STORY.witchesSpellWasBroken], 2),
      records: CIRCLE_STORY.carlSanfordPossessesTheSecretsOfTheUniverse,
    },
    {
      log: 'the spell cast, Josef in the mist and 4 heretics unleashed',
      story: logWith([SPELL_CAST, CIRCLE_STORY.josefDisappearedIntoTheMist], 4),
      records: CIRCLE_STORY.anetteMasonIsPossessedByEvil,
    },
  ])('records $records when no resolution was reached with $log', ({ story, records }) => {
    expect(recordedIn(changesOf({ kind: 'noResolution' }, story))).toEqual([records]);
  });

  it.each<{ log: string; story: CampaignLog['story']; reminded: boolean }>([
    {
      log: 'sided with the coven, deceiving the Lodge and inducted into the Inner Circle',
      story: logWith([
        CIRCLE_STORY.sidedWithTheCoven,
        CIRCLE_STORY.deceivingTheLodge,
        CIRCLE_STORY.inductedIntoTheInnerCircle,
      ]),
      reminded: true,
    },
    {
      log: 'sided with the coven and deceiving the Lodge',
      story: logWith([CIRCLE_STORY.sidedWithTheCoven, CIRCLE_STORY.deceivingTheLodge]),
      reminded: false,
    },
  ])(
    'reminds to remove the [cultist] tokens after R4: $reminded, for investigators who $log',
    ({ story, reminded }) => {
      const changes = changesOf(resolution(UNION_AND_DISILLUSION_RESOLUTIONS.brokenRite), story);

      expect(byHandIn(changes).includes('removeCultistTokens')).toBe(reminded);
    },
  );
});

describe('Union and Disillusion Geists of the missing persons, spawned where tank and seeker stand', () => {
  const tank = investigatorId('tank');

  /**
   * Round 1's investigation phase, the setup's missing persons done by hand, the set-aside `fate`
   * card turned over to its Geist, which spawns at the Miskatonic River, where both start, and
   * engages tank.
   */
  function geistEngagesTank(fate: CardCode): PlayTable {
    const setup = scenario.compileSetup(ctx, {
      seed: 1,
      difficulty: 'standard',
      investigators: investigatorSeats(2),
    });
    const table = PlayTable.from(ctx, setup);
    table.play(answer('setupByHand:scenario.unionAndDisillusion.setup.missingPersons', 'done'));
    table.nextPhase();
    const enemy = instanceId(`${fate}#1`);
    table.play({ type: 'FlipCard', cardId: enemy });
    table.play({
      type: 'SpawnEnemy',
      enemyId: enemy,
      at: table.board.location(byName('Miskatonic River')).id,
    });
    table.play(answer(`engage:${enemy}`, tank));
    return table;
  }

  it('makes tank choose and discard 2 cards from hand, by hand, after Jerome Davids engages tank', () => {
    const table = geistEngagesTank(codes.jeromesFate);

    expect(table.events).toContainEqual(
      expect.objectContaining({
        type: 'CommandDeferred',
        command: expect.objectContaining({
          type: 'DiscardFromHand',
          investigatorId: tank,
          amount: 2,
        }),
      }),
    );
  });

  it('takes 2 of tank’s 5 resources after Valentino Rivas engages tank', () => {
    const table = geistEngagesTank(codes.valentinosFate);

    expect(table.board.investigator(tank).resources).toBe(3);
  });

  it('deals tank 1 damage after tank evades Penny White', () => {
    const table = geistEngagesTank(codes.pennysFate);
    table.startTurn(tank);
    table.evade(tank, instanceId(`${codes.pennysFate}#1`));
    table.takeWounds(tank);

    expect(table.board.investigator(tank).damage).toBe(1);
  });
});

describe('Union and Disillusion Eager for Death and Marked for Death, drawn by tank', () => {
  const tank = investigatorId('tank');
  const eagerForDeath = instanceId(`${codes.eagerForDeath}#1`);
  const markedForDeath = instanceId(`${codes.markedForDeath}#1`);

  /**
   * Round 1's investigation phase, tank holding `damage` damage and `horror` horror, drawing
   * `card` from the top of the encounter deck and resolving its revelation.
   */
  function tankDraws(
    card: InstanceId,
    { damage, horror }: { damage: number; horror: number },
  ): PlayTable {
    const setup = scenario.compileSetup(ctx, {
      seed: 1,
      difficulty: 'standard',
      investigators: investigatorSeats(2),
    });
    const table = PlayTable.from(ctx, setup);
    table.play(answer('setupByHand:scenario.unionAndDisillusion.setup.missingPersons', 'done'));
    table.nextPhase();
    if (damage > 0) table.takeDamage(tank, damage);
    if (horror > 0) table.takeHorror(tank, horror);
    table.play({ type: 'MoveCard', cardId: card, to: { kind: 'encounterDeck' }, index: 0 });
    table.drawEncounterCard(tank);
    table.resolveRevelation(card);
    return table;
  }

  it.each<{ damage: number; difficulty: number }>([
    { damage: 0, difficulty: 2 },
    { damage: 3, difficulty: 5 },
  ])(
    'tests tank’s willpower against $difficulty for Eager for Death with $damage damage on tank',
    ({ damage, difficulty }) => {
      const table = tankDraws(eagerForDeath, { damage, horror: 0 });

      expect(table.state.pending[0]?.skillTest).toMatchObject({ skill: 'willpower', difficulty });
    },
  );

  it.each<{ horror: number; difficulty: number }>([
    { horror: 0, difficulty: 2 },
    { horror: 2, difficulty: 4 },
  ])(
    'tests tank’s agility against $difficulty for Marked for Death with $horror horror on tank',
    ({ horror, difficulty }) => {
      const table = tankDraws(markedForDeath, { damage: 0, horror });

      expect(table.state.pending[0]?.skillTest).toMatchObject({ skill: 'agility', difficulty });
    },
  );

  it.each<{ name: string; card: InstanceId; wounds: { damage: number; horror: number } }>([
    { name: 'Eager for Death', card: eagerForDeath, wounds: { damage: 0, horror: 2 } },
    { name: 'Marked for Death', card: markedForDeath, wounds: { damage: 2, horror: 0 } },
  ])('gives tank $wounds for a failed test of $name', ({ card, wounds }) => {
    const table = tankDraws(card, { damage: 0, horror: 0 });
    table.resolveTest('fail');
    table.takeWounds(tank);

    expect(table.board.investigator(tank)).toMatchObject(wounds);
  });
});

describe('Union and Disillusion Whippoorwill, at the Miskatonic River with tank and seeker', () => {
  const tank = investigatorId('tank');
  const seeker = investigatorId('seeker');
  const whippoorwill = instanceId(`${codes.whippoorwill}#1`);

  it('gives tank and seeker there -1 to each skill', () => {
    const table = PlayTable.from(
      ctx,
      scenario.compileSetup(ctx, {
        seed: 1,
        difficulty: 'standard',
        investigators: investigatorSeats(2),
      }),
    );
    table.play(answer('setupByHand:scenario.unionAndDisillusion.setup.missingPersons', 'done'));
    const before = table.board.perInvestigator('skillValues');
    table.play({
      type: 'SpawnEnemy',
      enemyId: whippoorwill,
      at: table.board.location(byName('Miskatonic River')).id,
    });
    const lessOne = (skills: Readonly<Record<SkillName, number>>) => ({
      willpower: skills.willpower - 1,
      intellect: skills.intellect - 1,
      combat: skills.combat - 1,
      agility: skills.agility - 1,
    });

    expect(table.board.perInvestigator('skillValues')).toEqual({
      [tank]: lessOne(before[tank]!),
      [seeker]: lessOne(before[seeker]!),
    });
  });
});

describe("Union and Disillusion Psychopomp's Song and Death Approaches, drawn by tank", () => {
  const tank = investigatorId('tank');
  const seeker = investigatorId('seeker');
  const psychopompsSong = instanceId('05269#1');
  const deathApproaches = instanceId('05270#1');

  /**
   * Round 1's investigation phase, tank drawing `card` from the top of the encounter deck and
   * resolving it, then adding it to the threat area of `holder`.
   */
  function tankDraws(card: InstanceId, holder: InvestigatorId = tank): PlayTable {
    const setup = scenario.compileSetup(ctx, {
      seed: 1,
      difficulty: 'standard',
      investigators: investigatorSeats(2),
    });
    const table = PlayTable.from(ctx, setup);
    table.play(answer('setupByHand:scenario.unionAndDisillusion.setup.missingPersons', 'done'));
    table.nextPhase();
    table.play({ type: 'MoveCard', cardId: card, to: { kind: 'encounterDeck' }, index: 0 });
    table.drawEncounterCard(tank);
    table.resolveRevelation(card);
    table.play(answer(`pick:${card}`, holder));
    return table;
  }

  it.each<{ name: string; card: InstanceId; holder: InvestigatorId }>([
    { name: "Psychopomp's Song", card: psychopompsSong, holder: seeker },
    { name: 'Death Approaches', card: deathApproaches, holder: tank },
  ])('adds $name to the threat area of $holder, whom tank picks', ({ card, holder }) => {
    const table = tankDraws(card, holder);

    expect(table.state.cards[card]?.zone).toEqual({ kind: 'threatArea', investigatorId: holder });
  });

  it.each<{ name: string; card: InstanceId; dealt: 'damage' | 'horror' }>([
    { name: "Psychopomp's Song", card: psychopompsSong, dealt: 'damage' },
    { name: 'Death Approaches', card: deathApproaches, dealt: 'horror' },
  ])('turns 1 $dealt on tank into 3 and discards $name', ({ card, dealt }) => {
    const table = tankDraws(card);

    if (dealt === 'damage') table.takeDamage(tank, 1);
    else table.takeHorror(tank, 1);

    expect(table.board.investigator(tank)[dealt]).toBe(3);
    expect(table.state.cards[card]?.zone).toEqual({ kind: 'encounterDiscard' });
  });
});
