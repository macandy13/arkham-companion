import { optionId } from './ids';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  askedOnce,
  adjustStat,
  atLocation,
  blankAct,
  blankEnemy,
  blankLocation,
  checkInvariants,
  connectLocations,
  decisionId,
  disconnectLocations,
  encounterDeck,
  endScenario,
  engagedWith,
  execute,
  fixed,
  gainClues,
  handle,
  instanceId,
  investigatorId,
  leadDecides,
  mapId,
  moveLocationOnMap,
  newGame,
  placeTokens,
  PlayTable,
  resolutionId,
  self,
  skillTestDecision,
  whenAdvanced,
  whenTokensOnSelf,
  type AbilityEffect,
  type Command,
  type Decider,
  type Decision,
  type GameState,
  type InvestigatorId,
  type Zone,
  placeDoomOn,
  takeHorror,
} from './index';
import { cardOptionLabels, sameDecider } from './decisions';
import {
  answer,
  defeatingAttackOn,
  investigatorOf,
  pendingIds,
  rejectionFrom,
  stateAfter,
  tokensOf,
  withPendingDecisions,
} from '../test/utils';

const alice = investigatorId('alice');
const bob = investigatorId('bob');
const hall = instanceId('hall');
const cellarNorth = instanceId('cellar_north');
const cellarSouth = instanceId('cellar_south');
const ghoul = instanceId('ghoul');

/** Both cellars are this card, so a spawn at "Cellar" has two equally named locations to choose from. */
const cellarCard = blankLocation('cellar', { name: 'Cellar' });
const plainGhoul = blankEnemy('plain_ghoul');
/** A ghoul that spawns at a location named "Cellar". */
const cellarSpawnGhoul = blankEnemy('cellar_spawn_ghoul', {
  keywords: [{ name: 'spawn', detail: 'Cellar' }],
});

/** The hall with a cellar to its north and one to its south, all unrevealed. */
const hallAndCellars = newGame()
  .withLocation(hall, blankLocation('hall'))
  .withLocation(cellarNorth, cellarCard)
  .withLocation(cellarSouth, cellarCard)
  .withConnection(hall, cellarNorth)
  .withConnection(hall, cellarSouth);
const hallWithAlice = hallAndCellars.withInvestigator(alice, { locationId: hall });
const hallWithAliceAndBob = hallWithAlice.withInvestigator(bob, { locationId: hall });
const aliceInHallWithTwoClues = newGame()
  .withLocation(hall, blankLocation('hall'), { clues: 2 })
  .withInvestigator(alice, { locationId: hall });

const setAside: Zone = { kind: 'setAside' };

const gainResource: Command = {
  type: 'AdjustInvestigator',
  investigatorId: alice,
  token: 'resource',
  delta: 1,
};

describe('engagement choice', () => {
  const ghoulInHallWithAliceAndBob = hallWithAliceAndBob.withCard(
    ghoul,
    plainGhoul,
    atLocation(hall),
  );

  it('asks the lead investigator which investigator the enemy engages', () => {
    const { state } = ghoulInHallWithAliceAndBob.start();

    expect(state.pending).toMatchObject([
      {
        id: 'engage:ghoul',
        kind: 'chooseInvestigator',
        decider: { kind: 'lead' },
        options: [{ id: alice }, { id: bob }],
      },
    ]);
  });

  it('engages the investigator the players chose and clears the question', () => {
    const { context, state: asked } = ghoulInHallWithAliceAndBob.start();

    const after = stateAfter(context, asked, answer('engage:ghoul', alice));

    expect(after.cards[ghoul]?.zone).toEqual({ kind: 'engaged', investigatorId: alice });
    expect(after.pending).toEqual([]);
  });
});

describe('spawn choice', () => {
  const aliceInSouthCellar = hallAndCellars
    .withInvestigator(alice, { locationId: cellarSouth })
    .withCard(ghoul, cellarSpawnGhoul, setAside);

  it('asks the lead investigator which of two equally named locations the enemy spawns at', () => {
    const { context, state } = aliceInSouthCellar.start();

    const asked = stateAfter(context, state, { type: 'SpawnEnemy', enemyId: ghoul });

    expect(asked.pending).toMatchObject([
      {
        id: 'spawn:ghoul',
        kind: 'chooseLocation',
        subject: ghoul,
        decider: { kind: 'lead' },
        options: [{ id: cellarNorth }, { id: cellarSouth }],
      },
    ]);
  });

  it('spawns the enemy at the chosen location and engages the investigator there', () => {
    const { context, state } = aliceInSouthCellar.start();
    const asked = stateAfter(context, state, { type: 'SpawnEnemy', enemyId: ghoul });

    const after = stateAfter(context, asked, answer('spawn:ghoul', cellarSouth));

    expect(after.cards[ghoul]?.zone).toEqual({ kind: 'engaged', investigatorId: alice });
    expect(after.pending).toEqual([]);
  });
});

