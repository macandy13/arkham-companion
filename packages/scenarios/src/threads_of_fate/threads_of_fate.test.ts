import { describe, expect, it } from 'vitest';
import {
  targetOption,
  campaign,
  cardCode,
  cardDbWith,
  trait,
  cardsInZones,
  cardStats,
  decisionId,
  effectiveValue,
  emptyState,
  execute,
  instanceId,
  investigatorId,
  neighbours,
  placeCluesOn,
  scenario,
  type CampaignInvestigator,
  type CardCode,
  type Command,
  type GameState,
  type InstanceId,
  type InvestigatorId,
  type GridCell,
  type ScenarioContext,
  type SkillName,
  type CampaignLog,
  type ChaosToken,
  type Event,
  type Zone,
} from '@arkham/engine';
import {
  answer,
  codesIn,
  daisyMember,
  makeCampaignLog,
  namesIn,
  rejectionFrom,
  resolutionSummary,
  rolandMember,
  runFrom,
  stateAfter,
  tokensOf,
  wendyMember,
  withDecisionsAnswered as decisionsAnswered,
} from '@arkham/engine/test/utils';
import {
  ICHTACAS_DESTINATION,
  ICHTACAS_PREY,
  THREADS_OF_FATE_MAP,
  FORGOTTEN_AGE_CODES,
  FORGOTTEN_AGE_STORY,
  MIDNIGHT_MASKS_CODES,
  THREADS_OF_FATE_CODES,
  THREADS_OF_FATE_RESOLUTIONS,
  threadsOfFate,
  threadsOfFateCards,
  threadsOfFateResolutions,
} from '../index';
import { daisyWalker, rolandBanks, wendyAdams, zealotInvestigatorCards } from '../investigators';

const ctx: ScenarioContext = {
  cards: cardDbWith(threadsOfFateCards, zealotInvestigatorCards),
  scenario: threadsOfFate,
};
const codes = THREADS_OF_FATE_CODES;
const arkham = MIDNIGHT_MASKS_CODES;
const story = FORGOTTEN_AGE_STORY;
const roland = investigatorId('roland');
const daisy = investigatorId('daisy');
const wendy = investigatorId('wendy');
const yes = { kind: 'flag', value: true } as const;
/** The players' answers to the setup's question about Alejandro. */
type AlejandroChoice =
  'scenario.threadsOfFate.setup.goToThePolice' | 'scenario.threadsOfFate.setup.searchAlone';
/** The players' answers to the setup's question to Ichtaca. */
type IchtacaChoice =
  'scenario.threadsOfFate.setup.stopHer' | 'scenario.threadsOfFate.setup.letHerGo';
/** The players' answers to whether they forge their own path. */
type OwnPathChoice =
  'scenario.threadsOfFate.setup.beWary' | 'scenario.threadsOfFate.setup.listenAfterAll';
/** The log's story records a test starts from. */
type StoryRecords = CampaignLog['story'];
/** A log where the investigators gave the relic to Alejandro at Expedition's End. */
const relicWithAlejandro: StoryRecords = { [story.gaveRelicToAlejandro]: yes };

/**
 * Roland's and Daisy's game of Threads of Fate, Roland leading, in a campaign whose log holds
 * `records` (by default the relic given to Alejandro), Roland having earned `earnedCards`, the
 * players answering the setup's questions with `ichtaca`, `alejandro` and, when asked, `ownPath`,
 * the setup's by-hand step done.
 */
function started({
  records = relicWithAlejandro,
  earnedCards = [],
  ichtaca = 'scenario.threadsOfFate.setup.stopHer',
  ownPath,
  alejandro = 'scenario.threadsOfFate.setup.searchAlone',
  chaosBag,
  withWendy = false,
  seed = 1,
}: {
  records?: StoryRecords;
  chaosBag?: readonly ChaosToken[];
  earnedCards?: readonly CardCode[];
  ichtaca?: IchtacaChoice;
  ownPath?: OwnPathChoice;
  alejandro?: AlejandroChoice;
  /** Wendy Adams takes a third seat. */
  withWendy?: boolean;
  seed?: number;
} = {}): GameState {
  const member: CampaignInvestigator = { ...rolandMember, earnedCards };
  const setup = scenario.compileSetup(ctx, {
    seed,
    investigators: [
      { id: roland, code: rolandBanks.code },
      { id: daisy, code: daisyWalker.code },
      ...(withWendy ? [{ id: wendy, code: wendyAdams.code }] : []),
    ],
    campaign: makeCampaignLog({
      investigators: [member, daisyMember, ...(withWendy ? [wendyMember] : [])],
      story: records,
      ...(chaosBag && { chaosBag }),
      scenarioIds: [threadsOfFate.id],
    }),
    choices: {
      'scenario.threadsOfFate.setup.ichtaca': ichtaca,
      'scenario.threadsOfFate.setup.alejandro': alejandro,
      ...(ownPath && { 'scenario.threadsOfFate.setup.ownPath': ownPath }),
    },
  });
  return stateAfter(
    ctx,
    execute(ctx, emptyState(), setup).state,
    answer('setupByHand:scenario.threadsOfFate.setup.fromTheDecks', 'done'),
  );
}

describe('Threads of Fate setup', () => {
  it('puts Arkham’s seven locations into play with Roland in Rivertown', () => {
    const state = started();

    expect(
      namesIn(ctx.cards, state, { kind: 'location', mapId: THREADS_OF_FATE_MAP }).sort(),
    ).toEqual([
      'Curiositie Shoppe',
      'Downtown',
      'Easttown',
      'Miskatonic University',
      'Northside',
      'Rivertown',
      "Velma's Diner",
    ]);
    expect(state.investigators[0]?.locationId).toBe(instanceId(`${arkham.rivertown}#1`));
  });

  it.each([
    { from: arkham.easttown, to: codes.velmasDiner },
    { from: codes.velmasDiner, to: arkham.easttown },
    { from: arkham.northside, to: codes.curiositieShoppe },
    { from: codes.curiositieShoppe, to: arkham.northside },
  ])('connects $from to $to', ({ from, to }) => {
    const state = started();

    expect(neighbours(ctx, state, instanceId(`${from}#1`))).toContain(instanceId(`${to}#1`));
  });

  it('sets aside the Town Hall, Ichtaca, the Expedition Journal, Alejandro Vela and the Relic of Ages', () => {
    expect(namesIn(ctx.cards, started(), { kind: 'setAside' }).sort()).toEqual(
      expect.arrayContaining([
        'Alejandro Vela',
        'Expedition Journal',
        'Ichtaca',
        'Relic of Ages',
        'Town Hall',
      ]),
    );
  });

  it('builds the encounter deck of 30 with only False Lead and Hunting Shadow of The Midnight Masks', () => {
    const deck = namesIn(ctx.cards, started(), { kind: 'encounterDeck' }).sort();

    expect(deck).toHaveLength(30);
    expect(deck.filter((name) => name === 'Hunting Shadow')).toHaveLength(3);
    expect(deck.filter((name) => name === 'False Lead')).toHaveLength(2);
    expect(deck).toContain('Brotherhood Cultist');
    expect(deck).not.toContain('The Masked Hunter');
    expect(deck).not.toContain('Harlan Earnstone');
  });
});

describe('Threads of Fate introduction', () => {
  const key = (name: string) => `scenario.threadsOfFate.setup.${name}`;
  /** The questions the setup asks Roland and Daisy given `campaign` (none: standalone) and `choices`. */
  function asked(campaign: CampaignLog | undefined, choices: Record<string, string>): string[] {
    const facts = scenario.setupFacts(threadsOfFate, {
      ...(campaign && { campaign }),
      difficulty: 'standard',
      playerCount: 2,
    });
    return scenario
      .setupChoicesOf(threadsOfFate.setup, { facts, choices })
      .map((question) => question.key);
  }
  const logWith = (records: StoryRecords) =>
    makeCampaignLog({ investigators: [rolandMember, daisyMember], story: records });

  it.each<{
    game: string;
    campaign: CampaignLog | undefined;
    choices: Record<string, string>;
    questions: string[];
  }>([
    {
      game: 'a standalone game, before any answer',
      campaign: undefined,
      choices: {},
      questions: [key('relic'), key('ichtaca'), key('alejandro')],
    },
    {
      game: 'a standalone game with the relic hidden with Harlan and Ichtaca let go',
      campaign: undefined,
      choices: { [key('relic')]: key('relicWithHarlan'), [key('ichtaca')]: key('letHerGo') },
      questions: [key('relic'), key('ichtaca'), key('ownPath'), key('alejandro')],
    },
    {
      game: 'a campaign whose log gave the relic to Alejandro, Ichtaca let go',
      campaign: logWith({ [story.gaveRelicToAlejandro]: yes }),
      choices: { [key('ichtaca')]: key('letHerGo') },
      questions: [key('ichtaca'), key('alejandro')],
    },
    {
      game: 'a campaign whose log says Alejandro recovered the relic',
      campaign: logWith({ [story.alejandroRecoveredTheRelic]: yes }),
      choices: {},
      questions: [key('ichtaca'), key('alejandro')],
    },
    {
      game: 'a campaign whose log gave the relic to Harlan, Ichtaca stopped',
      campaign: logWith({ [story.gaveRelicToHarlan]: yes }),
      choices: { [key('ichtaca')]: key('stopHer') },
      questions: [key('ichtaca'), key('alejandro')],
    },
    {
      game: 'a campaign whose log gave the relic to Harlan, Ichtaca let go',
      campaign: logWith({ [story.gaveRelicToHarlan]: yes }),
      choices: { [key('ichtaca')]: key('letHerGo') },
      questions: [key('ichtaca'), key('ownPath'), key('alejandro')],
    },
  ])('asks $questions in $game', ({ campaign, choices, questions }) => {
    expect(asked(campaign, choices)).toEqual(questions);
  });

  it.each<{
    answers: string;
    records: StoryRecords;
    ichtaca: IchtacaChoice;
    ownPath?: OwnPathChoice;
    bag: ChaosToken[];
    logged: StoryRecords;
  }>([
    {
      answers: 'stop Ichtaca',
      records: relicWithAlejandro,
      ichtaca: 'scenario.threadsOfFate.setup.stopHer',
      bag: ['0', 'cultist', 'tablet', 'tablet', 'cultist'],
      logged: {},
    },
    {
      answers: 'let her go with the relic at the museum',
      records: relicWithAlejandro,
      ichtaca: 'scenario.threadsOfFate.setup.letHerGo',
      bag: ['0', 'cultist', 'tablet', 'tablet'],
      logged: {},
    },
    {
      answers: 'let her go with the relic hidden with Harlan and are wary',
      records: { [story.gaveRelicToHarlan]: yes },
      ichtaca: 'scenario.threadsOfFate.setup.letHerGo',
      ownPath: 'scenario.threadsOfFate.setup.beWary',
      bag: ['0', 'elderThing'],
      logged: { [story.forgingOwnPath]: yes },
    },
    {
      answers: 'let her go with the relic hidden with Harlan and listen after all',
      records: { [story.gaveRelicToHarlan]: yes },
      ichtaca: 'scenario.threadsOfFate.setup.letHerGo',
      ownPath: 'scenario.threadsOfFate.setup.listenAfterAll',
      bag: ['0', 'cultist', 'tablet', 'tablet'],
      logged: {},
    },
  ])(
    'leaves the bag of 0, cultist and 2 tablets as $bag for the campaign, logging $logged, when the players $answers',
    ({ records, ichtaca, ownPath, bag, logged }) => {
      const state = started({
        records,
        ichtaca,
        ...(ownPath && { ownPath }),
        chaosBag: ['0', 'cultist', 'tablet', 'tablet'],
      });

      expect(state.chaosBag).toEqual(bag);
      expect(state.storyRecordedInGame ?? []).toEqual(Object.keys(logged));
      expect(state.campaign?.story[story.listenedToIchtaca]).toBeUndefined();
      expect(state.campaign?.story[story.ichtacaLeftWithoutYou]).toBeUndefined();
    },
  );

  it('builds the "a/b" deck of the relic hidden with Harlan in a standalone game that says so, the bag left as it is', () => {
    const setup = scenario.compileSetup(ctx, {
      seed: 1,
      difficulty: 'standard',
      investigators: [{ id: roland, code: rolandBanks.code }],
      choices: {
        [key('relic')]: key('relicWithHarlan'),
        [key('ichtaca')]: key('letHerGo'),
        [key('ownPath')]: key('beWary'),
        [key('alejandro')]: key('searchAlone'),
      },
    });
    const state = execute(ctx, emptyState(), setup).state;

    expect(codesIn(state, { kind: 'actDeck' })[0]).toBe(codes.harlanIsInDanger);
    expect(state.chaosBag).toEqual(threadsOfFate.chaosBag.standard);
    expect(state.campaign).toBeUndefined();
  });
});

