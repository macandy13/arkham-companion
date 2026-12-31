import { describe, expect, it } from 'vitest';
import {
  atLocation,
  blankAct,
  blankEnemy,
  blankLocation,
  campaign,
  cardDbWith,
  emptyState,
  engagedWith,
  execute,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
  placeTokens,
  removeTokens,
  scenario,
  targetOption,
  victoryDisplay,
  type CampaignLog,
  type CardCode,
  type Command,
  type GameState,
  type GameBuilder,
  type InstanceId,
  type ScenarioContext,
  type SkillName,
} from '@arkham/engine';
import {
  answer,
  cardIn,
  codesIn,
  daisyMember,
  makeCampaignLog,
  namesIn,
  rejectionOf,
  logCarrying,
  resolutionSummary,
  rolandMember,
  stateAfter,
  withDecisionsAnswered,
} from '@arkham/engine/test/utils';
import { FORGOTTEN_AGE_SUPPLIES } from '../the_forgotten_age/supplies';
import {
  FORGOTTEN_AGE_STORY,
  MIDNIGHT_MASKS_CODES,
  RETURN_TO_THE_DOOM_OF_EZTLI_CODES,
  RETURN_TO_THREADS_OF_FATE_CODES,
  returnToThreadsOfFate,
  returnToThreadsOfFateCards,
  returnToThreadsOfFateResolutions,
  THREADS_OF_FATE_CODES,
  THREADS_OF_FATE_MAP,
} from '../index';
import { daisyWalker, rolandBanks, zealotInvestigatorCards } from '../investigators';

const ctx: ScenarioContext = {
  cards: cardDbWith(returnToThreadsOfFateCards, zealotInvestigatorCards),
  scenario: returnToThreadsOfFate,
};
const codes = RETURN_TO_THREADS_OF_FATE_CODES;
const original = THREADS_OF_FATE_CODES;
const story = FORGOTTEN_AGE_STORY;
const harbingerOfValusia = RETURN_TO_THE_DOOM_OF_EZTLI_CODES.harbingerOfValusia;
const roland = investigatorId('roland');
const daisy = investigatorId('daisy');
/** The seed whose setup picks the act 2 that spawns the Harbinger for either expedition, and sets the Harbinger aside. */
const seedWithHarbinger = 1;
/** The seed whose setup picks the act 2 that brings Clinton Freeman when finding the root of the problem. */
const seedWithClintonFreeman = 6;
/** The seed whose setup picks the act 2 that brings the Loading Docks when finding the source. */
const seedWithLoadingDocks = 6;
const setAside = { kind: 'setAside' } as const;
const fourthActDeck = { kind: 'actDeck', number: 4 } as const;
/** The players' answers to the setup's question for the "g/h" deck. */
type ExpeditionChoice =
  | 'scenario.returnToThreadsOfFate.setup.findTheSource'
  | 'scenario.returnToThreadsOfFate.setup.findTheRoot';

/**
 * Roland's and Daisy's game of Return to Threads of Fate, Roland leading, with the relic given to
 * Alejandro, stopping Ichtaca, searching for Alejandro alone and answering the "g/h" deck's
 * question with `expedition`, the setup's by-hand step done; the campaign log also holds `records`.
 */
function started(
  expedition: ExpeditionChoice = 'scenario.returnToThreadsOfFate.setup.findTheSource',
  seed = 1,
  records: CampaignLog['story'] = {},
): GameState {
  const setup = scenario.compileSetup(ctx, {
    seed,
    investigators: [
      { id: roland, code: rolandBanks.code },
      { id: daisy, code: daisyWalker.code },
    ],
    campaign: makeCampaignLog({
      investigators: [rolandMember, daisyMember],
      story: { [story.gaveRelicToAlejandro]: { kind: 'flag', value: true }, ...records },
      scenarioIds: [returnToThreadsOfFate.id],
    }),
    choices: {
      'scenario.threadsOfFate.setup.ichtaca': 'scenario.threadsOfFate.setup.stopHer',
      'scenario.threadsOfFate.setup.alejandro': 'scenario.threadsOfFate.setup.searchAlone',
      'scenario.returnToThreadsOfFate.setup.anotherExpedition': expedition,
    },
  });
  return stateAfter(
    ctx,
    execute(ctx, emptyState(), setup).state,
    answer('setupByHand:scenario.threadsOfFate.setup.fromTheDecks', 'done'),
  );
}

/** The different "g/h" decks that setups with seeds 1 to 8 build for `expedition`, sorted. */
function fourthDecksBuilt(expedition: ExpeditionChoice): string[][] {
  const decks = [1, 2, 3, 4, 5, 6, 7, 8].map((seed) =>
    codesIn(started(expedition, seed), fourthActDeck).join(' '),
  );
  return [...new Set(decks)].sort().map((deck) => deck.split(' '));
}

