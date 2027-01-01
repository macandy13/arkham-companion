import { describe, expect, it } from 'vitest';
import {
  atLocation,
  boardView,
  campaign,
  cardCode,
  cardDbWith,
  cardStats,
  currentCard,
  dealDamageTo,
  emptyState,
  encounterDeck,
  encounterDiscard,
  execute,
  explorationDeck,
  instanceId,
  investigatorId,
  neighbours,
  placeDoomOn,
  playAreaOf,
  PlayTable,
  scenario,
  scenarioDeck,
  skillTestSuggestion,
  victoryDisplay,
  type CampaignLog,
  type CardCode,
  type ChaosToken,
  type Command,
  type Difficulty,
  type GameState,
  type InstanceId,
  type ResolutionId,
  type ScenarioContext,
  type ScenarioOutcome,
  type Zone,
  type InvestigatorId,
  type InvestigatorSeat,
} from '@arkham/engine';
import {
  answer,
  codesIn,
  daisyMember,
  defeatingAttackOn,
  makeCampaignLog,
  pendingIds,
  resolutionSummary,
  rejectionFrom,
  rejectionOf,
  rolandMember,
  stateAfter,
  wendyMember,
  withPendingDecisions,
  cluesAndDoomOn,
  deferredCommands,
} from '@arkham/engine/test/utils';
import {
  FORGOTTEN_AGE_CODES,
  FORGOTTEN_AGE_STORY,
  CREEPING_DARKNESS_DECISION,
  FORGOTTEN_AGE_SUPPLIES,
  MIDNIGHT_MASKS_CODES,
  MEND_DECISION,
  NKAI,
  SHATTERED_AEONS_CODES,
  SHATTERED_AEONS_RESOLUTIONS,
  shatteredAeons,
  OFFER_DECISION,
  RELIC_LOST_DECISION,
  shatteredAeonsCards,
  shatteredAeonsResolutions,
  theUntamedWilds,
} from '../index';
import { daisyWalker, rolandBanks, wendyAdams, zealotInvestigatorCards } from '../investigators';

const ctx: ScenarioContext = {
  cards: cardDbWith(shatteredAeonsCards, zealotInvestigatorCards),
  scenario: shatteredAeons,
};
const codes = SHATTERED_AEONS_CODES;
const story = FORGOTTEN_AGE_STORY;
const roland = investigatorId('roland');
const daisy = investigatorId('daisy');
const investigators = [
  { id: roland, code: rolandBanks.code },
  { id: daisy, code: daisyWalker.code },
];
const nexus = instanceId(`${codes.nexusOfNKai}#1`);
const pocketInTime = instanceId(`${codes.aPocketInTime}#1`);
const theYithianRelic = instanceId(`${codes.theYithianRelic}#1`);
const relic = instanceId(`${codes.relicOfAgesUnleashTheTimestream}#1`);
const yes = { kind: 'flag', value: true } as const;
const exploration = scenarioDeck(explorationDeck);
const setupKey = 'scenario.shatteredAeons.setup';
const advanceAct: Command = { type: 'Advance', deck: 'act' };
const advanceAgenda: Command = { type: 'Advance', deck: 'agenda' };
/** The campaign's bag after The Depths of Yoth, as these tests set it: 1 cultist and 1 tablet token. */
const evenBag: readonly ChaosToken[] = ['0', '-1', 'skull', 'cultist', 'tablet', 'elderThing'];

/** A campaign log before Shattered Aeons with `records` and the bag `chaosBag`, Roland and Daisy in the team. */
function logWith(records: CampaignLog['story'], chaosBag = evenBag): CampaignLog {
  return makeCampaignLog({
    investigators: [rolandMember, daisyMember],
    story: records,
    chaosBag: [...chaosBag],
    scenarioIds: [shatteredAeons.id],
  });
}

/** The by-hand lines setup leaves the players with a campaign log of `log`. */
function byHandLines(log: CampaignLog): readonly string[] {
  return scenario.compileSetup(ctx, { seed: 1, investigators, campaign: log }).byHand ?? [];
}

/** The game of `team`, Roland and Daisy unless given, once setup has run with seed 1 in a campaign whose log is `log`. */
function started(log: CampaignLog, team: InvestigatorSeat[] = investigators): GameState {
  const setup = scenario.compileSetup(ctx, { seed: 1, investigators: team, campaign: log });
  return stateAfter(
    ctx,
    execute(ctx, emptyState(), setup).state,
    ...(setup.byHand ?? []).map((key) => answer(`setupByHand:${key}`, 'done')),
  );
}

/** Card names in `zone`, sorted. */
function namesIn(state: GameState, zone: Zone): string[] {
  return codesIn(state, zone)
    .map((code) => cardStats(ctx.cards, cardCode(code)).name)
    .sort();
}

/** The name of the current card of `deck`. */
function currentName(state: GameState, deck: 'agenda' | 'act'): string | undefined {
  const card = currentCard(state, deck);
  return card && cardStats(ctx.cards, card.code).name;
}

describe('Shattered Aeons setup', () => {
  it('puts the Nexus of N’kai into play, Roland and Daisy there', () => {
    const state = started(logWith({}));

    expect(namesIn(state, { kind: 'location', mapId: NKAI })).toEqual(["Nexus of N'kai"]);
    expect(state.investigators.map(({ locationId }) => locationId)).toEqual([nexus, nexus]);
  });

  it('sets aside Ichtaca, Alejandro, Formless Spawn, the relic, A Pocket in Time, the other act 4 cards, the six Shattered locations and the four Poisoned weaknesses', () => {
    expect(namesIn(started(logWith({})), { kind: 'setAside' })).toEqual([
      'A Pocket in Time',
      'Alejandro Vela',
      'Atlantis',
      'Formless Spawn',
      'Ichtaca',
      'Mu',
      'Paradise Lost',
      'Plateau of Leng',
      'Pnakotus',
      'Poisoned',
      'Poisoned',
      'Poisoned',
      'Poisoned',
      'Relic of Ages',
      'Ruins of New York',
      'Timelock',
      'Valusia',
    ]);
  });

  it('has whoever brings a Poisoned in their deck move a set-aside one into their threat area by hand', () => {
    expect(byHandLines(logWith({}))).toContain(`${setupKey}.poisoned`);
  });

  it('shuffles the three Otherworld locations, Wracked by Time, Between Worlds and Ancient Evils into the exploration deck', () => {
    expect(namesIn(started(logWith({})), exploration)).toEqual([
      'Ancient Evils',
      'Between Worlds',
      'City of the Unseen',
      "Shores of R'lyeh",
      'Wracked by Time',
      'Yuggoth',
    ]);
  });

  it('starts at agenda 1, Threads of Time, and act 1, Worlds Beyond', () => {
    const state = started(logWith({}));

    expect(currentName(state, 'agenda')).toBe('Threads of Time');
    expect(currentName(state, 'act')).toBe('Worlds Beyond');
  });

  it('starts a standalone game with The Forgotten Age’s campaign setup bag, as The Untamed Wilds does', () => {
    const setup = scenario.compileSetup(ctx, { seed: 1, difficulty: 'hard', investigators });

    expect(execute(ctx, emptyState(), setup).state.chaosBag).toEqual(theUntamedWilds.chaosBag.hard);
  });
});

describe('Shattered Aeons encounter deck by the chaos bag', () => {
  const darkCultCard = 'Acolyte';
  const agentsOfYigCard = 'Serpent from Yoth';

  it.each<{
    bag: string;
    chaosBag: readonly ChaosToken[];
    darkCult: boolean;
    agentsOfYig: boolean;
  }>([
    {
      bag: '2 cultist and 1 tablet token',
      chaosBag: ['0', 'cultist', 'cultist', 'tablet'],
      darkCult: true,
      agentsOfYig: false,
    },
    {
      bag: '1 cultist and 2 tablet tokens',
      chaosBag: ['0', 'cultist', 'tablet', 'tablet'],
      darkCult: false,
      agentsOfYig: true,
    },
    {
      bag: '1 cultist and 1 tablet token',
      chaosBag: ['0', 'cultist', 'tablet'],
      darkCult: true,
      agentsOfYig: true,
    },
    { bag: 'neither token', chaosBag: ['0', '-1'], darkCult: true, agentsOfYig: true },
  ])(
    'gathers the Dark Cult: $darkCult, Agents of Yig: $agentsOfYig with $bag in the bag',
    ({ chaosBag, darkCult, agentsOfYig }) => {
      const deck = namesIn(started(logWith({}, chaosBag)), { kind: 'encounterDeck' });

      expect(deck.includes(darkCultCard)).toBe(darkCult);
      expect(deck.includes(agentsOfYigCard)).toBe(agentsOfYig);
    },
  );

  it('keeps the copies the exploration deck took out of the encounter deck: 2 Wracked by Time, 1 Between Worlds, 2 Ancient Evils', () => {
    const deck = namesIn(started(logWith({})), { kind: 'encounterDeck' });

    expect(deck.filter((name) => name === 'Wracked by Time')).toHaveLength(2);
    expect(deck.filter((name) => name === 'Between Worlds')).toHaveLength(1);
    expect(deck.filter((name) => name === 'Ancient Evils')).toHaveLength(2);
  });
});

describe('Shattered Aeons setup from the campaign log', () => {
  it('has each investigator begin with 2 fewer cards by hand when the braziers remain unlit', () => {
    expect(byHandLines(logWith({ [story.braziersRemainUnlit]: yes }))).toContain(
      `${setupKey}.twoFewerCards`,
    );
  });

  it('leaves the opening hands as they are when the braziers are lit', () => {
    expect(byHandLines(logWith({ [story.braziersAreLit]: yes }))).not.toContain(
      `${setupKey}.twoFewerCards`,
    );
  });

  it.each<{ tally: number; vengeance: boolean }>([
    { tally: 9, vengeance: false },
    { tally: 10, vengeance: true },
    { tally: 25, vengeance: true },
  ])(
    'leaves the lead’s cards with vengeance to the players: $vengeance, with $tally marks under Yig’s Fury',
    ({ tally, vengeance }) => {
      const lines = byHandLines(logWith({ [story.yigsFury]: { kind: 'count', value: tally } }));

      expect(lines.includes(`${setupKey}.vengeance`)).toBe(vengeance);
    },
  );
});

describe('Shattered Aeons skull token in Roland’s test at the Nexus of N’kai', () => {
  /** The change the skull makes to Roland's willpower test in `state`. */
  function skullChange(state: GameState): number {
    const suggestion = skillTestSuggestion(
      ctx,
      state,
      { investigatorId: roland, skill: 'willpower', difficulty: 3, locationId: nexus },
      { tokens: ['skull'] },
    );
    return suggestion.trace.find((step) => step.source.kind === 'chaosToken')?.change ?? 0;
  }
  const relicAtTheNexus: Command = { type: 'MoveCard', cardId: relic, to: atLocation(nexus) };

  it.each<{ difficulty: Difficulty; relicHere: boolean; change: number }>([
    { difficulty: 'standard', relicHere: false, change: -2 },
    { difficulty: 'standard', relicHere: true, change: -4 },
    { difficulty: 'hard', relicHere: false, change: -3 },
    { difficulty: 'hard', relicHere: true, change: -5 },
  ])(
    'reads $change on $difficulty with the Relic of Ages at the Nexus: $relicHere',
    ({ difficulty, relicHere, change }) => {
      const state = started(makeCampaignLog({ ...logWith({}), difficulty }));

      expect(skullChange(relicHere ? stateAfter(ctx, state, relicAtTheNexus) : state)).toBe(change);
    },
  );
});

