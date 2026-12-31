import { describe, expect, it } from 'vitest';
import { RETURN_TO_THE_FORGOTTEN_AGE_SUPPLIES } from '../the_forgotten_age/supplies';
import {
  campaign,
  cardDbWith,
  emptyState,
  encounterDeck,
  encounterDiscard,
  instanceId,
  setAside,
  execute,
  explorationDeck,
  explore,
  PlayTable,
  investigatorId,
  nextToDeck,
  scenario,
  scenarioDeck,
  type CampaignInvestigator,
  type Command,
  type GameState,
  type Zone,
  type ProposedChange,
  type ScenarioContext,
  type ScenarioOutcome,
} from '@arkham/engine';
import {
  answer,
  daisyMember,
  makeCampaignLog,
  namesIn,
  resolutionSummary,
  runFrom,
  rolandMember,
  stateAfter,
} from '@arkham/engine/test/utils';
import {
  CURRENT_DEPTH,
  DEPTHS_OF_YOTH_CODES,
  DEPTHS_OF_YOTH_RESOLUTIONS,
  DOOM_OF_EZTLI_CODES,
  FORGOTTEN_AGE_STORY,
  RETURN_TO_THE_DEPTHS_OF_YOTH_CODES,
  RETURN_TO_THE_DOOM_OF_EZTLI_CODES,
  YOTH,
  returnToTheDepthsOfYoth,
  returnToTheDepthsOfYothCards,
  returnToTheDepthsOfYothResolutions,
} from '../index';
import { PERILS_OF_YOTH_DECISION } from './cards';
import { daisyWalker, rolandBanks, zealotInvestigatorCards } from '../investigators';

const ctx: ScenarioContext = {
  cards: cardDbWith(returnToTheDepthsOfYothCards, zealotInvestigatorCards),
  scenario: returnToTheDepthsOfYoth,
};
const story = FORGOTTEN_AGE_STORY;
const roland = investigatorId('roland');
const daisy = investigatorId('daisy');
const codes = RETURN_TO_THE_DEPTHS_OF_YOTH_CODES;
const investigators = [
  { id: roland, code: rolandBanks.code },
  { id: daisy, code: daisyWalker.code },
];
const exploration = scenarioDeck(explorationDeck);

/** The setup of Roland's and Daisy's campaign game with seed 1, Yig's Fury at 3. */
function campaignSetup() {
  return scenario.compileSetup(ctx, {
    seed: 1,
    investigators,
    campaign: makeCampaignLog({
      investigators: [rolandMember, daisyMember],
      story: { [story.yigsFury]: { kind: 'count', value: 3 } },
      scenarioIds: [returnToTheDepthsOfYoth.id],
    }),
  });
}

/** Roland's and Daisy's campaign game once `setup` has run, each by-hand line marked done. */
function started(setup = campaignSetup()): GameState {
  return stateAfter(
    ctx,
    execute(ctx, emptyState(), setup).state,
    ...(setup.byHand ?? []).map((key) => answer(`setupByHand:${key}`, 'done')),
  );
}