describe('Return to Threads of Fate setup', () => {
  it.each<{ expedition: ExpeditionChoice; versions: CardCode[][] }>([
    {
      expedition: 'scenario.returnToThreadsOfFate.setup.findTheSource',
      versions: [
        [codes.searchForTheSource, codes.seekingTroubleHarbinger, codes.impossiblePursuit],
        [codes.searchForTheSource, codes.seekingTroubleDocks, codes.discoverTheTruth],
      ],
    },
    {
      expedition: 'scenario.returnToThreadsOfFate.setup.findTheRoot',
      versions: [
        [codes.searchForTheMeaning, codes.theOvergrownEstateHarbinger, codes.impossiblePursuit],
        [codes.searchForTheMeaning, codes.theOvergrownEstateFreeman, codes.discoverTheTruth],
      ],
    },
  ])(
    'builds the fourth, "g/h" act deck of either of two versions for $expedition',
    ({ expedition, versions }) => {
      expect(fourthDecksBuilt(expedition)).toEqual(versions.map((deck) => [...deck]).sort());
    },
  );

  it.each<{ expedition: ExpeditionChoice; seed: number; act2: CardCode; waiting: CardCode[] }>([
    {
      expedition: 'scenario.returnToThreadsOfFate.setup.findTheSource',
      seed: 6,
      act2: codes.seekingTroubleDocks,
      waiting: [codes.merleGarvin, codes.loadingDocks],
    },
    {
      expedition: 'scenario.returnToThreadsOfFate.setup.findTheSource',
      seed: 1,
      act2: codes.seekingTroubleHarbinger,
      waiting: [codes.merleGarvin, harbingerOfValusia],
    },
    {
      expedition: 'scenario.returnToThreadsOfFate.setup.findTheRoot',
      seed: 6,
      act2: codes.theOvergrownEstateFreeman,
      waiting: [codes.theHastingsEstate, codes.clintonFreeman],
    },
    {
      expedition: 'scenario.returnToThreadsOfFate.setup.findTheRoot',
      seed: 1,
      act2: codes.theOvergrownEstateHarbinger,
      waiting: [codes.theHastingsEstate, harbingerOfValusia],
    },
  ])(
    'sets aside the cards the "g/h" acts bring into play: with $act2 (seed $seed), $waiting',
    ({ expedition, seed, act2, waiting }) => {
      const state = started(expedition, seed);

      expect(codesIn(state, fourthActDeck)).toContain(act2);
      for (const code of waiting) expect(codesIn(state, setAside)).toContain(code);
    },
  );

  it.each<{ expedition: ExpeditionChoice }>([
    { expedition: 'scenario.returnToThreadsOfFate.setup.findTheSource' },
    { expedition: 'scenario.returnToThreadsOfFate.setup.findTheRoot' },
  ])(
    'sets aside the Harbinger with the 3 damage the campaign log notes, for $expedition',
    ({ expedition }) => {
      const state = started(expedition, seedWithHarbinger, {
        [story.harbingerIsStillAlive]: { kind: 'flag', value: true },
        [story.harbingerDamage]: { kind: 'count', value: 3 },
      });

      expect(state.cards[instanceId(`${harbingerOfValusia}#1`)]).toMatchObject({
        zone: setAside,
        tokens: { damage: 3 },
      });
    },
  );

  it('sets aside Veda Whitsley with the Town Hall', () => {
    const state = started();

    expect(codesIn(state, setAside)).toContain(codes.vedaWhitsley);
    expect(codesIn(state, setAside)).toContain(original.townHall);
  });

  it('shuffles the Cult of Pnakotus in instead of the Dark Cult', () => {
    const deck = namesIn(ctx.cards, started(), { kind: 'encounterDeck' });

    expect(deck.filter((name) => name === 'Brotherhood Acolyte')).toHaveLength(3);
    expect(deck.filter((name) => name === 'Stolen Mind')).toHaveLength(1);
    expect(deck.filter((name) => name === 'From Another Time')).toHaveLength(2);
    expect(deck).not.toContain('Acolyte');
    expect(deck).not.toContain('Mysterious Chanting');
  });
});

describe('Return to Threads of Fate act 3s', () => {
  /**
   * Advances act deck `number` (1, the first, when left out) from its act 1 past its act 3, the
   * lead taking the first option of what a back asks (who gets Ichtaca, with everyone in Rivertown).
   */
  function completeDeck(game: GameState, number?: 2 | 3 | 4): GameState {
    const advance = { type: 'Advance', deck: 'act', ...(number && { number }) } as const;
    return [advance, advance, advance].reduce(
      (state, command) => withDecisionsAnswered(ctx, stateAfter(ctx, state, command)),
      game,
    );
  }

  it('lets the game go on when the first three act decks are completed and the "g/h" deck is still in play', () => {
    const game = completeDeck(completeDeck(completeDeck(started()), 2), 3);

    expect(game.meta.ended).toBeUndefined();
    expect(codesIn(game, fourthActDeck)).toHaveLength(3);
  });

  it('ends the game with Resolution 1 when the "g/h" deck is completed last', () => {
    const ended = completeDeck(completeDeck(completeDeck(completeDeck(started()), 2), 3), 4);

    expect(ended.meta).toMatchObject({ ended: true, resolution: 'R1' });
  });
});