describe('Threads of Fate act decks', () => {
  /** The three act decks, top first: "a/b", "c/d" and "e/f". */
  function actDecks(state: GameState): string[][] {
    return [
      codesIn(state, { kind: 'actDeck' }),
      codesIn(state, { kind: 'actDeck', number: 2 }),
      codesIn(state, { kind: 'actDeck', number: 3 }),
    ];
  }

  /** The different versions of one act deck that setups with seeds 1 to 8 build, sorted. */
  function versionsBuilt(deckOf: (seed: number) => string[]): string[][] {
    const decks = [1, 2, 3, 4, 5, 6, 7, 8].map((seed) => deckOf(seed).join(' '));
    return [...new Set(decks)].sort().map((deck) => deck.split(' '));
  }

  it.each<{ gaveTheRelicTo: string; records: StoryRecords; versions: CardCode[][] }>([
    {
      gaveTheRelicTo: 'Harlan',
      records: { [story.gaveRelicToHarlan]: yes },
      versions: [
        [codes.harlanIsInDanger, codes.harlansCurseSafekeeping, codes.findTheRelic],
        [codes.harlanIsInDanger, codes.harlansCurseCursed, codes.recoverTheRelic],
      ],
    },
    {
      gaveTheRelicTo: 'Alejandro',
      records: { [story.gaveRelicToAlejandro]: yes },
      versions: [
        [codes.theRelicIsMissing, codes.atTheExhibitTownHall, codes.findTheRelic],
        [codes.theRelicIsMissing, codes.atTheExhibitCultist, codes.recoverTheRelic],
      ],
    },
  ])(
    'builds the "a/b" deck of either of two versions when they gave the relic to $gaveTheRelicTo',
    ({ records, versions }) => {
      expect(versionsBuilt((seed) => actDecks(started({ records, seed }))[0]!)).toEqual(
        [...versions].sort(),
      );
    },
  );

  it.each<{ choice: AlejandroChoice; versions: CardCode[][] }>([
    {
      choice: 'scenario.threadsOfFate.setup.goToThePolice',
      versions: [
        [codes.missingPersons, codes.atTheStationNightgaunt, codes.alejandrosPlight],
        [codes.missingPersons, codes.atTheStationTrainTracks, codes.alejandrosPrison],
      ],
    },
    {
      choice: 'scenario.threadsOfFate.setup.searchAlone',
      versions: [
        [codes.searchForAlejandro, codes.friendsInHighPlacesTownHall, codes.alejandrosPrison],
        [codes.searchForAlejandro, codes.friendsInHighPlacesConspirator, codes.alejandrosPlight],
      ],
    },
  ])(
    'builds the "c/d" deck of either of two versions when the players $choice',
    ({ choice, versions }) => {
      expect(versionsBuilt((seed) => actDecks(started({ alejandro: choice, seed }))[1]!)).toEqual(
        [...versions].sort(),
      );
    },
  );

  it.each<{ ichtaca: IchtacaChoice; versions: CardCode[][] }>([
    {
      ichtaca: 'scenario.threadsOfFate.setup.stopHer',
      versions: [
        [codes.theGuardiansInquiry, codes.strangeRelicsConspirator, codes.theBrotherhoodIsRevealed],
        [codes.theGuardiansInquiry, codes.strangeRelicsDestinations, codes.strangeOccurrences],
      ],
    },
    {
      ichtaca: 'scenario.threadsOfFate.setup.letHerGo',
      versions: [
        [codes.trialOfTheHuntress, codes.theCaveOfDarknessPrey, codes.theBrotherhoodIsRevealed],
        [codes.trialOfTheHuntress, codes.theCaveOfDarknessTunnels, codes.strangeOccurrences],
      ],
    },
  ])(
    'builds the "e/f" deck of either of two versions when the players $ichtaca',
    ({ ichtaca, versions }) => {
      expect(versionsBuilt((seed) => actDecks(started({ ichtaca, seed }))[2]!)).toEqual(
        [...versions].sort(),
      );
    },
  );

  it.each<{ records: StoryRecords; ichtaca: IchtacaChoice; reverseSide: string }>([
    {
      records: { [story.gaveRelicToHarlan]: yes },
      ichtaca: 'scenario.threadsOfFate.setup.stopHer',
      reverseSide: 'Harlan Earnstone',
    },
    {
      records: relicWithAlejandro,
      ichtaca: 'scenario.threadsOfFate.setup.stopHer',
      reverseSide: 'Eztli Exhibit',
    },
    {
      records: relicWithAlejandro,
      ichtaca: 'scenario.threadsOfFate.setup.stopHer',
      reverseSide: 'Maria DeSilva',
    },
    {
      records: relicWithAlejandro,
      ichtaca: 'scenario.threadsOfFate.setup.letHerGo',
      reverseSide: 'Black Cave',
    },
  ])('sets aside the $reverseSide an act 1 turns into', ({ records, ichtaca, reverseSide }) => {
    expect(namesIn(ctx.cards, started({ records, ichtaca }), { kind: 'setAside' })).toContain(
      reverseSide,
    );
  });
});

describe('Threads of Fate resolution', () => {
  type Thread = 'relic' | 'alejandro' | 'ichtaca';
  /** Each deck's act 1 and act 3, both versions: setup put one of each pair into the deck. */
  const actsOf: Record<Thread, { first: CardCode[]; last: CardCode[] }> = {
    relic: {
      first: [codes.theRelicIsMissing, codes.harlanIsInDanger],
      last: [codes.findTheRelic, codes.recoverTheRelic],
    },
    alejandro: {
      first: [codes.searchForAlejandro, codes.missingPersons],
      last: [codes.alejandrosPrison, codes.alejandrosPlight],
    },
    ichtaca: {
      first: [codes.trialOfTheHuntress, codes.theGuardiansInquiry],
      last: [codes.strangeOccurrences, codes.theBrotherhoodIsRevealed],
    },
  };

  /**
   * The game, `started` with `options` (by default letting Ichtaca go, so the bag stays as it
   * is), ended with no resolution after the decks of `completed`
   * threads were completed: their act 1 and act 3 left the game as they advanced (an act 1 earns a
   * point of experience).
   */
  function endedHaving(
    completed: readonly Thread[],
    options: Parameters<typeof started>[0] = {},
  ): GameState {
    const acts = completed.flatMap((thread) => [...actsOf[thread].first, ...actsOf[thread].last]);
    const begun = started({ ichtaca: 'scenario.threadsOfFate.setup.letHerGo', ...options });
    const state = Object.values(begun.cards)
      .filter((card) => acts.includes(card.code))
      .reduce(
        (game, card) =>
          stateAfter(ctx, game, { type: 'MoveCard', cardId: card.id, to: { kind: 'outOfGame' } }),
        begun,
      );
    return { ...state, meta: { ...state.meta, ended: true } };
  }

  /** What Resolution 1 proposes for `game`, in short (`resolutionSummary`). */
  function proposed(game: GameState): string[] {
    return resolutionSummary(
      campaign.proposeResolution(ctx, game, threadsOfFateResolutions, { kind: 'noResolution' }),
    );
  }

  it('reads no resolution as Resolution 1', () => {
    expect(threadsOfFateResolutions.none).toBe(
      threadsOfFateResolutions.byId[THREADS_OF_FATE_RESOLUTIONS.backAtYourHouse],
    );
  });

  it('finds the relic, rescues Alejandro and forges a bond with Ichtaca when all three decks were completed, 3 experience each for their act 1s', () => {
    expect(proposed(endedHaving(['relic', 'alejandro', 'ichtaca']))).toEqual([
      `${story.foundTheMissingRelic}: true`,
      'choice of EarnCard',
      `${story.rescuedAlejandro}: true`,
      'choice of EarnCard',
      `${story.forgedABondWithIchtaca}: true`,
      'choice of EarnCard',
      `EarnCard ${codes.expeditionJournal}`,
      'AwardXp 3',
      'AwardXp 3',
    ]);
  });

  it('records each thread as unfinished, with no experience, when no deck was completed, and has Roland remove his Alejandro and relic', () => {
    const game = endedHaving([], { earnedCards: [codes.alejandroVela, codes.relicOfAges] });

    expect(proposed(game)).toEqual([
      `${story.relicIsMissing}: true`,
      'scenario.threadsOfFate.resolution.removeRelic',
      `${story.alejandroIsMissing}: true`,
      'scenario.threadsOfFate.resolution.removeAlejandro',
      `${story.ichtacaIsInTheDark}: true`,
      `EarnCard ${codes.expeditionJournal}`,
    ]);
  });

  it('offers nobody the relic and Alejandro Roland already has', () => {
    const game = endedHaving(['relic', 'alejandro'], {
      earnedCards: [codes.alejandroVela, codes.relicOfAges],
    });

    expect(proposed(game)).toEqual([
      `${story.foundTheMissingRelic}: true`,
      `${story.rescuedAlejandro}: true`,
      `${story.ichtacaIsInTheDark}: true`,
      `EarnCard ${codes.expeditionJournal}`,
      'AwardXp 2',
      'AwardXp 2',
    ]);
  });

  it('gives 2 experience instead of Alejandro and Ichtaca to investigators who hid the relic with Harlan, let Ichtaca go and forge their own path, writing that path and the elder thing into the log', () => {
    const game = endedHaving(['alejandro', 'ichtaca'], {
      records: { [story.gaveRelicToHarlan]: yes },
      ichtaca: 'scenario.threadsOfFate.setup.letHerGo',
      ownPath: 'scenario.threadsOfFate.setup.beWary',
    });

    expect(proposed(game)).toEqual([
      `${story.forgingOwnPath}: true`,
      'AddChaosToken elderThing',
      `${story.relicIsMissing}: true`,
      `${story.rescuedAlejandro}: true`,
      'AwardXp 2',
      'AwardXp 2',
      `${story.forgedABondWithIchtaca}: true`,
      'AwardXp 2',
      'AwardXp 2',
      `EarnCard ${codes.expeditionJournal}`,
      'AwardXp 2',
      'AwardXp 2',
    ]);
  });
});

describe('Threads of Fate agendas', () => {
  it.each([1, 2])(
    'shuffles the encounter discard pile into the encounter deck as agenda %i advances',
    (stage) => {
      const atStage =
        stage === 1 ? started() : stateAfter(ctx, started(), { type: 'Advance', deck: 'agenda' });
      const falseLead = Object.values(atStage.cards).find(
        (card) => cardStats(ctx.cards, card.code).name === 'False Lead',
      )!;
      const discarded = stateAfter(ctx, atStage, {
        type: 'MoveCard',
        cardId: falseLead.id,
        to: { kind: 'encounterDiscard' },
      });

      const advanced = stateAfter(ctx, discarded, { type: 'Advance', deck: 'agenda' });

      expect(codesIn(advanced, { kind: 'encounterDiscard' })).toEqual([]);
      expect(codesIn(advanced, { kind: 'encounterDeck' })).toContain(falseLead.code);
    },
  );

  it('defeats Roland and Daisy with 1 mental trauma each as agenda 3 advances', () => {
    const atAgenda3 = stateAfter(
      ctx,
      started(),
      { type: 'Advance', deck: 'agenda' },
      { type: 'Advance', deck: 'agenda' },
    );

    const { state, events } = runFrom(ctx, atAgenda3, [{ type: 'Advance', deck: 'agenda' }]);

    expect(events.filter((event) => event.type === 'InvestigatorDefeated')).toEqual([
      {
        type: 'InvestigatorDefeated',
        investigatorId: roland,
        cause: 'cardEffect',
        trauma: 'mental',
      },
      {
        type: 'InvestigatorDefeated',
        investigatorId: daisy,
        cause: 'cardEffect',
        trauma: 'mental',
      },
    ]);
    expect(state.meta.ended).toBe(true);
  });
});