describe('pending decisions', () => {
  const { context, state: aliceInHall } = hallWithAlice.start();
  const pickReward: Decision = {
    id: decisionId('pick_reward'),
    kind: 'chooseOption',
    prompt: 'decision.pickReward',
    decider: { kind: 'group' },
    options: [
      { id: optionId('gain_resource'), label: 'Gain a resource', commands: [gainResource] },
      { id: optionId('nothing'), label: 'Nothing', commands: [] },
    ],
  };
  let asked: GameState;
  beforeEach(() => {
    asked = stateAfter(context, aliceInHall, {
      type: 'RequestDecision',
      decision: pickReward,
    });
  });

  it('rejects other commands', () => {
    const rejection = rejectionFrom(context, asked, placeDoomOn(hall, 1));

    expect(rejection).toEqual({ code: 'decisionPending', decisionId: 'pick_reward' });
  });

  it('allows manual adjustments', () => {
    const after = stateAfter(context, asked, {
      type: 'ManualAdjust',
      adjustment: { kind: 'tokens', cardId: hall, token: 'clue', delta: 1 },
    });

    expect(after.cards[hall]?.tokens.clue).toBe(1);
    expect(after.pending).toHaveLength(1);
  });

  it.each<{ name: string; command: Command; token: 'resource' | 'horror'; expected: number }>([
    {
      name: 'a resource spent on a card such as Hyperawareness',
      command: adjustStat('resource', -1, alice),
      token: 'resource',
      expected: 2,
    },
    {
      name: 'horror taken as a cost',
      command: adjustStat('horror', 1, alice),
      token: 'horror',
      expected: 1,
    },
  ])(
    'allows $name, as players pay costs while the game asks them something',
    ({ command, token, expected }) => {
      const { context: paying, state: aliceWithThreeResources } = hallAndCellars
        .withInvestigator(alice, { locationId: hall, sanity: 5, tokens: { resource: 3 } })
        .start();
      const testPending = stateAfter(paying, aliceWithThreeResources, {
        type: 'RequestDecision',
        decision: pickReward,
      });

      const after = stateAfter(paying, testPending, command);

      expect(tokensOf(after, alice)[token]).toBe(expected);
      expect(after.pending.map((decision) => decision.id)).toEqual(['pick_reward']);
    },
  );

  it('rejects horror that would defeat the investigator while a decision is pending', () => {
    const { context: paying, state: aliceOneHorrorFromInsanity } = hallAndCellars
      .withInvestigator(alice, { locationId: hall, sanity: 5, tokens: { horror: 4 } })
      .start();
    const testPending = stateAfter(paying, aliceOneHorrorFromInsanity, {
      type: 'RequestDecision',
      decision: pickReward,
    });

    const rejection = rejectionFrom(paying, testPending, adjustStat('horror', 1, alice));

    expect(rejection).toEqual({
      code: 'defeatWhileDecisionPending',
      investigatorId: alice,
      decisionId: 'pick_reward',
    });
  });

  it('takes horror that defeats the investigator while a drawn card waits for the players by hand', () => {
    const { context: paying, state: aliceOneHorrorFromInsanity } = hallAndCellars
      .withInvestigator(alice, { locationId: hall, sanity: 5, tokens: { horror: 4 } })
      .start();
    const drawnCardByHand = stateAfter(paying, aliceOneHorrorFromInsanity, {
      type: 'RequestDecision',
      decision: { ...pickReward, id: decisionId('do_it_by_hand'), kind: 'byHand' },
    });

    const after = stateAfter(paying, drawnCardByHand, adjustStat('horror', 1, alice));

    expect(investigatorOf(after, alice).status).toBe('defeated');
  });

  // The hall connects to both cellars on the builder's main map (`hallAndCellars`, top of file).
  it.each<{
    name: string;
    command: Command;
    board: (state: GameState) => unknown;
    expected: unknown;
  }>([
    {
      name: 'a connection added',
      command: connectLocations(cellarNorth, cellarSouth, mapId('main')),
      board: (state) => state.board.maps[mapId('main')]?.connections,
      expected: expect.arrayContaining([{ from: cellarNorth, to: cellarSouth, oneWay: false }]),
    },
    {
      name: 'a connection cut',
      command: disconnectLocations(hall, cellarSouth),
      board: (state) => state.board.maps[mapId('main')]?.connections,
      expected: [{ from: hall, to: cellarNorth, oneWay: false }],
    },
    {
      name: 'a location moved to another place on its map',
      command: moveLocationOnMap(hall, { column: 5, row: 5 }),
      board: (state) => state.board.maps[mapId('main')]?.layout[hall],
      expected: { column: 5, row: 5 },
    },
  ])(
    "allows $name, as the map is the players' to fix at any time",
    ({ command, board, expected }) => {
      const after = stateAfter(context, asked, command);

      expect(board(after)).toEqual(expected);
      expect(after.pending.map(({ id }) => id)).toEqual(['pick_reward']);
    },
  );

  it('runs the commands of the chosen option and clears the decision in one event list', () => {
    const { state, events } = execute(context, asked, answer('pick_reward', 'gain_resource'));

    expect(events.map((e) => e.type)).toEqual(['DecisionResolved', 'TokensChanged']);
    expect(tokensOf(state, alice).resource).toBe(6);
    expect(state.pending).toEqual([]);
  });

  it('runs nothing for an option without commands', () => {
    const { events } = execute(context, asked, answer('pick_reward', 'nothing'));

    expect(events.map((e) => e.type)).toEqual(['DecisionResolved']);
  });

  it('rejects an unknown decision', () => {
    const rejection = rejectionFrom(context, asked, answer('no_such_decision', 'nothing'));

    expect(rejection).toEqual({ code: 'unknownDecision', decisionId: 'no_such_decision' });
  });

  it('rejects an unknown option', () => {
    const rejection = rejectionFrom(context, asked, answer('pick_reward', 'no_such_option'));

    expect(rejection).toEqual({
      code: 'unknownOption',
      decisionId: 'pick_reward',
      optionId: 'no_such_option',
    });
  });

  it('keeps the decision when a consequence is rejected', () => {
    const overspend: Command = { ...gainResource, delta: -6 };
    const state = stateAfter(context, aliceInHall, {
      type: 'RequestDecision',
      decision: {
        ...pickReward,
        id: decisionId('overspend'),
        options: [{ id: optionId('spend_six'), label: 'Spend 6 resources', commands: [overspend] }],
      },
    });

    const rejection = rejectionFrom(context, state, answer('overspend', 'spend_six'));

    expect(rejection).toMatchObject({
      code: 'triggeredCommandRejected',
      command: 'AdjustInvestigator',
    });
    expect(state.pending.map((decision) => decision.id)).toEqual(['overspend']);
  });

  it('rejects a decision requested from outside while another is pending', () => {
    const rejection = rejectionFrom(context, asked, {
      type: 'RequestDecision',
      decision: pickReward,
    });

    expect(rejection).toEqual({ code: 'decisionPending', decisionId: 'pick_reward' });
  });

  it.each([
    { name: 'no options', options: [] },
    {
      name: 'a repeated option id',
      options: [
        { id: optionId('same'), label: 'One', commands: [] },
        { id: optionId('same'), label: 'Two', commands: [] },
      ],
    },
  ])('rejects a decision with $name', ({ options }) => {
    const rejection = rejectionFrom(context, aliceInHall, {
      type: 'RequestDecision',
      decision: { ...pickReward, options },
    });

    expect(rejection).toEqual({ code: 'invalidDecisionOptions', decisionId: 'pick_reward' });
  });
});