describe('Return to Threads of Fate act 2, whose reverse side is Sent from Another Time', () => {
  const alice = investigatorId('alice');
  const rivertown = instanceId('rivertown');
  const estate = instanceId('the_hastings_estate');
  const merleGarvin = instanceId('merle_garvin');
  const harbinger = instanceId('harbinger');

  /**
   * The Harbinger, set aside with 3 damage, once the act `act2` of the fourth deck has advanced
   * with `fury` marks under Yig's Fury: alice alone is at `aliceAt`, Merle Garvin in Rivertown.
   */
  const harbingerAfter = (act2: CardCode, aliceAt: InstanceId, fury: number) => {
    const table = PlayTable.start(
      newGame()
        .withLocation(rivertown, blankLocation('Rivertown'), { revealed: true })
        .withLocation(estate, cardIn(returnToThreadsOfFateCards, codes.theHastingsEstate))
        .withInvestigator(alice, { locationId: aliceAt })
        .withCampaign(
          makeCampaignLog({ story: { [story.yigsFury]: { kind: 'count', value: fury } } }),
        )
        .withAct(instanceId('act_2g'), cardIn(returnToThreadsOfFateCards, act2), 4)
        .withAct(
          instanceId('act_3g'),
          cardIn(returnToThreadsOfFateCards, codes.impossiblePursuit),
          4,
        )
        .withCard(
          merleGarvin,
          cardIn(returnToThreadsOfFateCards, codes.merleGarvin),
          atLocation(rivertown),
        )
        .withCard(harbinger, cardIn(returnToThreadsOfFateCards, harbingerOfValusia), setAside, {
          tokens: { damage: 3 },
        }),
    );
    table.play({ type: 'Advance', deck: 'act', number: 4 });
    return table.state.cards[harbinger];
  };

  it.each([
    {
      act: 'The Overgrown Estate',
      act2: codes.theOvergrownEstateHarbinger,
      place: 'The Hastings Estate',
      at: estate,
    },
    {
      act: 'Seeking Trouble',
      act2: codes.seekingTroubleHarbinger,
      place: 'Merle Garvin’s location',
      at: rivertown,
    },
  ])(
    '$act spawns the Harbinger with its 3 damage at $place, engaged with alice there with 6 marks, exhausted and unengaged with 5',
    ({ act2, at }) => {
      expect(harbingerAfter(act2, at, 6)).toMatchObject({
        zone: engagedWith(alice),
        exhausted: false,
        tokens: { damage: 3 },
      });
      expect(harbingerAfter(act2, at, 5)).toMatchObject({
        zone: atLocation(at),
        exhausted: true,
        tokens: { damage: 3 },
      });
    },
  );
});

describe('Return to Threads of Fate act 3g, Impossible Pursuit', () => {
  const alice = investigatorId('alice');
  const bob = investigatorId('bob');
  const rivertown = instanceId('rivertown');
  const northside = instanceId('northside');
  const harbinger = instanceId('harbinger');
  const vedaWhitsley = instanceId('veda_whitsley');
  const ghoul = instanceId('ghoul');
  const act3g = instanceId('act_3g');

  /**
   * Bob on his turn in Northside, engaged with a ghoul and the Harbinger, which holds `tokens`
   * (health 20 for two, vanishing at its fourth resource); alice, who leads, is in Rivertown. Act 3g
   * is the current act of the fourth deck, another act that of the first.
   */
  const bobFacingTheHarbinger = (tokens: { damage: number; resource: number }) =>
    PlayTable.start(
      newGame()
        .withLocation(rivertown, blankLocation('Rivertown'), { revealed: true })
        .withLocation(northside, blankLocation('Northside'), { revealed: true })
        .withConnection(rivertown, northside)
        .withInvestigator(alice, { locationId: rivertown })
        .withInvestigator(bob, { locationId: northside })
        .withAct(instanceId('another_act'), blankAct('another_act'))
        .withAct(act3g, cardIn(returnToThreadsOfFateCards, codes.impossiblePursuit), 4)
        .withCard(vedaWhitsley, cardIn(returnToThreadsOfFateCards, codes.vedaWhitsley), setAside)
        .withCard(
          harbinger,
          cardIn(returnToThreadsOfFateCards, harbingerOfValusia),
          engagedWith(bob),
          { tokens },
        )
        .withCard(ghoul, blankEnemy('ghoul'), engagedWith(bob))
        .withTurnOf(bob),
    );

  it.each([
    {
      leaves: 'is defeated',
      tokens: { damage: 19, resource: 0 },
      take: (table: PlayTable) => table.fight(bob, harbinger, { damage: 1 }),
    },
    {
      leaves: 'vanishes',
      tokens: { damage: 0, resource: 3 },
      take: (table: PlayTable) => table.evade(bob, harbinger),
    },
  ])(
    'advances and gives Veda Whitsley to bob, the nearest, as the Harbinger $leaves in Northside',
    ({ tokens, take }) => {
      const table = bobFacingTheHarbinger(tokens);

      take(table);

      expect(table.state.cards[act3g]?.zone).toEqual({ kind: 'outOfGame' });
      expect(table.state.cards[vedaWhitsley]?.zone).toEqual({
        kind: 'playArea',
        investigatorId: bob,
      });
      expect(table.state.meta.ended).toBeUndefined();
    },
  );

  it('has alice, who leads, pick who takes Veda Whitsley when she and bob are both in Northside, and then advances', () => {
    const table = bobFacingTheHarbinger({ damage: 19, resource: 0 });
    table.moveTo(alice, northside, { free: true });

    table.fight(bob, harbinger, { damage: 1 });
    expect(table.state.cards[act3g]?.zone).toEqual(fourthActDeck);
    table.answerOnly('alice');

    expect(table.state.cards[vedaWhitsley]?.zone).toEqual({
      kind: 'playArea',
      investigatorId: alice,
    });
    expect(table.state.cards[act3g]?.zone).toEqual({ kind: 'outOfGame' });
  });

  it('stays when another enemy is defeated next to the Harbinger', () => {
    const table = bobFacingTheHarbinger({ damage: 0, resource: 0 });

    table.play({ type: 'DefeatEnemy', enemyId: ghoul });

    expect(table.state.cards[act3g]?.zone).toEqual(fourthActDeck);
    expect(table.state.cards[vedaWhitsley]?.zone).toEqual(setAside);
  });

  it('stays while the Harbinger, attacked and evaded, is still in play', () => {
    const table = bobFacingTheHarbinger({ damage: 0, resource: 0 });

    table.fight(bob, harbinger, { damage: 1 });
    table.evade(bob, harbinger);

    expect(table.state.cards[act3g]?.zone).toEqual(fourthActDeck);
    expect(table.state.cards[vedaWhitsley]?.zone).toEqual(setAside);
  });
});

