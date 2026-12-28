import { describe, expect, it } from 'vitest';
import { isHarbingersFate } from '../the_forgotten_age/harbinger';
import {
  cardDbWith,
  emptyState,
  encounterDeck,
  encounterDiscard,
  instanceId,
  setAside,
  execute,
  explorationDeck,
  investigatorId,
  nextToDeck,
  resolutionId,
  scenario,
  scenarioDeck,
  type Command,
  type GameState,
  type Zone,
  type ResolutionStep,
  type ScenarioContext,
} from '@arkham/engine';
import {
  answer,
  daisyMember,
  makeCampaignLog,
  namesIn,
  runFrom,
  rolandMember,
  stateAfter,
} from '@arkham/engine/test/utils';
import {
  DEPTHS_OF_YOTH_CODES,
  DOOM_OF_EZTLI_CODES,
  FORGOTTEN_AGE_STORY,
  RETURN_TO_THE_DEPTHS_OF_YOTH_CODES,
  RETURN_TO_THE_DOOM_OF_EZTLI_CODES,
  YOTH,
  returnToTheDepthsOfYoth,
  returnToTheDepthsOfYothCards,
  returnToTheDepthsOfYothResolutions,
} from '../index';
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

/** Roland's and Daisy's campaign game once its setup has run, each by-hand line marked done. */
function started(): GameState {
  const setup = campaignSetup();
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
  /** The translation keys of the by-hand lines among `steps`, and the Harbinger's fate, in order. */
  const byHandLines = (steps: readonly ResolutionStep[] = []) =>
    steps.flatMap((step) =>
      isHarbingersFate(step) ? ['harbingersFate'] : step.kind === 'byHand' ? [step.textKey] : [],
    );

  it.each([
    { ending: 'no resolution', steps: returnToTheDepthsOfYothResolutions.none },
    {
      ending: 'Resolution 1',
      steps: returnToTheDepthsOfYothResolutions.byId[resolutionId('R1')],
    },
  ])('asks about the strange liquid before the Harbinger’s fate after $ending', ({ steps }) => {
    expect(byHandLines(steps)).toEqual([
      'scenario.returnToTheDepthsOfYoth.resolution.strangeLiquid',
      'harbingersFate',
      'scenario.theDepthsOfYoth.resolution.poisoned',
    ]);
  });

  it('asks about the strange liquid after the Harbinger’s fate after Resolution 2', () => {
    expect(byHandLines(returnToTheDepthsOfYothResolutions.byId[resolutionId('R2')])).toEqual([
      'harbingersFate',
      'scenario.returnToTheDepthsOfYoth.resolution.strangeLiquid',
      'scenario.theDepthsOfYoth.resolution.poisoned',
    ]);
  });
});