describe('Threads of Fate act 1 reverse sides', () => {
  /** An act 1 of act deck `deck` (the first when left out) in `game`, and what it puts into play. */
  type PlacingAct = {
    act: string;
    game: () => GameState;
    deck?: 2 | 3;
    location: CardCode;
    cell: GridCell;
    /** Its printed clues, for Roland and Daisy. */
    clues: number;
  };
  it.each<PlacingAct>([
    {
      act: 'The Relic Is Missing!',
      game: () => started({ records: relicWithAlejandro }),
      location: codes.eztliExhibit,
      cell: { column: 4, row: 6 },
      clues: 4,
    },
    {
      act: 'Missing Persons',
      game: () => started({ alejandro: 'scenario.threadsOfFate.setup.goToThePolice' }),
      deck: 2,
      location: codes.arkhamPoliceStation,
      cell: { column: 14, row: 3 },
      clues: 4,
    },
    {
      act: 'Trial of the Huntress',
      game: () => started({ ichtaca: 'scenario.threadsOfFate.setup.letHerGo' }),
      deck: 3,
      location: codes.blackCave,
      cell: { column: 12, row: 6 },
      clues: 4,
    },
  ])(
    'puts its location into play on the map, revealed with its $clues clues, as $act advances',
    ({ game, deck, location, cell, clues }) => {
      const advanced = stateAfter(ctx, game(), {
        type: 'Advance',
        deck: 'act',
        ...(deck && { number: deck }),
      });

      const placed = instanceId(`${location}#1`);
      expect(advanced.cards[placed]).toMatchObject({
        zone: { kind: 'location', mapId: THREADS_OF_FATE_MAP },
        faceUp: true,
        tokens: { clue: clues },
      });
      expect(advanced.board.maps[THREADS_OF_FATE_MAP]?.layout[placed]).toEqual(cell);
    },
  );

  it('connects Easttown to the Arkham Police Station as Missing Persons puts it into play', () => {
    const game = started({ alejandro: 'scenario.threadsOfFate.setup.goToThePolice' });

    const advanced = stateAfter(ctx, game, { type: 'Advance', deck: 'act', number: 2 });

    expect(neighbours(ctx, advanced, instanceId(`${arkham.easttown}#1`))).toContain(
      instanceId(`${codes.arkhamPoliceStation}#1`),
    );
  });

  it.each<{
    act: string;
    game: () => GameState;
    deck?: 2 | 3;
    bystander: CardCode;
    location: CardCode;
  }>([
    {
      act: 'Harlan Is in Danger!',
      game: () => started({ records: { [story.gaveRelicToHarlan]: yes } }),
      bystander: codes.harlanEarnstone,
      location: arkham.easttown,
    },
    {
      act: 'Search for Alejandro',
      game: () => started({ alejandro: 'scenario.threadsOfFate.setup.searchAlone' }),
      deck: 2,
      bystander: codes.henryDeveau,
      location: codes.velmasDiner,
    },
    {
      act: "The Guardian's Inquiry",
      game: () => started({ ichtaca: 'scenario.threadsOfFate.setup.stopHer' }),
      deck: 3,
      bystander: codes.mariaDeSilva,
      location: codes.curiositieShoppe,
    },
  ])(
    'puts its Bystander into play at its location as $act advances',
    ({ game, deck, bystander, location }) => {
      const advanced = stateAfter(ctx, game(), {
        type: 'Advance',
        deck: 'act',
        ...(deck && { number: deck }),
      });

      expect(advanced.cards[instanceId(`${bystander}#1`)]?.zone).toEqual({
        kind: 'atLocation',
        locationId: instanceId(`${location}#1`),
      });
    },
  );
});

/**
 * The first of the games `started` with `choices` and seeds 1 to 8 whose act decks hold each of
 * `acts`: the act 2s are picked at random, so the seed decides which version a deck holds.
 */
function startedWithActs(
  acts: readonly CardCode[],
  choices: Omit<Parameters<typeof started>[0], 'seed'> = {},
): GameState {
  for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
    const game = started({ ...choices, seed });
    const inDecks = ([undefined, 2, 3] as const).flatMap((number) =>
      codesIn(game, { kind: 'actDeck', ...(number && { number }) }),
    );
    if (acts.every((act) => inDecks.includes(act))) return game;
  }
  throw new Error(`no seed from 1 to 8 builds act decks with ${acts.join(', ')}`);
}

/**
 * Advances act deck `number` (1, the first, when left out) `times` times. A back that has the
 * investigators draw encounter cards (The Cave of Darkness, Strange Relics) may leave their
 * revelations asking something: each is answered with its first option, as these tests are about
 * the acts, not the cards drawn (the draws have tests of their own).
 */
function advanceActs(game: GameState, times: number, number?: 2 | 3): GameState {
  const advance = { type: 'Advance', deck: 'act', ...(number && { number }) } as const;
  return Array.from({ length: times }).reduce<GameState>(
    (advanced) => withDecisionsAnswered(stateAfter(ctx, advanced, advance)),
    game,
  );
}

/** `game` with each pending decision answered with its first option, until none is left. */
function withDecisionsAnswered(game: GameState): GameState {
  return decisionsAnswered(ctx, game);
}

describe('Threads of Fate act 2 reverse sides', () => {
  /** An act 2 of act deck `deck` (the first when left out), and what its back attaches where. */
  type AttachingAct = {
    act: string;
    code: CardCode;
    choices: Omit<Parameters<typeof started>[0], 'seed'>;
    deck?: 2 | 3;
    asset: CardCode;
    location: CardCode;
  };
  it.each<AttachingAct>([
    {
      act: 'At the Exhibit (Town Hall)',
      code: codes.atTheExhibitTownHall,
      choices: { records: relicWithAlejandro },
      asset: codes.relicOfAges,
      location: codes.townHall,
    },
    {
      act: "Harlan's Curse (safekeeping)",
      code: codes.harlansCurseSafekeeping,
      choices: { records: { [story.gaveRelicToHarlan]: yes } },
      asset: codes.relicOfAges,
      location: codes.curiositieShoppe,
    },
    {
      act: 'At the Station (Train Tracks)',
      code: codes.atTheStationTrainTracks,
      choices: { alejandro: 'scenario.threadsOfFate.setup.goToThePolice' },
      deck: 2,
      asset: codes.alejandroVela,
      location: codes.trainTracks,
    },
    {
      act: 'Friends in High Places (Town Hall)',
      code: codes.friendsInHighPlacesTownHall,
      choices: { alejandro: 'scenario.threadsOfFate.setup.searchAlone' },
      deck: 2,
      asset: codes.alejandroVela,
      location: codes.townHall,
    },
  ])(
    'attaches its story asset to its location in play as $act advances',
    ({ code, choices, deck, asset, location }) => {
      const game = advanceActs(startedWithActs([code], choices), 1, deck);

      const advanced = advanceActs(game, 1, deck);

      const host = instanceId(`${location}#1`);
      expect(advanced.cards[host]?.zone).toEqual({ kind: 'location', mapId: THREADS_OF_FATE_MAP });
      expect(advanced.cards[instanceId(`${asset}#1`)]?.zone).toEqual({
        kind: 'attachedTo',
        hostId: host,
      });
    },
  );

  it.each<
    { act: string } & Omit<AttachingAct, 'act' | 'asset'> & {
        cell: GridCell;
        side: 'unrevealed' | 'revealed';
        clues: number;
      }
  >([
    {
      act: 'At the Exhibit (Town Hall)',
      code: codes.atTheExhibitTownHall,
      choices: { records: relicWithAlejandro },
      location: codes.townHall,
      cell: { column: 8, row: 6 },
      side: 'unrevealed',
      clues: 0,
    },
    {
      act: 'At the Station (Train Tracks)',
      code: codes.atTheStationTrainTracks,
      choices: { alejandro: 'scenario.threadsOfFate.setup.goToThePolice' },
      deck: 2,
      location: codes.trainTracks,
      cell: { column: 2, row: 3 },
      side: 'revealed',
      clues: 2,
    },
  ])(
    'puts its location, $side with $clues clues, into its free place on the map as $act advances',
    ({ code, choices, deck, location, cell, side, clues }) => {
      const game = startedWithActs([code], choices);

      const advanced = advanceActs(game, 2, deck);

      const placed = instanceId(`${location}#1`);
      expect(advanced.board.maps[THREADS_OF_FATE_MAP]?.layout[placed]).toEqual(cell);
      expect(advanced.cards[placed]?.faceUp).toBe(side === 'revealed');
      expect(advanced.cards[placed]?.tokens.clue ?? 0).toBe(clues);
    },
  );

  it('connects Northside to the Train Tracks as At the Station puts them into play', () => {
    const game = startedWithActs([codes.atTheStationTrainTracks], {
      alejandro: 'scenario.threadsOfFate.setup.goToThePolice',
    });

    const advanced = advanceActs(game, 2, 2);

    expect(neighbours(ctx, advanced, instanceId(`${arkham.northside}#1`))).toContain(
      instanceId(`${codes.trainTracks}#1`),
    );
  });

  it.each<{
    townHall: string;
    otherDecks: (game: GameState) => GameState;
    decks: string;
    clues: number;
  }>([
    { townHall: 'set aside', otherDecks: (game) => game, decks: 'all 3 act decks', clues: 0 },
    {
      townHall: 'in play from Friends in High Places',
      otherDecks: (game) => advanceActs(game, 2, 2),
      decks: 'all 3 act decks',
      clues: 2,
    },
    {
      townHall: 'set aside',
      otherDecks: (game) => completeDeck(game, 3),
      decks: '2 act decks',
      clues: 2,
    },
    {
      townHall: 'in play from Friends in High Places',
      otherDecks: (game) => completeDeck(advanceActs(game, 2, 2), 3),
      decks: '2 act decks',
      clues: 4,
    },
  ])(
    'places $clues clues on the Town Hall for Roland and Daisy as At the Exhibit advances with it $townHall and $decks in play',
    ({ otherDecks, clues }) => {
      const game = otherDecks(
        startedWithActs([codes.atTheExhibitTownHall, codes.friendsInHighPlacesTownHall], {
          alejandro: 'scenario.threadsOfFate.setup.searchAlone',
        }),
      );

      const advanced = advanceActs(game, 2);

      expect(advanced.cards[instanceId(`${codes.townHall}#1`)]?.tokens.clue ?? 0).toBe(clues);
    },
  );

  it('connects the Black Cave and the Town Hall both ways as The Cave of Darkness puts it into play', () => {
    const game = startedWithActs([codes.theCaveOfDarknessTunnels], {
      ichtaca: 'scenario.threadsOfFate.setup.letHerGo',
    });

    const advanced = advanceActs(game, 2, 3);

    expect(neighbours(ctx, advanced, instanceId(`${codes.blackCave}#1`))).toContain(
      instanceId(`${codes.townHall}#1`),
    );
    expect(neighbours(ctx, advanced, instanceId(`${codes.townHall}#1`))).toContain(
      instanceId(`${codes.blackCave}#1`),
    );
  });
});

describe('Threads of Fate act 2 Elite versions', () => {
  /** An act 2 of act deck `deck` (the first when left out) whose back is a Bystander's Elite. */
  type SwitchingAct = {
    act: string;
    code: CardCode;
    choices: Omit<Parameters<typeof started>[0], 'seed'>;
    deck?: 2 | 3;
    bystander: CardCode;
    elite: CardCode;
    location: CardCode;
  };

  it.each<SwitchingAct>([
    {
      act: "Harlan's Curse (cursed)",
      code: codes.harlansCurseCursed,
      choices: { records: { [story.gaveRelicToHarlan]: yes } },
      bystander: codes.harlanEarnstone,
      elite: codes.cursedHarlanEarnstone,
      location: arkham.easttown,
    },
    {
      act: 'Friends in High Places (conspirator)',
      code: codes.friendsInHighPlacesConspirator,
      choices: { alejandro: 'scenario.threadsOfFate.setup.searchAlone' },
      deck: 2,
      bystander: codes.henryDeveau,
      elite: codes.conspiratorHenryDeveau,
      location: codes.velmasDiner,
    },
    {
      act: 'Strange Relics (conspirator)',
      code: codes.strangeRelicsConspirator,
      choices: { ichtaca: 'scenario.threadsOfFate.setup.stopHer' },
      deck: 3,
      bystander: codes.mariaDeSilva,
      elite: codes.conspiratorMariaDeSilva,
      location: codes.curiositieShoppe,
    },
  ])(
    'spawns the Elite in place of the Bystander, which leaves the game, as $act advances',
    ({ code, choices, deck, bystander, elite, location }) => {
      const game = advanceActs(startedWithActs([code], choices), 1, deck);

      const advanced = advanceActs(game, 1, deck);

      expect(advanced.cards[instanceId(`${elite}#1`)]?.zone).toEqual({
        kind: 'atLocation',
        locationId: instanceId(`${location}#1`),
      });
      expect(advanced.cards[instanceId(`${bystander}#1`)]?.zone).toEqual({ kind: 'outOfGame' });
    },
  );

  it.each<Omit<SwitchingAct, 'bystander' | 'location'> & { asset: CardCode }>([
    {
      act: "Harlan's Curse (cursed)",
      code: codes.harlansCurseCursed,
      choices: { records: { [story.gaveRelicToHarlan]: yes } },
      elite: codes.cursedHarlanEarnstone,
      asset: codes.relicOfAges,
    },
    {
      act: 'Friends in High Places (conspirator)',
      code: codes.friendsInHighPlacesConspirator,
      choices: { alejandro: 'scenario.threadsOfFate.setup.searchAlone' },
      deck: 2,
      elite: codes.conspiratorHenryDeveau,
      asset: codes.alejandroVela,
    },
  ])(
    'attaches its story asset to the Elite as $act advances',
    ({ code, choices, deck, elite, asset }) => {
      const game = advanceActs(startedWithActs([code], choices), 1, deck);

      const advanced = advanceActs(game, 1, deck);

      expect(advanced.cards[instanceId(`${asset}#1`)]?.zone).toEqual({
        kind: 'attachedTo',
        hostId: instanceId(`${elite}#1`),
      });
    },
  );
});