describe('Return to Threads of Fate: finding the root of the problem', () => {
  /** The game whose fourth deck is Search for the Meaning, The Overgrown Estate (Clinton Freeman) and Discover the Truth. */
  const withClintonFreeman = () =>
    started('scenario.returnToThreadsOfFate.setup.findTheRoot', seedWithClintonFreeman);
  const advanceFourthDeck = { type: 'Advance', deck: 'act', number: 4 } as const;

  it('puts The Hastings Estate, revealed with its 4 clues, onto the map below Velma’s Diner as Search for the Meaning advances', () => {
    const estate = instanceId(`${codes.theHastingsEstate}#1`);

    const advanced = stateAfter(ctx, withClintonFreeman(), advanceFourthDeck);

    expect(advanced.cards[estate]).toMatchObject({
      zone: { kind: 'location', mapId: THREADS_OF_FATE_MAP },
      faceUp: true,
      tokens: { clue: 4 },
    });
    expect(advanced.board.maps[THREADS_OF_FATE_MAP]?.layout[estate]).toEqual({
      column: 16,
      row: 6,
    });
  });

  it('puts Clinton Freeman into play at Velma’s Diner as The Overgrown Estate advances', () => {
    const advanced = stateAfter(ctx, withClintonFreeman(), advanceFourthDeck, advanceFourthDeck);

    expect(advanced.cards[instanceId(`${codes.clintonFreeman}#1`)]?.zone).toEqual(
      atLocation(instanceId(`${original.velmasDiner}#1`)),
    );
  });
});

describe('Return to Threads of Fate: The Hastings Estate', () => {
  const alice = investigatorId('alice');
  const bob = investigatorId('bob');
  const estate = instanceId('the_hastings_estate');
  const ghoul = instanceId('ghoul');
  const { medicine } = FORGOTTEN_AGE_SUPPLIES;

  /** Alice on her turn at The Hastings Estate, which holds `clues`, with bob there too; they carry `supplies`, plus what `more` adds. */
  const aliceAtTheEstate = (
    clues: number,
    supplies: Parameters<typeof logCarrying>[0],
    more: (game: GameBuilder) => GameBuilder = (game) => game,
  ) =>
    PlayTable.start(
      more(newGame())
        .withLocation(estate, cardIn(returnToThreadsOfFateCards, codes.theHastingsEstate), {
          revealed: true,
          clues,
        })
        .withInvestigator(alice, { locationId: estate })
        .withInvestigator(bob, { locationId: estate })
        .withCampaign(logCarrying(supplies))
        .withTurnOf(alice),
    );

  it('has alice cross her medicine off for an action and discover all 3 clues there', () => {
    const table = aliceAtTheEstate(3, { alice: [medicine], bob: [] });

    table.useCardAction(alice, estate);

    expect(table.board.investigator(alice)).toMatchObject({ clues: 3, actions: 2 });
    expect(table.state.campaign?.investigators[0]?.supplies).toEqual({ [medicine]: 0 });
  });

  it('crosses alice’s medicine off before the attack of the ghoul engaged with her, which defeats her with the 3 clues still there', () => {
    const table = aliceAtTheEstate(3, { alice: [medicine], bob: [] }, (game) =>
      game.withCard(ghoul, blankEnemy('ghoul', { damage: 10 }), engagedWith(alice)),
    );

    table.useCardAction(alice, estate);
    expect(table.state.campaign?.investigators[0]?.supplies).toEqual({ [medicine]: 0 });
    table.takeAttackOfOpportunity(ghoul);

    expect(table.board.investigator(alice).status).toBe('defeated');
    expect(table.state.cards[estate]?.tokens.clue).toBe(3);
    expect(table.state.campaign?.investigators[0]?.supplies).toEqual({ [medicine]: 0 });
  });

  it.each([
    { why: 'only bob has medicine', clues: 3, supplies: { alice: [], bob: [medicine] } },
    { why: 'no clue is left there', clues: 0, supplies: { alice: [medicine], bob: [] } },
  ])('refuses alice the action when $why', ({ clues, supplies }) => {
    const table = aliceAtTheEstate(clues, supplies);

    expect(rejectionOf(() => table.useCardAction(alice, estate)).code).toBe(
      'cardActionConditionUnmet',
    );
  });
});