describe('Return to The Depths of Yoth setup', () => {
  it('shuffles Perils of Yoth into the exploration deck with Steps of Yoth and 4 other locations', () => {
    const deck = namesIn(ctx.cards, started(), exploration);

    expect(deck).toHaveLength(6);
    expect(deck).toContain('Perils of Yoth');
    expect(deck).toContain('Steps of Yoth');
  });

  it('builds the encounter deck with Venomous Hate and the Doomed Expedition, without Perils of Yoth', () => {
    const deck = namesIn(ctx.cards, started(), { kind: 'encounterDeck' });

    // Vengeful Serpent is Venomous Hate's, Fang of Yig Yig's Venom's; Resentful Wilds is the
    // Doomed Expedition's, Lost in the Wilds the Expedition's.
    expect(deck).toContain('Vengeful Serpent');
    expect(deck).not.toContain('Fang of Yig');
    expect(deck).toContain('Resentful Wilds');
    expect(deck).not.toContain('Lost in the Wilds');
    expect(deck).not.toContain('Perils of Yoth');
  });

  it('sets aside the new Harbinger of Valusia, still alive with 4 damage, instead of the original', () => {
    const setup = scenario.compileSetup(ctx, {
      seed: 1,
      investigators,
      campaign: makeCampaignLog({
        investigators: [rolandMember, daisyMember],
        story: {
          [story.yigsFury]: { kind: 'count', value: 3 },
          [story.harbingerIsStillAlive]: { kind: 'flag', value: true },
          [story.harbingerDamage]: { kind: 'count', value: 4 },
        },
        scenarioIds: [returnToTheDepthsOfYoth.id],
      }),
    });
    const harbingers = setup.cards.filter(
      ({ code }) =>
        code === RETURN_TO_THE_DOOM_OF_EZTLI_CODES.harbingerOfValusia ||
        code === DOOM_OF_EZTLI_CODES.harbingerOfValusia,
    );

    expect(harbingers).toMatchObject([
      {
        code: RETURN_TO_THE_DOOM_OF_EZTLI_CODES.harbingerOfValusia,
        zone: { kind: 'setAside' },
        tokens: { damage: 4 },
      },
    ]);
  });

  it('keeps the Return to scenario card next to the agenda deck as the reminder of its rule', () => {
    expect(namesIn(ctx.cards, started(), nextToDeck('agenda'))).toEqual([
      'Return to The Depths of Yoth',
    ]);
  });
});

describe('Return to The Depths of Yoth act 1b building a new exploration deck, Roland and Daisy at Steps of Yoth', () => {
  const perilsOfYoth = instanceId(`${codes.perilsOfYoth}#1`);
  const stepsOfYoth = instanceId(`${DEPTHS_OF_YOTH_CODES.stepsOfYoth}#1`);
  const toTheSteps: Command[] = [
    { type: 'PutLocationIntoPlay', locationId: stepsOfYoth, mapId: YOTH },
    { type: 'MoveInvestigator', investigatorId: roland, to: stepsOfYoth, ignoreConnections: true },
    { type: 'MoveInvestigator', investigatorId: daisy, to: stepsOfYoth, ignoreConnections: true },
  ];
  const advanceAct: Command = { type: 'Advance', deck: 'act' };

  type Case = { from: Zone; where: string };
  it.each<Case>([
    { from: exploration, where: 'still in the old exploration deck' },
    { from: encounterDeck, where: 'in the encounter deck' },
    { from: encounterDiscard, where: 'in the encounter discard pile' },
    { from: setAside, where: 'set aside' },
  ])(
    'shuffles Perils of Yoth, $where, into the new deck with Steps of Yoth and 4 other locations',
    ({ from }) => {
      const state = stateAfter(
        ctx,
        started(),
        { type: 'MoveCard', cardId: perilsOfYoth, to: from },
        ...toTheSteps,
        advanceAct,
      );

      const deck = namesIn(ctx.cards, state, exploration);
      expect(deck).toHaveLength(6);
      expect(deck).toContain('Perils of Yoth');
      expect(deck).toContain('Steps of Yoth');
    },
  );

  type Search = { from: Zone; where: string; shuffles: number };
  it.each<Search>([
    { from: encounterDeck, where: 'in the encounter deck', shuffles: 1 },
    { from: encounterDiscard, where: 'in the encounter discard pile', shuffles: 0 },
    { from: setAside, where: 'set aside', shuffles: 0 },
  ])(
    'shuffles the encounter deck $shuffles times finding Perils of Yoth $where',
    ({ from, shuffles }) => {
      const found = stateAfter(ctx, started(), {
        type: 'MoveCard',
        cardId: perilsOfYoth,
        to: from,
      });

      const { events } = runFrom(ctx, found, [...toTheSteps, advanceAct]);

      const shuffled = events.filter(
        (event) => event.type === 'DeckShuffled' && event.zone.kind === 'encounterDeck',
      );
      expect(shuffled).toHaveLength(shuffles);
    },
  );
});

