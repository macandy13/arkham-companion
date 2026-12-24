import { describe, expect, it } from 'vitest';
import {
  campaign,
  cardCode,
  cardDbWith,
  cardStats,
  counterOf,
  counterValue,
  currentCard,
  emptyState,
  execute,
  instanceId,
  investigatorId,
  scenarioDeck,
  explorationDeck,
  scenario,
  type CampaignInvestigator,
  type CampaignLog,
  type Command,
  type GameState,
  type ScenarioContext,
  type ScenarioOutcome,
  type Zone,
} from '@arkham/engine';
import {
  answer,
  codesIn,
  daisyMember,
  makeCampaignLog,
  resolutionSummary,
  rolandMember,
  stateAfter,
} from '@arkham/engine/test/utils';
import {
  CURRENT_DEPTH,
  DEPTHS_OF_YOTH_CODES,
  DEPTHS_OF_YOTH_RESOLUTIONS,
  FORGOTTEN_AGE_STORY,
  FORGOTTEN_AGE_SUPPLIES,
  THREADS_OF_FATE_CODES,
  YOTH,
  depthsOfYothCards,
  depthsOfYothResolutions,
  theDepthsOfYoth,
} from '../index';
import { daisyWalker, rolandBanks, zealotInvestigatorCards } from '../investigators';

const ctx: ScenarioContext = {
  cards: cardDbWith(depthsOfYothCards, zealotInvestigatorCards),
  scenario: theDepthsOfYoth,
};
const codes = DEPTHS_OF_YOTH_CODES;
const story = FORGOTTEN_AGE_STORY;
const roland = investigatorId('roland');
const daisy = investigatorId('daisy');
const investigators = [
  { id: roland, code: rolandBanks.code },
  { id: daisy, code: daisyWalker.code },
];
/** The location setup picks with seed 1. */
const brightCanyon = instanceId(`${codes.brightCanyon}#1`);
const yes = { kind: 'flag', value: true } as const;
const fury = (count: number) => ({ kind: 'count', value: count }) as const;
const exploration = scenarioDeck(explorationDeck);
const setupKey = 'scenario.theDepthsOfYoth.setup';
const advanceAct: Command = { type: 'Advance', deck: 'act' };
const advanceAgenda: Command = { type: 'Advance', deck: 'agenda' };

/** A campaign log before The Depths of Yoth with `records`, Roland and `daisy` in the team. */
function logWith(
  records: CampaignLog['story'],
  daisy: CampaignInvestigator = daisyMember,
): CampaignLog {
  return makeCampaignLog({
    investigators: [rolandMember, daisy],
    story: records,
    scenarioIds: [theDepthsOfYoth.id],
  });
}

/** Roland's and Daisy's game once setup has run with seed 1: in a campaign whose log is `log`. */
function started(log: CampaignLog): GameState {
  const setup = scenario.compileSetup(ctx, { seed: 1, investigators, campaign: log });
  return stateAfter(
    ctx,
    execute(ctx, emptyState(), setup).state,
    ...(setup.byHand ?? []).map((key) => answer(`setupByHand:${key}`, 'done')),
  );
}

/** Roland's and Daisy's standalone game on Standard once setup has run with seed 1. */
function startedStandalone(): GameState {
  const setup = scenario.compileSetup(ctx, { seed: 1, difficulty: 'standard', investigators });
  return stateAfter(
    ctx,
    execute(ctx, emptyState(), setup).state,
    ...(setup.byHand ?? []).map((key) => answer(`setupByHand:${key}`, 'done')),
  );
}