describe('Return to Threads of Fate: Clinton Freeman and Discover the Truth', () => {
  const alice = investigatorId('alice');
  const bob = investigatorId('bob');
  const easttown = instanceId('easttown');
  const velmasDiner = instanceId('velmas_diner');
  const clintonFreeman = instanceId('clinton_freeman');
  const vedaWhitsley = instanceId('veda_whitsley');
  const discoverTheTruth = instanceId('discover_the_truth');
  const ghoul = instanceId('ghoul');

  /**
   * Bob on his turn at Velma's Diner, engaged with a ghoul, with Clinton Freeman, who holds
   * `clues`; alice, who leads, is in Easttown. Discover the Truth is the current act of the fourth deck, and `otherActs` names
   * the acts in the first.
   */
  const bobWithClintonFreeman = ({ clues, otherActs }: { clues: number; otherActs: string[] }) => {
    const game = newGame()
      .withLocation(easttown, blankLocation('Easttown'), { revealed: true })
      .withLocation(velmasDiner, blankLocation('Velma’s Diner'), { revealed: true })
      .withConnection(easttown, velmasDiner)
      .withInvestigator(alice, { locationId: easttown })
      .withInvestigator(bob, { locationId: velmasDiner })
      .withCard(ghoul, blankEnemy('ghoul'), engagedWith(bob))
      .withAct(discoverTheTruth, cardIn(returnToThreadsOfFateCards, codes.discoverTheTruth), 4)
      .withCard(vedaWhitsley, cardIn(returnToThreadsOfFateCards, codes.vedaWhitsley), setAside)
      .withCard(
        clintonFreeman,
        cardIn(returnToThreadsOfFateCards, codes.clintonFreeman),
        atLocation(velmasDiner),
        { tokens: { clue: clues } },
      )
      .withTurnOf(bob);
    return PlayTable.start(
      otherActs.reduce((built, act) => built.withAct(instanceId(act), blankAct(act)), game),
    );
  };

  it.each<{ skill: SkillName }>([{ skill: 'willpower' }, { skill: 'intellect' }])(
    'tests bob’s $skill (3) as he Parleys with Clinton Freeman, places 1 clue on him and gives bob 1 horror on a success',
    ({ skill }) => {
      const table = bobWithClintonFreeman({ clues: 0, otherActs: ['another_act'] });

      table.useCardAction(bob, clintonFreeman);
      table.answerOnly(`skill.${skill}`);
      expect(table.state.pending).toMatchObject([{ skillTest: { skill, difficulty: 3 } }]);
      table.resolveTest('pass');
      table.takeWounds(bob);

      expect(table.state.cards[clintonFreeman]?.tokens.clue).toBe(1);
      expect(table.board.investigator(bob).horror).toBe(1);
      expect(table.board.investigator(bob).actions).toBe(2);
    },
  );

  it('provokes no attack of the ghoul engaged with bob, as the action is a Parley', () => {
    const table = bobWithClintonFreeman({ clues: 0, otherActs: ['another_act'] });

    table.useCardAction(bob, clintonFreeman);

    expect(table.state.pending).toMatchObject([
      { options: [{ id: 'willpower' }, { id: 'intellect' }] },
    ]);
  });

  it('gives bob 2 horror and Clinton Freeman no clue when he fails the Parley by 2', () => {
    const table = bobWithClintonFreeman({ clues: 0, otherActs: ['another_act'] });

    table.useCardAction(bob, clintonFreeman);
    table.answerOnly('skill.willpower');
    table.resolveTest({ failedBy: 2 });
    table.takeWounds(bob);

    expect(table.state.cards[clintonFreeman]?.tokens.clue ?? 0).toBe(0);
    expect(table.board.investigator(bob).horror).toBe(2);
  });

  it('advances Discover the Truth with the second clue for alice and bob, removes both and gives Veda Whitsley to bob, the nearest, the game going on beside another act', () => {
    const table = bobWithClintonFreeman({ clues: 1, otherActs: ['another_act'] });

    table.play(placeTokens(clintonFreeman, 'clue', 1));

    expect(table.state.cards[discoverTheTruth]?.zone).toEqual({ kind: 'outOfGame' });
    expect(table.state.cards[clintonFreeman]?.tokens.clue ?? 0).toBe(0);
    expect(table.state.cards[vedaWhitsley]?.zone).toEqual({
      kind: 'playArea',
      investigatorId: bob,
    });
    expect(table.state.meta.ended).toBeUndefined();
  });

  it('leaves Discover the Truth current with 1 clue on Clinton Freeman for alice and bob', () => {
    const table = bobWithClintonFreeman({ clues: 0, otherActs: ['another_act'] });

    table.play(placeTokens(clintonFreeman, 'clue', 1));

    expect(table.state.cards[discoverTheTruth]?.zone).toEqual(fourthActDeck);
  });

  it('ends the game with Resolution 1 once bob has Veda Whitsley when Discover the Truth is the last act in play', () => {
    const table = bobWithClintonFreeman({ clues: 1, otherActs: [] });

    table.play(placeTokens(clintonFreeman, 'clue', 1));

    expect(table.state.cards[vedaWhitsley]?.zone).toEqual({
      kind: 'playArea',
      investigatorId: bob,
    });
    expect(table.state.meta).toMatchObject({ ended: true, resolution: 'R1' });
  });

  it('asks alice, the lead, standing with bob at Velma’s Diner, who gets Veda Whitsley before Resolution 1', () => {
    const table = bobWithClintonFreeman({ clues: 1, otherActs: [] });
    table.moveTo(alice, velmasDiner, { free: true });

    table.play(placeTokens(clintonFreeman, 'clue', 1));
    expect(table.state.meta.ended).toBeUndefined();
    expect(table.state.pending).toMatchObject([{ decider: { kind: 'lead' } }]);
    table.answerOnly(targetOption(bob));

    expect(table.state.cards[vedaWhitsley]?.zone).toEqual({
      kind: 'playArea',
      investigatorId: bob,
    });
    expect(table.state.meta).toMatchObject({ ended: true, resolution: 'R1' });
  });
});