describe('Return to The Depths of Yoth resolutions', () => {
  const { stickyGoop, keyOfEztli } = RETURN_TO_THE_FORGOTTEN_AGE_SUPPLIES;
  const { fellIntoTheDepths, theNexusIsNear } = DEPTHS_OF_YOTH_RESOLUTIONS;
  const fall: ScenarioOutcome = { kind: 'resolution', id: fellIntoTheDepths };
  const nexus: ScenarioOutcome = { kind: 'resolution', id: theNexusIsNear };
  const noResolution: ScenarioOutcome = { kind: 'noResolution' };
  const daisyWithGoop = { ...daisyMember, supplies: { [stickyGoop]: 1 } };
  const liquidKey = 'scenario.returnToTheDepthsOfYoth.resolution.strangeLiquid';
  /** What the players answer when asked about the strange liquid. */
  const collected = 0;
  const notCollected = 1;

  /**
   * The resolution of `outcome` at depth 4 for Roland and `daisyIs`, the Harbinger still alive
   * with 4 damage, after `answers`; `before` happened to them during the game.
   */
  function resolve(
    daisyIs: CampaignInvestigator,
    outcome: ScenarioOutcome,
    answers: number[],
    ...before: Command[]
  ) {
    const setup = scenario.compileSetup(ctx, {
      seed: 1,
      investigators,
      campaign: makeCampaignLog({
        investigators: [rolandMember, daisyIs],
        story: {
          [story.yigsFury]: { kind: 'count', value: 3 },
          [story.harbingerIsStillAlive]: { kind: 'flag', value: true },
          [story.harbingerDamage]: { kind: 'count', value: 4 },
        },
        scenarioIds: [returnToTheDepthsOfYoth.id],
      }),
    });
    const atDepth4 = { type: 'ChangeScenarioCounter', name: CURRENT_DEPTH, by: 3 } as const;
    const begun = stateAfter(ctx, started(setup), atDepth4, ...before);
    const ended: GameState = { ...begun, meta: { ...begun.meta, ended: true } };
    return campaign.askResolution(ctx, ended, returnToTheDepthsOfYothResolutions, outcome, answers);
  }

  /** The changes `resolve` proposes. */
  function changesOf(...resolved: Parameters<typeof resolve>): readonly ProposedChange[] {
    const proposal = resolve(...resolved);
    if (proposal?.kind !== 'changes') throw new Error('The resolution still asks a question');
    return proposal.changes;
  }

  it.each([
    { ending: 'no resolution', outcome: noResolution },
    { ending: 'Resolution 1', outcome: fall },
    { ending: 'Resolution 2', outcome: nexus },
  ])('asks about the strange liquid when Daisy has sticky goop, after $ending', ({ outcome }) => {
    expect(resolve(daisyWithGoop, outcome, [])).toEqual({
      kind: 'question',
      question: {
        questionKey: `${liquidKey}.question`,
        options: [`${liquidKey}.collected`, `${liquidKey}.notCollected`],
      },
    });
  });

  it('offers the Key of Eztli to any one investigator when they collected the liquid', () => {
    const changes = changesOf(daisyWithGoop, fall, [collected]);

    expect(changes).toContainEqual({
      kind: 'choice',
      options: [
        { type: 'GainSupplies', code: rolandMember.code, supply: keyOfEztli, count: 1 },
        { type: 'GainSupplies', code: daisyMember.code, supply: keyOfEztli, count: 1 },
      ],
    });
    expect(resolutionSummary(changes)).not.toContain('UseSupplies');
  });

  it('counts the sticky goop of Daisy, who was defeated, and offers the Key of Eztli to both with no resolution', () => {
    const changes = changesOf(daisyWithGoop, noResolution, [collected], {
      type: 'DefeatInvestigator',
      investigatorId: daisy,
    });

    expect(changes).toContainEqual({
      kind: 'choice',
      options: [
        { type: 'GainSupplies', code: rolandMember.code, supply: keyOfEztli, count: 1 },
        { type: 'GainSupplies', code: daisyMember.code, supply: keyOfEztli, count: 1 },
      ],
    });
  });

  it('counts the sticky goop of Daisy, whom Resolution 1’s trauma at depth 3 kills, and offers the Key of Eztli only to Roland', () => {
    const daisyNearDeath = { ...daisyWithGoop, physicalTrauma: daisyWalker.health - 1 };
    const upToDepth3 = { type: 'ChangeScenarioCounter', name: CURRENT_DEPTH, by: -1 } as const;

    const changes = changesOf(daisyNearDeath, fall, [collected], upToDepth3);

    expect(changes).toContainEqual({
      kind: 'choice',
      options: [{ type: 'GainSupplies', code: rolandMember.code, supply: keyOfEztli, count: 1 }],
    });
  });

  it.each([
    { why: 'they didn’t collect the liquid', daisyIs: daisyWithGoop, answers: [notCollected] },
    { why: 'nobody has sticky goop', daisyIs: daisyMember, answers: [] },
  ])('offers no Key of Eztli when $why', ({ daisyIs, answers }) => {
    expect(resolutionSummary(changesOf(daisyIs, fall, answers))).not.toContain(
      'choice of GainSupplies',
    );
  });

  it.each([
    { order: 'before', ending: 'no resolution', outcome: noResolution, keyFirst: true },
    { order: 'before', ending: 'Resolution 1', outcome: fall, keyFirst: true },
    { order: 'after', ending: 'Resolution 2', outcome: nexus, keyFirst: false },
  ])(
    'reads the strange liquid $order the Harbinger’s fate after $ending',
    ({ outcome, keyFirst }) => {
      const key = 'choice of GainSupplies';
      const harbinger = `${story.harbingerDamage}: 4`;

      const summary = resolutionSummary(changesOf(daisyWithGoop, outcome, [collected]));

      expect(summary.filter((line) => line === key || line === harbinger)).toEqual(
        keyFirst ? [key, harbinger] : [harbinger, key],
      );
    },
  );
});

