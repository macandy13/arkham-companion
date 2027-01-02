import { describe, expect, it } from 'vitest';
import {
  atLocation,
  boardView,
  campaign,
  cardDbWith,
  engagedWith,
  instanceId,
  investigatorId,
  playAreaOf,
  scenario,
  PlayTable,
  PRINTED_HAND_SIZE,
  trait,
  type CampaignLog,
  type Command,
  type GameState,
  type InstanceId,
  type InvestigatorId,
  type ScenarioContext,
  type ScenarioOutcome,
  type Zone,
} from '@arkham/engine';
import {
  afterSetup,
  answer,
  daisyMember,
  deferredCommands,
  makeCampaignLog,
  namesIn,
  pendingIds,
  rejectionFrom,
  rejectionOf,
  rememberFact,
  resolutionSummary,
  rolandMember,
  stateAfter,
} from '@arkham/engine/test/utils';
import {
  CITY_OF_ARCHIVES_CODES,
  CITY_OF_ARCHIVES_RESOLUTIONS,
  CITY_OF_ARCHIVES_TASKS,
  INTERVIEW_DECISION,
  LOST_HUMANITY_DECISION,
  FORGOTTEN_AGE_STORY,
  PNAKOTUS,
  REPOSSESSION_DECISION,
  HANDS_OF_TEN_DECISION,
  cityOfArchivesCards,
  cityOfArchivesResolutions,
  theCityOfArchives,
} from '../index';
import { FORGOTTEN_AGE_SUPPLIES } from '../the_forgotten_age/supplies';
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
  return afterSetup(
    ctx,
    scenario.compileSetup(ctx, {
      seed: 1,
      investigators,
      campaign: logBefore,
      choices: { [`${setupKey}.captivity`]: `${setupKey}.${captivity}` },
    }),
  );
}

/**
 * `started(captivity)` as a table to play on, its setup's steps by hand done; `seed` decides
 * what the game picks at random (The Custodian's location), `campaign` is the log it starts from.
 */
function startedTable(
  captivity: 'cooperate' | 'resist',
  seed = 1,
  campaign = logBefore,
): PlayTable {
  const setup = scenario.compileSetup(ctx, {
    seed,
    investigators,
    campaign,
    choices: { [`${setupKey}.captivity`]: `${setupKey}.${captivity}` },
  });
  const table = PlayTable.from(ctx, setup);
  table.doSetupByHand();
  return table;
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
    expect(namesIn(ctx.cards, state, { kind: 'victoryDisplay' }).sort()).toEqual([
      'Yithian Observer',
    ]);
    expect(state.storyRecordedInGame).toEqual([story.resistedCaptivity]);
  });

  it('puts the three Interview Rooms and the three Halls of Pnakotus into play, the other five locations, The Custodian and the four Out of Body Experience weaknesses set aside', () => {
    const state = started('resist');

    expect(namesIn(ctx.cards, state, { kind: 'location', mapId: PNAKOTUS }).sort()).toEqual([
      'Halls of Pnakotus',
      'Halls of Pnakotus',
      'Halls of Pnakotus',
      'Interview Room',
      'Interview Room',
      'Interview Room',
    ]);
    expect(namesIn(ctx.cards, state, { kind: 'setAside' }).sort()).toEqual([
      'Deconstruction Room',
      'Great Library',
      'Laboratory of the Great Race',
      'Out of Body Experience',
      'Out of Body Experience',
      'Out of Body Experience',
      'Out of Body Experience',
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
      const deck = namesIn(ctx.cards, started(captivity), { kind: 'encounterDeck' }).sort();

      expect(deck).toHaveLength(33);
      expect(deck).not.toContain('Out of Body Experience');
      expect(deck.filter((name) => name === 'Yithian Observer')).toHaveLength(1);
      expect(deck).toContain('Scholar from Yith');
      expect(deck).toContain('Locked Door');
      expect(deck).toContain('Crypt Chill');
      expect(deck).toContain('Rotting Remains');
    },
  );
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
});