describe('questions still open as the scenario ends', () => {
  /** A page asking alice to discard a card at the table. */
  const discardByHand: Command = {
    type: 'RequestDecision',
    decision: {
      id: decisionId('discard_a_card'),
      kind: 'byHand',
      prompt: 'Discard a card.',
      decider: { kind: 'investigator', investigatorId: alice },
      options: [{ id: optionId('done'), label: 'Done', commands: [] }],
    },
  };

  it('takes back a page by hand once horror taken on it defeats alice, the last investigator', () => {
    const table = PlayTable.start(
      hallAndCellars.withInvestigator(alice, {
        locationId: hall,
        sanity: 5,
        tokens: { horror: 4 },
      }),
    );
    table.play(discardByHand);

    table.play(adjustStat('horror', 1, alice));

    expect(table.state.meta.ended).toBe(true);
    expect(table.state.pending).toEqual([]);
  });

  describe('asked by a clue that also ends it', () => {
    /** "If there is a clue here, (→R1). If there is a clue here, the lead must decide. Then place 1 doom here." */
    const vault = instanceId('vault');
    const vaultCard = blankLocation('vault', {
      abilities: [
        whenTokensOnSelf('clue', fixed(1), endScenario(resolutionId('R1'))),
        whenTokensOnSelf(
          'clue',
          fixed(1),
          leadDecides(decisionId('open_or_not'), 'Open the vault?', [
            { id: 'open', label: 'Open it', effects: [] },
            { id: 'leave', label: 'Leave it', effects: [] },
          ]),
          placeDoomOn(self(), 1),
        ),
      ],
    });

    const aliceAtTheVault = newGame()
      .withLocation(vault, vaultCard, { revealed: true })
      .withInvestigator(alice, { locationId: vault });
    /** The table right after the clue went on the vault. */
    const afterTheClue = () => {
      const table = PlayTable.start(aliceAtTheVault);
      table.play(placeTokens(vault, 'clue', 1));
      return table;
    };

    it('takes the question back', () => {
      const table = afterTheClue();

      expect(table.state.meta).toMatchObject({ ended: true, resolution: resolutionId('R1') });
      expect(table.events).toContainEqual({
        type: 'DecisionWithdrawn',
        decisionId: decisionId('open_or_not'),
      });
      expect(table.state.pending).toEqual([]);
    });

    it('takes back the page by hand open since before the clue too', () => {
      const table = PlayTable.start(aliceAtTheVault);
      table.play(discardByHand);

      table.play(placeTokens(vault, 'clue', 1));

      expect(table.events.filter(({ type }) => type === 'DecisionWithdrawn')).toHaveLength(2);
      expect(table.state.pending).toEqual([]);
    });

    it('does not place the doom behind the question when a clue is corrected afterwards', () => {
      const table = afterTheClue();

      table.play({
        type: 'ManualAdjust',
        adjustment: { kind: 'tokens', cardId: vault, token: 'clue', delta: 1 },
      });

      expect(table.state.cards[vault]?.tokens).toEqual({ clue: 2 });
    });
  });
});