describe("Threads of Fate: Ichtaca's prey and destinations", () => {
  const maria = instanceId(`${codes.conspiratorMariaDeSilva}#1`);
  const strangeRelicsAdvanced = () =>
    advanceActs(
      startedWithActs([codes.strangeRelicsConspirator], {
        ichtaca: 'scenario.threadsOfFate.setup.stopHer',
      }),
      2,
      3,
    );

  it("remembers the Elite Maria DeSilva as Ichtaca's prey as Strange Relics (conspirator) advances", () => {
    const advanced = strangeRelicsAdvanced();

    expect(advanced.cards[maria]?.flags[ICHTACAS_PREY]).toBe(true);
  });

  it('completes Ichtaca’s act deck once Maria, the only prey, is defeated, letting the game go on', () => {
    const advanced = strangeRelicsAdvanced();

    const defeated = withDecisionsAnswered(
      execute(ctx, advanced, { type: 'DefeatEnemy', enemyId: maria }).state,
    );

    expect(codesIn(defeated, { kind: 'actDeck', number: 3 })).toEqual([]);
    expect(defeated.meta.ended).toBeUndefined();
  });

  it.each<{
    act: string;
    code: CardCode;
    choices: Omit<Parameters<typeof started>[0], 'seed'>;
    places: string;
    destinations: CardCode[];
  }>([
    {
      act: 'The Cave of Darkness (tunnels)',
      code: codes.theCaveOfDarknessTunnels,
      choices: { ichtaca: 'scenario.threadsOfFate.setup.letHerGo' },
      places: 'the Town Hall',
      destinations: [codes.townHall],
    },
    {
      act: 'Strange Relics (destinations)',
      code: codes.strangeRelicsDestinations,
      choices: { ichtaca: 'scenario.threadsOfFate.setup.stopHer' },
      places: 'Downtown and Rivertown',
      destinations: [arkham.downtownFirstBank, arkham.rivertown],
    },
  ])(
    "remembers $places as Ichtaca's destinations as $act advances",
    ({ code, choices, destinations }) => {
      const advanced = advanceActs(startedWithActs([code], choices), 2, 3);

      const marked = Object.values(advanced.cards)
        .filter((card) => card.flags[ICHTACAS_DESTINATION] === true)
        .map((card) => card.code);
      expect(marked).toEqual(destinations);
    },
  );
});

describe("Threads of Fate: Ichtaca joining on the backs of Ichtaca's act 3s", () => {
  const ichtaca = instanceId(`${codes.ichtaca}#1`);
  const northside = instanceId(`${arkham.northside}#1`);
  type IchtacaJoins = {
    act: string;
    code: CardCode;
    choices: Omit<Parameters<typeof started>[0], 'seed'>;
    place: string;
    /** Where Daisy moves before the act 3 advances; she starts in Rivertown and stays there without one. */
    daisyMovesTo?: CardCode;
  };

  it.each<IchtacaJoins>([
    {
      act: 'The Cave of Darkness (tunnels)',
      code: codes.theCaveOfDarknessTunnels,
      choices: { ichtaca: 'scenario.threadsOfFate.setup.letHerGo' },
      place: 'the Town Hall',
      daisyMovesTo: codes.townHall,
    },
    {
      act: 'Strange Relics (destinations)',
      code: codes.strangeRelicsDestinations,
      choices: { ichtaca: 'scenario.threadsOfFate.setup.stopHer' },
      place: 'Rivertown',
    },
    {
      act: 'The Cave of Darkness (prey)',
      code: codes.theCaveOfDarknessPrey,
      choices: { ichtaca: 'scenario.threadsOfFate.setup.letHerGo' },
      place: 'the Black Cave',
      daisyMovesTo: codes.blackCave,
    },
  ])(
    'hands Ichtaca to Daisy, nearest to $place, without asking Roland, the lead, in Northside, as the act 3 after $act advances',
    ({ code, choices, daisyMovesTo }) => {
      const actThree = advanceActs(startedWithActs([code], choices), 2, 3);
      const rolandAway = stateAfter(ctx, actThree, {
        type: 'MoveInvestigator',
        investigatorId: roland,
        to: northside,
        ignoreConnections: true,
      });
      const placed =
        daisyMovesTo === undefined
          ? rolandAway
          : stateAfter(ctx, rolandAway, {
              type: 'MoveInvestigator',
              investigatorId: daisy,
              to: instanceId(`${daisyMovesTo}#1`),
              ignoreConnections: true,
            });

      const advanced = stateAfter(ctx, placed, { type: 'Advance', deck: 'act', number: 3 });

      expect(advanced.pending).toEqual([]);
      expect(advanced.cards[ichtaca]?.zone).toEqual({ kind: 'playArea', investigatorId: daisy });
    },
  );

  it('asks Roland, the lead, standing with Daisy in Rivertown, who gets Ichtaca before Resolution 1, when her deck is the last one completed', () => {
    const destinationsGame = startedWithActs([codes.strangeRelicsDestinations], {
      ichtaca: 'scenario.threadsOfFate.setup.stopHer',
    });
    const lastDeckLeft = advanceActs(advanceActs(advanceActs(destinationsGame, 3), 3, 2), 2, 3);

    const asked = stateAfter(ctx, lastDeckLeft, { type: 'Advance', deck: 'act', number: 3 });
    const ended = withDecisionsAnswered(asked);

    expect(asked.meta.ended).toBeUndefined();
    expect(asked.pending).toMatchObject([
      { decider: { kind: 'lead' }, options: [{ id: roland }, { id: daisy }] },
    ]);
    expect(ended.cards[ichtaca]?.zone).toEqual({ kind: 'playArea', investigatorId: roland });
    expect(ended.meta).toMatchObject({ ended: true, resolution: 'R1' });
  });

  /** The Brotherhood Is Revealed with Maria, the prey, in the Curiositie Shoppe next to Northside; both investigators are in Rivertown. */
  const mariaIsThePrey = () =>
    advanceActs(
      startedWithActs([codes.strangeRelicsConspirator], {
        ichtaca: 'scenario.threadsOfFate.setup.stopHer',
      }),
      2,
      3,
    );
  const defeatMaria: Command = {
    type: 'DefeatEnemy',
    enemyId: instanceId(`${codes.conspiratorMariaDeSilva}#1`),
  };

  it.each<{ how: string; ends: Command }>([
    { how: 'Maria DeSilva, the prey, is defeated there', ends: defeatMaria },
    {
      how: 'the players advance the act by hand with Maria still in play there',
      ends: { type: 'Advance', deck: 'act', number: 3 },
    },
  ])(
    'hands Ichtaca to Daisy in Northside, nearest to the Curiositie Shoppe, without asking Roland, the lead, in Rivertown, as $how',
    ({ ends }) => {
      const daisyNextToMaria = stateAfter(ctx, mariaIsThePrey(), {
        type: 'MoveInvestigator',
        investigatorId: daisy,
        to: northside,
        ignoreConnections: true,
      });

      const ended = stateAfter(ctx, daisyNextToMaria, ends);

      expect(ended.pending).toEqual([]);
      expect(ended.cards[ichtaca]?.zone).toEqual({ kind: 'playArea', investigatorId: daisy });
      expect(codesIn(ended, { kind: 'actDeck', number: 3 })).toEqual([]);
    },
  );

  it('has Roland, the lead, pick between both when the players advance the act by hand once Maria left play without a defeat, though Daisy stood next to her', () => {
    const mariaGone = stateAfter(
      ctx,
      mariaIsThePrey(),
      {
        type: 'MoveInvestigator',
        investigatorId: daisy,
        to: northside,
        ignoreConnections: true,
      },
      {
        type: 'MoveCard',
        cardId: instanceId(`${codes.conspiratorMariaDeSilva}#1`),
        to: { kind: 'outOfGame' },
      },
    );
    expect(codesIn(mariaGone, { kind: 'actDeck', number: 3 })).toHaveLength(1);

    const asked = stateAfter(ctx, mariaGone, { type: 'Advance', deck: 'act', number: 3 });

    expect(asked.pending).toMatchObject([
      { decider: { kind: 'lead' }, options: [{ id: roland }, { id: daisy }] },
    ]);
  });

  it('hands Ichtaca to Daisy in the Black Cave as the Cultist prey is defeated with Roland in Northside', () => {
    const preyInTheBlackCave = advanceActs(
      startedWithActs([codes.theCaveOfDarknessPrey], {
        ichtaca: 'scenario.threadsOfFate.setup.letHerGo',
      }),
      2,
      3,
    );
    const prey = Object.values(preyInTheBlackCave.cards).filter(
      ({ flags }) => flags[ICHTACAS_PREY] === true,
    );
    expect(prey).toHaveLength(1);
    const enemyId = prey[0]?.id ?? instanceId('none');

    const defeated = stateAfter(
      ctx,
      preyInTheBlackCave,
      { type: 'MoveInvestigator', investigatorId: roland, to: northside, ignoreConnections: true },
      { type: 'MoveEnemy', enemyId, to: northside },
      {
        type: 'MoveInvestigator',
        investigatorId: daisy,
        to: instanceId(`${codes.blackCave}#1`),
        ignoreConnections: true,
      },
      { type: 'DefeatEnemy', enemyId },
    );

    expect(defeated.pending).toEqual([]);
    expect(defeated.cards[ichtaca]?.zone).toEqual({ kind: 'playArea', investigatorId: daisy });
  });

  it('has Roland, the lead, pick who gets Ichtaca, once, when he and Daisy are equally near to where Maria is defeated', () => {
    const defeated = stateAfter(ctx, mariaIsThePrey(), defeatMaria);
    expect(defeated.pending).toMatchObject([
      { decider: { kind: 'lead' }, options: [{ id: roland }, { id: daisy }] },
    ]);

    const handed = stateAfter(ctx, defeated, {
      type: 'ResolveDecision',
      decisionId: decisionId(`pick:${codes.theBrotherhoodIsRevealed}#1`),
      optionId: targetOption(daisy),
    });

    expect(handed.pending).toEqual([]);
    expect(handed.cards[ichtaca]?.zone).toEqual({ kind: 'playArea', investigatorId: daisy });
    expect(codesIn(handed, { kind: 'actDeck', number: 3 })).toEqual([]);
  });
});

describe("Threads of Fate: Strange Occurrences, clearing Ichtaca's destinations", () => {
  const downtown = instanceId(`${arkham.downtownFirstBank}#1`);
  const rivertown = instanceId(`${arkham.rivertown}#1`);
  /** Strange Relics (destinations) in Ichtaca's deck, Roland and Daisy in Rivertown. */
  const destinationsGame = () =>
    startedWithActs([codes.strangeRelicsDestinations], {
      ichtaca: 'scenario.threadsOfFate.setup.stopHer',
    });
  /** `investigator` discovers every clue on `location`, where they are. */
  const discoverEveryClue = (game: GameState, investigator: InvestigatorId, location: InstanceId) =>
    stateAfter(ctx, game, {
      type: 'DiscoverClues',
      investigatorId: investigator,
      locationId: location,
      amount: game.cards[location]?.tokens.clue ?? 0,
    });
  /** Daisy moves straight to Downtown from Rivertown, revealing it, and discovers its clues; Roland clears Rivertown. */
  const clearDowntownAndRivertown = (game: GameState) =>
    discoverEveryClue(
      discoverEveryClue(
        stateAfter(ctx, game, {
          type: 'MoveInvestigator',
          investigatorId: daisy,
          to: downtown,
          ignoreConnections: true,
        }),
        daisy,
        downtown,
      ),
      roland,
      rivertown,
    );

  it('leaves Strange Occurrences current while Downtown, one of the destinations, is unrevealed and Rivertown is cleared', () => {
    const occurring = advanceActs(destinationsGame(), 2, 3);

    const cleared = discoverEveryClue(occurring, roland, rivertown);

    expect(codesIn(cleared, { kind: 'actDeck', number: 3 })).toEqual([codes.strangeOccurrences]);
  });

  it('completes Ichtaca’s act deck as Roland discovers the last clue on Rivertown, with Daisy’s Downtown cleared', () => {
    const occurring = advanceActs(destinationsGame(), 2, 3);

    const cleared = clearDowntownAndRivertown(occurring);

    expect(codesIn(cleared, { kind: 'actDeck', number: 3 })).toEqual([]);
    expect(cleared.meta.ended).toBeUndefined();
  });

  it('completes Ichtaca’s act deck as Strange Occurrences turns up with Downtown and Rivertown already cleared', () => {
    const cleared = clearDowntownAndRivertown(destinationsGame());

    const occurring = advanceActs(cleared, 2, 3);

    expect(codesIn(occurring, { kind: 'actDeck', number: 3 })).toEqual([]);
  });
});

