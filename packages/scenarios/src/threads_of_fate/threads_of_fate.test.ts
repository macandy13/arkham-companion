import { describe, expect, it } from 'vitest';
import {
  campaign,
  cardCode,
  cardDbWith,
  cardStats,
  emptyState,
  execute,
  instanceId,
  investigatorId,
  neighbours,
  scenario,
  type CampaignInvestigator,
  type CardCode,
  type GameState,
  type ScenarioContext,
  type CampaignLog,
  type Zone,
} from '@arkham/engine';
import {
  answer,
  codesIn,
  daisyMember,
  makeCampaignLog,
  resolutionSummary,
  rolandMember,
  runFrom,
  stateAfter,
} from '@arkham/engine/test/utils';
import {
  THREADS_OF_FATE_MAP,
  FORGOTTEN_AGE_STORY,
  MIDNIGHT_MASKS_CODES,
  THREADS_OF_FATE_CODES,
  THREADS_OF_FATE_RESOLUTIONS,
  threadsOfFate,
  threadsOfFateCards,
  threadsOfFateResolutions,
} from '../index';
import { daisyWalker, rolandBanks, zealotInvestigatorCards } from '../investigators';

const ctx: ScenarioContext = {
  cards: cardDbWith(threadsOfFateCards, zealotInvestigatorCards),
  scenario: threadsOfFate,
};
const codes = THREADS_OF_FATE_CODES;
const arkham = MIDNIGHT_MASKS_CODES;
const story = FORGOTTEN_AGE_STORY;
const roland = investigatorId('roland');
const daisy = investigatorId('daisy');
const yes = { kind: 'flag', value: true } as const;
/** The players' answers to the setup's question about Alejandro. */
type AlejandroChoice =
  'scenario.threadsOfFate.setup.goToThePolice' | 'scenario.threadsOfFate.setup.searchAlone';
/** The log's story records a test starts from. */
type StoryRecords = CampaignLog['story'];

/**
 * Roland's and Daisy's game of Threads of Fate, Roland leading, in a campaign whose log holds
 * `records`, Roland having earned `earnedCards`, the players answering the setup's question with `alejandro`, the setup's by-hand
 * step done.
 */
function started({
  records = {},
  earnedCards = [],
  alejandro = 'scenario.threadsOfFate.setup.searchAlone',
  seed = 1,
}: {
  records?: StoryRecords;
  earnedCards?: readonly CardCode[];
  alejandro?: AlejandroChoice;
  seed?: number;
} = {}): GameState {
  const member: CampaignInvestigator = { ...rolandMember, earnedCards };
  const setup = scenario.compileSetup(ctx, {
    seed,
    investigators: [
      { id: roland, code: rolandBanks.code },
      { id: daisy, code: daisyWalker.code },
    ],
    campaign: makeCampaignLog({
      investigators: [member, daisyMember],
      story: records,
      scenarioIds: [threadsOfFate.id],
    }),
    choices: { 'scenario.threadsOfFate.setup.alejandro': alejandro },
  });
  return stateAfter(
    ctx,
    execute(ctx, emptyState(), setup).state,
    answer('setupByHand:scenario.threadsOfFate.setup.fromTheDecks', 'done'),
  );
}

/** Card names in `zone`, sorted. */
function namesIn(state: GameState, zone: Zone): string[] {
  return codesIn(state, zone)
    .map((code) => cardStats(ctx.cards, cardCode(code)).name)
    .sort();
}

describe('Threads of Fate setup', () => {
  it('puts Arkham’s seven locations into play with Roland in Rivertown', () => {
    const state = started();

    expect(namesIn(state, { kind: 'location', mapId: THREADS_OF_FATE_MAP })).toEqual([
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
    expect(namesIn(started(), { kind: 'setAside' })).toEqual(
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
    const deck = namesIn(started(), { kind: 'encounterDeck' });

    expect(deck).toHaveLength(30);
    expect(deck.filter((name) => name === 'Hunting Shadow')).toHaveLength(3);
    expect(deck.filter((name) => name === 'False Lead')).toHaveLength(2);
    expect(deck).toContain('Brotherhood Cultist');
    expect(deck).not.toContain('The Masked Hunter');
    expect(deck).not.toContain('Harlan Earnstone');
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

  it.each<{ ichtaca: string; records: StoryRecords; versions: CardCode[][] }>([
    {
      ichtaca: 'they listened to her tale',
      records: { [story.listenedToIchtaca]: yes },
      versions: [
        [codes.theGuardiansInquiry, codes.strangeRelicsConspirator, codes.theBrotherhoodIsRevealed],
        [codes.theGuardiansInquiry, codes.strangeRelicsDestinations, codes.strangeOccurrences],
      ],
    },
    {
      ichtaca: 'she left without them',
      records: { [story.ichtacaLeftWithoutYou]: yes },
      versions: [
        [codes.trialOfTheHuntress, codes.theCaveOfDarknessPrey, codes.theBrotherhoodIsRevealed],
        [codes.trialOfTheHuntress, codes.theCaveOfDarknessTunnels, codes.strangeOccurrences],
      ],
    },
  ])('builds the "e/f" deck of either of two versions when $ichtaca', ({ records, versions }) => {
    expect(versionsBuilt((seed) => actDecks(started({ records, seed }))[2]!)).toEqual(
      [...versions].sort(),
    );
  });

  it.each<{ records: StoryRecords; reverseSide: string }>([
    { records: { [story.gaveRelicToHarlan]: yes }, reverseSide: 'Harlan Earnstone' },
    { records: {}, reverseSide: 'Eztli Exhibit' },
    { records: { [story.listenedToIchtaca]: yes }, reverseSide: 'Maria DeSilva' },
    { records: {}, reverseSide: 'Black Cave' },
  ])('sets aside the $reverseSide an act 1 turns into', ({ records, reverseSide }) => {
    expect(namesIn(started({ records }), { kind: 'setAside' })).toContain(reverseSide);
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
   * The game ended with no resolution after the decks of `completed` threads were completed: their
   * act 1 and act 3 left the game as they advanced (an act 1 earns a point of experience).
   */
  function endedHaving(
    completed: readonly Thread[],
    { records = {}, earnedCards = [] }: { records?: StoryRecords; earnedCards?: CardCode[] } = {},
  ): GameState {
    const acts = completed.flatMap((thread) => [...actsOf[thread].first, ...actsOf[thread].last]);
    const begun = started({ records, earnedCards });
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

  it('gives 2 experience instead of Alejandro and Ichtaca to investigators forging their own path', () => {
    const game = endedHaving(['alejandro', 'ichtaca'], {
      records: { [story.forgingOwnPath]: yes },
    });

    expect(proposed(game)).toEqual([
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

describe('Threads of Fate act 3s', () => {
  /** Advances act deck `number` (1, the first, when left out) from its act 1 past its act 3. */
  function completeDeck(game: GameState, number?: 2 | 3): GameState {
    const advance = { type: 'Advance', deck: 'act', ...(number && { number }) } as const;
    return stateAfter(ctx, game, advance, advance, advance);
  }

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