describe('counts the answer confirms', () => {
  const { context, state: aliceInHall } = hallWithAlice.start();
  /** "Take 2 horror", which the players may lower; the option's command takes the answered horror. */
  const takeHorror: Decision = {
    id: decisionId('take_horror'),
    kind: 'confirm',
    prompt: 'decision.takeHorror',
    decider: { kind: 'investigator', investigatorId: alice },
    options: [
      {
        id: optionId('take'),
        label: 'Take horror',
        commands: [
          {
            type: 'AdjustInvestigator',
            investigatorId: alice,
            token: 'horror',
            delta: { answer: 'horror' },
          },
        ],
        amounts: { horror: { default: 2, min: 0 } },
      },
      {
        id: optionId('take_unranged'),
        label: 'Take horror without a range',
        commands: [
          {
            type: 'AdjustInvestigator',
            investigatorId: alice,
            token: 'horror',
            delta: { answer: 'horror' },
          },
        ],
      },
    ],
  };
  const asked = stateAfter(context, aliceInHall, { type: 'RequestDecision', decision: takeHorror });

  it.each([
    { name: 'the answered count', amounts: { horror: 1 }, horror: 1 },
    { name: 'the default when the answer leaves it out', amounts: undefined, horror: 2 },
  ])('fills in $name', ({ amounts, horror }) => {
    const after = stateAfter(context, asked, {
      type: 'ResolveDecision',
      decisionId: decisionId('take_horror'),
      optionId: optionId('take'),
      ...(amounts ? { amounts } : {}),
    });

    expect(tokensOf(after, alice).horror).toBe(horror);
  });

  it('rejects an option that names a count without a range for it', () => {
    const rejection = rejectionFrom(context, asked, answer('take_horror', 'take_unranged'));

    expect(rejection).toEqual({
      code: 'amountNotAdjustable',
      decisionId: 'take_horror',
      optionId: 'take_unranged',
      name: 'horror',
    });
  });
});

describe('skill test result', () => {
  const { context, state: aliceInHall } = aliceInHallWithTwoClues.start();
  const test = { skill: 'intellect', difficulty: 3 } as const;
  const decision = skillTestDecision(
    {
      id: decisionId('investigate_hall'),
      prompt: 'decision.skillTest',
      decider: { kind: 'lead' },
      test,
    },
    {
      onPass: [{ type: 'DiscoverClues', investigatorId: alice, locationId: hall, amount: 1 }],
      onFail: [takeHorror(1, alice)],
    },
  );
  const asked = stateAfter(context, aliceInHall, { type: 'RequestDecision', decision });

  it('describes the test to resolve', () => {
    expect(asked.pending).toMatchObject([{ kind: 'skillTestResult', skillTest: test }]);
  });

  it('discovers a clue when the test is passed', () => {
    const after = stateAfter(context, asked, answer('investigate_hall', 'pass'));

    expect(tokensOf(after, alice).clue).toBe(1);
    expect(after.cards[hall]?.tokens.clue).toBe(1);
  });

  it('adds one horror when the test is failed', () => {
    const after = stateAfter(context, asked, answer('investigate_hall', 'fail'));

    expect(tokensOf(after, alice).horror).toBe(1);
    expect(tokensOf(after, alice).clue).toBe(0);
  });
});