describe('Shattered Aeons cultist, tablet and elder thing tokens in Roland’s willpower test at the Nexus of N’kai', () => {
  const alejandro = instanceId(`${codes.alejandroVela}#1`);
  const acolyte = instanceId(`${MIDNIGHT_MASKS_CODES.acolyte}#1`);
  const formlessSpawn = instanceId(`${codes.formlessSpawn}#1`);
  const poisoned = instanceId(`${FORGOTTEN_AGE_CODES.poisoned}#1`);
  const inRolandsThreatArea = { kind: 'threatArea', investigatorId: roland } as const;

  /** Roland's and Daisy's campaign game on `difficulty` after `moves`. */
  function gameOn(difficulty: Difficulty, ...moves: Command[]): GameState {
    return stateAfter(ctx, started(makeCampaignLog({ ...logWith({}), difficulty })), ...moves);
  }

  /** `state` after Roland's willpower test against the Nexus ends in `result`, the app drawing `token`. */
  function testedWith(
    state: GameState,
    token: ChaosToken,
    { outcome, margin }: { outcome: 'pass' | 'fail'; margin: number },
  ): GameState {
    const asked = stateAfter(ctx, state, {
      type: 'TestSkill',
      investigatorId: roland,
      cardId: nexus,
      test: { skill: 'willpower', difficulty: 3 },
      onPass: [],
      onFail: [],
    });
    return stateAfter(ctx, asked, {
      ...answer(`test:${nexus}`, outcome),
      margin,
      revealed: [token],
    });
  }
  const failed = { outcome: 'fail', margin: 1 } as const;
  const passed = { outcome: 'pass', margin: 2 } as const;

  describe('cultist, with Alejandro, a Cultist, at the Nexus, the Acolyte, a Cultist, at A Pocket in Time and Formless Spawn, no Cultist, at the Nexus', () => {
    const enemies: Command[] = [
      { type: 'MoveCard', cardId: pocketInTime, to: { kind: 'location', mapId: NKAI } },
      { type: 'MoveCard', cardId: alejandro, to: atLocation(nexus) },
      { type: 'MoveCard', cardId: acolyte, to: atLocation(pocketInTime) },
      { type: 'MoveCard', cardId: formlessSpawn, to: atLocation(nexus) },
    ];

    it.each<{
      difficulty: Difficulty;
      result: string;
      ends: { outcome: 'pass' | 'fail'; margin: number };
      doom: { alejandro: number; acolyte: number };
    }>([
      {
        difficulty: 'standard',
        result: 'a fail',
        ends: { outcome: 'fail', margin: 1 },
        doom: { alejandro: 1, acolyte: 0 },
      },
      {
        difficulty: 'standard',
        result: 'a pass by 0',
        ends: { outcome: 'pass', margin: 0 },
        doom: { alejandro: 1, acolyte: 0 },
      },
      {
        difficulty: 'standard',
        result: 'a pass by 1',
        ends: { outcome: 'pass', margin: 1 },
        doom: { alejandro: 0, acolyte: 0 },
      },
      {
        difficulty: 'hard',
        result: 'a fail',
        ends: { outcome: 'fail', margin: 1 },
        doom: { alejandro: 1, acolyte: 1 },
      },
      {
        difficulty: 'hard',
        result: 'a pass by 0',
        ends: { outcome: 'pass', margin: 0 },
        doom: { alejandro: 1, acolyte: 1 },
      },
      {
        difficulty: 'hard',
        result: 'a pass by 1',
        ends: { outcome: 'pass', margin: 1 },
        doom: { alejandro: 0, acolyte: 0 },
      },
    ])(
      'places $doom.alejandro doom on Alejandro and $doom.acolyte on the Acolyte for $result on $difficulty',
      ({ difficulty, ends, doom }) => {
        const before = gameOn(difficulty, ...enemies);
        const doomBefore = (id: InstanceId) => before.cards[id]?.tokens.doom ?? 0;

        const after = testedWith(before, 'cultist', ends);

        const doomPlaced = (id: InstanceId) => (after.cards[id]?.tokens.doom ?? 0) - doomBefore(id);
        expect(doomPlaced(alejandro)).toBe(doom.alejandro);
        expect(doomPlaced(acolyte)).toBe(doom.acolyte);
        expect(doomPlaced(formlessSpawn)).toBe(0);
      },
    );
  });

  describe('tablet', () => {
    it.each<{ difficulty: Difficulty; isPoisoned: boolean }>([
      { difficulty: 'standard', isPoisoned: true },
      { difficulty: 'standard', isPoisoned: false },
      { difficulty: 'hard', isPoisoned: true },
      { difficulty: 'hard', isPoisoned: false },
    ])(
      'fails the test automatically: $isPoisoned, on $difficulty with Roland poisoned: $isPoisoned',
      ({ difficulty, isPoisoned }) => {
        const state = gameOn(
          difficulty,
          ...(isPoisoned
            ? [{ type: 'MoveCard', cardId: poisoned, to: inRolandsThreatArea } as const]
            : []),
        );

        const { trace } = skillTestSuggestion(
          ctx,
          state,
          { investigatorId: roland, skill: 'willpower', difficulty: 3, locationId: nexus },
          { tokens: ['tablet'] },
        );

        expect(trace.some(({ source }) => source.kind === 'autoFail')).toBe(isPoisoned);
      },
    );

    it.each<{
      difficulty: Difficulty;
      result: string;
      ends: { outcome: 'pass' | 'fail'; margin: number };
      threats: string[];
    }>([
      { difficulty: 'standard', result: 'fails', ends: failed, threats: [] },
      { difficulty: 'hard', result: 'fails', ends: failed, threats: ['Poisoned'] },
      { difficulty: 'hard', result: 'passes', ends: passed, threats: [] },
    ])(
      'leaves $threats in Roland’s threat area when he $result on $difficulty, not poisoned before',
      ({ difficulty, ends, threats }) => {
        const after = testedWith(gameOn(difficulty), 'tablet', ends);

        expect(namesIn(after, inRolandsThreatArea)).toEqual(threats);
      },
    );
  });

  describe('elder thing, with Creeping Darkness (no Hex), Shattered Ages (Hex) and A Tear in Time (Hex) in the encounter discard pile, from the top', () => {
    const tearInTime = instanceId(`${FORGOTTEN_AGE_CODES.aTearInTime}#1`);
    const shatteredAges = instanceId(`${codes.shatteredAges}#1`);
    const creepingDarkness = instanceId(`${codes.creepingDarkness}#1`);
    const discardsTopFirst = [creepingDarkness, shatteredAges, tearInTime].map(
      (cardId): Command => ({
        type: 'MoveCard',
        cardId,
        to: encounterDiscard,
      }),
    );

    it.each<{
      difficulty: Difficulty;
      result: string;
      ends: { outcome: 'pass' | 'fail'; margin: number };
      explored: boolean;
    }>([
      { difficulty: 'standard', result: 'fails', ends: failed, explored: true },
      { difficulty: 'standard', result: 'passes', ends: passed, explored: false },
      { difficulty: 'hard', result: 'fails', ends: failed, explored: true },
      { difficulty: 'hard', result: 'passes', ends: passed, explored: true },
    ])(
      'puts only Shattered Ages into the exploration deck: $explored, when Roland $result on $difficulty',
      ({ difficulty, ends, explored }) => {
        const after = testedWith(gameOn(difficulty, ...discardsTopFirst), 'elderThing', ends);

        const discard = namesIn(after, encounterDiscard);
        expect(namesIn(after, exploration).includes('Shattered Ages')).toBe(explored);
        expect(discard.includes('Shattered Ages')).toBe(!explored);
        expect(discard).toContain('A Tear in Time');
        expect(discard).toContain('Creeping Darkness');
      },
    );
  });
});

describe('Shattered Aeons agendas', () => {
  const formlessSpawn = instanceId(`${codes.formlessSpawn}#1`);
  const creepingDarkness = instanceId(`${codes.creepingDarkness}#1`);

  it.each([1, 2])(
    'shuffles the encounter discard pile, Creeping Darkness in it, into the encounter deck as agenda %i advances',
    (stage) => {
      const atStage =
        stage === 1 ? started(logWith({})) : stateAfter(ctx, started(logWith({})), advanceAgenda);
      const discarded = stateAfter(ctx, atStage, {
        type: 'MoveCard',
        cardId: creepingDarkness,
        to: { kind: 'encounterDiscard' },
      });

      const advanced = stateAfter(ctx, discarded, advanceAgenda);

      expect(codesIn(advanced, { kind: 'encounterDiscard' })).toEqual([]);
      expect(advanced.cards[creepingDarkness]?.zone).toEqual({ kind: 'encounterDeck' });
    },
  );

  it('spawns the set-aside Formless Spawn in the Nexus of N’kai as agenda 1 advances', () => {
    const state = stateAfter(ctx, started(logWith({})), advanceAgenda);

    expect(namesIn(state, atLocation(nexus))).toContain('Formless Spawn');
    expect(currentName(state, 'agenda')).toBe('Pendulous Threads');
  });

  it('puts agendas 1 and 2, worth 1 vengeance each, into the victory display as they advance', () => {
    const state = stateAfter(ctx, started(logWith({})), advanceAgenda, advanceAgenda);

    expect(namesIn(state, victoryDisplay)).toEqual(['Pendulous Threads', 'Threads of Time']);
    expect(boardView(ctx, state).vengeancePoints).toBe(2);
    expect(currentName(state, 'agenda')).toBe('Snapped Threads');
  });

  it('places 2 doom on the Nexus of N’kai as agenda 2 advances with Formless Spawn in play', () => {
    const state = stateAfter(ctx, started(logWith({})), advanceAgenda, advanceAgenda);

    expect(state.cards[nexus]?.tokens.doom).toBe(2);
    expect(state.cards[formlessSpawn]?.zone).toEqual(atLocation(nexus));
  });

  it('shuffles the defeated Formless Spawn from the victory display into the encounter deck as agenda 2 advances, with no doom on the Nexus', () => {
    const state = stateAfter(
      ctx,
      started(logWith({})),
      advanceAgenda,
      { type: 'DefeatEnemy', enemyId: formlessSpawn },
      advanceAgenda,
    );

    expect(state.cards[formlessSpawn]).toMatchObject({ zone: encounterDeck, tokens: {} });
    expect(state.cards[nexus]?.tokens.doom ?? 0).toBe(0);
  });

  it('ends the game with Resolution 4 as agenda 3 advances', () => {
    const state = stateAfter(
      ctx,
      started(logWith({})),
      advanceAgenda,
      advanceAgenda,
      advanceAgenda,
    );

    expect(state.meta).toMatchObject({
      ended: true,
      resolution: SHATTERED_AEONS_RESOLUTIONS.fabricOfTimeUnwoven,
    });
  });
});

describe('Shattered Aeons agendas as an investigator is eliminated, the Relic of Ages missing in the log', () => {
  const missing = logWith({ [story.relicIsMissing]: yes });
  /** Roland controls the relic, Daisy doesn't. */
  const rolandHasTheRelic: Command = { type: 'MoveCard', cardId: relic, to: playAreaOf(roland) };
  const defeatRoland: Command = { type: 'DefeatInvestigator', investigatorId: roland };
  const defeatDaisy: Command = { type: 'DefeatInvestigator', investigatorId: daisy };

  it.each<{ agenda: string; advances: Command[] }>([
    { agenda: 'Threads of Time', advances: [] },
    { agenda: 'Pendulous Threads', advances: [advanceAgenda] },
    { agenda: 'Snapped Threads', advances: [advanceAgenda, advanceAgenda] },
  ])(
    'ends the game with Resolution 4 at $agenda as Roland, who controls the relic, is defeated and Daisy plays on',
    ({ agenda, advances }) => {
      const state = stateAfter(ctx, started(missing), ...advances, rolandHasTheRelic);
      expect(currentName(state, 'agenda')).toBe(agenda);

      expect(stateAfter(ctx, state, defeatRoland).meta).toMatchObject({
        ended: true,
        resolution: SHATTERED_AEONS_RESOLUTIONS.fabricOfTimeUnwoven,
      });
    },
  );

  it('ends the game with Resolution 4 without the reverse sides of the agendas it skips: Formless Spawn stays set aside', () => {
    const state = stateAfter(ctx, started(missing), rolandHasTheRelic, defeatRoland);

    expect(namesIn(state, { kind: 'setAside' })).toContain('Formless Spawn');
    expect(namesIn(state, victoryDisplay)).toEqual([]);
  });

  it('ends the game with Resolution 4 at act 4 too, where the relic leaving play resets the act, as Roland is defeated with it', () => {
    const atAct3: Command[] = [
      { type: 'PutLocationIntoPlay', locationId: pocketInTime, mapId: NKAI },
      advanceAct,
      advanceAct,
    ];
    const state = stateAfter(ctx, started(missing), ...atAct3, rolandHasTheRelic);
    expect(currentName(state, 'act')).toBe('Mend the Shatter');

    expect(stateAfter(ctx, state, defeatRoland).meta).toMatchObject({
      ended: true,
      resolution: SHATTERED_AEONS_RESOLUTIONS.fabricOfTimeUnwoven,
    });
  });

  it('ends the game with Resolution 4 as Roland resigns with the relic', () => {
    const state = stateAfter(ctx, started(missing), rolandHasTheRelic, {
      type: 'Resign',
      investigatorId: roland,
      immediately: true,
    });

    expect(state.meta.resolution).toBe(SHATTERED_AEONS_RESOLUTIONS.fabricOfTimeUnwoven);
  });

  it.each<{ relic: string; moves: Command[] }>([
    { relic: 'Roland controls', moves: [rolandHasTheRelic] },
    { relic: 'still set aside', moves: [] },
    {
      relic: 'at A Pocket in Time under no one’s control',
      moves: [
        { type: 'PutLocationIntoPlay', locationId: pocketInTime, mapId: NKAI },
        advanceAct,
        advanceAct,
      ],
    },
  ])('goes on without a question as Daisy is defeated, the relic $relic', ({ moves }) => {
    const state = stateAfter(ctx, started(missing), ...moves, defeatDaisy);

    expect(state.meta.ended).toBeUndefined();
    expect(state.pending).toEqual([]);
  });

  it('asks Daisy as Roland is defeated once the relic he took lies in a discard pile', () => {
    const state = stateAfter(
      ctx,
      started(missing),
      rolandHasTheRelic,
      { type: 'MoveCard', cardId: relic, to: encounterDiscard },
      defeatRoland,
    );

    expect(state.pending.map(({ id }) => id)).toEqual([RELIC_LOST_DECISION]);
  });
});

describe('Shattered Aeons agendas as Roland, the lead, is eliminated, the Relic of Ages perhaps in his deck', () => {
  const defeatRoland: Command = { type: 'DefeatInvestigator', investigatorId: roland };

  it('asks Daisy, the new lead, whether he had the relic', () => {
    const state = stateAfter(ctx, started(logWith({})), defeatRoland);

    expect(state.meta.leadInvestigator).toBe(daisy);
    expect(state.pending).toMatchObject([{ id: RELIC_LOST_DECISION, decider: { kind: 'lead' } }]);
  });

  it('ends the game with Resolution 4 when he had it', () => {
    const state = stateAfter(
      ctx,
      started(logWith({})),
      defeatRoland,
      answer(RELIC_LOST_DECISION, 'lost'),
    );

    expect(state.meta).toMatchObject({
      ended: true,
      resolution: SHATTERED_AEONS_RESOLUTIONS.fabricOfTimeUnwoven,
    });
  });

  it('goes on when he did not have it', () => {
    const state = stateAfter(
      ctx,
      started(logWith({})),
      defeatRoland,
      answer(RELIC_LOST_DECISION, 'safe'),
    );

    expect(state.meta.ended).toBeUndefined();
    expect(state.pending).toEqual([]);
  });

  it('ends the game without a resolution, and without the question, as Daisy leaves after him', () => {
    const state = stateAfter(
      ctx,
      started(logWith({})),
      defeatRoland,
      answer(RELIC_LOST_DECISION, 'safe'),
      { type: 'DefeatInvestigator', investigatorId: daisy },
    );

    expect(state.meta.ended).toBe(true);
    expect(state.meta.resolution).toBeUndefined();
    expect(state.pending).toEqual([]);
  });
});

describe('Shattered Aeons agendas as Daisy and Wendy are defeated before Roland answers, the Relic of Ages perhaps in a deck', () => {
  it('asks Roland once about both and ends the game with Resolution 4 when either had it', () => {
    const wendy = investigatorId('wendy');
    const three = started(
      { ...logWith({}), investigators: [rolandMember, daisyMember, wendyMember] },
      [...investigators, { id: wendy, code: wendyAdams.code }],
    );

    const bothDefeated = stateAfter(
      ctx,
      withPendingDecisions(three, defeatingAttackOn(daisy), defeatingAttackOn(wendy)),
      answer('attack_on_daisy', 'defeated'),
      answer('attack_on_wendy', 'defeated'),
    );
    const lost = stateAfter(ctx, bothDefeated, answer(RELIC_LOST_DECISION, 'lost'));

    expect(pendingIds(bothDefeated)).toEqual([RELIC_LOST_DECISION]);
    expect(lost.meta).toMatchObject({
      ended: true,
      resolution: SHATTERED_AEONS_RESOLUTIONS.fabricOfTimeUnwoven,
    });
  });
});

