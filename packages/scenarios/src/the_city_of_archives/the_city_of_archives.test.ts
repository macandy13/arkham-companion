import { describe, expect, it } from 'vitest';
import {
  boardView,
  campaign,
  cardCode,
  cardDbWith,
  cardStats,
  emptyState,
  execute,
  instanceId,
  investigatorId,
  scenario,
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
  CITY_OF_ARCHIVES_CODES,
  CITY_OF_ARCHIVES_RESOLUTIONS,
  FORGOTTEN_AGE_STORY,
  PNAKOTUS,
  cityOfArchivesCards,
  cityOfArchivesResolutions,
  theCityOfArchives,
  theUntamedWilds,
} from '../index';
import { daisyWalker, rolandBanks, zealotInvestigatorCards } from '../investigators';

const ctx: ScenarioContext = {
  cards: cardDbWith(cityOfArchivesCards, zealotInvestigatorCards),
  scenario: theCityOfArchives,
};
const codes = CITY_OF_ARCHIVES_CODES;
const story = FORGOTTEN_AGE_STORY;
const roland = investigatorId('roland');
const daisy = investigatorId('daisy');
const investigators = [
  { id: roland, code: rolandBanks.code },
  { id: daisy, code: daisyWalker.code },
];

const arrivalChamber = instanceId(`${codes.arrivalChamber}#1`);
const restrainingChamber = instanceId(`${codes.restrainingChamber}#1`);
const yithianObserver = instanceId(`${codes.yithianObserver}#1`);
/** The second Yithian Observer, which setup leaves in the encounter deck. */
const yithianObserverInDeck = instanceId(`${codes.yithianObserver}#2`);
const setupKey = 'scenario.theCityOfArchives.setup';

/** A campaign log before The City of Archives, Roland and Daisy in the team. */
const logBefore: CampaignLog = makeCampaignLog({
  investigators: [rolandMember, daisyMember],
  scenarioIds: [theCityOfArchives.id],
});

/**
 * Roland's and Daisy's campaign game once its setup has run, the players having answered the
 * intro's question with `answer` (`cooperate` or `resist`).
 */