describe('skill test outcome record', () => {
  const { context, state: aliceInHall } = aliceInHallWithTwoClues.start();
  const test = { skill: 'intellect', difficulty: 3 } as const;
  const decision = skillTestDecision(
    {
      id: decisionId('investigate_hall'),
      prompt: 'decision.skillTest',
      subject: hall,
      decider: { kind: 'investigator', investigatorId: alice },
      test,
    },
    {
      onPass: [{ type: 'DiscoverClues', investigatorId: alice, locationId: hall, amount: 1 }],
      onFail: [takeHorror(1, alice)],
    },
  );
  const asked = stateAfter(context, aliceInHall, { type: 'RequestDecision', decision });

  it.each([
    {
      option: 'pass',
      recorded: {
        type: 'SkillTestResolved',
        decisionId: 'investigate_hall',
        investigatorId: alice,
        subject: hall,
        skillTest: test,
        outcome: 'pass',
      },
    },
    {
      option: 'fail',
      recorded: {
        type: 'SkillTestResolved',
        decisionId: 'investigate_hall',
        investigatorId: alice,
        subject: hall,
        skillTest: test,
        outcome: 'fail',
      },
    },
  ])('records "$option" right after the answer', ({ option, recorded }) => {
    const events = handle(context, asked, answer('investigate_hall', option));

    expect(events.slice(0, 2)).toEqual([
      { type: 'DecisionResolved', decisionId: 'investigate_hall', optionId: option },
      recorded,
    ]);
  });

  it('records no investigator or subject for a test the lead answers about no card', () => {
    const leadTest = skillTestDecision(
      {
        id: decisionId('lead_test'),
        prompt: 'decision.skillTest',
        decider: { kind: 'lead' },
        test,
      },
      { onPass: [], onFail: [] },
    );
    const leadAsked = stateAfter(context, aliceInHall, {
      type: 'RequestDecision',
      decision: leadTest,
    });

    expect(handle(context, leadAsked, answer('lead_test', 'pass'))).toEqual([
      { type: 'DecisionResolved', decisionId: 'lead_test', optionId: 'pass' },
      { type: 'SkillTestResolved', decisionId: 'lead_test', skillTest: test, outcome: 'pass' },
    ]);
  });

  it('records the margin the answer gives', () => {
    const events = handle(context, asked, { ...answer('investigate_hall', 'pass'), margin: 2 });

    expect(events).toContainEqual(
      expect.objectContaining({ type: 'SkillTestResolved', outcome: 'pass', margin: 2 }),
    );
  });

  it.each([-1, 1.5])('rejects a margin of %s', (margin) => {
    const rejection = rejectionFrom(context, asked, {
      ...answer('investigate_hall', 'fail'),
      margin,
    });

    expect(rejection).toEqual({ code: 'invalidMargin', decisionId: 'investigate_hall', margin });
  });

  it('records the clues the pass discovers', () => {
    const events = handle(context, asked, answer('investigate_hall', 'pass'));

    expect(events).toContainEqual({
      type: 'CluesDiscovered',
      investigatorId: alice,
      locationId: hall,
      amount: 1,
    });
  });

  it('records nothing for a decision that is not a skill test', () => {
    const question: Decision = {
      id: decisionId('open_the_door'),
      kind: 'confirm',
      prompt: 'decision.confirm',
      decider: { kind: 'lead' },
      options: [{ id: optionId('yes'), label: 'decision.yes', commands: [] }],
    };
    const events = handle(
      context,
      stateAfter(context, aliceInHall, {
        type: 'RequestDecision',
        decision: question,
      }),
      answer('open_the_door', 'yes'),
    );

    expect(events.map((event) => event.type)).toEqual(['DecisionResolved']);
  });

  it('rejects a margin for a decision that is not a skill test', () => {
    const question: Decision = {
      id: decisionId('open_the_door'),
      kind: 'confirm',
      prompt: 'decision.confirm',
      decider: { kind: 'lead' },
      options: [{ id: optionId('yes'), label: 'decision.yes', commands: [] }],
    };
    const doorAsked = stateAfter(context, aliceInHall, {
      type: 'RequestDecision',
      decision: question,
    });

    const rejection = rejectionFrom(context, doorAsked, {
      ...answer('open_the_door', 'yes'),
      margin: 1,
    });

    expect(rejection).toEqual({ code: 'marginNotApplicable', decisionId: 'open_the_door' });
  });

  it('refuses a clue split for an option that spends no clues as a group', () => {
    const question: Decision = {
      id: decisionId('open_the_door'),
      kind: 'chooseOption',
      prompt: 'Open the door?',
      decider: { kind: 'lead' },
      options: [{ id: optionId('yes'), label: 'decision.yes', commands: [] }],
    };
    const doorAsked = stateAfter(context, aliceInHall, {
      type: 'RequestDecision',
      decision: question,
    });

    const rejection = rejectionFrom(context, doorAsked, {
      ...answer('open_the_door', 'yes'),
      spend: [{ investigatorId: alice, amount: 1 }],
    });

    expect(rejection).toEqual({
      code: 'clueSplitNotAsked',
      decisionId: 'open_the_door',
      optionId: 'yes',
    });
  });
});