describe('The City of Archives act 1', () => {
  it('puts the five set-aside locations into play as it advances', () => {
    const state = stateAfter(ctx, started('resist'), {
      type: 'Advance',
      deck: 'act',
    });

    expect(namesIn(ctx.cards, state, { kind: 'location', mapId: PNAKOTUS }).sort()).toEqual([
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

describe('The City of Archives act 1 advancing, The Custodian set aside', () => {
  const custodian = instanceId(`${codes.theCustodian}#1`);

  it.each<{ seed: number; name: string; location: InstanceId }>([
    {
      seed: 1,
      name: 'the Deconstruction Room',
      location: instanceId(`${codes.deconstructionRoom}#1`),
    },
    { seed: 2, name: 'the Yithian Orrery', location: instanceId(`${codes.yithianOrrery}#1`) },
    { seed: 3, name: 'the Great Library', location: instanceId(`${codes.greatLibrary}#1`) },
  ])(
    'puts The Custodian into play at one of the five new locations at random: $name with seed $seed',
    ({ seed, location }) => {
      const table = startedTable('resist', seed);

      table.play({ type: 'Advance', deck: 'act' });

      expect(table.state.cards[custodian]?.zone).toEqual({
        kind: 'atLocation',
        locationId: location,
      });
    },
  );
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

describe('The City of Archives act 3’s Draw action, on Roland’s turn with 2 clues', () => {
  const repossession = instanceId(`${codes.repossession}#1`);
  const repossessionKey = 'scenario.theCityOfArchives.repossession';
  const handsOfTenKey = 'scenario.theCityOfArchives.handsOfTen';

  /** Act 3 current and Roland's turn begun, 2 clues on him and nobody at his location but Daisy. */
  function rolandUnderAct3(): PlayTable {
    const table = startedTable('resist');
    table.play({ type: 'Advance', deck: 'act' });
    table.play({ type: 'Advance', deck: 'act' });
    table.play({
      type: 'MoveTokens',
      token: 'clue',
      amount: 2,
      from: 'pool',
      to: { investigator: roland },
    });
    table.nextPhase();
    table.startTurn(roland);
    return table;
  }

  it.each<{ hand: string; answer: 'within' | 'over'; draws: readonly number[] }>([
    { hand: 'no more cards than his hand size', answer: 'within', draws: [2] },
    { hand: 'more cards than his hand size', answer: 'over', draws: [2, 1] },
  ])(
    'has Roland draw $draws for 1 clue and 1 action once he answers that he holds $hand',
    ({ answer, draws }) => {
      const table = rolandUnderAct3();

      table.useCardAction(roland, repossession);
      table.answerDecision(REPOSSESSION_DECISION, `${repossessionKey}.${answer}`);
      table.answerDecision(HANDS_OF_TEN_DECISION, `${handsOfTenKey}.notYet`);

      expect(deferredCommands(table.events)).toMatchObject(
        draws.map((amount) => ({ type: 'DrawCards', investigatorId: roland, amount })),
      );
      expect(table.board.investigator(roland)).toMatchObject({ clues: 1, actions: 2 });
      expect(table.state.pending).toEqual([]);
    },
  );

  it('asks Roland, the lead, after the draw whether each of them holds 10 cards, and ends with Resolution 1 on yes', () => {
    const table = rolandUnderAct3();

    table.useCardAction(roland, repossession);
    table.answerDecision(REPOSSESSION_DECISION, `${repossessionKey}.within`);
    expect(table.state.pending).toMatchObject([
      { id: HANDS_OF_TEN_DECISION, decider: { kind: 'lead' } },
    ]);
    table.answerDecision(HANDS_OF_TEN_DECISION, `${handsOfTenKey}.tenEach`);

    expect(table.state.meta).toMatchObject({
      ended: true,
      resolution: CITY_OF_ARCHIVES_RESOLUTIONS.backToTheFuture,
    });
  });

  it('asks Roland, the lead, at the end of the round about the hands after the upkeep draw, and keeps act 3 when they didn’t hold 10 cards', () => {
    const table = rolandUnderAct3();
    table.endTurn(roland);
    table.startTurn(daisy);
    table.endTurn(daisy);

    table.nextPhase();
    table.nextPhase();
    expect(table.state.pending).toContainEqual(
      expect.objectContaining({
        id: HANDS_OF_TEN_DECISION,
        prompt: `${handsOfTenKey}.afterUpkeepDraw`,
      }),
    );
    table.answerDecision(HANDS_OF_TEN_DECISION, `${handsOfTenKey}.notYet`);

    expect(table.board.act?.name).toBe('Repossession');
  });

  it('isn’t offered to Roland with Cruel Interrogations in his threat area', () => {
    const table = rolandUnderAct3();
    expect(table.board.cardAction(roland, repossession, 0)).toMatchObject({ designator: 'draw' });

    table.play({
      type: 'MoveCard',
      cardId: instanceId(`${codes.cruelInterrogations}#1`),
      to: { kind: 'threatArea', investigatorId: roland },
    });

    expect(table.board.cardAction(roland, repossession, 0)).toBeUndefined();
  });

  it('has Roland pay the clue before an engaged Yithian Observer attacks him', () => {
    const table = rolandUnderAct3();
    table.play({
      type: 'MoveCard',
      cardId: yithianObserverInDeck,
      to: engagedWith(roland),
    });

    table.useCardAction(roland, repossession);

    expect(pendingIds(table.state)).toEqual([`attackOfOpportunity:${yithianObserverInDeck}`]);
    expect(table.board.investigator(roland).clues).toBe(1);
    expect(deferredCommands(table.events)).toEqual([]);
  });
});

describe('The City of Archives Arrival Chamber, where Roland and Daisy begin with a Yithian Observer', () => {
  const drawReaction = `reaction:${arrivalChamber}:0`;

  it('offers Roland to draw 1 card as his turn begins there, Daisy waiting', () => {
    const table = startedTable('cooperate');
    table.nextPhase();
    table.startTurn(roland);

    expect(table.state.pending).toMatchObject([
      { id: drawReaction, decider: { kind: 'investigator', investigatorId: roland } },
    ]);
    table.answerOnly('use reaction');

    expect(deferredCommands(table.events)).toMatchObject([
      { type: 'DrawCards', investigatorId: roland, amount: 1 },
    ]);
  });

  it('offers Roland the card with the Yithian Observer engaged with Daisy beside him', () => {
    const table = startedTable('cooperate');
    table.play({ type: 'MoveCard', cardId: yithianObserver, to: engagedWith(daisy) });

    table.nextPhase();
    table.startTurn(roland);

    expect(pendingIds(table.state)).toEqual([drawReaction]);
  });

  it('offers Roland nothing with The Custodian there, a Yithian asset and no enemy, and no Yithian Observer', () => {
    const table = startedTable('cooperate');
    table.play({
      type: 'MoveCard',
      cardId: yithianObserver,
      to: atLocation(instanceId(`${codes.easternCorridors}#1`)),
    });
    table.play({
      type: 'MoveCard',
      cardId: instanceId(`${codes.theCustodian}#1`),
      to: atLocation(arrivalChamber),
    });

    table.nextPhase();
    table.startTurn(roland);

    expect(table.state.pending).toEqual([]);
  });
});

describe('The City of Archives’ Scholar from Yith, engaged with Roland on his turn', () => {
  const scholar = instanceId(`${codes.scholarFromYith}#1`);

  function rolandAndTheScholar(): PlayTable {
    const table = startedTable('resist');
    table.nextPhase();
    table.startTurn(roland);
    table.play({ type: 'MoveCard', cardId: scholar, to: engagedWith(roland) });
    return table;
  }

  it('has Roland discard 2 cards at random as it attacks him in the enemy phase', () => {
    const table = rolandAndTheScholar();
    table.endTurn(roland);
    table.startTurn(daisy);
    table.endTurn(daisy);
    table.nextPhase();

    table.resolveEnemyAttacks();

    expect(deferredCommands(table.events)).toMatchObject([
      { type: 'DiscardFromHand', investigatorId: roland, amount: 2, atRandom: true },
    ]);
    expect(table.board.investigator(roland).horror).toBe(1);
  });

  it('hands Roland the discard before its horror is placed', () => {
    const table = rolandAndTheScholar();
    table.useCardAction(roland, scholar);

    table.resolveTest('fail');
    table.answerOnly('attack');

    const steps = table.events.flatMap((event) => {
      if (event.type === 'CommandDeferred') return [event.command.type];
      return event.type === 'TokensChanged' && event.token === 'horror' ? ['horror'] : [];
    });
    expect(steps).toEqual(['DiscardFromHand', 'horror']);
  });

  it('has Roland test intellect (3) to Parley with it, for an action and no attack of opportunity', () => {
    const table = rolandAndTheScholar();

    table.useCardAction(roland, scholar);

    expect(table.state.pending).toMatchObject([
      { skillTest: { skill: 'intellect', difficulty: 3 } },
    ]);
    expect(table.board.investigator(roland).actions).toBe(2);
  });

  it('has Roland draw 1 card and evades the Scholar when he passes', () => {
    const table = rolandAndTheScholar();
    table.useCardAction(roland, scholar);

    table.resolveTest('pass');

    expect(deferredCommands(table.events)).toMatchObject([
      { type: 'DrawCards', investigatorId: roland, amount: 1 },
    ]);
    expect(table.state.cards[scholar]).toMatchObject({
      zone: atLocation(restrainingChamber),
      exhausted: true,
    });
  });

  it('attacks Roland when he fails, 2 cards at random and 1 horror', () => {
    const table = rolandAndTheScholar();
    table.useCardAction(roland, scholar);

    table.resolveTest('fail');
    table.answerOnly('attack');

    expect(deferredCommands(table.events)).toMatchObject([
      { type: 'DiscardFromHand', investigatorId: roland, amount: 2, atRandom: true },
    ]);
    expect(table.board.investigator(roland).horror).toBe(1);
    expect(table.state.cards[scholar]?.zone).toEqual(engagedWith(roland));
  });

  it('offers Roland no Parley while it is engaged with Daisy beside him, though a second Scholar is engaged with Roland', () => {
    const table = rolandAndTheScholar();
    const secondScholar = instanceId(`${codes.scholarFromYith}#2`);
    table.play({ type: 'MoveCard', cardId: secondScholar, to: engagedWith(roland) });

    table.play({ type: 'MoveCard', cardId: scholar, to: engagedWith(daisy) });

    expect(table.board.cardAction(roland, scholar, 0)).toBeUndefined();
  });

  it('offers its Parley to nobody once it is exhausted', () => {
    const table = rolandAndTheScholar();
    expect(table.board.cardAction(roland, scholar, 0)).toMatchObject({ designator: 'parley' });

    table.play({ type: 'ExhaustCard', cardId: scholar });

    expect(table.board.cardAction(roland, scholar, 0)).toBeUndefined();
  });
});

describe('The City of Archives’ Custodian as the investigation phase begins', () => {
  const custodian = instanceId(`${codes.theCustodian}#1`);
  const easternCorridors = instanceId(`${codes.easternCorridors}#1`);
  const custodiansDraw = `reaction:${custodian}:0`;

  /** Round 1's investigation phase begins, Roland and Daisy in the Interview Room, The Custodian in `zone`. */
  function investigationBegins(zone: Zone, { daisyAt }: { daisyAt?: InstanceId } = {}): PlayTable {
    const table = startedTable('resist');
    table.play({ type: 'MoveCard', cardId: custodian, to: zone });
    if (daisyAt !== undefined)
      table.play({
        type: 'MoveInvestigator',
        investigatorId: daisy,
        to: daisyAt,
        ignoreConnections: true,
      });
    table.nextPhase();
    return table;
  }

  it.each<{ where: string; daisyAt?: InstanceId; draw: readonly InvestigatorId[] }>([
    { where: 'beside him', draw: [roland, daisy] },
    { where: 'in the Eastern Corridors', daisyAt: easternCorridors, draw: [roland] },
  ])(
    'has $draw draw 1 card each when Roland, who controls it, uses it with Daisy $where',
    ({ daisyAt, draw }) => {
      const table = investigationBegins(playAreaOf(roland), { daisyAt });
      expect(table.state.pending).toMatchObject([
        { id: custodiansDraw, decider: { kind: 'investigator', investigatorId: roland } },
      ]);

      table.answerOnly('use reaction');

      expect(deferredCommands(table.events)).toMatchObject(
        draw.map((investigatorId) => ({ type: 'DrawCards', investigatorId, amount: 1 })),
      );
    },
  );

  it('asks nobody while it stands in the Interview Room, controlled by nobody', () => {
    const table = investigationBegins(atLocation(restrainingChamber));

    expect(table.state.pending).toEqual([]);
  });
});

describe('The City of Archives hand size, Roland and Daisy in the Restraining Chamber', () => {
  const advanceAgenda: Command = { type: 'Advance', deck: 'agenda' };
  const yithianOrrery = instanceId(`${codes.yithianOrrery}#1`);
  /** Roland steps into the Yithian Orrery, which act 1 put into play. */
  const rolandIntoTheOrrery: Command = {
    type: 'MoveInvestigator',
    investigatorId: roland,
    to: yithianOrrery,
    ignoreConnections: true,
  };

  it.each<{ agenda: string; reachIt: Command[]; handSizes: Record<string, number> }>([
    { agenda: 'agenda 1', reachIt: [], handSizes: { roland: 8, daisy: 8 } },
    { agenda: 'agenda 2', reachIt: [advanceAgenda], handSizes: { roland: 6, daisy: 6 } },
    {
      agenda: 'agenda 3',
      reachIt: [advanceAgenda, advanceAgenda],
      handSizes: { roland: 4, daisy: 4 },
    },
  ])('is $handSizes under $agenda', ({ reachIt, handSizes }) => {
    const table = startedTable('resist');
    reachIt.forEach((command) => table.play(command));

    expect({
      roland: table.board.investigator(roland).handSize ?? PRINTED_HAND_SIZE,
      daisy: table.board.investigator(daisy).handSize ?? PRINTED_HAND_SIZE,
    }).toEqual(handSizes);
  });

  it('is 2 more for Roland in the Yithian Orrery under agenda 2, 8, while Daisy outside has 6', () => {
    const table = startedTable('resist');
    table.play({ type: 'Advance', deck: 'act' });
    table.play(advanceAgenda);
    table.play(rolandIntoTheOrrery);

    expect({
      roland: table.board.investigator(roland).handSize ?? PRINTED_HAND_SIZE,
      daisy: table.board.investigator(daisy).handSize ?? PRINTED_HAND_SIZE,
    }).toEqual({ roland: 8, daisy: 6 });
  });
});

describe('The City of Archives agenda 1, City of the Great Race', () => {
  const advanceAgenda: Command = { type: 'Advance', deck: 'agenda' };

  it('hands Roland and Daisy the search of their top 9 cards for up to 2 Item assets as it advances, and neither as agenda 2 does', () => {
    const table = startedTable('resist');

    table.play(advanceAgenda);
    const searches = deferredCommands(table.events);
    table.play(advanceAgenda);

    const itemSearch = { type: 'SearchDeck', traits: [trait('Item')], top: 9, upToAssets: 2 };
    expect(searches).toMatchObject([
      { ...itemSearch, investigatorId: roland },
      { ...itemSearch, investigatorId: daisy },
    ]);
    expect(deferredCommands(table.events)).toHaveLength(2);
  });
});

describe('The City of Archives pendant, carried by Roland alone', () => {
  const advanceAgenda: Command = { type: 'Advance', deck: 'agenda' };
  const rolandWithPendant: CampaignLog = {
    ...logBefore,
    investigators: [
      { ...rolandMember, supplies: { [FORGOTTEN_AGE_SUPPLIES.pendant]: 1 } },
      daisyMember,
    ],
  };

  it('hands Roland 2 cards to draw as agenda 2 advances', () => {
    const table = startedTable('resist', 1, rolandWithPendant);
    const drawsHandedOut = () =>
      deferredCommands(table.events).filter(({ type }) => type === 'DrawCards');
    table.play(advanceAgenda);
    expect(drawsHandedOut()).toEqual([]);

    table.play(advanceAgenda);

    expect(drawsHandedOut()).toMatchObject([
      { type: 'DrawCards', investigatorId: roland, amount: 2 },
    ]);
  });

  it('keeps his hand size at 8 under agenda 3, 10 in the Yithian Orrery, while Daisy’s is 4', () => {
    const handSizeOf = (table: PlayTable, who: typeof roland) =>
      table.board.investigator(who).handSize ?? PRINTED_HAND_SIZE;
    const table = startedTable('resist', 1, rolandWithPendant);
    table.play({ type: 'Advance', deck: 'act' });
    table.play(advanceAgenda);
    expect(handSizeOf(table, roland)).toBe(6);
    table.play(advanceAgenda);

    expect(handSizeOf(table, roland)).toBe(8);
    expect(handSizeOf(table, daisy)).toBe(4);
    table.play({
      type: 'MoveInvestigator',
      investigatorId: roland,
      to: instanceId(`${codes.yithianOrrery}#1`),
      ignoreConnections: true,
    });
    expect(handSizeOf(table, roland)).toBe(10);
  });
});

describe('The City of Archives Ichor-Filled Chamber, Roland entering it from the Eastern Corridors', () => {
  const easternCorridors = instanceId(`${codes.easternCorridors}#1`);
  const ichorFilledChamber = instanceId(`${codes.ichorFilledChamber}#1`);

  /** Roland's turn in which he walks from the Arrival Chamber into the Ichor-Filled Chamber. */
  function rolandEnters(): PlayTable {
    const table = startedTable('cooperate');
    table.nextPhase();
    table.startTurn(roland);
    // The Arrival Chamber's draw, with the Yithian Observer there.
    table.answerOnly('pass reaction');
    table.moveTo(roland, easternCorridors);
    table.moveTo(roland, ichorFilledChamber);
    return table;
  }

  it('tests his willpower against 3 as he enters', () => {
    const table = rolandEnters();

    expect(table.state.pending[0]?.skillTest).toMatchObject({ skill: 'willpower', difficulty: 3 });
  });

  it.each<{ failedBy: number }>([{ failedBy: 1 }, { failedBy: 3 }])(
    'gives him 1 horror for each of the $failedBy points he fails his willpower test by',
    ({ failedBy }) => {
      const table = rolandEnters();
      table.resolveTest({ failedBy });
      table.takeWounds(roland);

      expect(table.board.perInvestigator('horror')).toEqual({ roland: failedBy, daisy: 0 });
    },
  );

  it('gives him no horror when he passes his willpower test', () => {
    const table = rolandEnters();
    table.resolveTest('pass');

    expect(table.state.pending).toEqual([]);
    expect(table.board.perInvestigator('horror')).toEqual({ roland: 0, daisy: 0 });
  });
});

describe('The City of Archives Great Library, put into play by act 1 and revealed with its 4 clues', () => {
  const greatLibrary = instanceId(`${codes.greatLibrary}#1`);

  it.each<{ taken: number }>([{ taken: 1 }, { taken: 4 }])(
    'has 4 clues again at the end of the round after $taken of them were taken',
    ({ taken }) => {
      const table = startedTable('resist');
      table.play({ type: 'Advance', deck: 'act' });
      table.play({ type: 'RevealLocation', locationId: greatLibrary });
      table.play({
        type: 'MoveTokens',
        token: 'clue',
        amount: taken,
        from: { card: greatLibrary },
        to: 'pool',
      });
      table.nextPhase();
      for (const investigator of [roland, daisy]) {
        table.startTurn(investigator);
        table.endTurn(investigator);
      }
      table.nextPhase();
      table.nextPhase();
      const roundTwo = table.nextPhase();

      expect(roundTwo).toMatchObject({ round: 2, phase: 'mythos' });
      expect(table.state.cards[greatLibrary]?.tokens.clue).toBe(4);
    },
  );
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

describe('The City of Archives tasks, taken by Roland on his turn after act 1 put the locations into play', () => {
  const greatLibrary = instanceId(`${codes.greatLibrary}#1`);
  const yithianOrrery = instanceId(`${codes.yithianOrrery}#1`);
  const laboratory = instanceId(`${codes.laboratoryOfTheGreatRace}#1`);
  const deconstructionRoom = instanceId(`${codes.deconstructionRoom}#1`);
  const tasks = CITY_OF_ARCHIVES_TASKS;

  /**
   * Roland's turn at `location`, revealed with `cluesThere` clues left on it and `rolandsClues`
   * in his hand. The game began resisting, so no Yithian Observer is in play.
   */
  function rolandsTurnAt(
    location: InstanceId,
    { cluesThere, rolandsClues = 0 }: { cluesThere: number; rolandsClues?: number },
  ): PlayTable {
    const table = startedTable('resist');
    table.play({ type: 'Advance', deck: 'act' });
    if (location !== restrainingChamber)
      table.play({
        type: 'MoveInvestigator',
        investigatorId: roland,
        to: location,
        ignoreConnections: true,
      });
    const printed = table.state.cards[location]?.tokens.clue ?? 0;
    if (printed > cluesThere)
      table.play({
        type: 'MoveTokens',
        token: 'clue',
        amount: printed - cluesThere,
        from: { card: location },
        to: 'pool',
      });
    if (rolandsClues > 0)
      table.play({
        type: 'MoveTokens',
        token: 'clue',
        amount: rolandsClues,
        from: 'pool',
        to: { investigator: roland },
      });
    table.nextPhase();
    table.startTurn(roland);
    return table;
  }
  /** A row of the interview's outcomes: what the table remembers after it, in words and as keys. */
  type Interview = { result: 'pass' | 'fail'; horror: number; noted: string; remembers: string[] };
  const remembered = (table: PlayTable) =>
    (table.state.meta.reminders ?? []).map(({ on, text, ends }) => ({ on, text, ends }));
  const onTheTable = (text: string) => ({ on: 'table', text, ends: 'scenario' });
  /** The actions `location` itself offers Roland, without those of a card there (The Custodian). */
  const actionsOn = (table: PlayTable, location: InstanceId) =>
    table.board.cardActions(roland).filter(({ cardId }) => cardId === location);

  it.each<{ skill: 'intellect' | 'combat' }>([{ skill: 'intellect' }, { skill: 'combat' }])(
    'has Roland test $skill (4) to interview the subject in the Interview Room, as a Parley for one action',
    ({ skill }) => {
      const table = rolandsTurnAt(restrainingChamber, { cluesThere: 2 });

      table.useCardAction(roland, restrainingChamber);
      table.answerDecision(INTERVIEW_DECISION, `skill.${skill}`);

      expect(table.state.pending[0]?.skillTest).toMatchObject({ skill, difficulty: 4 });
      expect(table.board.investigator(roland).actions).toBe(2);
    },
  );

  it.each<Interview>([
    { result: 'pass', horror: 0, noted: 'the interview', remembers: [tasks.interviewedASubject] },
    { result: 'fail', horror: 2, noted: 'nothing', remembers: [] },
  ])(
    'leaves Roland with $horror horror and $noted remembered after his interview ends in a $result',
    ({ result, horror, remembers }) => {
      const table = rolandsTurnAt(restrainingChamber, { cluesThere: 2 });
      table.useCardAction(roland, restrainingChamber);
      table.answerDecision(INTERVIEW_DECISION, 'skill.intellect');

      table.resolveTest(result);
      if (result === 'fail') table.takeWounds(roland);

      expect(table.board.investigator(roland).horror).toBe(horror);
      expect(remembered(table)).toEqual(remembers.map(onTheTable));
    },
  );

  it.each<{ result: 'pass' | 'fail'; noted: string; remembers: readonly string[] }>([
    { result: 'pass', noted: 'the process', remembers: [tasks.foundTheProcess] },
    { result: 'fail', noted: 'nothing', remembers: [] },
  ])(
    'spends 2 of Roland’s 3 clues, 1 per investigator, at the Great Library, and remembers $noted after his intellect (3) test ends in a $result',
    ({ result, remembers }) => {
      const table = rolandsTurnAt(greatLibrary, { cluesThere: 4, rolandsClues: 3 });

      table.useCardAction(roland, greatLibrary);
      const test = table.state.pending[0]?.skillTest;
      table.resolveTest(result);

      expect(test).toMatchObject({ skill: 'intellect', difficulty: 3 });
      expect(table.board.investigator(roland).clues).toBe(1);
      expect(remembered(table)).toEqual(remembers.map(onTheTable));
    },
  );

  it('offers Roland no action at the Great Library with 1 clue, less than 1 per investigator', () => {
    const table = rolandsTurnAt(greatLibrary, { cluesThere: 4, rolandsClues: 1 });

    expect(actionsOn(table, greatLibrary)).toEqual([]);
  });

  it('remembers what year it is for two of Roland’s three actions at the Yithian Orrery with no clues left on it', () => {
    const table = rolandsTurnAt(yithianOrrery, { cluesThere: 0 });

    table.useCardAction(roland, yithianOrrery);

    expect(remembered(table)).toEqual([onTheTable(tasks.realizedWhatYearItIs)]);
    expect(table.board.investigator(roland).actions).toBe(1);
  });

  it.each<{ location: InstanceId; name: string }>([
    { location: yithianOrrery, name: 'the Yithian Orrery' },
    { location: laboratory, name: 'the Laboratory of the Great Race' },
  ])('offers Roland no action at $name while 1 clue is left on it', ({ location }) => {
    const table = rolandsTurnAt(location, { cluesThere: 1 });

    expect(actionsOn(table, location)).toEqual([]);
  });

  it.each<{ result: 'pass' | 'fail'; noted: string; remembers: readonly string[]; clues: number }>([
    { result: 'pass', noted: 'the device', remembers: [tasks.activatedTheDevice], clues: 0 },
    { result: 'fail', noted: 'nothing', remembers: [], clues: 1 },
  ])(
    'remembers $noted and leaves $clues clues on the cleared Laboratory after Roland’s agility (3) test there ends in a $result',
    ({ result, remembers, clues }) => {
      const table = rolandsTurnAt(laboratory, { cluesThere: 0 });

      table.useCardAction(roland, laboratory);
      const test = table.state.pending[0]?.skillTest;
      table.resolveTest(result);

      expect(test).toMatchObject({ skill: 'agility', difficulty: 3 });
      expect(remembered(table)).toEqual(remembers.map(onTheTable));
      expect(table.state.cards[laboratory]?.tokens.clue ?? 0).toBe(clues);
    },
  );

  it.each<{ cluesThere: number; difficulty: number }>([
    { cluesThere: 2, difficulty: 6 },
    { cluesThere: 0, difficulty: 4 },
  ])(
    'tests Roland’s combat against $difficulty in the Deconstruction Room with $cluesThere clues on it: 4 plus 1 for each',
    ({ cluesThere, difficulty }) => {
      const table = rolandsTurnAt(deconstructionRoom, { cluesThere });

      table.useCardAction(roland, deconstructionRoom);

      expect(table.state.pending[0]?.skillTest).toMatchObject({ skill: 'combat', difficulty });
    },
  );

  it.each<{ result: 'pass' | 'fail'; noted: string; remembers: readonly string[] }>([
    { result: 'pass', noted: 'the organ', remembers: [tasks.dissectedAnOrgan] },
    { result: 'fail', noted: 'nothing', remembers: [] },
  ])(
    'remembers $noted after Roland’s test in the Deconstruction Room ends in a $result',
    ({ result, remembers }) => {
      const table = rolandsTurnAt(deconstructionRoom, { cluesThere: 0 });
      table.useCardAction(roland, deconstructionRoom);

      table.resolveTest(result);

      expect(remembered(table)).toEqual(remembers.map(onTheTable));
    },
  );

  it('refuses the Orrery’s action a second time, as the table already remembers what year it is', () => {
    const table = rolandsTurnAt(yithianOrrery, { cluesThere: 0 });
    table.useCardAction(roland, yithianOrrery);
    table.adjustActions(roland, 1);

    const again = rejectionFrom(table.ctx, table.state, {
      type: 'UseCardAction',
      investigatorId: roland,
      cardId: yithianOrrery,
      action: 0,
    });

    expect(again).toMatchObject({ code: 'changesNothing' });
    expect(remembered(table)).toEqual([onTheTable(tasks.realizedWhatYearItIs)]);
  });
});

describe('The City of Archives cards that read the tasks, on Roland’s turn in the Interview Room after act 1', () => {
  const greatLibrary = instanceId(`${codes.greatLibrary}#1`);
  const laboratory = instanceId(`${codes.laboratoryOfTheGreatRace}#1`);
  const keeper = instanceId(`${codes.keeperOfTheGreatLibrary}#1`);
  const scientist = instanceId(`${codes.scientistOfYith}#1`);
  const cruelInterrogations = instanceId(`${codes.cruelInterrogations}#1`);
  const tasks = CITY_OF_ARCHIVES_TASKS;

  /**
   * Roland's turn in the Interview Room, the Keeper in the Great Library and the Scientist in the
   * Laboratory, with `facts` remembered on the table as the tasks' actions leave them.
   */
  function rolandsTurnRemembering(...facts: string[]): PlayTable {
    const table = startedTable('resist');
    table.play({ type: 'Advance', deck: 'act' });
    table.play({
      type: 'MoveCard',
      cardId: keeper,
      to: { kind: 'atLocation', locationId: greatLibrary },
    });
    table.play({
      type: 'MoveCard',
      cardId: scientist,
      to: { kind: 'atLocation', locationId: laboratory },
    });
    for (const fact of facts) table.play(rememberFact(fact));
    table.nextPhase();
    table.startTurn(roland);
    return table;
  }
  /** Which of aloof and hunter `enemy` has now; its other keywords are printed and never change. */
  const keywordsOf = (table: PlayTable, enemy: InstanceId) =>
    table.board
      .enemyStats(enemy)
      .keywords.map(({ name }) => name)
      .filter((name) => name === 'aloof' || name === 'hunter');

  type Hunts = { noted: string; facts: string[]; keywords: string[] };
  it.each<Hunts>([
    { noted: 'nothing', facts: [], keywords: ['aloof'] },
    {
      noted: 'the process found',
      facts: [tasks.foundTheProcess],
      keywords: ['hunter'],
    },
    {
      noted: 'what year it is',
      facts: [tasks.realizedWhatYearItIs],
      keywords: ['hunter'],
    },
    {
      noted: 'the device activated and an organ dissected, the Scientist’s two',
      facts: [tasks.activatedTheDevice, tasks.dissectedAnOrgan],
      keywords: ['aloof'],
    },
  ])(
    'gives the Keeper of the Great Library $keywords while the table remembers $noted',
    ({ facts, keywords }) => {
      const table = rolandsTurnRemembering(...facts);

      expect(keywordsOf(table, keeper)).toEqual(keywords);
    },
  );

  it.each<Hunts>([
    { noted: 'nothing', facts: [], keywords: ['aloof'] },
    {
      noted: 'the device activated',
      facts: [tasks.activatedTheDevice],
      keywords: ['hunter'],
    },
    {
      noted: 'an organ dissected',
      facts: [tasks.dissectedAnOrgan],
      keywords: ['hunter'],
    },
    {
      noted: 'the process found and what year it is, the Keeper’s two',
      facts: [tasks.foundTheProcess, tasks.realizedWhatYearItIs],
      keywords: ['aloof'],
    },
  ])(
    'gives the Scientist of Yith $keywords while the table remembers $noted',
    ({ facts, keywords }) => {
      const table = rolandsTurnRemembering(...facts);

      expect(keywordsOf(table, scientist)).toEqual(keywords);
    },
  );

  it('has the ready Keeper in the Great Library engage Roland there as he passes its intellect (3) test and finds the process', () => {
    const table = rolandsTurnRemembering();
    table.play({
      type: 'MoveInvestigator',
      investigatorId: roland,
      to: greatLibrary,
      ignoreConnections: true,
    });
    table.play({
      type: 'MoveTokens',
      token: 'clue',
      amount: 2,
      from: 'pool',
      to: { investigator: roland },
    });

    table.useCardAction(roland, greatLibrary);
    table.resolveTest('pass');

    expect(table.state.cards[keeper]?.zone).toEqual({ kind: 'engaged', investigatorId: roland });
  });

  /** Roland's draw of Cruel Interrogations, put on top of the encounter deck, its revelation resolving. */
  function rolandDrawsCruelInterrogations(table: PlayTable): void {
    table.play({
      type: 'MoveCard',
      cardId: cruelInterrogations,
      to: { kind: 'encounterDeck' },
      index: 0,
    });
    table.drawEncounterCard(roland);
    table.resolveRevelation(cruelInterrogations);
  }
  const surged = (table: PlayTable) => table.events.some(({ type }) => type === 'SurgeGained');

  it('puts Cruel Interrogations into Roland’s threat area without horror or surge while nobody has interviewed a subject', () => {
    const table = rolandsTurnRemembering(tasks.foundTheProcess);

    rolandDrawsCruelInterrogations(table);

    expect(table.state.cards[cruelInterrogations]?.zone).toEqual({
      kind: 'threatArea',
      investigatorId: roland,
    });
    expect(table.board.investigator(roland).horror).toBe(0);
    expect(surged(table)).toBe(false);
  });

  it('deals Roland 1 horror and gives Cruel Interrogations surge once the table remembers the interview', () => {
    const table = rolandsTurnRemembering(tasks.interviewedASubject);

    rolandDrawsCruelInterrogations(table);
    table.takeWounds(roland, { horror: 1 });

    expect(table.state.cards[cruelInterrogations]?.zone).toEqual({
      kind: 'threatArea',
      investigatorId: roland,
    });
    expect(table.board.investigator(roland).horror).toBe(1);
    expect(surged(table)).toBe(true);
  });

  it('forbids Roland the draw action with Cruel Interrogations in his threat area, not Daisy', () => {
    const table = rolandsTurnRemembering();

    rolandDrawsCruelInterrogations(table);

    expect(table.board.perInvestigator('forbidden')).toEqual({
      roland: { actions: ['draw'] },
      daisy: undefined,
    });
  });

  it.each<{ result: 'pass' | 'fail'; kept: boolean }>([
    { result: 'pass', kept: false },
    { result: 'fail', kept: true },
  ])(
    'keeps Cruel Interrogations in Roland’s threat area: $kept, after his willpower (2) test for an action ends in a $result',
    ({ result, kept }) => {
      const table = rolandsTurnRemembering();
      rolandDrawsCruelInterrogations(table);

      table.useCardAction(roland, cruelInterrogations);
      const asked = table.state.pending[0]?.skillTest;
      table.resolveTest(result);

      expect(asked).toMatchObject({ skill: 'willpower', difficulty: 2 });
      expect(table.state.cards[cruelInterrogations]?.zone.kind === 'threatArea').toBe(kept);
      expect(table.board.investigator(roland).actions).toBe(2);
    },
  );
});

describe('The City of Archives’ Custodian, at the Great Library with Roland on his turn there, Daisy elsewhere', () => {
  const greatLibrary = instanceId(`${codes.greatLibrary}#1`);
  const custodian = instanceId(`${codes.theCustodian}#1`);

  /**
   * Roland's turn at the Great Library with `rolandsClues` clues, The Custodian there with
   * `cluesOnIt` clues on it. Two investigators play, so it takes 2 clues to win it over.
   */
  function rolandMeetsTheCustodian({
    rolandsClues,
    cluesOnIt,
  }: {
    rolandsClues: number;
    cluesOnIt: number;
  }): PlayTable {
    const table = startedTable('resist');
    table.play({ type: 'Advance', deck: 'act' });
    table.play({
      type: 'MoveCard',
      cardId: custodian,
      to: { kind: 'atLocation', locationId: greatLibrary },
    });
    table.play({
      type: 'MoveInvestigator',
      investigatorId: roland,
      to: greatLibrary,
      ignoreConnections: true,
    });
    if (rolandsClues > 0)
      table.play({
        type: 'MoveTokens',
        token: 'clue',
        amount: rolandsClues,
        from: 'pool',
        to: { investigator: roland },
      });
    if (cluesOnIt > 0)
      table.play({
        type: 'MoveTokens',
        token: 'clue',
        amount: cluesOnIt,
        from: 'pool',
        to: { card: custodian },
      });
    table.nextPhase();
    table.startTurn(roland);
    return table;
  }

  it('has Roland test intellect (3) to converse with The Custodian, as a Parley for one action', () => {
    const table = rolandMeetsTheCustodian({ rolandsClues: 1, cluesOnIt: 0 });

    table.useCardAction(roland, custodian);

    expect(table.state.pending[0]?.skillTest).toMatchObject({ skill: 'intellect', difficulty: 3 });
    expect(table.board.investigator(roland).actions).toBe(2);
  });

  it('offers The Custodian’s Parley to Roland at the Great Library, not to Daisy in the Interview Room', () => {
    const table = rolandMeetsTheCustodian({ rolandsClues: 1, cluesOnIt: 0 });

    const offered = (investigator: typeof roland) =>
      table.board.cardActions(investigator).filter(({ cardId }) => cardId === custodian);
    expect(offered(roland)).toMatchObject([{ designator: 'parley' }]);
    expect(offered(daisy)).toEqual([]);
  });

  type Conversation = {
    result: 'pass' | 'fail';
    rolandsClues: number;
    cluesOnIt: number;
    onItAfter: number;
    rolandsAfter: number;
    where: string;
    zone: Zone;
  };
  it.each<Conversation>([
    {
      result: 'pass',
      rolandsClues: 2,
      cluesOnIt: 0,
      onItAfter: 1,
      rolandsAfter: 1,
      where: 'at the Great Library',
      zone: { kind: 'atLocation', locationId: greatLibrary },
    },
    {
      result: 'pass',
      rolandsClues: 2,
      cluesOnIt: 1,
      onItAfter: 2,
      rolandsAfter: 1,
      where: 'under Roland’s control',
      zone: { kind: 'playArea', investigatorId: roland },
    },
    {
      result: 'fail',
      rolandsClues: 2,
      cluesOnIt: 1,
      onItAfter: 1,
      rolandsAfter: 2,
      where: 'at the Great Library',
      zone: { kind: 'atLocation', locationId: greatLibrary },
    },
    {
      result: 'pass',
      rolandsClues: 0,
      cluesOnIt: 1,
      onItAfter: 1,
      rolandsAfter: 0,
      where: 'at the Great Library',
      zone: { kind: 'atLocation', locationId: greatLibrary },
    },
    // Only clues put on it by hand reach this: the game reads the clues on it, not whether one
    // was just placed.
    {
      result: 'pass',
      rolandsClues: 0,
      cluesOnIt: 2,
      onItAfter: 2,
      rolandsAfter: 0,
      where: 'under Roland’s control',
      zone: { kind: 'playArea', investigatorId: roland },
    },
  ])(
    'leaves The Custodian $where with $onItAfter clues on it after Roland, holding $rolandsClues clues, ends the test in a $result with $cluesOnIt on it',
    ({ result, rolandsClues, cluesOnIt, onItAfter, rolandsAfter, zone }) => {
      const table = rolandMeetsTheCustodian({ rolandsClues, cluesOnIt });
      table.useCardAction(roland, custodian);

      table.resolveTest(result);

      expect(table.state.cards[custodian]?.zone).toEqual(zone);
      expect(table.state.cards[custodian]?.tokens.clue ?? 0).toBe(onItAfter);
      expect(table.board.investigator(roland).clues).toBe(rolandsAfter);
    },
  );

  it('offers nobody The Custodian’s Parley once Roland controls it', () => {
    const table = rolandMeetsTheCustodian({ rolandsClues: 1, cluesOnIt: 1 });
    table.useCardAction(roland, custodian);

    table.resolveTest('pass');

    expect(table.board.cardActions(roland).filter(({ cardId }) => cardId === custodian)).toEqual(
      [],
    );
  });
});

describe('The City of Archives act 2, Restricted Access: three of the five tasks and The Custodian', () => {
  const yithianOrrery = instanceId(`${codes.yithianOrrery}#1`);
  const custodian = instanceId(`${codes.theCustodian}#1`);
  const tasks = CITY_OF_ARCHIVES_TASKS;
  const rolandTakesTheCustodian: Command = {
    type: 'MoveCard',
    cardId: custodian,
    to: { kind: 'playArea', investigatorId: roland },
  };
  const advanceAct: Command = { type: 'Advance', deck: 'act' };
  const currentAct = (table: PlayTable) => table.state.cards[table.state.act.current!]?.code;

  type Counted = { done: string; steps: Command[]; act: string; current: string };
  it.each<Counted>([
    {
      done: 'two tasks',
      steps: [rememberFact(tasks.foundTheProcess), rememberFact(tasks.dissectedAnOrgan)],
      act: 'act 2, Restricted Access',
      current: codes.restrictedAccess,
    },
    {
      done: 'three tasks',
      steps: [
        rememberFact(tasks.foundTheProcess),
        rememberFact(tasks.dissectedAnOrgan),
        rememberFact(tasks.activatedTheDevice),
      ],
      act: 'act 3, Repossession',
      current: codes.repossession,
    },
    {
      done: 'two tasks and Roland taking control of The Custodian',
      steps: [
        rememberFact(tasks.interviewedASubject),
        rememberFact(tasks.realizedWhatYearItIs),
        rolandTakesTheCustodian,
      ],
      act: 'act 3, Repossession',
      current: codes.repossession,
    },
    {
      done: 'Roland taking control of The Custodian and one task',
      steps: [rolandTakesTheCustodian, rememberFact(tasks.interviewedASubject)],
      act: 'act 2, Restricted Access',
      current: codes.restrictedAccess,
    },
  ])('has $act current after $done under act 2', ({ steps, current }) => {
    const table = startedTable('resist');
    table.play(advanceAct);

    for (const step of steps) table.play(step);

    expect(currentAct(table)).toBe(current);
  });

  it('advances to act 3 as Roland realizes what year it is at the Yithian Orrery, the third task', () => {
    const table = startedTable('resist');
    table.play(advanceAct);
    table.play(rememberFact(tasks.foundTheProcess));
    table.play(rememberFact(tasks.dissectedAnOrgan));
    table.play({
      type: 'MoveInvestigator',
      investigatorId: roland,
      to: yithianOrrery,
      ignoreConnections: true,
    });
    // The Orrery's action is offered only with no clues left on it.
    table.play({
      type: 'MoveTokens',
      token: 'clue',
      amount: table.state.cards[yithianOrrery]?.tokens.clue ?? 0,
      from: { card: yithianOrrery },
      to: 'pool',
    });
    table.nextPhase();
    table.startTurn(roland);

    table.useCardAction(roland, yithianOrrery);

    expect(currentAct(table)).toBe(codes.repossession);
  });

  it('advances to act 3 as Roland wins The Custodian over in the Great Library with two tasks done', () => {
    const greatLibrary = instanceId(`${codes.greatLibrary}#1`);
    const table = startedTable('resist');
    table.play(advanceAct);
    table.play(rememberFact(tasks.foundTheProcess));
    table.play(rememberFact(tasks.dissectedAnOrgan));
    table.play({
      type: 'MoveCard',
      cardId: custodian,
      to: { kind: 'atLocation', locationId: greatLibrary },
    });
    table.play({
      type: 'MoveInvestigator',
      investigatorId: roland,
      to: greatLibrary,
      ignoreConnections: true,
    });
    // Two investigators play: with 1 clue on it, Roland's clue is the second it asks for.
    table.play({
      type: 'MoveTokens',
      token: 'clue',
      amount: 1,
      from: 'pool',
      to: { card: custodian },
    });
    table.play({
      type: 'MoveTokens',
      token: 'clue',
      amount: 1,
      from: 'pool',
      to: { investigator: roland },
    });
    table.nextPhase();
    table.startTurn(roland);

    table.useCardAction(roland, custodian);
    table.resolveTest('pass');

    expect(table.state.cards[custodian]?.zone).toEqual({
      kind: 'playArea',
      investigatorId: roland,
    });
    expect(currentAct(table)).toBe(codes.repossession);
  });

  it('advances act 2 as it turns up with three tasks already on the table', () => {
    const table = startedTable('resist');
    table.play(rememberFact(tasks.interviewedASubject));
    table.play(rememberFact(tasks.foundTheProcess));
    table.play(rememberFact(tasks.dissectedAnOrgan));

    table.play(advanceAct);

    expect(currentAct(table)).toBe(codes.repossession);
  });
});

describe('The City of Archives’ Lost Humanity, drawn by Roland in the Interview Room', () => {
  const lostHumanity = instanceId(`${codes.lostHumanity}#1`);

  /** Roland's draw of Lost Humanity, put on top of the encounter deck, its willpower (5) test asked. */
  function rolandDrawsLostHumanity(): PlayTable {
    const table = startedTable('resist');
    table.play({
      type: 'MoveCard',
      cardId: lostHumanity,
      to: { kind: 'encounterDeck' },
      index: 0,
    });
    table.drawEncounterCard(roland);
    table.resolveRevelation(lostHumanity);
    return table;
  }

  it('tests Roland’s willpower against 5', () => {
    const table = rolandDrawsLostHumanity();

    expect(table.state.pending[0]?.skillTest).toMatchObject({ skill: 'willpower', difficulty: 5 });
  });

  it('has Roland remove the top 3 cards of his deck from the game after he fails by 3', () => {
    const table = rolandDrawsLostHumanity();

    table.resolveTest({ failedBy: 3 });

    expect(deferredCommands(table.events)).toMatchObject([
      { type: 'DiscardFromDeck', investigatorId: roland, amount: 3, removedFromGame: true },
    ]);
  });

  it('leaves Roland’s deck alone after he passes', () => {
    const table = rolandDrawsLostHumanity();

    table.resolveTest('pass');

    expect(deferredCommands(table.events)).toEqual([]);
  });

  it.each<{ result: 'pass' | 'fail'; answer: 'enough' | 'insane'; status: string }>([
    { result: 'pass', answer: 'enough', status: 'active' },
    { result: 'fail', answer: 'enough', status: 'active' },
    { result: 'pass', answer: 'insane', status: 'defeated' },
    { result: 'fail', answer: 'insane', status: 'defeated' },
  ])(
    'asks Roland after a $result whether fewer than 10 cards are left, and leaves him $status once he answers $answer',
    ({ result, answer, status }) => {
      const table = rolandDrawsLostHumanity();
      table.resolveTest(result);

      table.answerDecision(
        LOST_HUMANITY_DECISION,
        `scenario.theCityOfArchives.lostHumanity.${answer}`,
      );

      expect(table.state.investigators.find(({ id }) => id === roland)?.status).toBe(status);
    },
  );
});

describe('The City of Archives’ Captive Mind, drawn by Roland in the Interview Room', () => {
  const captiveMind = instanceId(`${codes.captiveMind}#1`);

  /** Roland's draw of Captive Mind, put on top of the encounter deck, its willpower (0) test asked. */
  function rolandDrawsCaptiveMind(): PlayTable {
    const table = startedTable('resist');
    table.play({
      type: 'MoveCard',
      cardId: captiveMind,
      to: { kind: 'encounterDeck' },
      index: 0,
    });
    table.drawEncounterCard(roland);
    table.resolveRevelation(captiveMind);
    return table;
  }

  it('tests Roland’s willpower against 0', () => {
    const table = rolandDrawsCaptiveMind();

    expect(table.state.pending[0]?.skillTest).toMatchObject({ skill: 'willpower', difficulty: 0 });
  });

  type Discard = { result: 'pass' | 'fail'; keep: number | 'testedSkillValue'; kept: string };

  it.each<Discard>([
    { result: 'pass', keep: 'testedSkillValue', kept: 'as many cards as his skill value' },
    { result: 'fail', keep: 0, kept: 'no card, an automatic failure making his skill value 0' },
  ])('has Roland discard his hand after a $result, keeping $kept', ({ result, keep }) => {
    const table = rolandDrawsCaptiveMind();

    table.resolveTest(result);

    expect(deferredCommands(table.events)).toMatchObject([
      { type: 'DiscardHandDownTo', investigatorId: roland, keep },
    ]);
  });
});

describe('The City of Archives’ Yithian Presence, drawn by Roland on his turn in the Interview Room (Restraining Chamber)', () => {
  const yithianPresence = instanceId(`${codes.yithianPresence}#1`);

  /** Roland's turn, Yithian Presence drawn from the top of the encounter deck and resolved. */
  function rolandWithYithianPresence(): PlayTable {
    const table = startedTable('resist');
    table.nextPhase();
    table.startTurn(roland);
    table.play({
      type: 'MoveCard',
      cardId: yithianPresence,
      to: { kind: 'encounterDeck' },
      index: 0,
    });
    table.drawEncounterCard(roland);
    table.resolveRevelation(yithianPresence);
    return table;
  }

  it('goes to Roland’s threat area and forbids nobody anything while no Yithian enemy is in play', () => {
    const table = rolandWithYithianPresence();

    expect(table.state.cards[yithianPresence]?.zone).toEqual({
      kind: 'threatArea',
      investigatorId: roland,
    });
    expect(table.board.perInvestigator('forbidden')).toEqual({
      roland: undefined,
      daisy: undefined,
    });
  });

  it('forbids Roland to investigate his location and to trigger action abilities once the Yithian Observer is in the Restraining Chamber, not Daisy beside him', () => {
    const table = rolandWithYithianPresence();

    // The Observer left for the victory display in setup ('resist'), so no table verb moves it.
    table.play({
      type: 'MoveCard',
      cardId: yithianObserver,
      to: { kind: 'atLocation', locationId: restrainingChamber },
    });

    expect(table.board.perInvestigator('forbidden')).toEqual({
      roland: { actions: ['trigger'], self: ['investigate'] },
      daisy: undefined,
    });
  });

  it('forbids Roland nothing with The Custodian, a Yithian asset and no enemy, in the Restraining Chamber', () => {
    const table = rolandWithYithianPresence();

    table.play({
      type: 'MoveCard',
      cardId: instanceId(`${codes.theCustodian}#1`),
      to: { kind: 'atLocation', locationId: restrainingChamber },
    });

    expect(table.board.investigator(roland).forbidden).toBeUndefined();
  });

  it('offers Roland no Parley with a Scholar from Yith engaged with him', () => {
    const table = rolandWithYithianPresence();
    const scholar = instanceId(`${codes.scholarFromYith}#1`);

    table.play({ type: 'MoveCard', cardId: scholar, to: engagedWith(roland) });

    expect(table.board.cardAction(roland, scholar, 0)).toBeUndefined();
  });

  it('is discarded for an action of Roland’s, who is told to choose and discard 2 cards from his hand', () => {
    const table = rolandWithYithianPresence();

    table.useCardAction(roland, yithianPresence);

    expect(deferredCommands(table.events)).toMatchObject([
      { type: 'DiscardFromHand', investigatorId: roland, amount: 2 },
    ]);
    expect(table.state.cards[yithianPresence]?.zone).toEqual({ kind: 'encounterDiscard' });
    expect(table.board.investigator(roland).actions).toBe(2);
  });
});

describe('The City of Archives Halls of Pnakotus, Roland in the Northern Corridors and Daisy in the Interview Room', () => {
  const northernCorridors = instanceId(`${codes.northernCorridors}#1`);
  const easternCorridors = instanceId(`${codes.easternCorridors}#1`);
  const westernCorridors = instanceId(`${codes.westernCorridors}#1`);

  /** The mythos phase over, Roland in the Northern Corridors; nobody's turn has begun. */
  function rolandInTheNorthernCorridors(): PlayTable {
    const table = startedTable('resist');
    table.play({
      type: 'MoveInvestigator',
      investigatorId: roland,
      to: northernCorridors,
      ignoreConnections: true,
    });
    table.nextPhase();
    return table;
  }
  /** Roland's answer to which other Halls of Pnakotus the move of the copy `from` takes him to. */
  const rolandPicks = (from: InstanceId, to: InstanceId) => answer(`pick:${from}`, to);

  it('moves Roland to the Eastern Corridors he picks of the two other copies, for a card from his hand and no action', () => {
    const table = rolandInTheNorthernCorridors();
    table.startTurn(roland);
    const actionsBefore = table.board.investigator(roland).actions;

    table.useCardAction(roland, northernCorridors);
    const offered = table.state.pending[0]?.options.map(({ id }) => id);
    table.play(rolandPicks(northernCorridors, easternCorridors));

    expect(offered).toEqual([westernCorridors, easternCorridors]);
    expect(table.board.locationOf(roland)).toBe(easternCorridors);
    expect(table.board.investigator(roland).actions).toBe(actionsBefore);
    expect(deferredCommands(table.events)).toMatchObject([
      { type: 'DiscardFromHand', investigatorId: roland, amount: 1 },
    ]);
  });

  it('lets Roland move on from the Eastern Corridors in the same turn, but not from the Northern Corridors a second time', () => {
    const table = rolandInTheNorthernCorridors();
    table.startTurn(roland);
    table.useCardAction(roland, northernCorridors);
    table.play(rolandPicks(northernCorridors, easternCorridors));

    table.useCardAction(roland, easternCorridors);
    table.play(rolandPicks(easternCorridors, northernCorridors));

    expect(table.board.locationOf(roland)).toBe(northernCorridors);
    expect(rejectionOf(() => table.useCardAction(roland, northernCorridors))).toMatchObject({
      code: 'cardActionLimitReached',
    });
  });

  it('refuses Roland the move during Daisy’s turn', () => {
    const table = rolandInTheNorthernCorridors();
    table.startTurn(daisy);

    expect(rejectionOf(() => table.useCardAction(roland, northernCorridors))).toMatchObject({
      code: 'cardActionConditionUnmet',
    });
  });
});

describe('The City of Archives Towers of Pnakotus, Roland on his turn there', () => {
  const towers = instanceId(`${codes.towersOfPnakotus}#1`);

  function rolandAtTheTowers(): PlayTable {
    const table = startedTable('resist');
    table.play({ type: 'Advance', deck: 'act' });
    table.play({
      type: 'MoveInvestigator',
      investigatorId: roland,
      to: towers,
      ignoreConnections: true,
    });
    table.nextPhase();
    table.startTurn(roland);
    return table;
  }

  it('tells him to discard, shuffle and draw 1 more than he discarded, for an action', () => {
    const table = rolandAtTheTowers();

    table.useCardAction(roland, towers);

    expect(deferredCommands(table.events)).toMatchObject([
      { type: 'DiscardAndRedraw', investigatorId: roland, extra: 1 },
    ]);
    expect(table.board.investigator(roland).actions).toBe(2);
  });

  it('refuses him a second time in the same turn', () => {
    const table = rolandAtTheTowers();
    table.useCardAction(roland, towers);

    expect(rejectionOf(() => table.useCardAction(roland, towers))).toMatchObject({
      code: 'cardActionLimitReached',
    });
  });

  it('stays his to take with Cruel Interrogations, as it is no draw action', () => {
    const table = rolandAtTheTowers();
    table.play({
      type: 'MoveCard',
      cardId: instanceId(`${codes.cruelInterrogations}#1`),
      to: { kind: 'threatArea', investigatorId: roland },
    });

    table.useCardAction(roland, towers);

    expect(deferredCommands(table.events)).toMatchObject([{ type: 'DiscardAndRedraw' }]);
  });
});

describe('The City of Archives’ Custodian as agendas 1 and 2 advance, put in the Deconstruction Room by act 1 (seed 1)', () => {
  const custodian = instanceId(`${codes.theCustodian}#1`);
  const greatLibrary = instanceId(`${codes.greatLibrary}#1`);
  const yithianOrrery = instanceId(`${codes.yithianOrrery}#1`);
  const advanceAgenda: Command = { type: 'Advance', deck: 'agenda' };
  /** `amount` clues from the pool on `location`. */
  const cluesOn = (location: InstanceId, amount: number): Command => ({
    type: 'MoveTokens',
    token: 'clue',
    amount,
    from: 'pool',
    to: { card: location },
  });

  it.each<{ agenda: string; reachIt: Command[] }>([
    { agenda: 'agenda 1', reachIt: [] },
    { agenda: 'agenda 2', reachIt: [advanceAgenda] },
  ])(
    'moves it to the Great Library, with 5 clues the location with the most, as $agenda advances',
    ({ reachIt }) => {
      const table = startedTable('resist');
      table.play({ type: 'Advance', deck: 'act' });
      for (const step of reachIt) table.play(step);
      table.play(cluesOn(greatLibrary, 5));

      table.play(advanceAgenda);

      expect(table.state.cards[custodian]?.zone).toEqual({
        kind: 'atLocation',
        locationId: greatLibrary,
      });
    },
  );

  it('asks the lead investigator, Roland, between the Great Library and the Yithian Orrery with 5 clues each', () => {
    const table = startedTable('resist');
    table.play({ type: 'Advance', deck: 'act' });
    table.play(cluesOn(greatLibrary, 5));
    table.play(cluesOn(yithianOrrery, 5));

    table.play(advanceAgenda);
    const asked = table.state.pending.map(({ decider, options }) => ({
      decider,
      locations: options.map(({ id }) => id),
    }));
    table.play(answer(`pick:${table.state.agenda.current}`, yithianOrrery));

    expect(asked).toEqual([
      { decider: { kind: 'lead' }, locations: [yithianOrrery, greatLibrary] },
    ]);
    expect(table.state.cards[custodian]?.zone).toEqual({
      kind: 'atLocation',
      locationId: yithianOrrery,
    });
  });

  it('leaves it in Roland’s play area once he controls it, and asks nobody between the two locations with 5 clues each', () => {
    const table = startedTable('resist');
    table.play({ type: 'Advance', deck: 'act' });
    table.play({
      type: 'MoveCard',
      cardId: custodian,
      to: { kind: 'playArea', investigatorId: roland },
    });
    table.play(cluesOn(greatLibrary, 5));
    table.play(cluesOn(yithianOrrery, 5));

    table.play(advanceAgenda);

    expect(table.state.cards[custodian]?.zone).toEqual({
      kind: 'playArea',
      investigatorId: roland,
    });
    expect(table.state.pending).toEqual([]);
  });

  it('leaves it set aside under act 1, before it is in play', () => {
    const table = startedTable('resist');

    table.play(advanceAgenda);

    expect(table.state.cards[custodian]?.zone).toEqual({ kind: 'setAside' });
  });

  it('asks Roland among all eleven locations in play once no location has a clue left', () => {
    const table = startedTable('resist');
    table.play({ type: 'Advance', deck: 'act' });
    // Whatever the setup and act 1 left on the revealed locations goes back to the pool.
    const held = Object.values(table.state.cards)
      .filter((card) => card.zone.kind === 'location' && (card.tokens.clue ?? 0) > 0)
      .map((card) => ({ id: card.id, clues: card.tokens.clue ?? 0 }));
    for (const { id, clues } of held)
      table.play({
        type: 'MoveTokens',
        token: 'clue',
        amount: clues,
        from: { card: id },
        to: 'pool',
      });

    table.play(advanceAgenda);
    const offered = table.state.pending[0]?.options.length;
    table.play(answer(`pick:${table.state.agenda.current}`, greatLibrary));

    expect(offered).toBe(11);
    expect(table.state.cards[custodian]?.zone).toEqual({
      kind: 'atLocation',
      locationId: greatLibrary,
    });
  });
});