describe("Threads of Fate: the act 2s' objectives on a Bystander's clues", () => {
  /** An act 2 whose objective counts the clues on the Bystander its deck's act 1 put into play. */
  type BystanderAct = {
    act: string;
    code: CardCode;
    choices: Omit<Parameters<typeof started>[0], 'seed'>;
    deck?: 2 | 3;
    bystander: CardCode;
    next: CardCode;
  };

  it.each<BystanderAct>([
    {
      act: "Harlan's Curse (safekeeping)",
      code: codes.harlansCurseSafekeeping,
      choices: { records: { [story.gaveRelicToHarlan]: yes } },
      bystander: codes.harlanEarnstone,
      next: codes.findTheRelic,
    },
    {
      act: "Harlan's Curse (cursed)",
      code: codes.harlansCurseCursed,
      choices: { records: { [story.gaveRelicToHarlan]: yes } },
      bystander: codes.harlanEarnstone,
      next: codes.recoverTheRelic,
    },
    {
      act: 'Friends in High Places (Town Hall)',
      code: codes.friendsInHighPlacesTownHall,
      choices: { alejandro: 'scenario.threadsOfFate.setup.searchAlone' },
      deck: 2,
      bystander: codes.henryDeveau,
      next: codes.alejandrosPrison,
    },
    {
      act: 'Friends in High Places (conspirator)',
      code: codes.friendsInHighPlacesConspirator,
      choices: { alejandro: 'scenario.threadsOfFate.setup.searchAlone' },
      deck: 2,
      bystander: codes.henryDeveau,
      next: codes.alejandrosPlight,
    },
    {
      act: 'Strange Relics (destinations)',
      code: codes.strangeRelicsDestinations,
      choices: { ichtaca: 'scenario.threadsOfFate.setup.stopHer' },
      deck: 3,
      bystander: codes.mariaDeSilva,
      next: codes.strangeOccurrences,
    },
    {
      act: 'Strange Relics (conspirator)',
      code: codes.strangeRelicsConspirator,
      choices: { ichtaca: 'scenario.threadsOfFate.setup.stopHer' },
      deck: 3,
      bystander: codes.mariaDeSilva,
      next: codes.theBrotherhoodIsRevealed,
    },
  ])(
    'removes the 2 clues on the Bystander and advances $act once the second clue for Roland and Daisy is placed there',
    ({ code, choices, deck, bystander, next }) => {
      const bystanderId = instanceId(`${bystander}#1`);
      const game = advanceActs(startedWithActs([code], choices), 1, deck);
      const oneClue = stateAfter(ctx, game, placeCluesOn(bystanderId, 1));

      const twoClues = withDecisionsAnswered(
        stateAfter(ctx, oneClue, placeCluesOn(bystanderId, 1)),
      );

      expect(codesIn(oneClue, { kind: 'actDeck', ...(deck && { number: deck }) })[0]).toBe(code);
      expect(codesIn(twoClues, { kind: 'actDeck', ...(deck && { number: deck }) })[0]).toBe(next);
      expect(twoClues.cards[bystanderId]?.tokens.clue ?? 0).toBe(0);
    },
  );
});

describe("Threads of Fate: the Bystanders' Parleys", () => {
  /**
   * A Bystander's Parley, which its deck's act 1 put into play at `location`: its test, the
   * resources Roland has left of his 5 and the discard it leaves to him at the table.
   */
  type ParleyRow = {
    bystander: string;
    code: CardCode;
    act: CardCode;
    choices: Omit<Parameters<typeof started>[0], 'seed'>;
    deck?: 2 | 3;
    location: CardCode;
    skill: SkillName;
    difficulty: number;
    resourcesLeft: number;
    leftToRoland: readonly { type: string; amount: number }[];
  };

  it.each<ParleyRow>([
    {
      bystander: 'Harlan Earnstone, paying with the top 3 cards of his deck',
      code: codes.harlanEarnstone,
      act: codes.harlansCurseSafekeeping,
      choices: { records: { [story.gaveRelicToHarlan]: yes } },
      location: arkham.easttown,
      skill: 'willpower',
      difficulty: 4,
      resourcesLeft: 5,
      leftToRoland: [{ type: 'DiscardFromDeck', amount: 3 }],
    },
    {
      bystander: 'Henry Deveau, paying with a card from his hand',
      code: codes.henryDeveau,
      act: codes.friendsInHighPlacesTownHall,
      choices: { alejandro: 'scenario.threadsOfFate.setup.searchAlone' },
      deck: 2,
      location: codes.velmasDiner,
      skill: 'intellect',
      difficulty: 3,
      resourcesLeft: 5,
      leftToRoland: [{ type: 'DiscardFromHand', amount: 1 }],
    },
    {
      bystander: 'Maria DeSilva, paying 1 of his 5 resources',
      code: codes.mariaDeSilva,
      act: codes.strangeRelicsDestinations,
      choices: { ichtaca: 'scenario.threadsOfFate.setup.stopHer' },
      deck: 3,
      location: codes.curiositieShoppe,
      skill: 'intellect',
      difficulty: 3,
      resourcesLeft: 4,
      leftToRoland: [],
    },
  ])(
    'tests Roland’s $skill ($difficulty) as he Parleys with $bystander, and places 1 clue on them on a success',
    ({ code, act, choices, deck, location, skill, difficulty, resourcesLeft, leftToRoland }) => {
      const bystanderId = instanceId(`${code}#1`);
      const game = advanceActs(startedWithActs([act], choices), 1, deck);
      const there = stateAfter(ctx, game, {
        type: 'MoveInvestigator',
        investigatorId: roland,
        to: instanceId(`${location}#1`),
        ignoreConnections: true,
      });
      const { state: tested, events } = runFrom(ctx, there, [
        { type: 'NextPhase' },
        { type: 'StartTurn', investigatorId: roland },
        { type: 'UseCardAction', investigatorId: roland, cardId: bystanderId, action: 0 },
      ]);

      const passed = stateAfter(ctx, tested, answer(`test:${bystanderId}`, 'pass'));

      expect(tested.pending).toMatchObject([{ skillTest: { skill, difficulty } }]);
      expect(
        events.flatMap((event) => (event.type === 'CommandDeferred' ? [event.command] : [])),
      ).toMatchObject(leftToRoland.map((command) => ({ ...command, investigatorId: roland })));
      expect(tokensOf(passed, roland).resource).toBe(resourcesLeft);
      expect(passed.cards[bystanderId]?.tokens.clue).toBe(1);
    },
  );
});

describe("Threads of Fate: the Police Station's and the Train Tracks' actions", () => {
  const policeStation = instanceId(`${codes.arkhamPoliceStation}#1`);
  const trainTracks = instanceId(`${codes.trainTracks}#1`);
  /**
   * Roland at the start of his turn at `location`, once Alejandro's deck has advanced
   * `actsAdvanced` times: once for Missing Persons to bring the Police Station, twice for At the
   * Station to bring the Train Tracks too.
   */
  const rolandsTurnAt = (location: InstanceId, { actsAdvanced }: { actsAdvanced: 1 | 2 }) =>
    stateAfter(
      ctx,
      advanceActs(
        startedWithActs([codes.atTheStationTrainTracks], {
          alejandro: 'scenario.threadsOfFate.setup.goToThePolice',
        }),
        actsAdvanced,
        2,
      ),
      { type: 'MoveInvestigator', investigatorId: roland, to: location, ignoreConnections: true },
      { type: 'NextPhase' },
      { type: 'StartTurn', investigatorId: roland },
    );
  const useAction = (location: InstanceId) =>
    ({ type: 'UseCardAction', investigatorId: roland, cardId: location, action: 0 }) as const;
  /** The player-card commands an action left to the players. */
  const leftToPlayers = (events: readonly Event[]) =>
    events.flatMap((event) => (event.type === 'CommandDeferred' ? [event.command] : []));

  it('has Roland search the top 6 cards of his deck for a Weapon at the Police Station', () => {
    const { events } = runFrom(ctx, rolandsTurnAt(policeStation, { actsAdvanced: 1 }), [
      useAction(policeStation),
    ]);

    expect(leftToPlayers(events)).toMatchObject([
      { type: 'SearchDeck', investigatorId: roland, traits: [trait('Weapon')], top: 6 },
    ]);
  });

  it('has Roland spend 1 clue to draw 4 cards at the Train Tracks', () => {
    const withClue = stateAfter(ctx, rolandsTurnAt(trainTracks, { actsAdvanced: 2 }), {
      type: 'DiscoverClues',
      investigatorId: roland,
      locationId: trainTracks,
      amount: 1,
    });

    const { state, events } = runFrom(ctx, withClue, [useAction(trainTracks)]);

    expect(tokensOf(state, roland).clue).toBe(0);
    expect(leftToPlayers(events)).toMatchObject([
      { type: 'DrawCards', investigatorId: roland, amount: 4 },
    ]);
  });

  it("refuses Roland the Train Tracks' draw a second time in the game", () => {
    const withClues = stateAfter(ctx, rolandsTurnAt(trainTracks, { actsAdvanced: 2 }), {
      type: 'DiscoverClues',
      investigatorId: roland,
      locationId: trainTracks,
      amount: 2,
    });
    const used = stateAfter(ctx, withClues, useAction(trainTracks));

    expect(rejectionFrom(ctx, used, useAction(trainTracks))).toMatchObject({
      code: 'cardActionLimitReached',
    });
  });
});

describe('Threads of Fate: The Cave of Darkness advancing only with no clues on the Black Cave', () => {
  const blackCave = instanceId(`${codes.blackCave}#1`);
  const caveOfDarkness = instanceId(`${codes.theCaveOfDarknessPrey}#1`);
  /**
   * Roland, on his turn in the Black Cave, has discovered its 4 clues, the 2 per investigator The
   * Cave of Darkness asks; `cluesLeft` more are then placed on the cave.
   */
  const rolandHoldsTheCluesWith = (cluesLeft: number) => {
    const game = advanceActs(
      startedWithActs([codes.theCaveOfDarknessPrey], {
        ichtaca: 'scenario.threadsOfFate.setup.letHerGo',
      }),
      1,
      3,
    );
    const cleared = stateAfter(
      ctx,
      game,
      { type: 'MoveInvestigator', investigatorId: roland, to: blackCave, ignoreConnections: true },
      { type: 'DiscoverClues', investigatorId: roland, locationId: blackCave, amount: 4 },
      { type: 'NextPhase' },
      { type: 'StartTurn', investigatorId: roland },
    );
    return cluesLeft === 0 ? cleared : stateAfter(ctx, cleared, placeCluesOn(blackCave, cluesLeft));
  };
  /** Roland's free spend of the clues, The Cave of Darkness's only action. */
  const spendClues = {
    type: 'UseCardAction',
    investigatorId: roland,
    cardId: caveOfDarkness,
    action: 0,
  } as const;

  it('refuses Roland spending his 4 clues while 1 clue is left on the Black Cave', () => {
    expect(rejectionFrom(ctx, rolandHoldsTheCluesWith(1), spendClues)).toMatchObject({
      code: 'cardActionConditionUnmet',
    });
  });

  it('advances as Roland spends his 4 clues once the Black Cave is cleared', () => {
    const advanced = withDecisionsAnswered(stateAfter(ctx, rolandHoldsTheCluesWith(0), spendClues));

    expect(codesIn(advanced, { kind: 'actDeck', number: 3 })[0]).not.toBe(
      codes.theCaveOfDarknessPrey,
    );
    expect(tokensOf(advanced, roland).clue).toBe(0);
  });
});

describe('Threads of Fate: the Town Hall', () => {
  it('has Roland discard down to 3 cards in his hand, if he holds more, as he enters the Town Hall', () => {
    const townHall = instanceId(`${codes.townHall}#1`);
    // Friends in High Places' act 2 back puts the Town Hall into play.
    const game = advanceActs(
      startedWithActs([codes.friendsInHighPlacesTownHall], {
        alejandro: 'scenario.threadsOfFate.setup.searchAlone',
      }),
      2,
      2,
    );

    const { events } = runFrom(ctx, game, [
      { type: 'MoveInvestigator', investigatorId: roland, to: townHall, ignoreConnections: true },
    ]);

    expect(
      events.flatMap((event) => (event.type === 'CommandDeferred' ? [event.command] : [])),
    ).toMatchObject([{ type: 'DiscardHandDownTo', investigatorId: roland, keep: 3 }]);
  });
});