describe('Shattered Aeons acts 1 to 3', () => {
  /** The game at act 2 with A Pocket in Time drawn and put into play beside the Nexus. */
  function pocketInPlay(log: CampaignLog): GameState {
    return stateAfter(ctx, started(log), advanceAct, {
      type: 'PutLocationIntoPlay',
      locationId: pocketInTime,
      mapId: NKAI,
    });
  }

  it('shuffles the set-aside A Pocket in Time into the exploration deck as act 1 advances', () => {
    const state = stateAfter(ctx, started(logWith({})), advanceAct);

    expect(namesIn(state, exploration)).toContain('A Pocket in Time');
    expect(currentName(state, 'act')).toBe('Search for the Brotherhood');
  });

  it('advances act 2 as Roland enters A Pocket in Time, shuffling the six Shattered locations into the exploration deck', () => {
    const state = stateAfter(ctx, pocketInPlay(logWith({})), {
      type: 'MoveInvestigator',
      investigatorId: roland,
      to: pocketInTime,
    });

    expect(currentName(state, 'act')).toBe('The Yithian Relic');
    expect(namesIn(state, exploration)).toEqual(
      expect.arrayContaining([
        'Atlantis',
        'Mu',
        'Plateau of Leng',
        'Pnakotus',
        'Ruins of New York',
        'Valusia',
      ]),
    );
  });

  it('shuffles the topmost Hex treachery of the discard pile for each of Roland and Daisy into the exploration deck as act 2 advances', () => {
    const topHex = instanceId(`${codes.shatteredAges}#1`);
    const nextHex = instanceId(`${codes.wrackedByTime}#1`);
    const thirdHex = instanceId(`${codes.shatteredAges}#2`);
    const hazardOnTop = instanceId(`${codes.creepingDarkness}#1`);
    const discardsTopFirst = [hazardOnTop, topHex, nextHex, thirdHex].map((cardId): Command => ({
      type: 'MoveCard',
      cardId,
      to: encounterDiscard,
    }));

    const state = stateAfter(ctx, pocketInPlay(logWith({})), ...discardsTopFirst, advanceAct);

    expect(state.cards[topHex]?.zone).toEqual(exploration);
    expect(state.cards[nextHex]?.zone).toEqual(exploration);
    expect(codesIn(state, encounterDiscard)).toEqual([codes.creepingDarkness, codes.shatteredAges]);
  });

  it('leaves the second Hex treachery in the discard pile as act 2 advances once Daisy has resigned', () => {
    const topHex = instanceId(`${codes.shatteredAges}#1`);
    const nextHex = instanceId(`${codes.wrackedByTime}#1`);

    const discardsTopFirst = [topHex, nextHex].map((cardId): Command => ({
      type: 'MoveCard',
      cardId,
      to: encounterDiscard,
    }));

    const state = stateAfter(
      ctx,
      pocketInPlay(logWith({})),
      { type: 'Resign', investigatorId: daisy, immediately: true },
      answer(RELIC_LOST_DECISION, 'safe'),
      ...discardsTopFirst,
      advanceAct,
    );

    expect(state.cards[topHex]?.zone).toEqual(exploration);
    expect(state.cards[nextHex]?.zone).toEqual(encounterDiscard);
  });

  it('shuffles no treachery into the exploration deck as act 2 advances with no Hex in the discard pile', () => {
    const hazard = instanceId(`${codes.creepingDarkness}#1`);

    const state = stateAfter(
      ctx,
      pocketInPlay(logWith({})),
      { type: 'MoveCard', cardId: hazard, to: encounterDiscard },
      advanceAct,
    );

    expect(state.cards[hazard]?.zone).toEqual(encounterDiscard);
  });

  it('attaches the set-aside Relic of Ages to A Pocket in Time as act 2 advances when the relic is missing', () => {
    const state = stateAfter(
      ctx,
      pocketInPlay(logWith({ [story.relicIsMissing]: yes })),
      advanceAct,
    );

    expect(state.cards[relic]?.zone).toEqual({ kind: 'attachedTo', hostId: pocketInTime });
  });

  it('leaves the Relic of Ages set aside as act 2 advances when the investigators found it', () => {
    const state = stateAfter(
      ctx,
      pocketInPlay(logWith({ [story.foundTheMissingRelic]: yes })),
      advanceAct,
    );

    expect(namesIn(state, { kind: 'setAside' })).toContain('Relic of Ages');
  });

  it('keeps act 3 current with a relic from an investigator’s deck until the players advance it by hand', () => {
    const atAct3 = stateAfter(
      ctx,
      pocketInPlay(logWith({ [story.foundTheMissingRelic]: yes })),
      advanceAct,
    );
    const advanced = stateAfter(ctx, atAct3, advanceAct);

    expect(currentName(atAct3, 'act')).toBe('The Yithian Relic');
    expect(currentName(advanced, 'act')).toBe('Mend the Shatter');
  });

  it('spawns Ichtaca in the Nexus of N’kai as act 3 advances when she is set against the investigators', () => {
    const ichtaca = instanceId(`${codes.ichtaca}#1`);
    const state = stateAfter(
      ctx,
      pocketInPlay(logWith({ [story.ichtacaIsSetAgainstYou]: yes })),
      advanceAct,
      advanceAct,
      answer(`engage:${ichtaca}`, 'roland'),
    );

    expect(state.cards[ichtaca]?.zone).toEqual({ kind: 'engaged', investigatorId: roland });
    expect(currentName(state, 'act')).toBe('Mend the Shatter');
  });

  it('spawns Alejandro Vela in A Pocket in Time as act 3 advances when he is set against the investigators', () => {
    const state = stateAfter(
      ctx,
      pocketInPlay(logWith({ [story.alejandroIsSetAgainstYou]: yes })),
      advanceAct,
      advanceAct,
    );

    expect(namesIn(state, atLocation(pocketInTime))).toContain('Alejandro Vela');
    expect(currentName(state, 'act')).toBe('Mend the Shatter');
  });

  it('spawns neither Ichtaca nor Alejandro as act 3 advances when neither is set against the investigators', () => {
    const state = stateAfter(ctx, pocketInPlay(logWith({})), advanceAct, advanceAct);

    expect(namesIn(state, { kind: 'setAside' })).toEqual(
      expect.arrayContaining(['Alejandro Vela', 'Ichtaca']),
    );
  });
});

describe('Shattered Aeons act 3, the Relic of Ages attached to A Pocket in Time', () => {
  /**
   * Roland's turn at act 3, which begins as he enters A Pocket in Time: the relic is missing in the
   * log and so attached there. `clues` of its 2 clues are left, none at the Nexus, and Roland
   * stands at `rolandAt`.
   */
  function rolandsTurn({ rolandAt, clues }: { rolandAt: InstanceId; clues: 0 | 1 }): PlayTable {
    const log = logWith({ [story.relicIsMissing]: yes });
    const setup = scenario.compileSetup(ctx, { seed: 1, investigators, campaign: log });
    const table = PlayTable.from(ctx, setup);
    for (const key of byHandLines(log)) table.play(answer(`setupByHand:${key}`, 'done'));
    table.play(advanceAct);
    table.play({ type: 'PutLocationIntoPlay', locationId: pocketInTime, mapId: NKAI });
    table.play({ type: 'MoveInvestigator', investigatorId: roland, to: pocketInTime });
    table.play({
      type: 'MoveTokens',
      token: 'clue',
      amount: 2 - clues,
      from: { card: pocketInTime },
      to: 'pool',
    });
    table.play({
      type: 'MoveTokens',
      token: 'clue',
      amount: 'all',
      from: { card: nexus },
      to: 'pool',
    });
    if (rolandAt !== pocketInTime)
      table.play({ type: 'MoveInvestigator', investigatorId: roland, to: rolandAt });
    table.nextPhase();
    table.startTurn(roland);
    return table;
  }

  it('gives Roland there the relic for an action once it has no clues, which advances the act', () => {
    const table = rolandsTurn({ rolandAt: pocketInTime, clues: 0 });

    table.useCardAction(roland, theYithianRelic);

    expect(table.state.cards[relic]?.zone).toEqual(playAreaOf(roland));
    expect(currentName(table.state, 'act')).toBe('Mend the Shatter');
  });

  it.each<{ where: string; rolandAt: InstanceId; clues: 0 | 1 }>([
    { where: 'A Pocket in Time with 1 clue left', rolandAt: pocketInTime, clues: 1 },
    { where: 'the Nexus without clues, away from the relic', rolandAt: nexus, clues: 0 },
  ])('refuses Roland the action at $where', ({ rolandAt, clues }) => {
    const table = rolandsTurn({ rolandAt, clues });

    expect(rejectionOf(() => table.useCardAction(roland, theYithianRelic))).toMatchObject({
      code: 'cardActionConditionUnmet',
    });
  });
});

describe('Shattered Aeons act 4', () => {
  /** The game at act 4, Mend the Shatter. */
  function atMendTheShatter(): GameState {
    return stateAfter(ctx, started(logWith({})), advanceAct, advanceAct, advanceAct);
  }

  it.each<{ relic: string; answer: string; resolution: string }>([
    {
      relic: 'Repossess the Past',
      answer: 'repossessThePast',
      resolution: SHATTERED_AEONS_RESOLUTIONS.turnedBackTime,
    },
    {
      relic: 'another version',
      answer: 'otherRelic',
      resolution: SHATTERED_AEONS_RESOLUTIONS.mendedTheTearInTime,
    },
  ])(
    'ends the game with $resolution as Mend the Shatter advances, the investigators controlling $relic',
    ({ answer: option, resolution }) => {
      const asked = stateAfter(ctx, atMendTheShatter(), advanceAct);
      const state = stateAfter(ctx, asked, answer('itIsDone', option));

      expect(state.meta).toMatchObject({ ended: true, resolution });
    },
  );

  it.each<{ act: string; code: CardCode; resolution: string }>([
    {
      act: 'Paradise Lost',
      code: codes.paradiseLost,
      resolution: SHATTERED_AEONS_RESOLUTIONS.savedTheSerpents,
    },
    {
      act: 'Timelock',
      code: codes.timelock,
      resolution: SHATTERED_AEONS_RESOLUTIONS.savedTheYithians,
    },
  ])(
    'ends the game with $resolution as $act advances, the players having advanced to it from Mend the Shatter after accepting the offer',
    ({ code, resolution }) => {
      const state = stateAfter(
        ctx,
        atMendTheShatter(),
        { type: 'Advance', deck: 'act', to: instanceId(`${code}#1`) },
        answer('itIsDone', 'acceptedAnOffer'),
        advanceAct,
      );

      expect(state.meta).toMatchObject({ ended: true, resolution });
    },
  );
});