describe('decisions raised by card abilities', () => {
  const firstAct = instanceId('first_act');
  /** "The lead investigator may gain 1 resource", as a yes/no question. */
  const offerResource = leadDecides(decisionId('offer_resource'), 'decision.applyForcedEffect', [
    {
      id: 'yes',
      label: 'decision.yes',
      effects: [
        {
          type: 'AdjustInvestigator',
          investigatorId: { ref: 'lead' },
          token: 'resource',
          delta: 1,
        },
      ],
    },
    { id: 'no', label: 'decision.no', effects: [] },
  ]);
  const offerAgain = leadDecides(decisionId('offer_again'), 'decision.applyForcedEffect', [
    { id: 'yes', label: 'decision.yes', effects: [] },
  ]);
  /** Alice in the hall; the first act's reverse side runs `effects`, a second act follows it. */
  const offeringTable = (...effects: AbilityEffect[]) =>
    hallWithAlice
      .withAct(firstAct, blankAct('offering_act', { abilities: [whenAdvanced(...effects)] }))
      .withAct(instanceId('second_act'), blankAct('second_act'));

  it('lets a card ability ask the players', () => {
    const { context, state } = offeringTable(offerResource).start();

    const asked = stateAfter(context, state, { type: 'Advance', deck: 'act' });

    expect(asked.pending.map((decision) => decision.id)).toEqual(['offer_resource']);
  });

  it('asks the second question of an ability only once the first is answered', () => {
    const { context, state } = offeringTable(offerResource, offerAgain).start();
    const asked = stateAfter(context, state, { type: 'Advance', deck: 'act' });

    const answered = stateAfter(context, asked, answer('offer_resource', 'no'));

    expect(asked.pending.map((decision) => decision.id)).toEqual(['offer_resource']);
    expect(answered.pending.map((decision) => decision.id)).toEqual(['offer_again']);
  });

  it('asks the lead once for a choice with an option on each investigator, then gives alice and bob 1 clue each', () => {
    const offerEach = leadDecides(decisionId('offer_each'), 'decision.applyForcedEffect', [
      { id: 'yes', label: 'decision.yes', effects: [gainClues(1, { ref: 'eachInvestigator' })] },
    ]);
    const { context, state } = hallWithAliceAndBob
      .withAct(firstAct, blankAct('offering_act', { abilities: [whenAdvanced(offerEach)] }))
      .withAct(instanceId('second_act'), blankAct('second_act'))
      .start();
    const asked = stateAfter(context, state, { type: 'Advance', deck: 'act' });

    const answered = stateAfter(context, asked, answer('offer_each', 'yes'));

    expect(asked.pending.map((decision) => decision.id)).toEqual(['offer_each']);
    expect(answered.pending).toEqual([]);
    expect(tokensOf(answered, alice).clue).toBe(1);
    expect(tokensOf(answered, bob).clue).toBe(1);
  });

  it('asks once for bob and carol defeated before the answer, and again for dave defeated after it', () => {
    const [carol, dave] = [investigatorId('carol'), investigatorId('dave')];
    const { context, state } = hallWithAliceAndBob
      .withInvestigator(carol, { locationId: hall })
      .withInvestigator(dave, { locationId: hall })
      .withAct(
        firstAct,
        blankAct('mourning_act', {
          abilities: [{ window: { on: 'eliminated' }, effects: [askedOnce(offerResource)] }],
        }),
      )
      .start();
    const attacked = withPendingDecisions(state, defeatingAttackOn(bob), defeatingAttackOn(carol));

    const bothDefeated = stateAfter(
      context,
      attacked,
      answer('attack_on_bob', 'defeated'),
      answer('attack_on_carol', 'defeated'),
    );
    const answered = stateAfter(context, bothDefeated, answer('offer_resource', 'no'));
    const daveDefeated = stateAfter(context, answered, {
      type: 'DefeatInvestigator',
      investigatorId: dave,
    });

    expect(pendingIds(bothDefeated)).toEqual(['offer_resource']);
    expect(answered.pending).toEqual([]);
    expect(pendingIds(daveDefeated)).toEqual(['offer_resource']);
  });

  it('asks a decision an ability raises again once its open copy is answered', () => {
    const { context, state } = offeringTable(offerResource).start();
    const offerResourceDecision: Decision = {
      id: decisionId('offer_resource'),
      kind: 'confirm',
      prompt: 'decision.applyForcedEffect',
      decider: { kind: 'lead' },
      options: [{ id: optionId('yes'), label: 'decision.yes', commands: [gainResource] }],
    };
    const advanceFirst: Decision = {
      id: decisionId('advance_first'),
      kind: 'confirm',
      prompt: 'decision.applyForcedEffect',
      decider: { kind: 'lead' },
      options: [
        {
          id: optionId('yes'),
          label: 'decision.yes',
          commands: [{ type: 'Advance', deck: 'act' }],
        },
      ],
    };
    const bothAsked = withPendingDecisions(state, offerResourceDecision, advanceFirst);

    const advanced = stateAfter(context, bothAsked, answer('advance_first', 'yes'));
    const firstAnswered = stateAfter(context, advanced, answer('offer_resource', 'yes'));
    const bothAnswered = stateAfter(context, firstAnswered, answer('offer_resource', 'yes'));

    expect(pendingIds(advanced)).toEqual(['offer_resource']);
    expect(pendingIds(firstAnswered)).toEqual(['offer_resource']);
    expect(bothAnswered.pending).toEqual([]);
    expect(tokensOf(bothAnswered, alice).resource - tokensOf(bothAsked, alice).resource).toBe(2);
  });
});