describe('Return to Threads of Fate: finding the source', () => {
  /** The game whose fourth deck is Search for the Source, Seeking Trouble (Loading Docks) and Discover the Truth. */
  const withLoadingDocks = () =>
    started('scenario.returnToThreadsOfFate.setup.findTheSource', seedWithLoadingDocks);
  const advanceFourthDeck = { type: 'Advance', deck: 'act', number: 4 } as const;

  it('puts Merle Garvin into play at Miskatonic University as Search for the Source advances', () => {
    const advanced = stateAfter(ctx, withLoadingDocks(), advanceFourthDeck);

    expect(advanced.cards[instanceId(`${codes.merleGarvin}#1`)]?.zone).toEqual(
      atLocation(instanceId(`${MIDNIGHT_MASKS_CODES.miskatonicUniversity}#1`)),
    );
  });

  it('puts the Loading Docks, revealed with their 4 clues, onto the map below Velma’s Diner with 4 resources as Seeking Trouble advances', () => {
    const docks = instanceId(`${codes.loadingDocks}#1`);

    const advanced = stateAfter(ctx, withLoadingDocks(), advanceFourthDeck, advanceFourthDeck);

    expect(advanced.cards[docks]).toMatchObject({
      zone: { kind: 'location', mapId: THREADS_OF_FATE_MAP },
      faceUp: true,
      tokens: { clue: 4, resource: 4 },
    });
    expect(advanced.board.maps[THREADS_OF_FATE_MAP]?.layout[docks]).toEqual({ column: 16, row: 6 });
  });

  it('removes 1 of the Loading Docks’ 4 resources as the round they enter play in ends, though nobody has been there', () => {
    const docksInPlay = stateAfter(ctx, withLoadingDocks(), advanceFourthDeck, advanceFourthDeck);

    const roundEnded = stateAfter(
      ctx,
      docksInPlay,
      { type: 'NextPhase' },
      { type: 'StartTurn', investigatorId: roland },
      { type: 'EndTurn', investigatorId: roland },
      { type: 'StartTurn', investigatorId: daisy },
      { type: 'EndTurn', investigatorId: daisy },
      { type: 'NextPhase' },
      { type: 'NextPhase' },
      { type: 'NextPhase' },
    );

    expect(roundEnded.meta.round).toBe(2);
    expect(roundEnded.cards[instanceId(`${codes.loadingDocks}#1`)]?.tokens.resource).toBe(3);
  });
});