describe('Shattered Aeons act 4, attaching Shattered locations to the relic', () => {
  const mendTheShatter = instanceId(`${codes.mendTheShatter}#1`);
  const paradiseLost = instanceId(`${codes.paradiseLost}#1`);
  const timelock = instanceId(`${codes.timelock}#1`);
  const atlantis = instanceId(`${codes.atlantis}#1`);
  const mu = instanceId(`${codes.mu}#1`);
  const shoresOfRlyeh = instanceId(`${codes.shoresOfRLyeh}#1`);
  const pnakotus = instanceId(`${codes.pnakotus}#1`);
  const valusia = instanceId(`${codes.valusia}#1`);
  const acceptsTheOffer = answer('itIsDone', 'acceptedAnOffer');
  const beneathAct = (act: InstanceId) => ({ kind: 'beneath', hostId: act }) as const;

  /**
   * Roland's turn at act 4, Mend the Shatter, Roland and Daisy both at `at` with `clues` left there
   * and A Pocket in Time in play. `attached` were attached to the relic before, and so lie beneath
   * the act.
   */
  function rolandsTurn({
    at,
    clues,
    attached = [],
  }: {
    at: InstanceId;
    clues: 0 | 1;
    attached?: readonly InstanceId[];
  }): PlayTable {
    const log = logWith({});
    const setup = scenario.compileSetup(ctx, { seed: 1, investigators, campaign: log });
    const table = PlayTable.from(ctx, setup);
    for (const key of byHandLines(log)) table.play(answer(`setupByHand:${key}`, 'done'));
    table.play(advanceAct);
    table.play(advanceAct);
    table.play(advanceAct);
    table.play({ type: 'PutLocationIntoPlay', locationId: pocketInTime, mapId: NKAI });
    if (at !== nexus) table.play({ type: 'PutLocationIntoPlay', locationId: at, mapId: NKAI });
    for (const investigatorId of [roland, daisy])
      if (at !== nexus)
        table.play({ type: 'MoveInvestigator', investigatorId, to: at, ignoreConnections: true });
    table.play({
      type: 'MoveTokens',
      token: 'clue',
      amount: 'all',
      from: { card: at },
      to: 'pool',
    });
    if (clues > 0)
      table.play({
        type: 'MoveTokens',
        token: 'clue',
        amount: clues,
        from: 'pool',
        to: { card: at },
      });
    for (const locationId of attached) {
      table.play({ type: 'PutLocationIntoPlay', locationId, mapId: NKAI });
      table.play({ type: 'RevealLocation', locationId });
      table.play({
        type: 'RemoveLocation',
        locationId,
        moveTo: pocketInTime,
        to: beneathAct(mendTheShatter),
      });
    }
    table.nextPhase();
    table.startTurn(roland);
    return table;
  }

  /** Roland takes the action of `act` and passes its willpower test. */
  function rolandAttaches(table: PlayTable, act: InstanceId): void {
    table.useCardAction(roland, act);
    table.answerDecision(MEND_DECISION, 'skill.willpower');
    table.resolveTest('pass');
  }

  it.each<{ skill: 'willpower' | 'intellect' }>([{ skill: 'willpower' }, { skill: 'intellect' }])(
    'puts Atlantis beneath the act as Roland passes a test of $skill (3) there, he, Daisy and Ichtaca moving to A Pocket in Time',
    ({ skill }) => {
      const ichtaca = instanceId(`${codes.ichtaca}#1`);
      const table = rolandsTurn({ at: atlantis, clues: 0 });
      // Exhausted, she neither attacks for the action nor engages anyone as she arrives.
      table.play({ type: 'MoveCard', cardId: ichtaca, to: atLocation(atlantis) });
      table.play({ type: 'ExhaustCard', cardId: ichtaca });

      table.useCardAction(roland, mendTheShatter);
      table.answerDecision(MEND_DECISION, `skill.${skill}`);
      const test = table.state.pending[0]?.skillTest;
      table.resolveTest('pass');

      expect(test).toMatchObject({ skill, difficulty: 3 });
      expect(table.state.cards[atlantis]?.zone).toEqual(beneathAct(mendTheShatter));
      expect(table.state.investigators.map(({ locationId }) => locationId)).toEqual([
        pocketInTime,
        pocketInTime,
      ]);
      expect(table.state.cards[ichtaca]?.zone).toEqual(atLocation(pocketInTime));
      expect(currentName(table.state, 'act')).toBe('Mend the Shatter');
    },
  );

  it('leaves Atlantis in play with Roland there as he fails the test', () => {
    const table = rolandsTurn({ at: atlantis, clues: 0 });

    table.useCardAction(roland, mendTheShatter);
    table.answerDecision(MEND_DECISION, 'skill.willpower');
    table.resolveTest('fail');

    expect(table.state.cards[atlantis]?.zone).toEqual({ kind: 'location', mapId: NKAI });
    expect(table.state.investigators.find(({ id }) => id === roland)?.locationId).toBe(atlantis);
  });

  it.each<{ where: string; at: InstanceId; clues: 0 | 1 }>([
    { where: 'Atlantis with 1 clue left', at: atlantis, clues: 1 },
    { where: 'the Nexus without clues, which is not Shattered', at: nexus, clues: 0 },
  ])('refuses Roland the action at $where', ({ at, clues }) => {
    const table = rolandsTurn({ at, clues });

    expect(rejectionOf(() => table.useCardAction(roland, mendTheShatter))).toMatchObject({
      code: 'cardActionConditionUnmet',
    });
  });

  it.each<{ held: string; attached: InstanceId[]; asked: string[] }>([
    { held: '1 location, 2 with Atlantis', attached: [mu], asked: [] },
    {
      held: '2 locations, 3 with Atlantis: 1 more than the 2 investigators',
      attached: [mu, shoresOfRlyeh],
      asked: ['itIsDone'],
    },
  ])(
    'advances Mend the Shatter, which asks for the relic’s version, only at 3 locations: the relic held $held',
    ({ attached, asked }) => {
      const table = rolandsTurn({ at: atlantis, clues: 0, attached });

      rolandAttaches(table, mendTheShatter);

      expect(table.state.pending.map(({ id }) => id)).toEqual(asked);
    },
  );

  it('still counts Daisy, who has resigned: 2 locations do not advance Mend the Shatter', () => {
    const table = rolandsTurn({ at: atlantis, clues: 0, attached: [mu] });
    table.play({ type: 'Resign', investigatorId: daisy, immediately: true });
    table.play(answer(RELIC_LOST_DECISION, 'safe'));

    rolandAttaches(table, mendTheShatter);

    expect(table.state.pending).toEqual([]);
    expect(currentName(table.state, 'act')).toBe('Mend the Shatter');
  });

  it('goes from Mend the Shatter back to act 3 as the relic Roland controls is discarded, Mu attached to it shuffled into the exploration deck', () => {
    const table = rolandsTurn({ at: nexus, clues: 0, attached: [mu] });
    table.play({ type: 'MoveCard', cardId: relic, to: playAreaOf(roland) });

    table.play({ type: 'MoveCard', cardId: relic, to: encounterDiscard });

    expect(currentName(table.state, 'act')).toBe('The Yithian Relic');
    expect(table.state.cards[mu]?.zone).toEqual(exploration);
  });

  it.each<{ act: string; actCard: InstanceId }>([
    { act: 'Paradise Lost', actCard: paradiseLost },
    { act: 'Timelock', actCard: timelock },
  ])(
    'goes from $act back to act 3 as the relic Roland controls is discarded, Mu attached before the offer was accepted and Atlantis after it both shuffled into the exploration deck',
    ({ act, actCard }) => {
      const table = rolandsTurn({ at: atlantis, clues: 0, attached: [mu] });
      table.play({ type: 'MoveCard', cardId: relic, to: playAreaOf(roland) });
      table.play({ type: 'ReplaceStageDeck', deck: 'act', with: actCard });
      rolandAttaches(table, actCard);
      expect(currentName(table.state, 'act')).toBe(act);

      table.play({ type: 'MoveCard', cardId: relic, to: encounterDiscard });

      expect(currentName(table.state, 'act')).toBe('The Yithian Relic');
      expect(table.state.cards[mu]?.zone).toEqual(exploration);
      expect(table.state.cards[atlantis]?.zone).toEqual(exploration);
    },
  );

  it('goes on to Paradise Lost, not to Mend the Shatter, as Roland takes the relic again after the offer was accepted and the act was reset', () => {
    const table = rolandsTurn({ at: nexus, clues: 0 });
    table.play({ type: 'MoveCard', cardId: relic, to: playAreaOf(roland) });
    table.play({ type: 'ReplaceStageDeck', deck: 'act', with: paradiseLost });
    table.play({ type: 'MoveCard', cardId: relic, to: encounterDiscard });
    expect(currentName(table.state, 'act')).toBe('The Yithian Relic');

    table.play({ type: 'MoveCard', cardId: relic, to: playAreaOf(roland) });

    expect(currentName(table.state, 'act')).toBe('Paradise Lost');
  });

  it('goes back to act 3 by hand once a player’s own relic has left play, Mu shuffled from beneath the act into the exploration deck', () => {
    const table = rolandsTurn({ at: nexus, clues: 0, attached: [mu] });

    table.play({ type: 'MoveCard', cardId: mu, to: exploration });
    table.play({ type: 'ShuffleScenarioDeck', deck: explorationDeck });
    table.play({ type: 'ResetDeck', deck: 'act', to: theYithianRelic });

    expect(table.state.cards[mu]?.zone).toEqual(exploration);
    expect(currentName(table.state, 'act')).toBe('The Yithian Relic');
  });

  type Objective = {
    act: string;
    actCard: InstanceId;
    name: string;
    location: InstanceId;
    other: InstanceId;
    resolution: ResolutionId;
  };
  describe.each<Objective>([
    {
      act: 'Paradise Lost',
      actCard: paradiseLost,
      name: 'Valusia',
      location: valusia,
      other: pnakotus,
      resolution: SHATTERED_AEONS_RESOLUTIONS.savedTheSerpents,
    },
    {
      act: 'Timelock',
      actCard: timelock,
      name: 'Pnakotus',
      location: pnakotus,
      other: valusia,
      resolution: SHATTERED_AEONS_RESOLUTIONS.savedTheYithians,
    },
  ])('at $act', ({ actCard, location, other, resolution }) => {
    const toTheOffer: Command = { type: 'Advance', deck: 'act', to: actCard };

    it('ends the game with $resolution as Roland attaches $name', () => {
      const table = rolandsTurn({ at: location, clues: 0 });
      table.play(toTheOffer);
      table.play(acceptsTheOffer);

      rolandAttaches(table, actCard);

      expect(table.state.meta).toMatchObject({ ended: true, resolution });
    });

    it('goes on as Roland attaches the location the other offer asks for', () => {
      const table = rolandsTurn({ at: other, clues: 0 });
      table.play(toTheOffer);
      table.play(acceptsTheOffer);

      rolandAttaches(table, actCard);

      expect(table.state.cards[other]?.zone).toEqual(beneathAct(actCard));
      expect(table.state.meta.ended).toBeUndefined();
    });

    it('ends the game with $resolution at once when $name was attached before the offer was accepted', () => {
      const table = rolandsTurn({ at: atlantis, clues: 0, attached: [location] });
      table.play(toTheOffer);
      table.play(acceptsTheOffer);

      expect(table.state.meta).toMatchObject({ ended: true, resolution });
    });
  });
});

describe('Shattered Aeons connections', () => {
  it('connects the Nexus to Yuggoth and A Pocket in Time, and A Pocket in Time to Mu', () => {
    const yuggoth = instanceId(`${codes.yuggoth}#1`);
    const mu = instanceId(`${codes.mu}#1`);
    const state = stateAfter(
      ctx,
      started(logWith({})),
      { type: 'PutLocationIntoPlay', locationId: yuggoth, mapId: NKAI },
      { type: 'PutLocationIntoPlay', locationId: pocketInTime, mapId: NKAI },
      { type: 'PutLocationIntoPlay', locationId: mu, mapId: NKAI },
    );

    expect([...neighbours(ctx, state, nexus)].sort()).toEqual([pocketInTime, yuggoth].sort());
    expect(neighbours(ctx, state, yuggoth)).toEqual([nexus]);
    expect([...neighbours(ctx, state, pocketInTime)].sort()).toEqual([mu, nexus].sort());
    expect(neighbours(ctx, state, mu)).toEqual([pocketInTime]);
  });
});

describe('Shattered Aeons Shores of R’lyeh', () => {
  it('places 1 doom on itself as it enters play', () => {
    const shores = instanceId(`${codes.shoresOfRLyeh}#1`);
    const state = stateAfter(ctx, started(logWith({})), {
      type: 'PutLocationIntoPlay',
      locationId: shores,
      mapId: NKAI,
    });

    expect(state.cards[shores]?.tokens.doom).toBe(1);
  });

  it.each<{ devourerDoom: number; shroud: number }>([
    { devourerDoom: 0, shroud: 2 },
    { devourerDoom: 2, shroud: 4 },
  ])(
    'has shroud $shroud: 1 printed, +1 for the doom it placed as it entered and +$devourerDoom for the doom on the Temporal Devourer there',
    ({ devourerDoom, shroud }) => {
      const shores = instanceId(`${codes.shoresOfRLyeh}#1`);
      const devourer = instanceId(`${codes.temporalDevourer}#1`);
      const state = stateAfter(
        ctx,
        started(logWith({})),
        { type: 'PutLocationIntoPlay', locationId: shores, mapId: NKAI },
        { type: 'RevealLocation', locationId: shores },
        { type: 'SpawnEnemy', enemyId: devourer, at: shores },
        ...(devourerDoom > 0 ? [placeDoomOn(devourer, devourerDoom)] : []),
      );

      expect(boardView(ctx, state).location(shores)).toMatchObject({ shroud });
    },
  );
});

describe('Shattered Aeons Formless Spawn in the Nexus of N’kai, a Temporal Devourer there engaged with Roland', () => {
  const formlessSpawn = instanceId(`${codes.formlessSpawn}#1`);
  const devourer = instanceId(`${codes.temporalDevourer}#1`);

  it.each<{ nexusDoom: number; devourerDoom: number; rolandsDoom: number; value: number }>([
    { nexusDoom: 0, devourerDoom: 0, rolandsDoom: 0, value: 2 },
    { nexusDoom: 2, devourerDoom: 0, rolandsDoom: 0, value: 4 },
    { nexusDoom: 2, devourerDoom: 1, rolandsDoom: 0, value: 5 },
    { nexusDoom: 0, devourerDoom: 0, rolandsDoom: 1, value: 3 },
  ])(
    'has fight and evade $value with $nexusDoom doom on the Nexus, $devourerDoom on the Temporal Devourer there and $rolandsDoom on Roland’s player cards',
    ({ nexusDoom, devourerDoom, rolandsDoom, value }) => {
      const doom: Command[] = [
        ...(nexusDoom > 0 ? [placeDoomOn(nexus, nexusDoom)] : []),
        ...(devourerDoom > 0 ? [placeDoomOn(devourer, devourerDoom)] : []),
        ...(rolandsDoom > 0
          ? [
              {
                type: 'MoveTokens',
                token: 'doom',
                amount: rolandsDoom,
                from: 'pool',
                to: { investigator: roland },
              } satisfies Command,
            ]
          : []),
      ];
      const state = stateAfter(
        ctx,
        started(logWith({})),
        { type: 'SpawnEnemy', enemyId: formlessSpawn, at: nexus },
        { type: 'SpawnEnemy', enemyId: devourer, at: nexus },
        answer(`engage:${devourer}`, roland),
        ...doom,
      );

      expect(boardView(ctx, state).enemyStats(formlessSpawn)).toMatchObject({
        fight: value,
        evade: value,
      });
    },
  );
});