describe('Threads of Fate act 2 backs drawing and searching the encounter deck', () => {
  /** The cards in `zone`, top first. */
  const idsIn = (game: GameState, zone: Zone) =>
    cardsInZones(ctx, game, [zone], {}).map((card) => card.id);
  /** Harlan's Curse (safekeeping) with the other act decks `otherDecks` leaves, for `investigators`. */
  type HarlansCurseRow = {
    decks: string;
    otherDecks: (game: GameState) => GameState;
    investigators: string;
    withWendy: boolean;
    acolytes: number;
  };
  const huntingShadow = instanceId('01135#1');
  const cultist = instanceId(`${FORGOTTEN_AGE_CODES.brotherhoodCultist}#1`);
  /** `cards` moved onto the top of the encounter deck, the first on top. */
  const onTopOfTheDeck = (game: GameState, ...cards: InstanceId[]) =>
    stateAfter(
      ctx,
      game,
      ...cards.map(
        (cardId, index) =>
          ({ type: 'MoveCard', cardId, to: { kind: 'encounterDeck' }, index }) as const,
      ),
    );

  it.each<{ act: string; code: CardCode; choices: Omit<Parameters<typeof started>[0], 'seed'> }>([
    {
      act: 'The Cave of Darkness (tunnels)',
      code: codes.theCaveOfDarknessTunnels,
      choices: { ichtaca: 'scenario.threadsOfFate.setup.letHerGo' },
    },
    {
      act: 'Strange Relics (destinations)',
      code: codes.strangeRelicsDestinations,
      choices: { ichtaca: 'scenario.threadsOfFate.setup.stopHer' },
    },
  ])(
    'has Roland discard the Brotherhood Cultist on top and Daisy draw the Hunting Shadow under it, its revelation hers to resolve, as $act advances',
    ({ code, choices }) => {
      const game = advanceActs(startedWithActs([code], choices), 1, 3);

      const advanced = stateAfter(ctx, onTopOfTheDeck(game, cultist, huntingShadow), {
        type: 'Advance',
        deck: 'act',
        number: 3,
      });

      expect(advanced.cards[cultist]?.zone).toEqual({ kind: 'encounterDiscard' });
      expect(advanced.pending).toMatchObject([
        { id: `revelation:${huntingShadow}`, decider: { investigatorId: daisy } },
      ]);
    },
  );

  it('has Roland draw the Hunting Shadow on top and resolve it before Daisy discards the Brotherhood Cultist under it', () => {
    const game = advanceActs(
      startedWithActs([codes.strangeRelicsDestinations], {
        ichtaca: 'scenario.threadsOfFate.setup.stopHer',
      }),
      1,
      3,
    );

    const advanced = stateAfter(ctx, onTopOfTheDeck(game, huntingShadow, cultist), {
      type: 'Advance',
      deck: 'act',
      number: 3,
    });

    expect(advanced.pending).toMatchObject([
      { id: `revelation:${huntingShadow}`, decider: { investigatorId: roland } },
    ]);
    expect(advanced.cards[cultist]?.zone).toEqual({ kind: 'encounterDeck' });
  });

  it('refills the encounter deck only once Roland has discarded its last card, the Brotherhood Cultist, and Daisy has found nothing to discard', () => {
    const game = advanceActs(
      startedWithActs([codes.strangeRelicsDestinations], {
        ichtaca: 'scenario.threadsOfFate.setup.stopHer',
      }),
      1,
      3,
    );
    const onlyTheCultistLeft = stateAfter(
      ctx,
      game,
      ...idsIn(game, { kind: 'encounterDeck' })
        .filter((card) => card !== cultist)
        .map((cardId) => ({ type: 'MoveCard', cardId, to: { kind: 'encounterDiscard' } }) as const),
    );

    const { state: advanced, events } = execute(ctx, onlyTheCultistLeft, {
      type: 'Advance',
      deck: 'act',
      number: 3,
    });

    expect(advanced.pending).toEqual([]);
    expect(idsIn(advanced, { kind: 'encounterDiscard' })).toEqual([]);
    expect(idsIn(advanced, { kind: 'encounterDeck' })).toContain(cultist);
    expect(events.filter((event) => event.type === 'DeckShuffled')).toHaveLength(1);
  });

  it('discards the whole encounter deck for its 2 prey when only one Cultist enemy is left, spawns it, then shuffles the discard pile back as The Cave of Darkness (prey) advances with 2 act decks', () => {
    const game = completeDeck(
      advanceActs(
        startedWithActs([codes.theCaveOfDarknessPrey], {
          ichtaca: 'scenario.threadsOfFate.setup.letHerGo',
        }),
        1,
        3,
      ),
    );
    const [lastCultist, ...otherCultists] = cardsInZones(
      ctx,
      game,
      [{ kind: 'encounterDeck' }, { kind: 'encounterDiscard' }],
      { trait: trait('Cultist'), typeCode: 'enemy' },
    ).map(({ id }) => id);
    const oneCultistLeft = stateAfter(
      ctx,
      game,
      ...otherCultists.map(
        (cardId) => ({ type: 'MoveCard', cardId, to: { kind: 'outOfGame' } }) as const,
      ),
    );

    const { state: advanced, events } = execute(ctx, oneCultistLeft, {
      type: 'Advance',
      deck: 'act',
      number: 3,
    });

    expect(advanced.cards[lastCultist!]).toMatchObject({
      zone: { kind: 'atLocation', locationId: instanceId(`${codes.blackCave}#1`) },
      flags: { [ICHTACAS_PREY]: true },
    });
    const spawned = events.findIndex(
      (event) =>
        event.type === 'CardMoved' &&
        event.cardId === lastCultist &&
        event.to.kind === 'atLocation',
    );
    const refilled = events
      .map((event) => event.type === 'DeckShuffled' && event.zone.kind === 'encounterDeck')
      .lastIndexOf(true);
    expect(refilled).toBeGreaterThan(spawned);
    expect(idsIn(advanced, { kind: 'encounterDiscard' })).toEqual([]);
  });

  it('shuffles the encounter discard pile, with a Brotherhood Cultist in it, into the deck before The Cave of Darkness (prey) discards', () => {
    const game = advanceActs(
      startedWithActs([codes.theCaveOfDarknessPrey], {
        ichtaca: 'scenario.threadsOfFate.setup.letHerGo',
      }),
      1,
      3,
    );
    const discarded = stateAfter(ctx, game, {
      type: 'MoveCard',
      cardId: cultist,
      to: { kind: 'encounterDiscard' },
    });

    const { events } = execute(ctx, discarded, { type: 'Advance', deck: 'act', number: 3 });

    const shuffled = events.findIndex(
      (event) => event.type === 'DeckShuffled' && event.zone.kind === 'encounterDeck',
    );
    const firstDiscard = events.findIndex(
      (event) => event.type === 'CardMoved' && event.to.kind === 'encounterDiscard',
    );
    expect(shuffled).toBeGreaterThanOrEqual(0);
    expect(shuffled).toBeLessThan(firstDiscard);
  });

  it.each<{ decks: string; otherDecks: (game: GameState) => GameState; prey: number }>([
    { decks: 'all 3 act decks', otherDecks: (game) => game, prey: 1 },
    { decks: '2 act decks', otherDecks: (game) => completeDeck(game), prey: 2 },
  ])(
    "spawns $prey Cultist enemies in the Black Cave as Ichtaca's prey as The Cave of Darkness (prey) advances with $decks in play",
    ({ otherDecks, prey }) => {
      const game = otherDecks(
        advanceActs(
          startedWithActs([codes.theCaveOfDarknessPrey], {
            ichtaca: 'scenario.threadsOfFate.setup.letHerGo',
          }),
          1,
          3,
        ),
      );

      const advanced = advanceActs(game, 1, 3);

      const preyInTheCave = Object.values(advanced.cards).filter(
        (card) =>
          card.flags[ICHTACAS_PREY] === true &&
          card.zone.kind === 'atLocation' &&
          card.zone.locationId === instanceId(`${codes.blackCave}#1`),
      );
      expect(preyInTheCave).toHaveLength(prey);
    },
  );

  it("shuffles the encounter deck it searched for Acolytes as Harlan's Curse (safekeeping) advances with 2 act decks in play", () => {
    const game = completeDeck(
      advanceActs(
        startedWithActs([codes.harlansCurseSafekeeping], {
          records: { [story.gaveRelicToHarlan]: yes },
        }),
        1,
      ),
      3,
    );

    const { events } = execute(ctx, game, { type: 'Advance', deck: 'act' });

    expect(events).toContainEqual(
      expect.objectContaining({ type: 'DeckShuffled', zone: { kind: 'encounterDeck' } }),
    );
  });

  it.each<HarlansCurseRow>([
    {
      decks: 'all 3 act decks',
      otherDecks: (game) => game,
      investigators: 'Roland and Daisy',
      withWendy: false,
      acolytes: 0,
    },
    {
      decks: '2 act decks',
      otherDecks: (game) => completeDeck(game, 3),
      investigators: 'Roland and Daisy',
      withWendy: false,
      acolytes: 1,
    },
    {
      decks: '2 act decks',
      otherDecks: (game) => completeDeck(game, 3),
      investigators: 'Roland, Daisy and Wendy',
      withWendy: true,
      acolytes: 2,
    },
    {
      decks: '2 act decks',
      otherDecks: (game) =>
        completeDeck(
          stateAfter(ctx, game, { type: 'Resign', investigatorId: wendy, immediately: true }),
          3,
        ),
      investigators: 'Roland and Daisy, Wendy having resigned,',
      withWendy: true,
      acolytes: 1,
    },
  ])(
    "spawns $acolytes Acolytes in the Curiositie Shoppe for $investigators as Harlan's Curse (safekeeping) advances with $decks in play",
    ({ otherDecks, withWendy, acolytes }) => {
      const game = otherDecks(
        advanceActs(
          startedWithActs([codes.harlansCurseSafekeeping], {
            records: { [story.gaveRelicToHarlan]: yes },
            withWendy,
          }),
          1,
        ),
      );

      const advanced = advanceActs(game, 1);

      expect(
        codesIn(advanced, {
          kind: 'atLocation',
          locationId: instanceId(`${codes.curiositieShoppe}#1`),
        }).filter((code) => code === arkham.acolyte),
      ).toHaveLength(acolytes);
    },
  );
});