describe('pending decision invariants', () => {
  const { context, state: aliceInHall } = hallWithAlice.start();
  /** What the rules do between the windows: refused while anything is asked. */
  const blocked: Command[] = [
    { type: 'MoveHunters' },
    { type: 'DrawCard', investigatorId: alice, from: encounterDeck },
    { type: 'Advance', deck: 'agenda' },
  ];
  /** What a card does to the board: refused unless the question stands at a player window. */
  const boardSteps: Command[] = [
    placeDoomOn(hall, 1),
    gainClues(1, alice),
    { type: 'RevealLocation', locationId: hall },
  ];
  const decisions: { name: string; decision: Decision }[] = [
    {
      name: 'a confirm with one option and no commands',
      decision: {
        id: decisionId('confirm_noop'),
        kind: 'confirm',
        prompt: 'decision.confirm',
        decider: { kind: 'group' },
        options: [{ id: optionId('ok'), label: 'OK', commands: [] }],
      },
    },
    {
      name: 'a location choice with two options',
      decision: {
        id: decisionId('choose_cellar'),
        kind: 'chooseLocation',
        prompt: 'decision.chooseCellar',
        decider: { kind: 'lead' },
        options: [
          { id: optionId('north'), label: 'North cellar', target: cellarNorth, commands: [] },
          { id: optionId('south'), label: 'South cellar', target: cellarSouth, commands: [] },
        ],
      },
    },
    {
      name: 'an option choice whose options change state',
      decision: {
        id: decisionId('choose_boon'),
        kind: 'chooseOption',
        prompt: 'decision.chooseBoon',
        decider: { kind: 'group' },
        options: [
          { id: optionId('resource'), label: 'Resource', commands: [gainResource] },
          { id: optionId('horror'), label: 'Horror', commands: [takeHorror(1, alice)] },
        ],
      },
    },
    {
      name: 'a skill test result with consequences',
      decision: skillTestDecision(
        {
          id: decisionId('test_willpower'),
          prompt: 'decision.skillTest',
          decider: { kind: 'lead' },
          test: { skill: 'willpower', difficulty: 2 },
        },
        { onPass: [gainResource], onFail: [takeHorror(1, alice)] },
      ),
    },
  ];

  it.each(decisions)('keeps $name pending when another command is rejected', ({ decision }) => {
    const asked = stateAfter(context, aliceInHall, {
      type: 'RequestDecision',
      decision,
    });

    const rejections = blocked.map((command) => rejectionFrom(context, asked, command).code);

    expect(rejections).toEqual(blocked.map(() => 'decisionPending'));
    expect(asked.pending).toEqual([decision]);
  });

  /** Every decision above but the skill test, which stands at a player window. */
  const insideAResolution = decisions.filter(({ decision }) => decision.kind !== 'skillTestResult');

  it.each([...insideAResolution])('refuses a board step while $name is asked', ({ decision }) => {
    const asked = stateAfter(context, aliceInHall, { type: 'RequestDecision', decision });

    const rejections = boardSteps.map((command) => rejectionFrom(context, asked, command).code);

    expect(rejections).toEqual(boardSteps.map(() => 'decisionPending'));
  });

  it('takes a step on the board in the player windows of a skill test, which stays asked', () => {
    const willpowerTest = skillTestDecision(
      {
        id: decisionId('test_willpower'),
        prompt: 'decision.skillTest',
        decider: { kind: 'lead' },
        test: { skill: 'willpower', difficulty: 2 },
      },
      { onPass: [gainResource], onFail: [takeHorror(1, alice)] },
    );
    const asked = stateAfter(context, aliceInHall, {
      type: 'RequestDecision',
      decision: willpowerTest,
    });

    const after = stateAfter(context, asked, placeDoomOn(hall, 1));

    expect(after.cards[hall]!.tokens.doom).toBe(1);
    expect(after.pending).toEqual([willpowerTest]);
  });

  it.each(decisions)('clears $name whichever option resolves it', ({ decision }) => {
    const asked = stateAfter(context, aliceInHall, {
      type: 'RequestDecision',
      decision,
    });

    const results = decision.options.map((option) =>
      stateAfter(context, asked, answer(decision.id, option.id)),
    );

    expect(results.map((state) => state.pending)).toEqual(decision.options.map(() => []));
    expect(results.flatMap((state) => checkInvariants(state))).toEqual([]);
  });
});