describe('Shattered Aeons Shattered Ages and Creeping Darkness, drawn by Roland at the Nexus of N’kai', () => {
  const shatteredAges = instanceId(`${codes.shatteredAges}#1`);
  const creepingDarkness = instanceId(`${codes.creepingDarkness}#1`);
  const formlessSpawn = instanceId(`${codes.formlessSpawn}#1`);

  /**
   * Roland's draw of `card`, put on top of the encounter deck, its revelation resolving; nobody
   * carries any supplies unless `log` says so.
   */
  function rolandDraws(card: InstanceId, log = logWith({})): PlayTable {
    const setup = scenario.compileSetup(ctx, { seed: 1, investigators, campaign: log });
    const table = PlayTable.from(ctx, setup);
    for (const key of byHandLines(log)) table.play(answer(`setupByHand:${key}`, 'done'));
    // Put into play by hand, A Pocket in Time is unrevealed: Shattered Ages names every location.
    table.play({ type: 'PutLocationIntoPlay', locationId: pocketInTime, mapId: NKAI });
    table.play({ type: 'MoveCard', cardId: card, to: encounterDeck, index: 0 });
    table.drawEncounterCard(roland);
    table.resolveRevelation(card);
    return table;
  }
  const cluesOn = (table: PlayTable) => ({
    nexus: table.state.cards[nexus]?.tokens.clue ?? 0,
    pocketInTime: table.state.cards[pocketInTime]?.tokens.clue ?? 0,
  });

  it('tests Roland’s willpower against 4 for Shattered Ages', () => {
    const table = rolandDraws(shatteredAges);

    expect(table.state.pending[0]?.skillTest).toMatchObject({ skill: 'willpower', difficulty: 4 });
  });

  it.each<{ result: 'pass' | 'fail'; more: number }>([
    { result: 'fail', more: 1 },
    { result: 'pass', more: 0 },
  ])(
    'places $more more clues on A Pocket in Time and none on the Nexus when Roland’s test for Shattered Ages ends in a $result',
    ({ result, more }) => {
      const table = rolandDraws(shatteredAges);
      const before = cluesOn(table);

      table.resolveTest(result);

      expect(cluesOn(table)).toEqual({
        nexus: before.nexus,
        pocketInTime: before.pocketInTime + more,
      });
    },
  );

  it('attaches Creeping Darkness to the Nexus of N’kai with 1 doom on it', () => {
    const table = rolandDraws(creepingDarkness);

    expect(table.state.cards[creepingDarkness]).toMatchObject({
      zone: { kind: 'attachedTo', hostId: nexus },
      tokens: { doom: 1 },
    });
  });

  it('gives the Formless Spawn 10 + 2 health, 1 for each of the two investigators, with Creeping Darkness in play', () => {
    const table = rolandDraws(creepingDarkness);
    table.play({ type: 'SpawnEnemy', enemyId: formlessSpawn, at: nexus });

    expect(table.board.enemy(formlessSpawn).health).toBe(12);
  });

  it('gives the Formless Spawn at the Nexus fight and evade 3: its 2 plus the doom on Creeping Darkness there', () => {
    const table = rolandDraws(creepingDarkness);
    table.play({ type: 'SpawnEnemy', enemyId: formlessSpawn, at: nexus });

    expect(boardView(ctx, table.state).enemyStats(formlessSpawn)).toMatchObject({
      fight: 3,
      evade: 3,
    });
  });

  /**
   * Roland, in his turn, spends two actions on the Creeping Darkness he drew, after `before`, with
   * torches or without by the campaign log.
   */
  function rolandDispels(torches: 'torches' | 'no torches', ...before: Command[]): PlayTable {
    const supplies = torches === 'torches' ? { [FORGOTTEN_AGE_SUPPLIES.torches]: 1 } : {};
    const table = rolandDraws(creepingDarkness, {
      ...logWith({}),
      investigators: [{ ...rolandMember, supplies }, daisyMember],
    });
    for (const command of before) table.play(command);
    table.nextPhase();
    table.startTurn(roland);
    table.useCardAction(roland, creepingDarkness);
    return table;
  }

  const torchesAnswer = 'scenario.shatteredAeons.creepingDarkness.torches';
  const testAnswer = 'scenario.shatteredAeons.creepingDarkness.test';

  it('lets Roland, who has torches, take the willpower (3) test for Creeping Darkness anyway', () => {
    const table = rolandDispels('torches');

    table.answerDecision(CREEPING_DARKNESS_DECISION, testAnswer);

    expect(table.state.pending[0]?.skillTest).toMatchObject({ skill: 'willpower', difficulty: 3 });
  });

  it('discards Creeping Darkness for two of Roland’s three actions when he has torches', () => {
    const table = rolandDispels('torches');

    table.answerDecision(CREEPING_DARKNESS_DECISION, torchesAnswer);

    expect(table.state.cards[creepingDarkness]?.zone).toEqual(encounterDiscard);
    expect(table.board.investigator(roland).actions).toBe(1);
  });

  type Tested = { result: 'pass' | 'fail'; name: string; zone: Zone };
  it.each<Tested>([
    { result: 'pass', name: 'in the encounter discard pile', zone: encounterDiscard },
    { result: 'fail', name: 'on the Nexus', zone: { kind: 'attachedTo', hostId: nexus } },
  ])(
    'has Creeping Darkness $name after Roland, without torches, ends its willpower (3) test in a $result',
    ({ result, zone }) => {
      const table = rolandDispels('no torches');

      table.resolveTest(result);

      expect(table.state.cards[creepingDarkness]?.zone).toEqual(zone);
    },
  );

  it('gives the Formless Spawn 14 health and fight and evade 4 with both copies of Creeping Darkness on the Nexus', () => {
    const secondCopy = instanceId(`${codes.creepingDarkness}#2`);
    const table = rolandDraws(creepingDarkness);
    table.play({ type: 'MoveCard', cardId: secondCopy, to: encounterDeck, index: 0 });
    table.drawEncounterCard(roland);
    table.resolveRevelation(secondCopy);
    table.play({ type: 'SpawnEnemy', enemyId: formlessSpawn, at: nexus });

    expect(table.state.cards[secondCopy]?.zone).toEqual({ kind: 'attachedTo', hostId: nexus });
    expect(table.board.enemy(formlessSpawn).health).toBe(14);
    expect(boardView(ctx, table.state).enemyStats(formlessSpawn)).toMatchObject({
      fight: 4,
      evade: 4,
    });
  });

  type Wounded = { damage: number; name: string; zone: Zone };
  it.each<Wounded>([
    { damage: 10, name: 'defeats it, into the victory display', zone: victoryDisplay },
    { damage: 9, name: 'leaves it at the Nexus', zone: atLocation(nexus) },
  ])(
    'discarding Creeping Darkness with $damage damage on the Formless Spawn, health 12 then 10, $name',
    ({ damage, zone }) => {
      const table = rolandDispels(
        'torches',
        { type: 'SpawnEnemy', enemyId: formlessSpawn, at: nexus },
        dealDamageTo(formlessSpawn, damage),
        // Exhausted, the massive Formless Spawn makes no attack of opportunity on the action.
        { type: 'ExhaustCard', cardId: formlessSpawn },
      );
      table.answerDecision(CREEPING_DARKNESS_DECISION, torchesAnswer);

      expect(table.state.cards[formlessSpawn]?.zone).toEqual(zone);
    },
  );
});

describe('Shattered Aeons resolutions', () => {
  /** Roland's and Daisy's campaign game, ended with Mu (Victory 1) in the victory display. */
  function ended(): GameState {
    const state = stateAfter(ctx, started(logWith({})), {
      type: 'MoveCard',
      cardId: instanceId(`${codes.mu}#1`),
      to: { kind: 'victoryDisplay' },
    });
    return { ...state, meta: { ...state.meta, ended: true } };
  }
  const outcome = (id: ResolutionId): ScenarioOutcome => ({ kind: 'resolution', id });
  const resolutionKey = 'scenario.shatteredAeons.resolution';

  it('mends the tear in time with Resolution 1: 2 physical and 2 mental trauma, Mu’s victory point plus 5 experience, and wins the campaign', () => {
    expect(
      resolutionSummary(
        campaign.proposeResolution(
          ctx,
          ended(),
          shatteredAeonsResolutions,
          outcome(SHATTERED_AEONS_RESOLUTIONS.mendedTheTearInTime),
        ),
      ),
    ).toEqual([
      `${story.mendedTheTearInTime}: true`,
      'AddTrauma physical 2',
      'AddTrauma physical 2',
      'AddTrauma mental 2',
      'AddTrauma mental 2',
      'AwardXp 1',
      'AwardXp 1',
      'AwardXp 5',
      'AwardXp 5',
      'EndCampaign',
    ]);
  });

  type Attached = {
    ending: string;
    option: string;
    resolution: ResolutionId;
    names: string;
    locations: CardCode[];
    points: number;
  };
  it.each<Attached>([
    {
      ending: 'Resolution 1',
      option: 'otherRelic',
      resolution: SHATTERED_AEONS_RESOLUTIONS.mendedTheTearInTime,
      names: 'Mu, Pnakotus and Valusia',
      locations: [codes.mu, codes.pnakotus, codes.valusia],
      points: 3,
    },
    {
      ending: 'Resolution 5',
      option: 'repossessThePast',
      resolution: SHATTERED_AEONS_RESOLUTIONS.turnedBackTime,
      names: 'Mu, Valusia and Atlantis, which has no victory points',
      locations: [codes.mu, codes.valusia, codes.atlantis],
      points: 2,
    },
  ])(
    'adds $points points with $ending for the relic’s locations $names',
    ({ option, resolution, locations, points }) => {
      const mendTheShatter = instanceId(`${codes.mendTheShatter}#1`);
      const attachesEach = locations.flatMap((code): Command[] => {
        const locationId = instanceId(`${code}#1`);
        return [
          { type: 'PutLocationIntoPlay', locationId, mapId: NKAI },
          { type: 'RevealLocation', locationId },
          {
            type: 'RemoveLocation',
            locationId,
            moveTo: nexus,
            to: { kind: 'beneath', hostId: mendTheShatter },
          },
        ];
      });
      const state = stateAfter(
        ctx,
        started(logWith({})),
        advanceAct,
        advanceAct,
        advanceAct,
        // The third location, 1 more than the two investigators, advances Mend the Shatter.
        ...attachesEach,
        answer('itIsDone', option),
      );

      const summary = resolutionSummary(
        campaign.proposeResolution(ctx, state, shatteredAeonsResolutions, outcome(resolution)),
      );

      expect(summary.filter((line) => line === `AwardXp ${points}`)).toHaveLength(2);
    },
  );

  it.each<{ resolution: ResolutionId; key: string }>([
    { resolution: SHATTERED_AEONS_RESOLUTIONS.savedTheSerpents, key: story.savedTheSerpents },
    { resolution: SHATTERED_AEONS_RESOLUTIONS.savedTheYithians, key: story.savedTheYithians },
  ])('records $key and wins the campaign with $resolution', ({ resolution, key }) => {
    expect(
      resolutionSummary(
        campaign.proposeResolution(ctx, ended(), shatteredAeonsResolutions, outcome(resolution)),
      ),
    ).toEqual([`${key}: true`, `${resolutionKey}.anotherTime`, 'EndCampaign']);
  });

  it.each<{ ending: string; outcome: ScenarioOutcome }>([
    { ending: 'Resolution 4', outcome: outcome(SHATTERED_AEONS_RESOLUTIONS.fabricOfTimeUnwoven) },
    { ending: 'no resolution', outcome: { kind: 'noResolution' } },
  ])('drives Roland and Daisy insane and loses the campaign with $ending', ({ outcome: end }) => {
    expect(
      resolutionSummary(campaign.proposeResolution(ctx, ended(), shatteredAeonsResolutions, end)),
    ).toEqual([`${story.fabricOfTimeUnwoven}: true`, 'MarkInsane', 'MarkInsane', 'EndCampaign']);
  });

  it('records that the investigators turned back time with Resolution 5 and earns Mu’s victory point, the campaign going on', () => {
    expect(
      resolutionSummary(
        campaign.proposeResolution(
          ctx,
          ended(),
          shatteredAeonsResolutions,
          outcome(SHATTERED_AEONS_RESOLUTIONS.turnedBackTime),
        ),
      ),
    ).toEqual([`${story.turnedBackTime}: true`, 'AwardXp 1', 'AwardXp 1']);
  });
});

describe('Shattered Aeons Wracked by Time, drawn by Roland', () => {
  const wrackedByTime = instanceId(`${codes.wrackedByTime}#1`);
  const atlantis = instanceId(`${codes.atlantis}#1`);
  const log = logWith({});

  /**
   * Roland's draw of Wracked by Time, its revelation resolving, with Atlantis, a Shattered
   * location, in play beside the Nexus and `inAtlantis` moved there from the Nexus first.
   */
  function rolandDrawsWith({ inAtlantis }: { inAtlantis: readonly InvestigatorId[] }): PlayTable {
    const setup = scenario.compileSetup(ctx, { seed: 1, investigators, campaign: log });
    const table = PlayTable.from(ctx, setup);
    for (const key of byHandLines(log)) table.play(answer(`setupByHand:${key}`, 'done'));
    table.play({ type: 'PutLocationIntoPlay', locationId: atlantis, mapId: NKAI });
    for (const investigatorId of inAtlantis) {
      table.play({
        type: 'MoveInvestigator',
        investigatorId,
        to: atlantis,
        ignoreConnections: true,
      });
    }
    table.play({ type: 'MoveCard', cardId: wrackedByTime, to: encounterDeck, index: 0 });
    table.drawEncounterCard(roland);
    table.resolveRevelation(wrackedByTime);
    return table;
  }

  const testedNow = (table: PlayTable) =>
    table.state.pending.map(({ decider, skillTest }) => ({ decider, skillTest }));
  const willpower3Of = (investigatorId: InvestigatorId) => ({
    decider: { kind: 'investigator', investigatorId },
    skillTest: { skill: 'willpower', difficulty: 3 },
  });

  it('tests Roland’s willpower against 3 and nobody else’s with both at the Nexus, which is not Shattered', () => {
    const table = rolandDrawsWith({ inAtlantis: [] });

    expect(testedNow(table)).toEqual([willpower3Of(roland)]);
    table.resolveTest('pass');
    expect(table.state.pending).toEqual([]);
  });

  it('tests Daisy in Atlantis, a Shattered location, after Roland at the Nexus', () => {
    const table = rolandDrawsWith({ inAtlantis: [daisy] });

    expect(testedNow(table)).toEqual([willpower3Of(roland)]);
    table.resolveTest('pass');
    expect(testedNow(table)).toEqual([willpower3Of(daisy)]);
  });

  it('tests Roland once when he drew it in Atlantis himself, and not Daisy at the Nexus', () => {
    const table = rolandDrawsWith({ inAtlantis: [roland] });

    table.resolveTest('pass');

    expect(table.state.pending).toEqual([]);
  });

  it('deals Roland 2 damage for a failed test, part of it for his assets to take, and has him shuffle the assets that took some and survived into their owners’ decks', () => {
    const table = rolandDrawsWith({ inAtlantis: [] });

    table.resolveTest('fail');
    table.takeWounds(roland, { damage: 1 });

    expect(table.board.investigator(roland).damage).toBe(1);
    expect(deferredCommands(table.events)).toMatchObject([
      { type: 'ShuffleAssetIntoDeck', investigatorId: roland, damagedNow: true },
    ]);
  });

  it('deals Daisy in Atlantis 2 damage for her failed test and none to Roland, who passed his', () => {
    const table = rolandDrawsWith({ inAtlantis: [daisy] });

    table.resolveTest('pass');
    table.resolveTest('fail');
    table.takeWounds(daisy);

    expect(table.board.investigator(daisy).damage).toBe(2);
    expect(table.board.investigator(roland).damage).toBe(0);
    expect(deferredCommands(table.events)).toMatchObject([
      { type: 'ShuffleAssetIntoDeck', investigatorId: daisy, damagedNow: true },
    ]);
  });

  it('defeats Roland, at 8 of his 9 health, when he keeps the 2 damage of a failed test, and has him shuffle nothing: his cards leave with him', () => {
    const table = rolandDrawsWith({ inAtlantis: [] });
    table.takeDamage(roland, 8);

    table.resolveTest('fail');
    table.takeWounds(roland);

    expect(table.events).toContainEqual({
      type: 'InvestigatorDefeated',
      investigatorId: roland,
      cause: 'damage',
    });
    expect(deferredCommands(table.events)).toEqual([]);
  });

  it('leaves Roland unhurt and his assets in play after a passed test', () => {
    const table = rolandDrawsWith({ inAtlantis: [] });

    table.resolveTest('pass');

    expect(table.board.investigator(roland).damage).toBe(0);
    expect(deferredCommands(table.events)).toEqual([]);
  });
});