describe('Threads of Fate act 2 spawns farthest from all investigators', () => {
  const cultist = FORGOTTEN_AGE_CODES.brotherhoodCultist;
  const nightgaunt = cardCode('01172');
  /** An act 2 of act deck `deck` (the first when left out) that spawns `enemy` with `asset` on it. */
  type SpawningAct = {
    act: string;
    code: CardCode;
    choices: Omit<Parameters<typeof started>[0], 'seed'>;
    deck?: 2;
    enemy: CardCode;
    asset: CardCode;
  };
  it.each<SpawningAct>([
    {
      act: 'At the Exhibit (cultist)',
      code: codes.atTheExhibitCultist,
      choices: { records: relicWithAlejandro },
      enemy: cultist,
      asset: codes.relicOfAges,
    },
    {
      act: 'At the Station (Nightgaunt)',
      code: codes.atTheStationNightgaunt,
      choices: { alejandro: 'scenario.threadsOfFate.setup.goToThePolice' },
      deck: 2,
      enemy: nightgaunt,
      asset: codes.alejandroVela,
    },
  ])(
    'spawns its enemy in the Curiositie Shoppe, farthest from Roland and Daisy in Rivertown, with its story asset, as $act advances',
    ({ code, choices, deck, enemy, asset }) => {
      const game = advanceActs(startedWithActs([code], choices), 1, deck);

      const advanced = advanceActs(game, 1, deck);

      const spawned = instanceId(`${enemy}#1`);
      expect(advanced.cards[spawned]?.zone).toEqual({
        kind: 'atLocation',
        locationId: instanceId(`${codes.curiositieShoppe}#1`),
      });
      expect(advanced.cards[instanceId(`${asset}#1`)]?.zone).toEqual({
        kind: 'attachedTo',
        hostId: spawned,
      });
    },
  );

  it.each<Omit<SpawningAct, 'enemy' | 'asset'>>([
    {
      act: 'At the Exhibit (cultist)',
      code: codes.atTheExhibitCultist,
      choices: { records: relicWithAlejandro },
    },
    {
      act: 'At the Station (Nightgaunt)',
      code: codes.atTheStationNightgaunt,
      choices: { alejandro: 'scenario.threadsOfFate.setup.goToThePolice' },
      deck: 2,
    },
  ])('shuffles the encounter deck it searched as $act advances', ({ code, choices, deck }) => {
    const game = advanceActs(startedWithActs([code], choices), 1, deck);

    const { events } = execute(ctx, game, {
      type: 'Advance',
      deck: 'act',
      ...(deck && { number: deck }),
    });

    expect(events).toContainEqual(
      expect.objectContaining({ type: 'DeckShuffled', zone: { kind: 'encounterDeck' } }),
    );
  });

  it.each<{ zone: string; to: Zone }>([
    { zone: 'the encounter discard pile', to: { kind: 'encounterDiscard' } },
    { zone: 'the victory display', to: { kind: 'victoryDisplay' } },
    { zone: 'the set-aside cards', to: { kind: 'setAside' } },
    { zone: 'the cards removed from the game', to: { kind: 'outOfGame' } },
  ])(
    'finds the Hunting Nightgaunt in $zone, the other one in Easttown, as At the Station advances',
    ({ to }) => {
      const searchedFor = instanceId(`${nightgaunt}#1`);
      const game = stateAfter(
        ctx,
        advanceActs(
          startedWithActs([codes.atTheStationNightgaunt], {
            alejandro: 'scenario.threadsOfFate.setup.goToThePolice',
          }),
          1,
          2,
        ),
        { type: 'MoveCard', cardId: searchedFor, to },
        {
          type: 'SpawnEnemy',
          enemyId: instanceId(`${nightgaunt}#2`),
          at: instanceId(`${arkham.easttown}#1`),
        },
      );

      const advanced = advanceActs(game, 1, 2);

      expect(advanced.cards[searchedFor]?.zone).toEqual({
        kind: 'atLocation',
        locationId: instanceId(`${codes.curiositieShoppe}#1`),
      });
    },
  );

  it('heals the damage of a Brotherhood Cultist already in Easttown as At the Exhibit spawns another', () => {
    const inEasttown = instanceId(`${cultist}#2`);
    const game = stateAfter(
      ctx,
      advanceActs(startedWithActs([codes.atTheExhibitCultist], { records: relicWithAlejandro }), 1),
      { type: 'SpawnEnemy', enemyId: inEasttown, at: instanceId(`${arkham.easttown}#1`) },
      { type: 'MoveTokens', token: 'damage', amount: 2, from: 'pool', to: { card: inEasttown } },
    );

    const advanced = advanceActs(game, 1);

    expect(advanced.cards[inEasttown]?.tokens.damage ?? 0).toBe(0);
  });

  it.each<{ decks: string; otherDecks: (game: GameState) => GameState; doom: number }>([
    { decks: 'all 3 act decks', otherDecks: (game) => game, doom: 0 },
    { decks: '2 act decks', otherDecks: (game) => completeDeck(game, 3), doom: 1 },
  ])(
    'places $doom doom on the Brotherhood Cultist with the Relic as At the Exhibit advances with $decks in play',
    ({ otherDecks, doom }) => {
      const game = otherDecks(
        startedWithActs([codes.atTheExhibitCultist], { records: relicWithAlejandro }),
      );

      const advanced = advanceActs(game, 2);

      expect(advanced.cards[instanceId(`${cultist}#1`)]?.tokens.doom ?? 0).toBe(doom);
    },
  );
});

/** Advances act deck `number` (1, the first, when left out) from its act 1 past its act 3. */
function completeDeck(game: GameState, number?: 2 | 3): GameState {
  return advanceActs(game, 3, number);
}

describe('Threads of Fate agendas with fewer act decks', () => {
  const advanceAgenda = { type: 'Advance', deck: 'agenda' } as const;
  const agendaDoom = (game: GameState) => game.cards[game.agenda.current!]?.tokens.doom ?? 0;

  it.each<{ decks: string; game: () => GameState; doom: number }>([
    { decks: 'all 3 act decks', game: () => started(), doom: 0 },
    { decks: '2 act decks, the first completed', game: () => completeDeck(started()), doom: 1 },
    {
      decks: '1 act deck, the first two completed',
      game: () => completeDeck(completeDeck(started()), 2),
      doom: 0,
    },
  ])('places $doom doom on agenda 2 as agenda 1 advances with $decks in play', ({ game, doom }) => {
    const advanced = stateAfter(ctx, game(), advanceAgenda);

    expect(agendaDoom(advanced)).toBe(doom);
  });

  it.each<{ decks: string; game: () => GameState; doom: number }>([
    { decks: 'all 3 act decks', game: () => started(), doom: 0 },
    { decks: '2 act decks, the first completed', game: () => completeDeck(started()), doom: 1 },
    {
      decks: '1 act deck, the first two completed',
      game: () => completeDeck(completeDeck(started()), 2),
      doom: 2,
    },
  ])('places $doom doom on agenda 3 as agenda 2 advances with $decks in play', ({ game, doom }) => {
    const advanced = stateAfter(ctx, game(), advanceAgenda, advanceAgenda);

    expect(agendaDoom(advanced)).toBe(doom);
  });
});

describe('Threads of Fate act 3s', () => {
  it('lets the game go on when an act deck is completed beside the others', () => {
    const game = completeDeck(started());

    expect(game.meta.ended).toBeUndefined();
    expect(codesIn(game, { kind: 'actDeck' })).toEqual([]);
  });

  it('ends the game with Resolution 1 when the last act deck in play is completed, recording all three threads as completed', () => {
    const ended = completeDeck(completeDeck(completeDeck(started()), 2), 3);

    expect(ended.meta).toMatchObject({ ended: true, resolution: 'R1' });
    expect(
      resolutionSummary(campaign.proposeResolution(ctx, ended, threadsOfFateResolutions)),
    ).toEqual(
      expect.arrayContaining([
        `${story.foundTheMissingRelic}: true`,
        `${story.rescuedAlejandro}: true`,
        `${story.forgedABondWithIchtaca}: true`,
      ]),
    );
  });
});

describe('Threads of Fate act 3s holding the Relic of Ages or Alejandro Vela at a location', () => {
  /** An act 2 of act deck `deck` (the first when left out) whose back attaches `held` to `location`. */
  type HeldAtLocationAct = {
    act: string;
    code: CardCode;
    choices: Omit<Parameters<typeof started>[0], 'seed'>;
    deck?: 2;
    held: string;
    location: CardCode;
    printedShroud: number;
  };
  /** Roland moves straight to `location`, revealing it, and discovers all clues on it but `left`. */
  const rolandClears = (game: GameState, location: InstanceId, left = 0) => {
    const there = stateAfter(ctx, game, {
      type: 'MoveInvestigator',
      investigatorId: roland,
      to: location,
      ignoreConnections: true,
    });
    return stateAfter(ctx, there, {
      type: 'DiscoverClues',
      investigatorId: roland,
      locationId: location,
      amount: (there.cards[location]?.tokens.clue ?? 0) - left,
    });
  };

  it.each<HeldAtLocationAct>([
    {
      act: 'At the Exhibit (Town Hall)',
      code: codes.atTheExhibitTownHall,
      choices: { records: relicWithAlejandro },
      held: 'the Relic',
      location: codes.townHall,
      printedShroud: 4,
    },
    {
      act: "Harlan's Curse (safekeeping)",
      code: codes.harlansCurseSafekeeping,
      choices: { records: { [story.gaveRelicToHarlan]: yes } },
      held: 'the Relic',
      location: codes.curiositieShoppe,
      printedShroud: 2,
    },
    {
      act: 'At the Station (Train Tracks)',
      code: codes.atTheStationTrainTracks,
      choices: { alejandro: 'scenario.threadsOfFate.setup.goToThePolice' },
      deck: 2,
      held: 'Alejandro',
      location: codes.trainTracks,
      printedShroud: 3,
    },
    {
      act: 'Friends in High Places (Town Hall)',
      code: codes.friendsInHighPlacesTownHall,
      choices: { alejandro: 'scenario.threadsOfFate.setup.searchAlone' },
      deck: 2,
      held: 'Alejandro',
      location: codes.townHall,
      printedShroud: 4,
    },
  ])(
    'gives $location +2 shroud while $held is attached to it, after $act',
    ({ code, choices, deck, location, printedShroud }) => {
      const game = startedWithActs([code], choices);

      const advanced = advanceActs(game, 2, deck);

      const place = advanced.cards[instanceId(`${location}#1`)]!;
      expect(effectiveValue(ctx, advanced, place, 'shroud')).toBe(printedShroud + 2);
    },
  );

  it.each<Omit<HeldAtLocationAct, 'printedShroud'>>([
    {
      act: 'At the Exhibit (Town Hall)',
      code: codes.atTheExhibitTownHall,
      choices: { records: relicWithAlejandro },
      held: 'the Relic',
      location: codes.townHall,
    },
    {
      act: "Harlan's Curse (safekeeping)",
      code: codes.harlansCurseSafekeeping,
      choices: { records: { [story.gaveRelicToHarlan]: yes } },
      held: 'the Relic',
      location: codes.curiositieShoppe,
    },
    {
      act: 'At the Station (Train Tracks)',
      code: codes.atTheStationTrainTracks,
      choices: { alejandro: 'scenario.threadsOfFate.setup.goToThePolice' },
      deck: 2,
      held: 'Alejandro',
      location: codes.trainTracks,
    },
    {
      act: 'Friends in High Places (Town Hall)',
      code: codes.friendsInHighPlacesTownHall,
      choices: { alejandro: 'scenario.threadsOfFate.setup.searchAlone' },
      deck: 2,
      held: 'Alejandro',
      location: codes.townHall,
    },
  ])(
    'completes the act deck as Roland discovers the last clue on $location, where $held is, after $act',
    ({ code, choices, deck, location }) => {
      const game = advanceActs(startedWithActs([code], choices), 2, deck);

      const cleared = rolandClears(game, instanceId(`${location}#1`));

      expect(codesIn(game, { kind: 'actDeck', ...(deck && { number: deck }) })).toHaveLength(1);
      expect(codesIn(cleared, { kind: 'actDeck', ...(deck && { number: deck }) })).toEqual([]);
      expect(cleared.meta.ended).toBeUndefined();
    },
  );

  it.each<Omit<HeldAtLocationAct, 'printedShroud'> & { card: CardCode }>([
    {
      act: 'At the Exhibit (Town Hall)',
      code: codes.atTheExhibitTownHall,
      choices: { records: relicWithAlejandro },
      held: 'the Relic',
      card: codes.relicOfAges,
      location: codes.townHall,
    },
    {
      act: "Harlan's Curse (safekeeping)",
      code: codes.harlansCurseSafekeeping,
      choices: { records: { [story.gaveRelicToHarlan]: yes } },
      held: 'the Relic',
      card: codes.relicOfAges,
      location: codes.curiositieShoppe,
    },
    {
      act: 'At the Station (Train Tracks)',
      code: codes.atTheStationTrainTracks,
      choices: { alejandro: 'scenario.threadsOfFate.setup.goToThePolice' },
      deck: 2,
      held: 'Alejandro',
      card: codes.alejandroVela,
      location: codes.trainTracks,
    },
    {
      act: 'Friends in High Places (Town Hall)',
      code: codes.friendsInHighPlacesTownHall,
      choices: { alejandro: 'scenario.threadsOfFate.setup.searchAlone' },
      deck: 2,
      held: 'Alejandro',
      card: codes.alejandroVela,
      location: codes.townHall,
    },
  ])(
    'hands $held to Roland, nearest to $location, without asking, as he clears it with Daisy in Rivertown, after $act',
    ({ code, choices, deck, card, location }) => {
      const game = advanceActs(startedWithActs([code], choices), 2, deck);

      const cleared = rolandClears(game, instanceId(`${location}#1`));

      expect(cleared.pending).toEqual([]);
      expect(cleared.cards[instanceId(`${card}#1`)]?.zone).toEqual({
        kind: 'playArea',
        investigatorId: roland,
      });
    },
  );

  it('completes the act deck as Find the Relic turns up with the Curiositie Shoppe, where Harlan kept the Relic, already cleared', () => {
    const game = startedWithActs([codes.harlansCurseSafekeeping], {
      records: { [story.gaveRelicToHarlan]: yes },
    });
    const cleared = rolandClears(game, instanceId(`${codes.curiositieShoppe}#1`));

    const turnedUp = advanceActs(cleared, 2);

    expect(codesIn(turnedUp, { kind: 'actDeck' })).toEqual([]);
  });

  it('leaves Find the Relic current while the Town Hall, where the Relic is, is unrevealed and so has no clues yet', () => {
    const game = advanceActs(startedWithActs([codes.atTheExhibitTownHall]), 2);

    const discovered = stateAfter(ctx, game, {
      type: 'DiscoverClues',
      investigatorId: roland,
      locationId: instanceId(`${arkham.rivertown}#1`),
      amount: 1,
    });

    expect(discovered.cards[instanceId(`${codes.townHall}#1`)]?.tokens.clue).toBeUndefined();
    expect(codesIn(discovered, { kind: 'actDeck' })).toEqual([codes.findTheRelic]);
  });

  it('leaves Find the Relic current while the Town Hall, where the Relic is, still holds a clue', () => {
    const game = advanceActs(startedWithActs([codes.atTheExhibitTownHall]), 2);

    const discovered = rolandClears(game, instanceId(`${codes.townHall}#1`), 1);

    expect(discovered.cards[instanceId(`${codes.townHall}#1`)]?.tokens.clue).toBe(1);
    expect(codesIn(discovered, { kind: 'actDeck' })).toEqual([codes.findTheRelic]);
  });
});