describe('Return to The Depths of Yoth Perils of Yoth, found by Roland’s exploration at depth 3', () => {
  const perilsOfYoth = instanceId(`${codes.perilsOfYoth}#1`);
  const key = 'scenario.returnToTheDepthsOfYoth.perilsOfYoth';

  type Suffered = { token: 'damage' | 'horror'; delta: number };
  /** Roland has `suffered` damage or horror, Perils of Yoth is on top of the exploration deck; he explores and answers it. */
  const rolandAnswers = (option: string, suffered?: Suffered) => {
    const setup = campaignSetup();
    const table = PlayTable.from(ctx, setup);
    for (const line of setup.byHand ?? []) table.play(answer(`setupByHand:${line}`, 'done'));
    table.play({ type: 'ChangeScenarioCounter', name: CURRENT_DEPTH, by: 2 });
    table.play({ type: 'MoveCard', cardId: perilsOfYoth, to: exploration, index: 0 });
    if (suffered) table.play({ type: 'AdjustInvestigator', investigatorId: roland, ...suffered });
    table.play(explore(roland, explorationDeck));
    table.resolveRevelation(perilsOfYoth);
    table.answerDecision(PERILS_OF_YOTH_DECISION, `${key}.${option}`);
    return table;
  };
  const cardsDrawn = (table: PlayTable) =>
    table.events.filter(({ type }) => type === 'EncounterCardDrawn' || type === 'LocationExplored')
      .length;

  it('is set aside and ends the exploration when he lets it fail', () => {
    const table = rolandAnswers('fail');

    expect(table.state.cards[perilsOfYoth]?.zone).toEqual(setAside);
    expect(cardsDrawn(table)).toBe(1);
    expect(table.board.investigator(roland)).toMatchObject({ damage: 0, horror: 0 });
  });

  it.each([
    { option: 'horror', wounds: { damage: 0, horror: 3 } },
    { option: 'damage', wounds: { damage: 3, horror: 0 } },
  ])('is set aside, deals him 3 $option and draws his next card', ({ option, wounds }) => {
    const table = rolandAnswers(option);
    table.takeWounds(roland);

    expect(table.state.cards[perilsOfYoth]?.zone).toEqual(setAside);
    expect(table.board.investigator(roland)).toMatchObject(wounds);
    expect(cardsDrawn(table)).toBe(2);
  });

  it.each<Suffered>([
    { token: 'horror', delta: 2 },
    { token: 'damage', delta: 6 },
  ])('ends the exploration when its 3 $token defeats him', ({ token, delta }) => {
    const table = rolandAnswers(token, { token, delta });
    table.takeWounds(roland);

    expect(table.board.investigator(roland)).toMatchObject({ status: 'defeated' });
    expect(cardsDrawn(table)).toBe(1);
  });
});