describe('Shattered Aeons Between Worlds, drawn by Roland at the Nexus of N’kai', () => {
  const betweenWorlds = instanceId(`${codes.betweenWorlds}#1`);
  const temporalDevourer = instanceId(`${codes.temporalDevourer}#1`);
  const atlantis = instanceId(`${codes.atlantis}#1`);
  const log = logWith({});

  /** The game as set up, both investigators at the Nexus, Between Worlds on top of the encounter deck. */
  function withBetweenWorldsOnTop(): PlayTable {
    const setup = scenario.compileSetup(ctx, { seed: 1, investigators, campaign: log });
    const table = PlayTable.from(ctx, setup);
    for (const key of byHandLines(log)) table.play(answer(`setupByHand:${key}`, 'done'));
    table.play({ type: 'MoveCard', cardId: betweenWorlds, to: encounterDeck, index: 0 });
    return table;
  }

  /**
   * Roland draws Between Worlds and moves to it from the Nexus, which deals him 1 horror for the
   * 1 clue on it, an Otherworld location.
   */
  function rolandDraws(table: PlayTable): void {
    table.drawEncounterCard(roland);
    table.resolveRevelation(betweenWorlds);
    table.takeWounds(roland, { horror: 1 });
  }

  /** Plays round 1 from its investigation phase to the end of its upkeep phase, nobody acting. */
  function endTheRound(table: PlayTable): void {
    table.nextPhase();
    for (const investigator of [roland, daisy]) {
      table.startTurn(investigator);
      table.endTurn(investigator);
    }
    table.nextPhase();
    table.nextPhase();
  }

  /**
   * Roland walks from Between Worlds back to the Nexus, which deals him 1 horror again for the 1
   * clue still on it.
   */
  function rolandWalksBackToTheNexus(table: PlayTable): void {
    table.moveTo(roland, nexus);
    table.takeWounds(roland, { horror: 1 });
  }

  it('enters play as a Hex and Otherworld location with 3 shroud and 1 clue, and Roland moves to it', () => {
    const table = withBetweenWorldsOnTop();

    rolandDraws(table);

    expect(table.state.cards[betweenWorlds]).toMatchObject({
      code: codes.betweenWorldsAsLocation,
      zone: { kind: 'location', mapId: NKAI },
      faceUp: true,
      tokens: { clue: 1 },
    });
    expect(cardStats(table.ctx.cards, codes.betweenWorldsAsLocation)).toMatchObject({
      typeCode: 'location',
      traits: ['Hex', 'Otherworld'],
      shroud: 3,
    });
    expect(table.board.locationOf(roland)).toBe(betweenWorlds);
    expect(table.board.locationOf(daisy)).toBe(nexus);
  });

  it('is connected to the Nexus of N’kai: Roland walks back from it', () => {
    const table = withBetweenWorldsOnTop();
    rolandDraws(table);

    rolandWalksBackToTheNexus(table);

    expect(table.board.locationOf(roland)).toBe(nexus);
  });

  it('deals Roland in it 1 damage and 1 horror at the end of the round, on top of the 1 horror of his move there, none to Daisy at the Nexus, and stays in play', () => {
    const table = withBetweenWorldsOnTop();
    rolandDraws(table);

    endTheRound(table);
    table.takeWounds(roland);

    expect(table.board.investigator(roland)).toMatchObject({ damage: 1, horror: 2 });
    expect(table.board.investigator(daisy)).toMatchObject({ damage: 0, horror: 0 });
    expect(table.state.cards[betweenWorlds]?.zone).toEqual({ kind: 'location', mapId: NKAI });
  });

  it('lets nobody walk in from the Nexus of N’kai: Daisy’s move there is refused', () => {
    const table = withBetweenWorldsOnTop();
    rolandDraws(table);

    const refused = rejectionFrom(table.ctx, table.state, {
      type: 'MoveInvestigator',
      investigatorId: daisy,
      to: betweenWorlds,
    });

    expect(refused).toMatchObject({ code: 'notConnected' });
  });

  it('is discarded as a treachery at the end of the round once Roland has left it, and the Temporal Devourer in it moves to the Nexus and engages him, alone there', () => {
    const table = withBetweenWorldsOnTop();
    rolandDraws(table);
    table.play({ type: 'PutLocationIntoPlay', locationId: atlantis, mapId: NKAI });
    table.play({
      type: 'MoveInvestigator',
      investigatorId: daisy,
      to: atlantis,
      ignoreConnections: true,
    });
    table.play({
      type: 'MoveCard',
      cardId: temporalDevourer,
      to: { kind: 'atLocation', locationId: betweenWorlds },
    });
    // A hunter: exhausted, it stays in Between Worlds through the enemy phase.
    table.play({ type: 'ExhaustCard', cardId: temporalDevourer });
    rolandWalksBackToTheNexus(table);

    endTheRound(table);

    expect(table.state.cards[betweenWorlds]).toMatchObject({
      code: codes.betweenWorlds,
      zone: encounterDiscard,
    });
    expect(table.state.cards[temporalDevourer]?.zone).toEqual({
      kind: 'engaged',
      investigatorId: roland,
    });
  });

  it('is discarded in the round its damage defeats Roland, at 8 of his 9 health and alone in it', () => {
    const table = withBetweenWorldsOnTop();
    rolandDraws(table);
    table.takeDamage(roland, 8);

    endTheRound(table);
    table.takeWounds(roland);
    table.play(answer(RELIC_LOST_DECISION, 'safe'));

    expect(table.board.investigator(roland).status).toBe('defeated');
    expect(table.state.cards[betweenWorlds]?.zone).toEqual(encounterDiscard);
  });

  it('enters play again, connected to the Nexus, when Roland draws it a second time after its discard', () => {
    const table = withBetweenWorldsOnTop();
    rolandDraws(table);
    rolandWalksBackToTheNexus(table);
    endTheRound(table);
    table.play({ type: 'MoveCard', cardId: betweenWorlds, to: encounterDeck, index: 0 });

    rolandDraws(table);
    rolandWalksBackToTheNexus(table);

    expect(table.state.cards[betweenWorlds]?.zone).toEqual({ kind: 'location', mapId: NKAI });
    expect(table.board.locationOf(roland)).toBe(nexus);
  });

  it('enters play when Roland’s exploration draws it, which finds him no location', () => {
    const table = withBetweenWorldsOnTop();
    table.play({ type: 'MoveCard', cardId: betweenWorlds, to: exploration, index: 0 });

    table.play({ type: 'Explore', investigatorId: roland, deck: explorationDeck });
    table.resolveRevelation(betweenWorlds);
    // The move is the treachery's own "move to it", not the exploration's, which found nothing:
    // the Nexus deals its horror.
    table.takeWounds(roland, { horror: 1 });

    expect(table.events.map(({ type }) => type)).not.toContain('LocationExplored');
    expect(table.board.locationOf(roland)).toBe(betweenWorlds);
  });
});

describe('Shattered Aeons Yuggoth, Roland on his turn there', () => {
  const yuggoth = instanceId(`${codes.yuggoth}#1`);
  const log = logWith({});

  /** Roland's turn in Yuggoth, put into play and revealed with its 3 clues, `cluesLeft` of them left. */
  function rolandInYuggoth({ cluesLeft }: { cluesLeft: number }): PlayTable {
    const setup = scenario.compileSetup(ctx, { seed: 1, investigators, campaign: log });
    const table = PlayTable.from(ctx, setup);
    for (const key of byHandLines(log)) table.play(answer(`setupByHand:${key}`, 'done'));
    table.play({ type: 'PutLocationIntoPlay', locationId: yuggoth, mapId: NKAI });
    table.play({
      type: 'MoveInvestigator',
      investigatorId: roland,
      to: yuggoth,
      ignoreConnections: true,
    });
    // The Nexus deals him 1 horror for each of Yuggoth's 3 clues as he moves there.
    table.takeWounds(roland, { horror: 3 });
    if (cluesLeft < 3)
      table.play({
        type: 'MoveTokens',
        token: 'clue',
        amount: 3 - cluesLeft,
        from: { card: yuggoth },
        to: 'pool',
      });
    table.nextPhase();
    table.startTurn(roland);
    return table;
  }

  type Flipped = { cluesLeft: number; clue: number; doom: number };
  it.each<Flipped>([
    { cluesLeft: 3, clue: 2, doom: 1 },
    { cluesLeft: 0, clue: 0, doom: 0 },
  ])(
    'leaves $clue clues and $doom doom on it and hands Roland the draw of 1 card for an action with $cluesLeft clues on it',
    ({ cluesLeft, clue, doom }) => {
      const table = rolandInYuggoth({ cluesLeft });
      const actionsBefore = table.board.investigator(roland).actions;

      table.useCardAction(roland, yuggoth);

      expect(cluesAndDoomOn(table.state, yuggoth)).toEqual({ clue, doom });
      expect(deferredCommands(table.events)).toMatchObject([
        { type: 'DrawCards', investigatorId: roland, amount: 1 },
      ]);
      expect(table.board.investigator(roland).actions).toBe(actionsBefore - 1);
    },
  );
});

describe('Shattered Aeons Temporal Devourer, moved by the game to a location beside the Nexus of N’kai', () => {
  const devourer = instanceId(`${codes.temporalDevourer}#1`);
  const log = logWith({});

  type Entered = { name: string; code: CardCode; traits: string; clues: number };
  it.each<Entered>([
    { name: 'Atlantis', code: codes.atlantis, traits: 'Shattered', clues: 1 },
    { name: 'A Pocket in Time', code: codes.aPocketInTime, traits: 'Extradimensional', clues: 1 },
    { name: 'Yuggoth', code: codes.yuggoth, traits: 'Otherworld', clues: 0 },
  ])(
    'places $clues clues on $name, a $traits location, as it enters it unrevealed and empty',
    ({ code, clues }) => {
      const location = instanceId(`${code}#1`);
      const setup = scenario.compileSetup(ctx, { seed: 1, investigators, campaign: log });
      const table = PlayTable.from(ctx, setup);
      for (const key of byHandLines(log)) table.play(answer(`setupByHand:${key}`, 'done'));
      table.play({ type: 'PutLocationIntoPlay', locationId: location, mapId: NKAI });
      table.play({
        type: 'MoveCard',
        cardId: devourer,
        to: { kind: 'atLocation', locationId: nexus },
      });

      table.moveEnemy(devourer, location);

      expect(table.state.cards[location]?.tokens.clue ?? 0).toBe(clues);
    },
  );
});

describe('Shattered Aeons Temporal Devourer, drawn by Roland at the Nexus of N’kai', () => {
  const devourer = instanceId(`${codes.temporalDevourer}#1`);
  const atlantis = instanceId(`${codes.atlantis}#1`);
  const log = logWith({});

  /** Roland's draw of the Devourer from the top of the encounter deck, `inPlay` beside the Nexus. */
  function rolandDrawsTheDevourer(inPlay: readonly InstanceId[]): PlayTable {
    const setup = scenario.compileSetup(ctx, { seed: 1, investigators, campaign: log });
    const table = PlayTable.from(ctx, setup);
    for (const key of byHandLines(log)) table.play(answer(`setupByHand:${key}`, 'done'));
    for (const locationId of inPlay)
      table.play({ type: 'PutLocationIntoPlay', locationId, mapId: NKAI });
    table.play({ type: 'MoveCard', cardId: devourer, to: encounterDeck, index: 0 });
    table.drawEncounterCard(roland);
    return table;
  }

  it('spawns at Atlantis, the only Shattered location, and leaves a clue there', () => {
    const table = rolandDrawsTheDevourer([atlantis]);

    expect(table.state.cards[devourer]?.zone).toEqual(atLocation(atlantis));
    expect(cluesAndDoomOn(table.state, atlantis).clue).toBe(1);
  });

  it('surges with only the Nexus, neither Shattered nor Extradimensional, in play: Roland draws a second card', () => {
    const table = rolandDrawsTheDevourer([]);

    expect(table.state.cards[devourer]?.zone).toEqual(encounterDiscard);
    expect(table.state.meta.encounterDraws).toHaveLength(2);
  });
});