describe('Threads of Fate act 3s holding the Relic of Ages or Alejandro Vela on an enemy', () => {
  /** An act 2 of act deck `deck` (the first when left out) whose back attaches `held` to `elite`. */
  type HeldByEnemyAct = {
    act: string;
    code: CardCode;
    choices: Omit<Parameters<typeof started>[0], 'seed'>;
    deck?: 2;
    held: string;
    elite: CardCode;
    printedHealth: number;
  };

  it.each<HeldByEnemyAct>([
    {
      act: "Harlan's Curse (cursed)",
      code: codes.harlansCurseCursed,
      choices: { records: { [story.gaveRelicToHarlan]: yes } },
      held: 'the Relic',
      elite: codes.cursedHarlanEarnstone,
      printedHealth: 2,
    },
    {
      act: 'Friends in High Places (conspirator)',
      code: codes.friendsInHighPlacesConspirator,
      choices: { alejandro: 'scenario.threadsOfFate.setup.searchAlone' },
      deck: 2,
      held: 'Alejandro',
      elite: codes.conspiratorHenryDeveau,
      printedHealth: 3,
    },
  ])(
    'gives the Elite +2 health per investigator (4 for two) while $held is attached to it, after $act',
    ({ code, choices, deck, elite, printedHealth }) => {
      const game = startedWithActs([code], choices);

      const advanced = advanceActs(game, 2, deck);

      const enemy = advanced.cards[instanceId(`${elite}#1`)]!;
      expect(effectiveValue(ctx, advanced, enemy, 'health')).toBe(printedHealth + 4);
    },
  );

  it.each<Omit<HeldByEnemyAct, 'printedHealth'>>([
    {
      act: "Harlan's Curse (cursed)",
      code: codes.harlansCurseCursed,
      choices: { records: { [story.gaveRelicToHarlan]: yes } },
      held: 'the Relic',
      elite: codes.cursedHarlanEarnstone,
    },
    {
      act: 'Friends in High Places (conspirator)',
      code: codes.friendsInHighPlacesConspirator,
      choices: { alejandro: 'scenario.threadsOfFate.setup.searchAlone' },
      deck: 2,
      held: 'Alejandro',
      elite: codes.conspiratorHenryDeveau,
    },
  ])(
    'completes the act deck as the Elite holding $held is defeated, after $act',
    ({ code, choices, deck, elite }) => {
      const game = advanceActs(startedWithActs([code], choices), 2, deck);

      // Roland and Daisy stand together, so Roland, the lead, is asked who takes the card first.
      const defeated = withDecisionsAnswered(
        stateAfter(ctx, game, { type: 'DefeatEnemy', enemyId: instanceId(`${elite}#1`) }),
      );

      expect(codesIn(game, { kind: 'actDeck', ...(deck && { number: deck }) })).toHaveLength(1);
      expect(codesIn(defeated, { kind: 'actDeck', ...(deck && { number: deck }) })).toEqual([]);
      expect(defeated.meta.ended).toBeUndefined();
    },
  );

  it.each<Omit<HeldByEnemyAct, 'printedHealth'> & { card: CardCode; at: CardCode }>([
    {
      act: "Harlan's Curse (cursed)",
      code: codes.harlansCurseCursed,
      choices: { records: { [story.gaveRelicToHarlan]: yes } },
      held: 'the Relic',
      card: codes.relicOfAges,
      elite: codes.cursedHarlanEarnstone,
      at: arkham.easttown,
    },
    {
      act: 'Friends in High Places (conspirator)',
      code: codes.friendsInHighPlacesConspirator,
      choices: { alejandro: 'scenario.threadsOfFate.setup.searchAlone' },
      deck: 2,
      held: 'Alejandro',
      card: codes.alejandroVela,
      elite: codes.conspiratorHenryDeveau,
      at: codes.velmasDiner,
    },
  ])(
    'hands $held to Daisy, standing with the Elite in $at, without asking Roland in Rivertown, as the Elite is defeated, after $act',
    ({ code, choices, deck, card, elite, at }) => {
      const game = advanceActs(startedWithActs([code], choices), 2, deck);
      const daisyThere = stateAfter(ctx, game, {
        type: 'MoveInvestigator',
        investigatorId: daisy,
        to: instanceId(`${at}#1`),
        ignoreConnections: true,
      });

      const defeated = stateAfter(ctx, daisyThere, {
        type: 'DefeatEnemy',
        enemyId: instanceId(`${elite}#1`),
      });

      expect(defeated.pending).toEqual([]);
      expect(defeated.cards[instanceId(`${card}#1`)]?.zone).toEqual({
        kind: 'playArea',
        investigatorId: daisy,
      });
    },
  );

  it('leaves Recover the Relic current as Henry Deveau, holding Alejandro, not the Relic, is defeated', () => {
    const game = startedWithActs([codes.harlansCurseCursed, codes.friendsInHighPlacesConspirator], {
      records: { [story.gaveRelicToHarlan]: yes },
      alejandro: 'scenario.threadsOfFate.setup.searchAlone',
    });
    const bothHeld = advanceActs(advanceActs(game, 2), 2, 2);

    // Roland and Daisy stand together, so Roland, the lead, is asked who takes Alejandro first.
    const defeated = withDecisionsAnswered(
      stateAfter(ctx, bothHeld, {
        type: 'DefeatEnemy',
        enemyId: instanceId(`${codes.conspiratorHenryDeveau}#1`),
      }),
    );

    expect(codesIn(defeated, { kind: 'actDeck' })).toEqual([codes.recoverTheRelic]);
    expect(codesIn(defeated, { kind: 'actDeck', number: 2 })).toEqual([]);
  });
});

describe("Threads of Fate: The Brotherhood Is Revealed's bonuses for Ichtaca's prey", () => {
  const maria = instanceId(`${codes.conspiratorMariaDeSilva}#1`);
  const shoppe = instanceId(`${codes.curiositieShoppe}#1`);
  /**
   * Strange Relics (conspirator) advanced with Roland and Daisy playing: Maria, Ichtaca's prey,
   * waits in the Curiositie Shoppe.
   */
  const preyRevealed = () =>
    advanceActs(
      startedWithActs([codes.strangeRelicsConspirator], {
        ichtaca: 'scenario.threadsOfFate.setup.stopHer',
      }),
      2,
      3,
    );
  /** Roland moves straight to the Curiositie Shoppe, revealing it with its clues. */
  const rolandRevealsTheShoppe = (game: GameState) =>
    stateAfter(ctx, game, {
      type: 'MoveInvestigator',
      investigatorId: roland,
      to: shoppe,
      ignoreConnections: true,
    });

  it.each<{ value: 'fight' | 'evade' | 'health'; printed: number; raised: number }>([
    { value: 'fight', printed: 3, raised: 4 },
    { value: 'evade', printed: 2, raised: 3 },
    { value: 'health', printed: 4, raised: 6 },
  ])(
    'gives Maria $value $raised (printed $printed; health +1 per investigator, 2 for two) while the Curiositie Shoppe holds no clue',
    ({ value, raised }) => {
      const game = preyRevealed();

      const cleared = stateAfter(ctx, rolandRevealsTheShoppe(game), {
        type: 'DiscoverClues',
        investigatorId: roland,
        locationId: shoppe,
        amount: 4,
      });

      expect(cleared.cards[shoppe]?.tokens.clue).toBeUndefined();
      expect(cleared.cards[maria]?.zone.kind).toBe('engaged');
      expect(effectiveValue(ctx, cleared, cleared.cards[maria]!, value)).toBe(raised);
    },
  );

  it.each<{ value: 'fight' | 'evade' | 'health'; printed: number }>([
    { value: 'fight', printed: 3 },
    { value: 'evade', printed: 2 },
    { value: 'health', printed: 4 },
  ])(
    'leaves Maria her printed $value $printed while the revealed Curiositie Shoppe holds clues',
    ({ value, printed }) => {
      const revealed = rolandRevealsTheShoppe(preyRevealed());

      expect(revealed.cards[shoppe]?.tokens.clue).toBe(4);
      expect(effectiveValue(ctx, revealed, revealed.cards[maria]!, value)).toBe(printed);
    },
  );
});

describe("Threads of Fate: Strange Occurrences' surge at Ichtaca's destinations", () => {
  const huntingShadow = instanceId('01135#1');
  const secondHuntingShadow = instanceId('01135#2');
  const easttown = instanceId(`${arkham.easttown}#1`);
  const rivertown = instanceId(`${arkham.rivertown}#1`);
  /**
   * Strange Occurrences current, Rivertown and Downtown Ichtaca's destinations, Roland and Daisy
   * in Rivertown, and Hunting Shadow on top of the encounter deck with a second copy below it.
   */
  const occurring = () =>
    stateAfter(
      ctx,
      advanceActs(
        startedWithActs([codes.strangeRelicsDestinations], {
          ichtaca: 'scenario.threadsOfFate.setup.stopHer',
        }),
        2,
        3,
      ),
      { type: 'MoveCard', cardId: secondHuntingShadow, to: { kind: 'encounterDeck' }, index: 0 },
      { type: 'MoveCard', cardId: huntingShadow, to: { kind: 'encounterDeck' }, index: 0 },
    );
  /** Roland draws the top encounter card, and every revelation asked is answered. */
  const rolandDraws = (game: GameState) =>
    withDecisionsAnswered(
      stateAfter(ctx, game, {
        type: 'DrawCard',
        investigatorId: roland,
        from: { kind: 'encounterDeck' },
      }),
    );
  /** Roland moves straight to `location`. */
  const rolandMovesTo = (game: GameState, location: InstanceId) =>
    stateAfter(ctx, game, {
      type: 'MoveInvestigator',
      investigatorId: roland,
      to: location,
      ignoreConnections: true,
    });
  /** The cards Roland drew from the encounter deck this round, in order. */
  const rolandsDraws = (game: GameState) =>
    (game.meta.encounterDraws ?? [])
      .filter(({ investigatorId }) => investigatorId === roland)
      .map(({ cardId }) => cardId);

  it('gives Hunting Shadow surge as Roland draws it in Rivertown, one of the destinations, so he draws a second Hunting Shadow next', () => {
    const drawn = rolandDraws(occurring());

    expect(rolandsDraws(drawn)).toEqual([huntingShadow, secondHuntingShadow]);
  });

  it('gives Hunting Shadow no surge as Roland draws it in Easttown, which is no destination', () => {
    const drawn = rolandDraws(rolandMovesTo(occurring(), easttown));

    expect(rolandsDraws(drawn)).toEqual([huntingShadow]);
    expect(drawn.cards[secondHuntingShadow]?.zone).toEqual({ kind: 'encounterDeck' });
  });

  it('gives a second Hunting Shadow no surge as Roland draws it in Rivertown after drawing Hunting Shadow in Easttown this round', () => {
    const firstDrawn = rolandDraws(rolandMovesTo(occurring(), easttown));

    const secondDrawn = rolandDraws(rolandMovesTo(firstDrawn, rivertown));

    expect(rolandsDraws(secondDrawn)).toEqual([huntingShadow, secondHuntingShadow]);
  });

  it('gives Words of Power surge as Roland draws it in Rivertown, though its revelation already put it into his threat area, so he draws Hunting Shadow next', () => {
    const wordsOfPower = instanceId(`${FORGOTTEN_AGE_CODES.wordsOfPower}#1`);
    const wordsOnTop = stateAfter(ctx, occurring(), {
      type: 'MoveCard',
      cardId: wordsOfPower,
      to: { kind: 'encounterDeck' },
      index: 0,
    });

    const drawn = rolandDraws(wordsOnTop);

    expect(rolandsDraws(drawn)).toEqual([wordsOfPower, huntingShadow]);
    expect(drawn.cards[wordsOfPower]?.zone).toEqual({ kind: 'threatArea', investigatorId: roland });
  });
});