describe('Return to Threads of Fate: Merle Garvin and Seeking Trouble', () => {
  const alice = investigatorId('alice');
  const bob = investigatorId('bob');
  const university = instanceId('miskatonic_university');
  const northside = instanceId('northside');
  const rivertown = instanceId('rivertown');
  const downtown = instanceId('downtown');
  const easttown = instanceId('easttown');
  const merleGarvin = instanceId('merle_garvin');
  const harbinger = instanceId('harbinger');
  const seekingTrouble = instanceId('seeking_trouble');
  const ghoul = instanceId('ghoul');

  /**
   * Bob on his turn at Miskatonic University, engaged with a ghoul, with Merle Garvin, who holds
   * `clues`; alice, who leads, is in Easttown. The university connects to Northside and Rivertown, Northside to
   * Downtown and Downtown to Easttown. `act2`, a version of Seeking Trouble, is the current act of
   * the fourth deck, with the Harbinger set aside.
   */
  const bobWithMerleGarvin = ({
    clues,
    act2 = codes.seekingTroubleHarbinger,
  }: {
    clues: number;
    act2?: CardCode;
  }) =>
    PlayTable.start(
      newGame()
        .withLocation(university, blankLocation('Miskatonic University'), { revealed: true })
        .withLocation(northside, blankLocation('Northside'), { revealed: true })
        .withLocation(rivertown, blankLocation('Rivertown'), { revealed: true })
        .withLocation(downtown, blankLocation('Downtown'), { revealed: true })
        .withLocation(easttown, blankLocation('Easttown'), { revealed: true })
        .withConnection(university, northside)
        .withConnection(university, rivertown)
        .withConnection(northside, downtown)
        .withConnection(downtown, easttown)
        .withInvestigator(alice, { locationId: easttown })
        .withInvestigator(bob, { locationId: university })
        .withCard(ghoul, blankEnemy('ghoul'), engagedWith(bob))
        .withAct(seekingTrouble, cardIn(returnToThreadsOfFateCards, act2), 4)
        .withAct(instanceId('act_3g'), blankAct('act_3g'), 4)
        .withCard(harbinger, cardIn(returnToThreadsOfFateCards, harbingerOfValusia), setAside)
        .withCard(
          merleGarvin,
          cardIn(returnToThreadsOfFateCards, codes.merleGarvin),
          atLocation(university),
          { tokens: { clue: clues } },
        )
        .withTurnOf(bob),
    );

  it('places 1 clue on Merle Garvin when bob passes agility (2) and moves him to one of the locations 1 connection away, Northside or Rivertown, as bob picks', () => {
    const table = bobWithMerleGarvin({ clues: 0 });

    table.useCardAction(bob, merleGarvin);
    expect(table.state.pending).toMatchObject([{ skillTest: { skill: 'agility', difficulty: 2 } }]);
    table.resolveTest('pass');
    expect(table.state.pending).toMatchObject([
      { decider: { investigatorId: bob }, options: [{ id: northside }, { id: rivertown }] },
    ]);
    table.answerOnly('Rivertown');

    expect(table.state.cards[merleGarvin]).toMatchObject({
      zone: atLocation(rivertown),
      tokens: { clue: 1 },
    });
    expect(table.board.investigator(bob).actions).toBe(2);
  });

  it('provokes no attack of the ghoul engaged with bob, as the action is a Parley', () => {
    const table = bobWithMerleGarvin({ clues: 0 });

    table.useCardAction(bob, merleGarvin);

    expect(table.state.pending).toMatchObject([{ skillTest: { skill: 'agility' } }]);
  });

  it('moves Merle Garvin to Downtown, the only location 2 connections away, without a clue when bob fails', () => {
    const table = bobWithMerleGarvin({ clues: 0 });

    table.useCardAction(bob, merleGarvin);
    table.resolveTest('fail');

    expect(table.state.cards[merleGarvin]?.zone).toEqual(atLocation(downtown));
    expect(table.state.cards[merleGarvin]?.tokens.clue ?? 0).toBe(0);
  });

  it.each([
    { version: 'Harbinger', act2: codes.seekingTroubleHarbinger },
    { version: 'Loading Docks', act2: codes.seekingTroubleDocks },
  ])(
    'advances Seeking Trouble ($version) with the second clue for alice and bob on Merle Garvin and removes both',
    ({ act2 }) => {
      const table = bobWithMerleGarvin({ clues: 1, act2 });

      table.play(placeTokens(merleGarvin, 'clue', 1));

      expect(table.state.cards[seekingTrouble]?.zone).toEqual({ kind: 'outOfGame' });
      expect(table.state.cards[merleGarvin]?.tokens.clue ?? 0).toBe(0);
    },
  );

  it('spawns the Harbinger with bob at the university, as the second clue advances the act before Merle Garvin moves away', () => {
    const table = bobWithMerleGarvin({ clues: 1 });

    table.useCardAction(bob, merleGarvin);
    table.resolveTest('pass');
    table.answerOnly('Rivertown');

    expect(table.state.cards[harbinger]?.zone).toEqual(atLocation(university));
    expect(table.state.cards[merleGarvin]?.zone).toEqual(atLocation(rivertown));
  });
});

describe('Return to Threads of Fate: the Loading Docks and Discover the Truth', () => {
  const alice = investigatorId('alice');
  const bob = investigatorId('bob');
  const rivertown = instanceId('rivertown');
  const loadingDocks = instanceId('loading_docks');
  const vedaWhitsley = instanceId('veda_whitsley');
  const discoverTheTruth = instanceId('discover_the_truth');

  /**
   * Bob on his turn at the Loading Docks, which hold `clues` and `resources`; alice, who leads, is
   * in Rivertown. Discover the Truth is the current act of the fourth deck, beside another act.
   */
  const bobAtTheDocks = ({ clues, resources }: { clues: number; resources: number }) => {
    const table = PlayTable.start(
      newGame()
        .withLocation(rivertown, blankLocation('Rivertown'), { revealed: true })
        .withLocation(loadingDocks, cardIn(returnToThreadsOfFateCards, codes.loadingDocks), {
          revealed: true,
          clues,
        })
        .withConnection(rivertown, loadingDocks)
        .withInvestigator(alice, { locationId: rivertown })
        .withInvestigator(bob, { locationId: loadingDocks })
        .withAct(instanceId('another_act'), blankAct('another_act'))
        .withAct(discoverTheTruth, cardIn(returnToThreadsOfFateCards, codes.discoverTheTruth), 4)
        .withCard(vedaWhitsley, cardIn(returnToThreadsOfFateCards, codes.vedaWhitsley), setAside)
        .withTurnOf(bob),
    );
    table.play(placeTokens(loadingDocks, 'resource', resources));
    return table;
  };

  it('advances as bob discovers the last clue on the Loading Docks and gives him, the nearest, Veda Whitsley', () => {
    const table = bobAtTheDocks({ clues: 1, resources: 1 });

    table.investigate(bob);

    expect(table.state.cards[discoverTheTruth]?.zone).toEqual({ kind: 'outOfGame' });
    expect(table.state.cards[vedaWhitsley]?.zone).toEqual({
      kind: 'playArea',
      investigatorId: bob,
    });
    expect(table.state.meta.ended).toBeUndefined();
  });

  it('stays while 1 clue is left on the Loading Docks', () => {
    const table = bobAtTheDocks({ clues: 2, resources: 1 });

    table.investigate(bob);

    expect(table.state.cards[loadingDocks]?.tokens.clue).toBe(1);
    expect(table.state.cards[discoverTheTruth]?.zone).toEqual(fourthActDeck);
  });

  it('lets bob discover no clue on the Loading Docks once their last resource is gone', () => {
    const table = bobAtTheDocks({ clues: 1, resources: 1 });
    table.play(removeTokens(loadingDocks, 'resource', 1));

    table.investigate(bob);

    expect(table.state.cards[loadingDocks]?.tokens.clue).toBe(1);
    expect(table.board.investigator(bob).clues).toBe(0);
  });

  it('removes 1 of the 4 resources on the Loading Docks as the round ends', () => {
    const table = bobAtTheDocks({ clues: 1, resources: 4 });

    table.endTurn(bob);
    table.startTurn(alice);
    table.endTurn(alice);
    table.nextPhase();
    expect(table.state.cards[loadingDocks]?.tokens.resource).toBe(4);
    table.nextPhase();
    table.nextPhase();

    expect(table.state.cards[loadingDocks]?.tokens.resource).toBe(3);
  });
});