describe('Shattered Aeons act 1, an Acolyte that spawns at any empty location drawn by Roland at the Nexus of N’kai', () => {
  const acolyte = instanceId(`${MIDNIGHT_MASKS_CODES.acolyte}#1`);
  const wrackedByTime = instanceId(`${codes.wrackedByTime}#1`);
  const cityOfTheUnseen = instanceId(`${codes.cityOfTheUnseen}#1`);
  const yuggoth = instanceId(`${codes.yuggoth}#1`);
  const shoresOfRlyeh = instanceId(`${codes.shoresOfRLyeh}#1`);
  const log = logWith({});

  /** Roland's draw of the Acolyte from the top of the encounter deck after `before`. */
  function rolandDrawsTheAcolyte(...before: Command[]): PlayTable {
    const setup = scenario.compileSetup(ctx, { seed: 1, investigators, campaign: log });
    const table = PlayTable.from(ctx, setup);
    for (const key of byHandLines(log)) table.play(answer(`setupByHand:${key}`, 'done'));
    for (const command of before) table.play(command);
    table.play({ type: 'MoveCard', cardId: acolyte, to: encounterDeck, index: 0 });
    table.drawEncounterCard(roland);
    return table;
  }
  /** Wracked by Time on top of the exploration deck, the City of the Unseen below it, then Yuggoth. */
  const wrackedThenCityThenYuggoth = [yuggoth, cityOfTheUnseen, wrackedByTime].map(
    (cardId): Command => ({ type: 'MoveCard', cardId, to: exploration, index: 0 }),
  );

  /** The exploration deck without its three locations. */
  const allLocationsOut = [cityOfTheUnseen, yuggoth, shoresOfRlyeh].map((cardId): Command => ({
    type: 'MoveCard',
    cardId,
    to: { kind: 'outOfGame' },
  }));

  it('puts the first location of the exploration deck, the City of the Unseen, into play revealed with its clue and spawns the Acolyte there', () => {
    const table = rolandDrawsTheAcolyte(...wrackedThenCityThenYuggoth);

    expect(namesIn(table.state, { kind: 'location', mapId: NKAI })).toEqual([
      'City of the Unseen',
      "Nexus of N'kai",
    ]);
    expect(table.state.cards[cityOfTheUnseen]?.faceUp).toBe(true);
    expect(cluesAndDoomOn(table.state, cityOfTheUnseen).clue).toBe(1);
    expect(table.state.cards[acolyte]?.zone).toEqual(atLocation(cityOfTheUnseen));
    expect(table.state.cards[wrackedByTime]?.zone).toEqual(exploration);
  });

  it.each<{ deck: string; before: Command[] }>([
    { deck: 'which held a location', before: [] },
    { deck: 'which held none', before: allLocationsOut },
  ])('shuffles the exploration deck afterwards, $deck', ({ before }) => {
    const { events } = execute(ctx, stateAfter(ctx, started(log), ...before), {
      type: 'SpawnEnemy',
      enemyId: acolyte,
      investigatorId: roland,
    });

    expect(events).toContainEqual(
      expect.objectContaining({ type: 'DeckShuffled', zone: exploration }),
    );
  });

  it('spawns the Acolyte at Yuggoth, already in play and empty, and leaves the exploration deck alone', () => {
    const table = rolandDrawsTheAcolyte({
      type: 'PutLocationIntoPlay',
      locationId: yuggoth,
      mapId: NKAI,
    });

    expect(table.state.cards[acolyte]?.zone).toEqual(atLocation(yuggoth));
    expect(namesIn(table.state, { kind: 'location', mapId: NKAI })).toEqual([
      "Nexus of N'kai",
      'Yuggoth',
    ]);
  });

  it('discards the Acolyte when no location is left in the exploration deck', () => {
    const table = rolandDrawsTheAcolyte(...allLocationsOut);

    expect(table.state.cards[acolyte]?.zone).toEqual(encounterDiscard);
    expect(namesIn(table.state, { kind: 'location', mapId: NKAI })).toEqual(["Nexus of N'kai"]);
  });

  it('discards the Acolyte with no empty location in play at act 2, which has no such rule', () => {
    const table = rolandDrawsTheAcolyte(advanceAct);

    expect(table.state.cards[acolyte]?.zone).toEqual(encounterDiscard);
  });
});

describe('Shattered Aeons tokens the app draws: the Plateau of Leng and Atlantis', () => {
  const plateau = instanceId(`${codes.plateauOfLeng}#1`);
  const atlantis = instanceId(`${codes.atlantis}#1`);
  const devourer = instanceId(`${codes.temporalDevourer}#1`);
  const log = logWith({});

  /**
   * Roland's turn at `rolandAt`, the Plateau of Leng and Atlantis in play beside the Nexus, Daisy
   * in Atlantis with an exhausted Temporal Devourer, and `doomOnAtlantis` doom on Atlantis.
   */
  function rolandsTurnAt(rolandAt: InstanceId, doomOnAtlantis: number): PlayTable {
    const setup = scenario.compileSetup(ctx, { seed: 1, investigators, campaign: log });
    const table = PlayTable.from(ctx, setup);
    for (const key of byHandLines(log)) table.play(answer(`setupByHand:${key}`, 'done'));
    for (const locationId of [plateau, atlantis])
      table.play({ type: 'PutLocationIntoPlay', locationId, mapId: NKAI });
    table.play({
      type: 'MoveInvestigator',
      investigatorId: daisy,
      to: atlantis,
      ignoreConnections: true,
    });
    if (rolandAt !== nexus)
      table.play({
        type: 'MoveInvestigator',
        investigatorId: roland,
        to: rolandAt,
        ignoreConnections: true,
      });
    table.play({
      type: 'MoveCard',
      cardId: devourer,
      to: { kind: 'atLocation', locationId: atlantis },
    });
    table.play({ type: 'ExhaustCard', cardId: devourer });
    if (doomOnAtlantis > 0) table.play(placeDoomOn(atlantis, doomOnAtlantis));
    table.nextPhase();
    table.startTurn(roland);
    return table;
  }

  it('deals Roland 1 horror for the elder thing he reveals investigating the Plateau of Leng', () => {
    const table = rolandsTurnAt(plateau, 0);

    table.investigate(roland, { result: 'open' });
    table.resolveTest('fail', { revealed: ['elderThing'] });
    table.takeWounds(roland, { horror: 1 });

    expect(table.board.perInvestigator('horror')).toMatchObject({ roland: 1, daisy: 0 });
  });

  it('places 1 doom on Atlantis, which stays in play with 1 doom, for the auto-fail Roland reveals at the Nexus', () => {
    const table = rolandsTurnAt(nexus, 0);

    table.investigate(roland, { result: 'open' });
    table.resolveTest('fail', { revealed: ['autoFail'] });

    expect(table.state.cards[atlantis]).toMatchObject({
      zone: { kind: 'location' },
      tokens: { doom: 1 },
    });
    expect(table.board.investigator(daisy).status).toBe('active');
  });

  it('leaves Atlantis in play with 2 doom for the auto-fail Roland reveals at the Nexus with 1 doom on it', () => {
    const table = rolandsTurnAt(nexus, 1);

    table.investigate(roland, { result: 'open' });
    table.resolveTest('fail', { revealed: ['autoFail'] });

    expect(table.state.cards[atlantis]).toMatchObject({
      zone: { kind: 'location' },
      tokens: { doom: 2 },
    });
  });

  it('removes Atlantis from the game with its third doom and defeats Daisy and the Temporal Devourer there, not Roland at the Nexus', () => {
    const table = rolandsTurnAt(nexus, 2);

    table.investigate(roland, { result: 'open' });
    table.resolveTest('fail', { revealed: ['autoFail'] });

    expect(table.state.cards[atlantis]?.zone).toEqual({ kind: 'outOfGame' });
    expect(table.state.cards[devourer]?.zone).toEqual({ kind: 'encounterDiscard' });
    expect({
      roland: table.board.investigator(roland).status,
      daisy: table.board.investigator(daisy).status,
    }).toEqual({ roland: 'active', daisy: 'defeated' });
  });

  it('defeats Roland, who revealed the auto-fail investigating Atlantis itself, and puts Ichtaca engaged with him into the victory display', () => {
    const ichtaca = instanceId(`${codes.ichtaca}#1`);
    const table = rolandsTurnAt(atlantis, 2);
    // Ichtaca is set aside in this scenario's setup, so the test puts her in Roland's threat area,
    // exhausted so that his investigation provokes no attack.
    table.play({
      type: 'MoveCard',
      cardId: ichtaca,
      to: { kind: 'engaged', investigatorId: roland },
    });
    table.play({ type: 'ExhaustCard', cardId: ichtaca });

    table.investigate(roland, { result: 'open' });
    table.resolveTest('fail', { revealed: ['autoFail'] });

    expect(table.state.cards[atlantis]?.zone).toEqual({ kind: 'outOfGame' });
    expect(table.state.cards[ichtaca]?.zone).toEqual({ kind: 'victoryDisplay' });
    expect(table.board.investigator(roland).status).toBe('defeated');
  });
});

describe('Shattered Aeons parleys at act 4 with Ichtaca and Alejandro Vela, both ready and engaged with Roland at the Nexus of N’kai on his turn', () => {
  const ichtaca = instanceId(`${codes.ichtaca}#1`);
  const alejandro = instanceId(`${codes.alejandroVela}#1`);
  const mendTheShatter = instanceId(`${codes.mendTheShatter}#1`);
  const valusia = instanceId(`${codes.valusia}#1`);
  const pnakotus = instanceId(`${codes.pnakotus}#1`);
  const serpentFromYoth = instanceId(`${FORGOTTEN_AGE_CODES.serpentFromYoth}#1`);
  const acolyte = instanceId(`${MIDNIGHT_MASKS_CODES.acolyte}#1`);
  const engagedWithRoland = { kind: 'engaged', investigatorId: roland } as const;

  /** Roland's turn, with `yigsFury` tally marks under Yig's Fury. */
  function rolandsTurn({ yigsFury }: { yigsFury: number }): PlayTable {
    const log = logWith({ [story.yigsFury]: { kind: 'count', value: yigsFury } });
    const table = PlayTable.from(
      ctx,
      scenario.compileSetup(ctx, { seed: 1, investigators, campaign: log }),
    );
    for (const key of byHandLines(log)) table.play(answer(`setupByHand:${key}`, 'done'));
    table.play(advanceAct);
    table.play(advanceAct);
    table.play(advanceAct);
    for (const enemy of [ichtaca, alejandro])
      table.play({ type: 'MoveCard', cardId: enemy, to: engagedWithRoland });
    table.nextPhase();
    table.startTurn(roland);
    return table;
  }

  /** Roland parleys with `enemy`, passes the test and the lead, Roland, picks `option`. */
  function rolandAnswers(table: PlayTable, enemy: InstanceId, option: 'refuse' | 'accept'): void {
    table.useCardAction(roland, enemy);
    table.resolveTest('pass');
    table.play(answer(OFFER_DECISION, option));
  }

  type Parley = {
    name: string;
    enemy: InstanceId;
    symbol: ChaosToken;
    other: InstanceId;
    act: string;
    attached: string;
    location: InstanceId;
    resolution: ResolutionId;
  };
  describe.each<Parley>([
    {
      name: 'Ichtaca',
      enemy: ichtaca,
      symbol: 'cultist',
      other: alejandro,
      act: 'Paradise Lost',
      attached: 'Valusia',
      location: valusia,
      resolution: SHATTERED_AEONS_RESOLUTIONS.savedTheSerpents,
    },
    {
      name: 'Alejandro Vela',
      enemy: alejandro,
      symbol: 'tablet',
      other: ichtaca,
      act: 'Timelock',
      attached: 'Pnakotus',
      location: pnakotus,
      resolution: SHATTERED_AEONS_RESOLUTIONS.savedTheYithians,
    },
  ])('with $name', ({ enemy, symbol, other, act, location, resolution }) => {
    it('has Roland test intellect (5) for an action, which a revealed $symbol passes', () => {
      const table = rolandsTurn({ yigsFury: 0 });

      table.useCardAction(roland, enemy);

      expect(table.state.pending[0]?.skillTest).toMatchObject({
        skill: 'intellect',
        difficulty: 5,
        succeedsOn: [symbol],
      });
      expect(table.board.investigator(roland).actions).toBe(2);
    });

    it('has $name attack Roland as he fails the test', () => {
      const table = rolandsTurn({ yigsFury: 0 });

      table.useCardAction(roland, enemy);
      table.resolveTest('fail');

      expect(table.state.pending.map(({ id }) => id)).toEqual([`cardAttack:${enemy}:${roland}`]);
    });

    it('leaves $name exhausted at the Nexus, engaged with nobody, as the offer is refused', () => {
      const table = rolandsTurn({ yigsFury: 0 });

      rolandAnswers(table, enemy, 'refuse');

      expect(table.state.cards[enemy]).toMatchObject({ zone: atLocation(nexus), exhausted: true });
      expect(currentName(table.state, 'act')).toBe('Mend the Shatter');
    });

    it('refuses Roland another parley with $name after a refusal, but not one with the other', () => {
      const table = rolandsTurn({ yigsFury: 0 });

      rolandAnswers(table, enemy, 'refuse');

      expect(rejectionOf(() => table.useCardAction(roland, enemy))).toMatchObject({
        code: 'cardActionConditionUnmet',
      });
      table.useCardAction(roland, other);
      expect(table.state.pending[0]?.skillTest).toMatchObject({ skill: 'intellect' });
    });

    it('goes on with $act as the offer is accepted, $name and Mend the Shatter out of the game and act 4b not asked', () => {
      const table = rolandsTurn({ yigsFury: 0 });

      rolandAnswers(table, enemy, 'accept');

      expect(currentName(table.state, 'act')).toBe(act);
      expect(table.state.cards[enemy]?.zone).toEqual({ kind: 'outOfGame' });
      expect(table.state.cards[mendTheShatter]?.zone).toEqual({ kind: 'outOfGame' });
      expect(table.state.pending).toEqual([]);
    });

    it('refuses Roland a parley with the other after he accepted the offer of $name', () => {
      const table = rolandsTurn({ yigsFury: 0 });

      rolandAnswers(table, enemy, 'accept');

      expect(rejectionOf(() => table.useCardAction(roland, other))).toMatchObject({
        code: 'cardActionConditionUnmet',
      });
    });

    it('ends the game with $resolution as the offer is accepted with $attached attached to the relic before', () => {
      const table = rolandsTurn({ yigsFury: 0 });
      table.play({ type: 'PutLocationIntoPlay', locationId: location, mapId: NKAI });
      table.play({ type: 'RevealLocation', locationId: location });
      table.play({
        type: 'RemoveLocation',
        locationId: location,
        moveTo: nexus,
        to: { kind: 'beneath', hostId: mendTheShatter },
      });

      rolandAnswers(table, enemy, 'accept');

      expect(table.state.meta).toMatchObject({ ended: true, resolution });
    });
  });

  type Peace = {
    name: string;
    enemy: InstanceId;
    peaceful: string;
    attacker: string;
    attackerId: InstanceId;
  };
  it.each<Peace>([
    {
      name: 'Ichtaca',
      enemy: ichtaca,
      peaceful: 'the Serpent from Yoth',
      attacker: 'the Acolyte, a Cultist',
      attackerId: acolyte,
    },
    {
      name: 'Alejandro Vela',
      enemy: alejandro,
      peaceful: 'the Acolyte, a Cultist',
      attacker: 'the Serpent from Yoth',
      attackerId: serpentFromYoth,
    },
  ])(
    'has only $attacker and not $peaceful engage and attack Roland once he accepted the offer of $name',
    ({ enemy, attackerId }) => {
      const table = rolandsTurn({ yigsFury: 0 });
      // Exhausted, so that neither Ichtaca nor Alejandro attacks for the resource action.
      table.play({ type: 'ExhaustCard', cardId: ichtaca });
      table.play({ type: 'ExhaustCard', cardId: alejandro });

      rolandAnswers(table, enemy, 'accept');
      for (const arriving of [serpentFromYoth, acolyte]) {
        table.play({ type: 'SpawnEnemy', enemyId: arriving, engagedWith: roland });
      }
      table.takeResource(roland);

      expect(
        [serpentFromYoth, acolyte].filter((id) => table.state.cards[id]?.zone.kind === 'engaged'),
      ).toEqual([attackerId]);
      expect(table.state.pending.map(({ id }) => id)).toEqual([
        `attackOfOpportunity:${attackerId}`,
      ]);
    },
  );

  it('has the Serpent from Yoth that was engaged with Roland before he accepted Ichtaca’s offer stay engaged with him and not attack, also after act 3 is current again', () => {
    const table = rolandsTurn({ yigsFury: 0 });
    // Exhausted, so that Alejandro doesn't attack for the resource action.
    table.play({ type: 'ExhaustCard', cardId: alejandro });
    table.play({ type: 'MoveCard', cardId: serpentFromYoth, to: engagedWithRoland });

    rolandAnswers(table, ichtaca, 'accept');
    table.play({ type: 'ResetDeck', deck: 'act', to: theYithianRelic });
    table.takeResource(roland);

    expect(currentName(table.state, 'act')).toBe('The Yithian Relic');
    expect(table.state.cards[serpentFromYoth]?.zone).toEqual(engagedWithRoland);
    expect(table.state.pending).toEqual([]);
  });

  it.each<{ enemy: string; id: InstanceId; tallyMarks: number; asked: string[] }>([
    { enemy: 'Ichtaca', id: ichtaca, tallyMarks: 15, asked: [OFFER_DECISION] },
    { enemy: 'Ichtaca', id: ichtaca, tallyMarks: 16, asked: [] },
    { enemy: 'Alejandro Vela', id: alejandro, tallyMarks: 16, asked: [OFFER_DECISION] },
  ])(
    'asks $asked after Roland passes the test with $enemy at $tallyMarks tally marks under Yig’s Fury',
    ({ id, tallyMarks, asked }) => {
      const table = rolandsTurn({ yigsFury: tallyMarks });

      table.useCardAction(roland, id);
      table.resolveTest('pass');

      expect(table.state.pending.map((decision) => decision.id)).toEqual(asked);
    },
  );

  it('leaves Ichtaca engaged with Roland as she refuses at 16 tally marks, and he may parley with her again', () => {
    const table = rolandsTurn({ yigsFury: 16 });

    table.useCardAction(roland, ichtaca);
    table.resolveTest('pass');

    expect(table.state.cards[ichtaca]?.zone).toEqual(engagedWithRoland);
    table.useCardAction(roland, ichtaca);
    expect(table.state.pending[0]?.skillTest).toMatchObject({ skill: 'intellect' });
  });

  it('keeps Ichtaca at the Nexus as the offer is refused with her exhausted and engaged with nobody', () => {
    const table = rolandsTurn({ yigsFury: 0 });
    // Exhausted, so that she doesn't engage Roland again at once.
    table.play({ type: 'ExhaustCard', cardId: ichtaca });
    table.play({ type: 'DisengageEnemy', enemyId: ichtaca });

    rolandAnswers(table, ichtaca, 'refuse');

    expect(table.state.cards[ichtaca]).toMatchObject({ zone: atLocation(nexus), exhausted: true });
    expect(rejectionOf(() => table.useCardAction(roland, ichtaca))).toMatchObject({
      code: 'cardActionConditionUnmet',
    });
  });
});