describe('who answers', () => {
  const { context, state: aliceAndBobInHall } = hallWithAliceAndBob.start();
  /** Alice and bob in the hall, bob made the lead, then asked `decider`'s decision. */
  const askedBy = (decider: Decider, ...before: Command[]): GameState =>
    stateAfter(
      context,
      aliceAndBobInHall,
      { type: 'SetLeadInvestigator', investigatorId: bob },
      ...before,
      {
        type: 'RequestDecision',
        decision: {
          id: decisionId('pick_reward'),
          kind: 'chooseOption',
          prompt: 'decision.pickReward',
          decider,
          options: [
            { id: optionId('gain_resource'), label: 'Gain a resource', commands: [gainResource] },
          ],
        },
      },
    );
  const answerBy = (answeredBy?: InvestigatorId): Command => ({
    ...answer('pick_reward', 'gain_resource'),
    ...(answeredBy === undefined ? {} : { answeredBy }),
  });
  const aliceDecides: Decider = { kind: 'investigator', investigatorId: alice };

  it.each<{ decider: Decider; answeredBy?: InvestigatorId }>([
    { decider: aliceDecides, answeredBy: alice },
    { decider: { kind: 'lead' }, answeredBy: bob },
    { decider: { kind: 'group' }, answeredBy: bob },
    { decider: aliceDecides, answeredBy: undefined },
  ])('accepts $answeredBy answering for $decider.kind', ({ decider, answeredBy }) => {
    expect(stateAfter(context, askedBy(decider), answerBy(answeredBy)).pending).toEqual([]);
  });

  it.each<{ decider: Decider; answeredBy: InvestigatorId }>([
    { decider: aliceDecides, answeredBy: bob },
    { decider: { kind: 'lead' }, answeredBy: alice },
    { decider: { kind: 'group' }, answeredBy: investigatorId('carol') },
  ])('rejects $answeredBy answering for $decider.kind', ({ decider, answeredBy }) => {
    expect(rejectionFrom(context, askedBy(decider), answerBy(answeredBy))).toEqual({
      code: 'notTheDecider',
      decisionId: 'pick_reward',
      answeredBy,
      decider,
    });
  });

  it('rejects a defeated investigator answering for the group', () => {
    const aliceDefeated: Command = takeHorror(6, alice);
    const decider: Decider = { kind: 'group' };

    expect(rejectionFrom(context, askedBy(decider, aliceDefeated), answerBy(alice))).toEqual({
      code: 'notTheDecider',
      decisionId: 'pick_reward',
      answeredBy: alice,
      decider,
    });
  });
});

describe('cardOptionLabels', () => {
  const ghoulMinion = blankEnemy('ghoul_minion', { name: 'Ghoul Minion' });
  const swarmOfRats = blankEnemy('swarm_of_rats', { name: 'Swarm of Rats' });
  /** The hall (named "Hall") and two locations both named "Cellar", with alice in the hall. */
  const table = newGame()
    .withLocation(hall, blankLocation('hall', { name: 'Hall' }))
    .withLocation(cellarNorth, cellarCard)
    .withLocation(cellarSouth, cellarCard)
    .withInvestigator(alice, { locationId: hall });

  it.each([
    {
      name: 'names each card by its printed name when the names differ',
      cards: [
        { id: 'ghoul_in_hall', card: ghoulMinion, zone: atLocation(hall) },
        { id: 'rats_in_hall', card: swarmOfRats, zone: atLocation(hall) },
      ],
      expected: ['Ghoul Minion', 'Swarm of Rats'],
    },
    {
      name: 'adds the location to copies of one enemy',
      cards: [
        { id: 'ghoul_in_hall', card: ghoulMinion, zone: atLocation(hall) },
        { id: 'ghoul_in_cellar', card: ghoulMinion, zone: atLocation(cellarNorth) },
      ],
      expected: ['Ghoul Minion (Hall)', 'Ghoul Minion (Cellar)'],
    },
    {
      name: "counts an engaged enemy as at its investigator's location",
      cards: [
        { id: 'ghoul_on_alice', card: ghoulMinion, zone: engagedWith(alice) },
        { id: 'ghoul_in_cellar', card: ghoulMinion, zone: atLocation(cellarNorth) },
      ],
      expected: ['Ghoul Minion (Hall)', 'Ghoul Minion (Cellar)'],
    },
    {
      name: 'numbers copies of one enemy at one location',
      cards: [
        { id: 'first_ghoul', card: ghoulMinion, zone: atLocation(hall) },
        { id: 'second_ghoul', card: ghoulMinion, zone: atLocation(hall) },
      ],
      expected: ['Ghoul Minion (Hall) 1', 'Ghoul Minion (Hall) 2'],
    },
  ])('$name', ({ cards, expected }) => {
    const { context, state } = cards
      .reduce((game, { id, card, zone }) => game.withCard(instanceId(id), card, zone), table)
      .start();

    const labels = cardOptionLabels(
      context,
      state,
      cards.map(({ id }) => instanceId(id)),
    );

    expect(labels).toEqual(expected);
  });

  it('numbers locations with one name', () => {
    const { context, state } = table.start();

    expect(cardOptionLabels(context, state, [cellarNorth, cellarSouth])).toEqual([
      'Cellar 1',
      'Cellar 2',
    ]);
  });
});

describe('sameDecider', () => {
  const alice = { kind: 'investigator', investigatorId: investigatorId('alice') } as const;
  const bob = { kind: 'investigator', investigatorId: investigatorId('bob') } as const;
  const lead = { kind: 'lead' } as const;
  const group = { kind: 'group' } as const;

  it.each([
    { one: alice, other: alice, same: true },
    { one: alice, other: bob, same: false },
    { one: alice, other: lead, same: false },
    { one: lead, other: alice, same: false },
    { one: lead, other: lead, same: true },
    { one: lead, other: group, same: false },
    { one: group, other: group, same: true },
  ])(
    '$one.kind $one.investigatorId and $other.kind $other.investigatorId: $same',
    ({ one, other, same }) => {
      expect(sameDecider(one, other)).toBe(same);
    },
  );
});