describe('Return to Threads of Fate resolution', () => {
  /** The game `started` (finding the source), ended once every act of the decks numbered `completed` left the game. */
  function endedHaving(completed: readonly (1 | 2 | 3 | 4)[]): GameState {
    const begun = started();
    const zones = completed.map((number) =>
      number === 1 ? ({ kind: 'actDeck' } as const) : ({ kind: 'actDeck', number } as const),
    );
    const acts = zones.flatMap((zone) => codesIn(begun, zone));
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
      campaign.proposeResolution(ctx, game, returnToThreadsOfFateResolutions, {
        kind: 'noResolution',
      }),
    );
  }

  it('recruits the help of another expedition and offers Veda Whitsley when the "g/h" deck was completed, 3 experience each for its 3 acts', () => {
    expect(proposed(endedHaving([4]))).toEqual([
      // Stopping Ichtaca added a cultist token to the bag for the campaign.
      'AddChaosToken',
      `${story.relicIsMissing}: true`,
      `${story.alejandroIsMissing}: true`,
      `${story.ichtacaIsInTheDark}: true`,
      `${story.recruitedHelpOfAnotherExpedition}: true`,
      'choice of EarnCard',
      `EarnCard ${original.expeditionJournal}`,
      'AwardXp 3',
      'AwardXp 3',
      'scenario.returnToThreadsOfFate.resolution.actExperience',
    ]);
  });

  it('gives 1 experience for each act completed, of any stage, across all four decks', () => {
    expect(proposed(endedHaving([1, 2, 3, 4]))).toEqual(
      expect.arrayContaining(['AwardXp 12', 'AwardXp 12']),
    );
  });

  it('records nothing and offers no Veda Whitsley for the "g/h" deck still in play', () => {
    const summary = proposed(endedHaving([]));

    expect(summary).not.toContain(`${story.recruitedHelpOfAnotherExpedition}: true`);
    expect(summary).not.toContain('choice of EarnCard');
  });

  describe('with the Harbinger still alive with 3 damage in the campaign log', () => {
    const harbinger = instanceId(`${harbingerOfValusia}#1`);
    const rivertown = instanceId(`${MIDNIGHT_MASKS_CODES.rivertown}#1`);
    /** The game with the Harbinger set aside, ended once `changes` happened to it. */
    const endedAfter = (...changes: Command[]): GameState => {
      const begun = started(
        'scenario.returnToThreadsOfFate.setup.findTheSource',
        seedWithHarbinger,
        {
          [story.harbingerIsStillAlive]: { kind: 'flag', value: true },
          [story.harbingerDamage]: { kind: 'count', value: 3 },
        },
      );
      const state = stateAfter(ctx, begun, ...changes);
      return { ...state, meta: { ...state.meta, ended: true } };
    };

    it('writes 5 as its damage when it took 2 more in Rivertown', () => {
      const ended = endedAfter(
        { type: 'SpawnEnemy', enemyId: harbinger, at: rivertown, exhausted: true },
        placeTokens(harbinger, 'damage', 2),
      );

      expect(proposed(ended)).toContain(`${story.harbingerDamage}: 5`);
    });

    it('crosses it out once it is in the victory display', () => {
      const ended = endedAfter({ type: 'MoveCard', cardId: harbinger, to: victoryDisplay });

      expect(proposed(ended)).toContain(`${story.harbingerIsStillAlive}: false`);
    });
  });

  it('adds the Harbinger of Valusia’s Vengeance 5 to Yig’s Fury once it is in the victory display', () => {
    const begun = started('scenario.returnToThreadsOfFate.setup.findTheSource', seedWithHarbinger);
    const harbinger = Object.values(begun.cards).find((card) => card.code === harbingerOfValusia);
    const defeated = stateAfter(ctx, begun, {
      type: 'MoveCard',
      cardId: harbinger!.id,
      to: victoryDisplay,
    });

    expect(proposed({ ...defeated, meta: { ...defeated.meta, ended: true } })).toContain(
      `${story.yigsFury}: 5`,
    );
  });
});