/** The by-hand lines setup leaves the players with a campaign log of `log`. */
function byHandLines(log: CampaignLog): readonly string[] {
  return scenario.compileSetup(ctx, { seed: 1, investigators, campaign: log }).byHand ?? [];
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

describe('The Depths of Yoth setup', () => {
  it('puts one of the nine locations other than Steps of Yoth into play at random, Roland and Daisy there', () => {
    const state = started(logWith({ [story.yigsFury]: fury(3) }));

    expect(namesIn(state, { kind: 'location', mapId: YOTH })).toEqual(['Bright Canyon']);
    expect(state.investigators.map(({ locationId }) => locationId)).toEqual([
      brightCanyon,
      brightCanyon,
    ]);
  });

  it('shuffles Steps of Yoth and 4 random others into the exploration deck and sets the other 4 aside with Yig, the relic and the Poisoned weaknesses', () => {
    const state = started(logWith({ [story.yigsFury]: fury(3) }));

    expect(namesIn(state, exploration)).toEqual([
      'Abandoned Site',
      "Bridge over N'kai",
      'Caverns of Yoth',
      'City of the Serpents',
      'Steps of Yoth',
    ]);
    expect(namesIn(state, { kind: 'setAside' })).toEqual([
      'Broken Passage',
      'Crumbling Precipice',
      'Forked Path',
      'Hall of Heresy',
      'Poisoned',
      'Poisoned',
      'Poisoned',
      'Poisoned',
      'Relic of Ages',
      'Yig',
    ]);
  });

  it('builds the encounter deck from the six gathered sets, every copy of Pit Warden in it and Yig left out', () => {
    const deck = namesIn(started(logWith({ [story.yigsFury]: fury(3) })), {
      kind: 'encounterDeck',
    });

    expect(deck).toHaveLength(40);
    expect(deck.filter((name) => name === 'Pit Warden')).toHaveLength(3);
    expect(deck).not.toContain('Yig');
  });

  it('starts the current depth level at 1', () => {
    const state = started(logWith({ [story.yigsFury]: fury(3) }));

    expect(counterValue(state, CURRENT_DEPTH)).toBe(1);
  });
});

describe('The Depths of Yoth setup by Yig’s Fury', () => {
  it('removes Yig and each Pit Warden from the game when Yig’s Fury is 0', () => {
    const state = started(logWith({}));

    expect(namesIn(state, { kind: 'outOfGame' })).toEqual([
      'Pit Warden',
      'Pit Warden',
      'Pit Warden',
      'Yig',
    ]);
    expect(currentName(state, 'agenda')).toBe('The Descent Begins');
  });

  it.each<{ tally: number; agenda: string }>([
    { tally: 1, agenda: 'The Descent Begins' },
    { tally: 5, agenda: 'The Descent Begins' },
    { tally: 6, agenda: 'Horrific Descent' },
    { tally: 10, agenda: 'Horrific Descent' },
    { tally: 11, agenda: 'Endless Caverns' },
    { tally: 15, agenda: 'City of Blood' },
    { tally: 18, agenda: 'Fury That Shakes the Earth' },
    { tally: 21, agenda: 'The Red Depths' },
  ])('begins the game at $agenda when Yig’s Fury is $tally', ({ tally, agenda }) => {
    const state = started(logWith({ [story.yigsFury]: fury(tally) }));

    expect(currentName(state, 'agenda')).toBe(agenda);
  });

  it('puts Yig in pursuit by hand when Yig’s Fury is 21', () => {
    expect(byHandLines(logWith({ [story.yigsFury]: fury(21) }))).toContain(
      `${setupKey}.yigInPursuit`,
    );
  });
});

describe('The Depths of Yoth reference card', () => {
  const minusDepth = { kind: 'minusX', x: { kind: 'sum', of: counterOf(CURRENT_DEPTH) } };
  const clueOnYourLocation = {
    type: 'MoveTokens',
    token: 'clue',
    amount: 1,
    from: 'pool',
    to: { card: { ref: 'windowLocation' } },
  };

  it('reads the skull as minus the depth, the tablet as another token placing a clue on your location if you fail, and the elder thing as -2 on Easy and Standard', () => {
    const tokens = theDepthsOfYoth.reference?.easyStandard;

    expect(tokens?.skull).toMatchObject({ counted: minusDepth });
    expect(tokens?.tablet).toMatchObject({
      revealsAnother: {},
      effects: [{ timing: 'failed', effects: [clueOnYourLocation] }],
    });
    expect(tokens?.cultist?.revealsAnother).toEqual({});
    expect(tokens?.elderThing?.modifier).toBe(-2);
  });

  it('adds 1 horror to the failed skull and reads the elder thing as -4 on Hard and Expert', () => {
    const tokens = theDepthsOfYoth.reference?.hardExpert;

    expect(tokens?.skull).toMatchObject({
      counted: minusDepth,
      effects: [
        {
          timing: 'failed',
          effects: [
            {
              type: 'TakeDamageAndHorror',
              investigatorId: { ref: 'windowInvestigator' },
              damage: 0,
              horror: 1,
            },
          ],
        },
      ],
    });
    expect(tokens?.elderThing?.modifier).toBe(-4);
  });
});

describe('The Depths of Yoth introduction', () => {
  it('sets Ichtaca against the investigators and adds an elder thing for the campaign when they forge their own path', () => {
    const state = started(logWith({ [story.yigsFury]: fury(3), [story.forgingOwnPath]: yes }));

    expect(state.storyRecordedInGame).toEqual([story.ichtacaIsSetAgainstYou]);
    expect(state.chaosBagChanges).toEqual([{ token: 'elderThing', change: 'add' }]);
  });

  it('leaves Ichtaca on their side when her faith was restored', () => {
    const state = started(
      logWith({ [story.yigsFury]: fury(3), [story.ichtacasFaithRestored]: yes }),
    );

    expect(state.storyRecordedInGame ?? []).toEqual([]);
  });

  it('sets Ichtaca against the investigators and has Daisy, who earned her, take her out of her deck by hand, when her faith was not restored', () => {
    const daisyWithIchtaca = { ...daisyMember, earnedCards: [THREADS_OF_FATE_CODES.ichtaca] };

    expect(byHandLines(logWith({ [story.yigsFury]: fury(3) }, daisyWithIchtaca))).toContain(
      `${setupKey}.removeIchtaca`,
    );
    expect(started(logWith({ [story.yigsFury]: fury(3) })).storyRecordedInGame).toEqual([
      story.ichtacaIsSetAgainstYou,
    ]);
  });

  it('lets Ichtaca take the found relic, so the relic is missing again, when nobody carries a pocketknife', () => {
    const state = started(
      logWith({ [story.yigsFury]: fury(3), [story.foundTheMissingRelic]: yes }),
    );

    expect(state.storyRecordedInGame).toEqual([
      story.ichtacaIsSetAgainstYou,
      story.foundTheMissingRelic,
      story.relicIsMissing,
    ]);
  });

  it('keeps the found relic from Ichtaca when Daisy carries a pocketknife', () => {
    const daisyWithPocketknife = {
      ...daisyMember,
      supplies: { [FORGOTTEN_AGE_SUPPLIES.pocketknife]: 1 },
    };

    const state = started(
      logWith(
        { [story.yigsFury]: fury(3), [story.foundTheMissingRelic]: yes },
        daisyWithPocketknife,
      ),
    );

    expect(state.storyRecordedInGame).toEqual([story.ichtacaIsSetAgainstYou]);
  });
});

describe('The Depths of Yoth act 1, Journey to the Nexus', () => {
  it('goes one level deeper and flips back over as it advances', () => {
    const state = stateAfter(ctx, started(logWith({ [story.yigsFury]: fury(3) })), advanceAct);

    expect(counterValue(state, CURRENT_DEPTH)).toBe(2);
    expect(currentName(state, 'act')).toBe('Journey to the Nexus');
    expect(state.meta.ended).toBeUndefined();
  });

  it('ends the campaign game with Resolution 2 as it advances to depth 5', () => {
    const state = stateAfter(
      ctx,
      started(logWith({ [story.yigsFury]: fury(3) })),
      advanceAct,
      advanceAct,
      advanceAct,
      advanceAct,
    );

    expect(state.meta).toMatchObject({
      ended: true,
      resolution: DEPTHS_OF_YOTH_RESOLUTIONS.theNexusIsNear,
    });
  });

  it('goes on to depth 5 and deeper in a standalone game, which cannot be won', () => {
    const state = stateAfter(
      ctx,
      startedStandalone(),
      advanceAct,
      advanceAct,
      advanceAct,
      advanceAct,
    );

    expect(counterValue(state, CURRENT_DEPTH)).toBe(5);
    expect(state.meta.ended).toBeUndefined();
  });
});

describe('The Depths of Yoth agenda 7, Vengeance', () => {
  it('ends the game with Resolution 1 as it advances', () => {
    const state = stateAfter(
      ctx,
      started(logWith({ [story.yigsFury]: fury(21) })),
      advanceAgenda,
      advanceAgenda,
    );

    expect(state.meta).toMatchObject({
      ended: true,
      resolution: DEPTHS_OF_YOTH_RESOLUTIONS.fellIntoTheDepths,
    });
  });
});

describe('The Depths of Yoth resolutions', () => {
  /** Roland's and Daisy's campaign game ended at depth `depth`. */
  function endedAt(depth: number): GameState {
    const oneLevelDeeper: Command = { type: 'ChangeScenarioCounter', name: CURRENT_DEPTH, by: 1 };
    const state = stateAfter(
      ctx,
      started(logWith({ [story.yigsFury]: fury(3) })),
      ...Array.from({ length: depth - 1 }, () => oneLevelDeeper),
    );
    return { ...state, meta: { ...state.meta, ended: true } };
  }
  const fall: ScenarioOutcome = {
    kind: 'resolution',
    id: DEPTHS_OF_YOTH_RESOLUTIONS.fellIntoTheDepths,
  };
  const nexus: ScenarioOutcome = {
    kind: 'resolution',
    id: DEPTHS_OF_YOTH_RESOLUTIONS.theNexusIsNear,
  };
  const resolutionKey = 'scenario.theDepthsOfYoth.resolution';

  it.each<{ depth: number; fall: string[] }>([
    { depth: 1, fall: ['MarkKilled', 'MarkKilled', 'EndCampaign'] },
    {
      depth: 2,
      fall: [
        'AddTrauma physical 2',
        'AddTrauma physical 2',
        `${resolutionKey}.injury`,
        'AwardXp 2',
        'AwardXp 2',
      ],
    },
    { depth: 3, fall: ['AddTrauma physical 1', 'AddTrauma physical 1', 'AwardXp 3', 'AwardXp 3'] },
    { depth: 4, fall: ['AwardXp 4', 'AwardXp 4'] },
  ])('ends the fall at depth $depth with $fall for Roland and Daisy', ({ depth, fall: steps }) => {
    expect(
      resolutionSummary(
        campaign.proposeResolution(ctx, endedAt(depth), depthsOfYothResolutions, fall),
      ),
    ).toEqual([
      `${story.ichtacaIsSetAgainstYou}: true`,
      `${story.fellIntoTheDepths}: true`,
      ...steps,
      `${resolutionKey}.harbinger`,
      `${resolutionKey}.poisoned`,
    ]);
  });

  it('reads no resolution as the fall', () => {
    const none: ScenarioOutcome = { kind: 'noResolution' };

    expect(campaign.proposeResolution(ctx, endedAt(4), depthsOfYothResolutions, none)).toEqual(
      campaign.proposeResolution(ctx, endedAt(4), depthsOfYothResolutions, fall),
    );
  });

  it.each<{ depth: number; xp: string[] }>([
    { depth: 5, xp: ['AwardXp 5', 'AwardXp 5'] },
    { depth: 6, xp: ['AwardXp 5', 'AwardXp 5', 'AwardXp 1', 'AwardXp 1'] },
  ])('records that the nexus is near and awards $xp at depth $depth', ({ depth, xp }) => {
    expect(
      resolutionSummary(
        campaign.proposeResolution(ctx, endedAt(depth), depthsOfYothResolutions, nexus),
      ),
    ).toEqual([
      `${story.ichtacaIsSetAgainstYou}: true`,
      `${story.theNexusIsNear}: true`,
      ...xp,
      `${resolutionKey}.harbinger`,
      `${resolutionKey}.poisoned`,
    ]);
  });
});