function started(captivity: 'cooperate' | 'resist'): GameState {
  const setup = scenario.compileSetup(ctx, {
    seed: 1,
    investigators,
    campaign: logBefore,
    choices: { [`${setupKey}.captivity`]: `${setupKey}.${captivity}` },
  });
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

describe('The City of Archives setup', () => {
  it('seats Roland in a Body of a Yithian, keeping his name', () => {
    const state = started('cooperate');

    expect(state.investigators.find(({ id }) => id === roland)).toMatchObject({
      name: 'Roland Banks',
      body: codes.bodyOfAYithian,
    });
  });

  it('starts Roland and Daisy in the Arrival Chamber with 1 clue each and an unengaged Yithian Observer there, when they cooperated', () => {
    const state = started('cooperate');

    expect(
      state.investigators.map(({ locationId, tokens }) => ({ locationId, clues: tokens.clue })),
    ).toEqual([
      { locationId: arrivalChamber, clues: 1 },
      { locationId: arrivalChamber, clues: 1 },
    ]);
    expect(state.cards[yithianObserver]?.zone).toEqual({
      kind: 'atLocation',
      locationId: arrivalChamber,
    });
    expect(state.storyRecordedInGame).toEqual([story.cooperatedWithYithians]);
  });

  it('starts Roland and Daisy in the Restraining Chamber and puts a Yithian Observer in the victory display, when they resisted', () => {
    const state = started('resist');

    expect(state.investigators.map(({ locationId }) => locationId)).toEqual([
      restrainingChamber,
      restrainingChamber,
    ]);
    expect(namesIn(state, { kind: 'victoryDisplay' })).toEqual(['Yithian Observer']);
    expect(state.storyRecordedInGame).toEqual([story.resistedCaptivity]);
  });

  it('puts the three Interview Rooms and the three Halls of Pnakotus into play, the other five locations and The Custodian set aside', () => {
    const state = started('resist');

    expect(namesIn(state, { kind: 'location', mapId: PNAKOTUS })).toEqual([
      'Halls of Pnakotus',
      'Halls of Pnakotus',
      'Halls of Pnakotus',
      'Interview Room',
      'Interview Room',
      'Interview Room',
    ]);
    expect(namesIn(state, { kind: 'setAside' })).toEqual([
      'Deconstruction Room',
      'Great Library',
      'Laboratory of the Great Race',
      'The Custodian',
      'Towers of Pnakotus',
      'Yithian Orrery',
    ]);
  });

  it.each<{ captivity: 'cooperate' | 'resist' }>([
    { captivity: 'cooperate' },
    { captivity: 'resist' },
  ])(
    'builds the encounter deck from the five gathered sets, with the one Yithian Observer setup left, when they $captivity',
    ({ captivity }) => {
      const deck = namesIn(started(captivity), { kind: 'encounterDeck' });

      expect(deck).toHaveLength(37);
      expect(deck.filter((name) => name === 'Yithian Observer')).toHaveLength(1);
      expect(deck).toContain('Scholar from Yith');
      expect(deck).toContain('Locked Door');
      expect(deck).toContain('Crypt Chill');
      expect(deck).toContain('Rotting Remains');
    },
  );

  it('plays standalone with The Forgotten Age’s campaign bag, as The Untamed Wilds does', () => {
    expect(theCityOfArchives.chaosBag).toEqual(theUntamedWilds.chaosBag);
  });
});

describe('The City of Archives reference card', () => {
  it.each<{ side: 'easyStandard' | 'hardExpert'; timing: string }>([
    { side: 'easyStandard', timing: 'failed' },
    { side: 'hardExpert', timing: 'revealed' },
  ])(
    'reads the cultist and the elder thing as -2 placing 1 of your clues on your location ($timing), the tablet as -3 and the skull by hand on $side',
    ({ side, timing }) => {
      const tokens = theCityOfArchives.reference?.[side];
      const yourClueHere = {
        type: 'MoveTokens',
        token: 'clue',
        amount: 1,
        from: { investigator: { ref: 'windowInvestigator' } },
        to: { locationOf: { ref: 'windowInvestigator' } },
      };

      expect(tokens?.cultist).toMatchObject({
        modifier: -2,
        effects: [{ timing, effects: [yourClueHere] }],
      });
      expect(tokens?.elderThing).toMatchObject({
        modifier: -2,
        effects: [{ timing, effects: [yourClueHere] }],
      });
      expect(tokens?.tablet?.modifier).toBe(-3);
      expect(tokens?.skull?.modifier).toBeUndefined();
    },
  );
});

describe('The City of Archives Yithian Observer under each act', () => {
  const advanceAct: Command = { type: 'Advance', deck: 'act' };
  /** Act 1's aloof ends, so the Observer next to Roland and Daisy engages; its prey ties. */
  const observerEngagesRoland = answer(`engage:${yithianObserver}`, roland);

  it.each<{ act: string; steps: Command[]; keywords: string[] }>([
    { act: 'act 1', steps: [], keywords: ['prey', 'aloof'] },
    { act: 'act 2', steps: [advanceAct, observerEngagesRoland], keywords: ['prey'] },
    {
      act: 'act 3',
      steps: [advanceAct, observerEngagesRoland, advanceAct],
      keywords: ['prey', 'hunter'],
    },
  ])(
    'gives the Yithian Observer the keywords $keywords under $act, its printed prey included',
    ({ steps, keywords }) => {
      const state = stateAfter(ctx, started('cooperate'), ...steps);

      expect(
        boardView(ctx, state)
          .enemyStats(yithianObserver)
          .keywords.map(({ name }) => name),
      ).toEqual(keywords);
    },
  );

  it('has the Yithian Observer engage Roland, asked as its prey ties, once act 1 and its aloof are gone', () => {
    const state = stateAfter(ctx, started('cooperate'), advanceAct, observerEngagesRoland);

    expect(state.cards[yithianObserver]?.zone).toEqual({ kind: 'engaged', investigatorId: roland });
  });
});

describe('The City of Archives act 1', () => {
  it('puts the five set-aside locations into play as it advances', () => {
    const state = stateAfter(ctx, started('resist'), {
      type: 'Advance',
      deck: 'act',
    });

    expect(namesIn(state, { kind: 'location', mapId: PNAKOTUS })).toEqual([
      'Deconstruction Room',
      'Great Library',
      'Halls of Pnakotus',
      'Halls of Pnakotus',
      'Halls of Pnakotus',
      'Interview Room',
      'Interview Room',
      'Interview Room',
      'Laboratory of the Great Race',
      'Towers of Pnakotus',
      'Yithian Orrery',
    ]);
  });
});

describe('The City of Archives agendas 1 and 2', () => {
  const advanceAgenda: Command = { type: 'Advance', deck: 'agenda' };

  it.each<{ agenda: string; reachIt: Command[] }>([
    { agenda: 'agenda 1', reachIt: [] },
    { agenda: 'agenda 2', reachIt: [advanceAgenda] },
  ])(
    'shuffle the encounter discard pile, here the second Yithian Observer, back into the encounter deck as $agenda advances',
    ({ reachIt }) => {
      const state = stateAfter(
        ctx,
        started('resist'),
        ...reachIt,
        { type: 'MoveCard', cardId: yithianObserverInDeck, to: { kind: 'encounterDiscard' } },
        advanceAgenda,
      );

      expect(state.cards[yithianObserverInDeck]?.zone).toEqual({ kind: 'encounterDeck' });
    },
  );
});

describe('The City of Archives act 3 and agenda 3', () => {
  it('ends the game with Resolution 1 as act 3 advances', () => {
    const state = stateAfter(
      ctx,
      started('resist'),
      { type: 'Advance', deck: 'act' },
      { type: 'Advance', deck: 'act' },
      { type: 'Advance', deck: 'act' },
    );

    expect(state.meta).toMatchObject({
      ended: true,
      resolution: CITY_OF_ARCHIVES_RESOLUTIONS.backToTheFuture,
    });
  });

  it('defeats Roland and Daisy as agenda 3 advances, ending the game without a resolution', () => {
    const state = stateAfter(
      ctx,
      started('resist'),
      { type: 'Advance', deck: 'agenda' },
      { type: 'Advance', deck: 'agenda' },
      { type: 'Advance', deck: 'agenda' },
    );

    expect(state.investigators.map(({ status }) => status)).toEqual(['defeated', 'defeated']);
    expect(state.meta.ended).toBe(true);
    expect(state.meta.resolution).toBeUndefined();
  });
});

describe('The City of Archives resolutions', () => {
  /** `state` as ended. */
  const ended = (state: GameState): GameState => ({
    ...state,
    meta: { ...state.meta, ended: true },
  });

  it('expunges the investigators’ memories with no resolution: each goes insane and the campaign is lost', () => {
    const ending: ScenarioOutcome = { kind: 'noResolution' };

    expect(
      resolutionSummary(
        campaign.proposeResolution(
          ctx,
          ended(started('resist')),
          cityOfArchivesResolutions,
          ending,
        ),
      ),
    ).toEqual([
      `${story.resistedCaptivity}: true`,
      `${story.hadMemoriesExpunged}: true`,
      'MarkInsane',
      'MarkInsane',
      'EndCampaign',
    ]);
  });

  it('asks how many tasks were completed, 6 to 3, and awards the Yithian Observer’s victory point as experience for Resolution 1', () => {
    const ending: ScenarioOutcome = {
      kind: 'resolution',
      id: CITY_OF_ARCHIVES_RESOLUTIONS.backToTheFuture,
    };

    const proposal = campaign.proposeResolution(
      ctx,
      ended(started('resist')),
      cityOfArchivesResolutions,
      ending,
    );

    expect(proposal?.find((change) => change.kind === 'choice')).toEqual({
      kind: 'choice',
      options: [
        { type: 'RecordStory', key: story.tasksCompleted, value: { kind: 'count', value: 6 } },
        { type: 'RecordStory', key: story.tasksCompleted, value: { kind: 'count', value: 5 } },
        { type: 'RecordStory', key: story.tasksCompleted, value: { kind: 'count', value: 4 } },
        { type: 'RecordStory', key: story.tasksCompleted, value: { kind: 'count', value: 3 } },
      ],
    });
    expect(resolutionSummary(proposal)).toEqual([
      `${story.resistedCaptivity}: true`,
      'choice of RecordStory',
      'AwardXp 1',
      'AwardXp 1',
    ]);
  });
});