describe('Shattered Aeons City of the Unseen, in play beside the Nexus of N’kai', () => {
  const city = instanceId(`${codes.cityOfTheUnseen}#1`);
  const alejandro = instanceId(`${codes.alejandroVela}#1`);
  const devourer = instanceId(`${codes.temporalDevourer}#1`);
  const log = logWith({});

  type Placed = { name: string; enemy: InstanceId; traits: string; doom: number };
  it.each<Placed>([
    { name: 'Alejandro Vela', enemy: alejandro, traits: 'Cultist', doom: 2 },
    { name: 'a Temporal Devourer', enemy: devourer, traits: 'Monster', doom: 1 },
  ])(
    'leaves $doom doom on $name, a $traits enemy there, after 1 doom is placed on it',
    ({ enemy, doom }) => {
      const setup = scenario.compileSetup(ctx, { seed: 1, investigators, campaign: log });
      const table = PlayTable.from(ctx, setup);
      for (const key of byHandLines(log)) table.play(answer(`setupByHand:${key}`, 'done'));
      table.play({ type: 'PutLocationIntoPlay', locationId: city, mapId: NKAI });
      // Both enemies start out of play (set aside, in the encounter deck), so the test puts the
      // enemy at the city itself; `moveEnemy` only moves one in play.
      table.play({
        type: 'MoveCard',
        cardId: enemy,
        to: { kind: 'atLocation', locationId: city },
      });

      table.play(placeDoomOn(enemy, 1));

      expect(cluesAndDoomOn(table.state, enemy).doom).toBe(doom);
    },
  );
});

describe('Shattered Aeons moves between the Nexus of N’kai and Yuggoth, an Otherworld location with 3 clues', () => {
  const yuggoth = instanceId(`${codes.yuggoth}#1`);
  const log = logWith({});

  /** Roland's turn at the Nexus, Daisy beside him, Yuggoth still in the exploration deck. */
  function rolandsTurn(): PlayTable {
    const setup = scenario.compileSetup(ctx, { seed: 1, investigators, campaign: log });
    const table = PlayTable.from(ctx, setup);
    for (const key of byHandLines(log)) table.play(answer(`setupByHand:${key}`, 'done'));
    table.nextPhase();
    table.startTurn(roland);
    return table;
  }

  it('deals Roland 3 horror for moving from the Nexus to Yuggoth, and 3 more for moving back', () => {
    const table = rolandsTurn();
    table.play({ type: 'PutLocationIntoPlay', locationId: yuggoth, mapId: NKAI });

    table.moveTo(roland, yuggoth);
    table.takeWounds(roland, { horror: 3 });
    const afterTheWayThere = table.board.perInvestigator('horror');
    table.moveTo(roland, nexus);
    table.takeWounds(roland, { horror: 3 });

    expect(afterTheWayThere).toMatchObject({ roland: 3, daisy: 0 });
    expect(table.board.perInvestigator('horror')).toMatchObject({ roland: 6, daisy: 0 });
  });

  it('deals Roland no horror for the move of his exploration from the Nexus that finds Yuggoth', () => {
    const table = rolandsTurn();
    table.play({ type: 'MoveCard', cardId: yuggoth, to: exploration, index: 0 });

    table.play({ type: 'Explore', investigatorId: roland, deck: explorationDeck });
    table.play({ type: 'PutLocationIntoPlay', locationId: yuggoth, mapId: NKAI });

    expect(table.board.locationOf(roland)).toBe(yuggoth);
    expect(table.board.perInvestigator('horror')).toMatchObject({ roland: 0, daisy: 0 });
    expect(table.state.pending).toEqual([]);
  });
});

describe('Shattered Aeons moves between A Pocket in Time and Atlantis, a Shattered location with 2 clues', () => {
  const pocket = instanceId(`${codes.aPocketInTime}#1`);
  const atlantis = instanceId(`${codes.atlantis}#1`);
  const devourer = instanceId(`${codes.temporalDevourer}#1`);
  const log = logWith({});

  /** Roland's turn in A Pocket in Time, Atlantis in play beside it with its 2 clues. */
  function rolandInThePocket(): PlayTable {
    const setup = scenario.compileSetup(ctx, { seed: 1, investigators, campaign: log });
    const table = PlayTable.from(ctx, setup);
    for (const key of byHandLines(log)) table.play(answer(`setupByHand:${key}`, 'done'));
    for (const locationId of [pocket, atlantis])
      table.play({ type: 'PutLocationIntoPlay', locationId, mapId: NKAI });
    // Set there from the Nexus, which deals nothing: the Nexus is not Shattered and the Pocket is
    // not an Otherworld location.
    table.play({
      type: 'MoveInvestigator',
      investigatorId: roland,
      to: pocket,
      ignoreConnections: true,
    });
    table.nextPhase();
    table.startTurn(roland);
    return table;
  }

  it('deals Roland 2 damage for moving from A Pocket in Time to Atlantis', () => {
    const table = rolandInThePocket();

    table.moveTo(roland, atlantis);
    table.takeWounds(roland, { damage: 2 });

    expect(table.board.perInvestigator('damage')).toMatchObject({ roland: 2, daisy: 0 });
  });

  it('deals Roland 2 damage, not 3, when a Temporal Devourer engaged with him enters Atlantis with him and leaves a third clue', () => {
    const table = rolandInThePocket();
    // The Devourer is in the encounter deck at setup; exhausted, it makes no attack of
    // opportunity as Roland moves.
    table.play({
      type: 'MoveCard',
      cardId: devourer,
      to: { kind: 'engaged', investigatorId: roland },
    });
    table.play({ type: 'ExhaustCard', cardId: devourer });

    table.moveTo(roland, atlantis);
    table.takeWounds(roland, { damage: 2 });

    expect(table.board.perInvestigator('damage')).toMatchObject({ roland: 2, daisy: 0 });
    expect(cluesAndDoomOn(table.state, atlantis).clue).toBe(3);
  });
});

describe('Shattered Aeons actions of Pnakotus and Valusia', () => {
  const pnakotus = instanceId(`${codes.pnakotus}#1`);
  const valusia = instanceId(`${codes.valusia}#1`);
  const threeOfEach: readonly ChaosToken[] = [
    'tablet',
    'tablet',
    'tablet',
    'cultist',
    'cultist',
    'cultist',
  ];

  /** Roland's turn at `location`, put into play for him and Daisy, with `chaosBag` in the bag. */
  function rolandsTurnAt(location: InstanceId, chaosBag: readonly ChaosToken[]): PlayTable {
    const log = logWith({}, chaosBag);
    const setup = scenario.compileSetup(ctx, { seed: 1, investigators, campaign: log });
    const table = PlayTable.from(ctx, setup);
    for (const key of byHandLines(log)) table.play(answer(`setupByHand:${key}`, 'done'));
    table.play({ type: 'PutLocationIntoPlay', locationId: location, mapId: NKAI });
    for (const investigatorId of [roland, daisy])
      table.play({
        type: 'MoveInvestigator',
        investigatorId,
        to: location,
        ignoreConnections: true,
      });
    table.nextPhase();
    table.startTurn(roland);
    return table;
  }

  it('gives Roland the 3 clues on Pnakotus and tells him to draw 3 cards', () => {
    const table = rolandsTurnAt(pnakotus, threeOfEach);

    const { state, events } = execute(ctx, table.state, {
      type: 'UseCardAction',
      investigatorId: roland,
      cardId: pnakotus,
      action: 0,
    });

    expect(cluesAndDoomOn(state, pnakotus).clue).toBe(0);
    expect(state.investigators.find(({ id }) => id === roland)?.tokens.clue).toBe(3);
    expect(deferredCommands(events)).toEqual([
      expect.objectContaining({ type: 'DrawCards', investigatorId: roland, amount: 3 }),
    ]);
  });

  it('heals 2 of Roland’s 3 damage and 2 of his 3 horror at Valusia, whose shroud goes from 4 to 0', () => {
    const table = rolandsTurnAt(valusia, threeOfEach);
    table.play({ type: 'AdjustInvestigator', investigatorId: roland, token: 'damage', delta: 3 });
    table.play({ type: 'AdjustInvestigator', investigatorId: roland, token: 'horror', delta: 3 });

    table.useCardAction(roland, valusia);

    expect(table.board.perInvestigator('damage')).toMatchObject({ roland: 1, daisy: 0 });
    expect(table.board.perInvestigator('horror')).toMatchObject({ roland: 1, daisy: 0 });
    expect(table.board.location(valusia)).toMatchObject({ printedShroud: 4, shroud: 0 });
  });

  type TooFew = { name: string; location: InstanceId; token: string; chaosBag: ChaosToken[] };
  it.each<TooFew>([
    {
      name: 'Pnakotus',
      location: pnakotus,
      token: 'tablet',
      chaosBag: ['tablet', 'tablet', 'cultist', 'cultist', 'cultist'],
    },
    {
      name: 'Valusia',
      location: valusia,
      token: 'cultist',
      chaosBag: ['cultist', 'cultist', 'tablet', 'tablet', 'tablet'],
    },
  ])(
    'refuses the action of $name with only 2 $token tokens in the bag',
    ({ location, chaosBag }) => {
      const table = rolandsTurnAt(location, chaosBag);

      expect(rejectionOf(() => table.useCardAction(roland, location))).toMatchObject({
        code: 'cardActionConditionUnmet',
      });
    },
  );

  it('refuses Daisy the action of Valusia once Roland used it', () => {
    const table = rolandsTurnAt(valusia, threeOfEach);
    table.useCardAction(roland, valusia);
    table.endTurn(roland);
    table.startTurn(daisy);

    expect(rejectionOf(() => table.useCardAction(daisy, valusia))).toMatchObject({
      code: 'cardActionLimitReached',
    });
  });
});

describe('Shattered Aeons tests at Mu, Roland there and Daisy at the Nexus of N’kai', () => {
  const mu = instanceId(`${codes.mu}#1`);

  /** The table with Roland moved to Mu. */
  function rolandAtMu(): PlayTable {
    const log = logWith({});
    const setup = scenario.compileSetup(ctx, { seed: 1, investigators, campaign: log });
    const table = PlayTable.from(ctx, setup);
    for (const key of byHandLines(log)) table.play(answer(`setupByHand:${key}`, 'done'));
    table.play({ type: 'PutLocationIntoPlay', locationId: mu, mapId: NKAI });
    table.play({
      type: 'MoveInvestigator',
      investigatorId: roland,
      to: mu,
      ignoreConnections: true,
    });
    return table;
  }
  const willpowerTest = { skill: 'willpower', difficulty: 3 } as const;
  const investigation = { skill: 'intellect', difficulty: 1, action: 'investigate' } as const;

  it('has Roland reveal another token after the first skull, cultist, tablet or elder thing', () => {
    const { board } = rolandAtMu();

    expect(board.revealRules(roland, willpowerTest).firstRevealing).toEqual([
      'skull',
      'cultist',
      'tablet',
      'elderThing',
    ]);
  });

  it('leaves Daisy’s tests at the Nexus alone', () => {
    const { board } = rolandAtMu();

    expect(board.revealRules(daisy, willpowerTest).firstRevealing).toBeUndefined();
  });

  it('counts for the investigator at Mu, not for one investigating Mu from the Nexus', () => {
    const { board } = rolandAtMu();

    expect(board.revealRules(roland, investigation, nexus).firstRevealing).toContain('skull');
    expect(board.revealRules(daisy, investigation, mu).firstRevealing).toBeUndefined();
  });
});
