import { describe, expect, it } from 'vitest';
import {
  campaignContext,
  campaignMember,
  campaignRejectionOf,
  makeCampaignLog,
  roland,
  startedCampaign,
  stateAfter,
} from '../../test/utils';
import {
  beneath,
  blankAct,
  eachInPlay,
  atLocation,
  eachInZone,
  engagedWith,
  fixed,
  onlyCopy,
  outOfGame,
  pursuit,
  scenarioDeck,
  scenarioDeckName,
  setAside,
  thereAre,
  victoryDisplay,
  type AbilityCondition,
  blankAgenda,
  blankEnemy,
  cardCode,
  blankLocation,
  campaign,
  CUSTOM_SCENARIO,
  endScenario,
  instanceId,
  investigatorCode,
  investigatorId,
  locationWithMost,
  newGame,
  resolutionId,
  scenarioId,
  supplyId,
  trait,
  whenAdvanced,
  type CampaignCommand,
  type Command,
  type ProposedChange,
  type InvestigatorId,
  type ResolutionId,
  type ResolutionStep,
  type LeftCondition,
  type ScenarioResolutions,
  takeDamage,
  takeHorror,
  type Difficulty,
  type Zone,
  eachInvestigator,
} from '../index';

const alice = investigatorId('alice');
const bob = investigatorId('bob');
const study = instanceId('study');
/** The card codes the campaign log knows alice and bob by. */
const aliceCode = investigatorCode('alice');
const bobCode = investigatorCode('bob');

/** The resolutions the scenarios below end with. */
const r1 = resolutionId('R1');
const r3 = resolutionId('R3');
const r9 = resolutionId('R9');

const endWith = (resolution: ResolutionId): Command => ({ type: 'EndScenario', resolution });
const resign = (investigator: InvestigatorId): Command => ({
  type: 'Resign',
  investigatorId: investigator,
});
const startTurn = (investigator: InvestigatorId): Command => ({
  type: 'StartTurn',
  investigatorId: investigator,
});

/** Alice (the lead) and bob in the study, each with 8 health and 6 sanity. */
const table = newGame()
  .withLocation(study, blankLocation('study'))
  .withInvestigator(alice, {
    locationId: study,
    health: 8,
    sanity: 6,
  })
  .withInvestigator(bob, {
    locationId: study,
    health: 8,
    sanity: 6,
  });

describe('proposeResolution', () => {
  it('turns the steps of the resolution the game ended with into campaign commands', () => {
    const resolutions: ScenarioResolutions = {
      byId: {
        [r1]: [
          { kind: 'record', key: 'houseStillStanding', value: { kind: 'flag', value: false } },
          { kind: 'addChaosToken', token: 'cultist' },
          { kind: 'removeChaosToken', token: '-1' },
          { kind: 'addTrauma', to: 'lead', trauma: 'mental', amount: 1 },
          { kind: 'markInsane', to: 'lead' },
        ],
      },
      none: [],
    };
    const { context, state } = table.start();

    const proposal = campaign.proposeResolution(
      context,
      stateAfter(context, state, endWith(r1)),
      resolutions,
    );

    expect(proposal).toEqual([
      {
        kind: 'command',
        command: {
          type: 'RecordStory',
          key: 'houseStillStanding',
          value: { kind: 'flag', value: false },
        },
      },
      { kind: 'command', command: { type: 'AddChaosToken', token: 'cultist' } },
      { kind: 'command', command: { type: 'RemoveChaosToken', token: '-1' } },
      {
        kind: 'command',
        command: { type: 'AddTrauma', code: aliceCode, kind: 'mental', amount: 1 },
      },
      { kind: 'command', command: { type: 'MarkInsane', code: aliceCode } },
    ]);
  });

  it('has alice use the rope she carries, passing over bob who has none', () => {
    const rope = supplyId('rope');
    const resolutions: ScenarioResolutions = {
      byId: { [r1]: [{ kind: 'useSupplies', to: 'each', supply: rope, count: 'one' }] },
      none: [],
    };
    const log = makeCampaignLog({
      investigators: [
        { ...campaignMember('alice', 'Alice', 8, 6), supplies: { [rope]: 1 } },
        campaignMember('bob', 'Bob', 8, 6),
      ],
    });
    const { context, state } = table.withCampaign(log).start();

    const proposal = campaign.proposeResolution(
      context,
      stateAfter(context, state, endWith(r1)),
      resolutions,
    );

    expect(proposal).toEqual([
      {
        kind: 'command',
        command: { type: 'UseSupplies', code: aliceCode, supply: rope, count: 1 },
      },
    ]);
  });

  it('proposes the Doubt the players raised during the game before the resolution’s steps', () => {
    const doubt = campaign.handWrittenRecord('Doubt');
    const resolutions: ScenarioResolutions = {
      byId: {
        [r1]: [{ kind: 'record', key: 'pastTheGate', value: { kind: 'flag', value: true } }],
      },
      none: [],
    };
    const log = makeCampaignLog({
      investigators: [campaignMember('alice', 'Alice', 8, 6), campaignMember('bob', 'Bob', 8, 6)],
    });
    const { context, state } = table.withCampaign(log).start();

    const proposal = campaign.proposeResolution(
      context,
      stateAfter(
        context,
        state,
        { type: 'RecordCampaignStory', key: doubt, value: { kind: 'count', value: 2 } },
        endWith(r1),
      ),
      resolutions,
    );

    expect(proposal).toEqual([
      {
        kind: 'command',
        command: { type: 'RecordStory', key: doubt, value: { kind: 'count', value: 2 } },
      },
      {
        kind: 'command',
        command: { type: 'RecordStory', key: 'pastTheGate', value: { kind: 'flag', value: true } },
      },
    ]);
  });

  it('proposes the rope alice and the map bob recorded during the game before the resolution’s steps, which already find the rope in her supplies', () => {
    const rope = supplyId('rope');
    const resolutions: ScenarioResolutions = {
      byId: {
        [r1]: [
          {
            kind: 'when',
            condition: thereAre(eachInvestigator({ carrying: rope }), { min: 1 }),
            then: [{ kind: 'record', key: 'climbedOut', value: { kind: 'flag', value: true } }],
          },
        ],
      },
      none: [],
    };
    const log = makeCampaignLog({
      investigators: [campaignMember('alice', 'Alice', 8, 6), campaignMember('bob', 'Bob', 8, 6)],
    });
    const { context, state } = table.withCampaign(log).start();

    const proposal = campaign.proposeResolution(
      context,
      stateAfter(
        context,
        state,
        { type: 'RecordSupply', investigatorId: alice, supply: rope },
        { type: 'RecordSupply', investigatorId: bob, supply: supplyId('map') },
        endWith(r1),
      ),
      resolutions,
    );

    expect(proposal).toEqual([
      {
        kind: 'command',
        command: { type: 'GainSupplies', code: aliceCode, supply: rope, count: 1 },
      },
      {
        kind: 'command',
        command: { type: 'GainSupplies', code: bobCode, supply: supplyId('map'), count: 1 },
      },
      {
        kind: 'command',
        command: { type: 'RecordStory', key: 'climbedOut', value: { kind: 'flag', value: true } },
      },
    ]);
  });
  it('proposes the 1 physical trauma bob suffered during the game, and the one a card’s defeat gives bob last', () => {
    const log = makeCampaignLog({
      investigators: [campaignMember('alice', 'Alice', 8, 6), campaignMember('bob', 'Bob', 8, 6)],
    });
    const { context, state } = table.withCampaign(log).start();
    const awards: ScenarioResolutions = {
      byId: { [r1]: [{ kind: 'awardXp', to: 'each', amount: 1 }] },
      none: [],
    };

    const proposal = campaign.proposeResolution(
      context,
      stateAfter(
        context,
        state,
        { type: 'SufferTrauma', investigatorId: bob, trauma: 'physical' },
        { type: 'DefeatInvestigator', investigatorId: bob, trauma: 'physical' },
        endWith(r1),
      ),
      awards,
    );

    const traumaOfBob = {
      kind: 'command',
      command: { type: 'AddTrauma', code: bobCode, kind: 'physical', amount: 1 },
    };
    expect(proposal).toMatchObject([
      traumaOfBob,
      { kind: 'command', command: { type: 'AwardXp', code: aliceCode } },
      { kind: 'command', command: { type: 'AwardXp', code: bobCode } },
      traumaOfBob,
    ]);
  });
  it('proposes crossing off the rope alice used during the game, after the map she recorded before it', () => {
    const [rope, map] = [supplyId('rope'), supplyId('map')];
    const log = makeCampaignLog({
      investigators: [{ ...campaignMember('alice', 'Alice', 8, 6), supplies: { [rope]: 1 } }],
    });
    const { context, state } = table.withCampaign(log).start();

    const proposal = campaign.proposeResolution(
      context,
      stateAfter(
        context,
        state,
        { type: 'RecordSupply', investigatorId: alice, supply: map },
        { type: 'CrossOffSupply', investigatorId: alice, supply: rope },
        endWith(r1),
      ),
      { byId: { [r1]: [] }, none: [] },
    );

    expect(proposal).toEqual([
      {
        kind: 'command',
        command: { type: 'GainSupplies', code: aliceCode, supply: map, count: 1 },
      },
      {
        kind: 'command',
        command: { type: 'UseSupplies', code: aliceCode, supply: rope, count: 1 },
      },
    ]);
  });

  describe('a game that put an elder thing token into the bag for the campaign and a cultist for the scenario', () => {
    const resolutions: ScenarioResolutions = {
      byId: {
        [r1]: [{ kind: 'record', key: 'pastTheGate', value: { kind: 'flag', value: true } }],
      },
      none: [],
    };
    const changesAndEnd: Command[] = [
      { type: 'ChangeChaosBag', token: 'elderThing', change: 'add', lasts: 'campaign' },
      { type: 'ChangeChaosBag', token: 'cultist', change: 'add', lasts: 'scenario' },
      endWith(r1),
    ];

    it('proposes writing the elder thing into the log before the resolution’s steps', () => {
      const log = makeCampaignLog({
        investigators: [campaignMember('alice', 'Alice', 8, 6), campaignMember('bob', 'Bob', 8, 6)],
      });
      const { context, state } = table.withCampaign(log).start();

      const proposal = campaign.proposeResolution(
        context,
        stateAfter(context, state, ...changesAndEnd),
        resolutions,
      );

      expect(proposal).toEqual([
        { kind: 'command', command: { type: 'AddChaosToken', token: 'elderThing' } },
        {
          kind: 'command',
          command: {
            type: 'RecordStory',
            key: 'pastTheGate',
            value: { kind: 'flag', value: true },
          },
        },
      ]);
    });

    it('proposes no removal of a token only the scenario put into the bag', () => {
      // The log's bag holds a skull but no cultist; the game adds a cultist for the scenario.
      const log = makeCampaignLog({
        investigators: [campaignMember('alice', 'Alice', 8, 6), campaignMember('bob', 'Bob', 8, 6)],
        chaosBag: ['skull'],
      });
      const { context, state } = table.withChaosBag(['skull']).withCampaign(log).start();

      const proposal = campaign.proposeResolution(
        context,
        stateAfter(
          context,
          state,
          { type: 'ChangeChaosBag', token: 'cultist', change: 'add', lasts: 'scenario' },
          { type: 'ChangeChaosBag', token: 'cultist', change: 'remove', lasts: 'campaign' },
          { type: 'ChangeChaosBag', token: 'skull', change: 'remove', lasts: 'campaign' },
          endWith(r1),
        ),
        resolutions,
      );

      expect(proposal).toEqual([
        { kind: 'command', command: { type: 'RemoveChaosToken', token: 'skull' } },
        {
          kind: 'command',
          command: {
            type: 'RecordStory',
            key: 'pastTheGate',
            value: { kind: 'flag', value: true },
          },
        },
      ]);
    });

    it('proposes no bag change for a standalone game, which has no log to keep it', () => {
      const { context, state } = table.start();

      const proposal = campaign.proposeResolution(
        context,
        stateAfter(context, state, ...changesAndEnd),
        resolutions,
      );

      expect(proposal).toEqual([
        {
          kind: 'command',
          command: {
            type: 'RecordStory',
            key: 'pastTheGate',
            value: { kind: 'flag', value: true },
          },
        },
      ]);
    });
  });

  describe('a resolution removing a blood token, with a campaign bag of a skull', () => {
    it.each<{ name: string; game: Command[]; proposed: ProposedChange[] }>([
      {
        name: 'proposes no removal of a token the bag lacks',
        game: [endWith(r1)],
        proposed: [],
      },
      {
        name: 'removes a token the game put into the bag for the campaign',
        game: [
          { type: 'ChangeChaosBag', token: 'blood', change: 'add', lasts: 'campaign' },
          endWith(r1),
        ],
        proposed: [
          { kind: 'command', command: { type: 'AddChaosToken', token: 'blood' } },
          { kind: 'command', command: { type: 'RemoveChaosToken', token: 'blood' } },
        ],
      },
    ])('$name', ({ game, proposed }) => {
      const removeBlood: ScenarioResolutions = {
        byId: { [r1]: [{ kind: 'removeChaosToken', token: 'blood' }] },
        none: [],
      };
      const log = makeCampaignLog({
        investigators: [campaignMember('alice', 'Alice', 8, 6), campaignMember('bob', 'Bob', 8, 6)],
        chaosBag: ['skull'],
      });
      const { context, state } = table.withChaosBag(['skull']).withCampaign(log).start();

      expect(
        campaign.proposeResolution(context, stateAfter(context, state, ...game), removeBlood),
      ).toEqual(proposed);
    });
  });

  it('awards each investigator the victory points plus the bonus', () => {
    const resolutions: ScenarioResolutions = {
      byId: { [r1]: [{ kind: 'awardXp', to: 'each', amount: 2, victoryDisplay: true }] },
      none: [],
    };
    const { context, state } = table
      .withCard(instanceId('ghoul_priest'), blankEnemy('ghoul_priest', { victory: 2 }), {
        kind: 'victoryDisplay',
      })
      .start();

    const proposal = campaign.proposeResolution(
      context,
      stateAfter(context, state, endWith(r1)),
      resolutions,
    );

    const from = {
      printed: 2,
      victory: [{ card: cardCode('ghoul_priest'), points: 2 }],
      perCard: 0,
    };
    expect(proposal).toEqual([
      { kind: 'command', command: { type: 'AwardXp', code: aliceCode, amount: 4, from } },
      { kind: 'command', command: { type: 'AwardXp', code: bobCode, amount: 4, from } },
    ]);
  });

  it('keeps an empty victory display on the experience, so the sum shows it counted none', () => {
    const resolutions: ScenarioResolutions = {
      byId: { [r1]: [{ kind: 'awardXp', to: 'each', amount: 2, victoryDisplay: true }] },
      none: [],
    };
    const { context, state } = table.start();

    const proposal = campaign.proposeResolution(
      context,
      stateAfter(context, state, endWith(r1)),
      resolutions,
    );

    const from = { printed: 2, victory: [], perCard: 0 };
    expect(proposal).toEqual([
      { kind: 'command', command: { type: 'AwardXp', code: aliceCode, amount: 2, from } },
      { kind: 'command', command: { type: 'AwardXp', code: bobCode, amount: 2, from } },
    ]);
  });

  it('keeps no sources on experience the resolution prints alone', () => {
    const resolutions: ScenarioResolutions = {
      byId: { [r1]: [{ kind: 'awardXp', to: 'each', amount: 2 }] },
      none: [],
    };
    const { context, state } = table
      .withCard(instanceId('ghoul_priest'), blankEnemy('ghoul_priest', { victory: 2 }), {
        kind: 'victoryDisplay',
      })
      .start();

    const proposal = campaign.proposeResolution(
      context,
      stateAfter(context, state, endWith(r1)),
      resolutions,
    );

    expect(proposal).toEqual([
      { kind: 'command', command: { type: 'AwardXp', code: aliceCode, amount: 2 } },
      { kind: 'command', command: { type: 'AwardXp', code: bobCode, amount: 2 } },
    ]);
  });

  describe('adding vengeance to Yig’s Fury, 3 on the log so far', () => {
    const yigsFury = 'yigsFury';
    const resolutions: ScenarioResolutions = {
      byId: { [r1]: [{ kind: 'addVengeance', key: yigsFury }] },
      none: [],
    };
    const log = makeCampaignLog({
      investigators: [campaignMember('alice', 'Alice', 8, 6), campaignMember('bob', 'Bob', 8, 6)],
      story: { [yigsFury]: { kind: 'count', value: 3 } },
    });

    it('raises Yig’s Fury to 6 for the serpent (2) in the victory display and the cleared temple (1)', () => {
      const { context, state } = table
        .withCard(instanceId('serpent'), blankEnemy('serpent', { vengeance: 2 }), {
          kind: 'victoryDisplay',
        })
        .withLocation(instanceId('temple'), blankLocation('temple', { victory: 1, vengeance: 1 }), {
          revealed: true,
        })
        .withCampaign(log)
        .start();

      const proposal = campaign.proposeResolution(
        context,
        stateAfter(context, state, endWith(r1)),
        resolutions,
      );

      expect(proposal).toEqual([
        {
          kind: 'command',
          command: { type: 'RecordStory', key: yigsFury, value: { kind: 'count', value: 6 } },
        },
      ]);
    });

    it('adds 10 more marks after the serpent’s 2: 5, then 15', () => {
      const { context, state } = table
        .withCard(instanceId('serpent'), blankEnemy('serpent', { vengeance: 2 }), {
          kind: 'victoryDisplay',
        })
        .withCampaign(log)
        .start();

      const proposal = campaign.proposeResolution(
        context,
        stateAfter(context, state, endWith(r1)),
        {
          byId: {
            [r1]: [
              { kind: 'addVengeance', key: yigsFury },
              { kind: 'addToCount', key: yigsFury, amount: 10 },
            ],
          },
          none: [],
        },
      );

      expect(proposal).toEqual([
        {
          kind: 'command',
          command: { type: 'RecordStory', key: yigsFury, value: { kind: 'count', value: 5 } },
        },
        {
          kind: 'command',
          command: { type: 'RecordStory', key: yigsFury, value: { kind: 'count', value: 15 } },
        },
      ]);
    });

    it('raises Yig’s Fury to 5 for the cleared ruins, vengeance 2 and no victory', () => {
      const { context, state } = table
        .withLocation(instanceId('ruins'), blankLocation('ruins', { vengeance: 2 }), {
          revealed: true,
        })
        .withCampaign(log)
        .start();

      const proposal = campaign.proposeResolution(
        context,
        stateAfter(context, state, endWith(r1)),
        resolutions,
      );

      expect(proposal).toEqual([
        {
          kind: 'command',
          command: { type: 'RecordStory', key: yigsFury, value: { kind: 'count', value: 5 } },
        },
      ]);
    });

    it.each([
      {
        what: 'a ghoul without vengeance in the victory display',
        table: table.withCard(instanceId('ghoul'), blankEnemy('ghoul', { victory: 1 }), {
          kind: 'victoryDisplay',
        }),
      },
      {
        what: 'the vengeful temple still holding a clue',
        table: table.withLocation(
          instanceId('temple'),
          blankLocation('temple', { victory: 1, vengeance: 1 }),
          { revealed: true, clues: 1 },
        ),
      },
    ])('proposes nothing with $what', ({ table: withCards }) => {
      const { context, state } = withCards.withCampaign(log).start();

      const proposal = campaign.proposeResolution(
        context,
        stateAfter(context, state, endWith(r1)),
        resolutions,
      );

      expect(proposal).toEqual([]);
    });

    it('adds nothing for the serpent (2) when the resolution doesn’t say to (Heart of the Elders part 1)', () => {
      const { context, state } = table
        .withCard(instanceId('serpent'), blankEnemy('serpent', { vengeance: 2 }), {
          kind: 'victoryDisplay',
        })
        .withCampaign(log)
        .start();

      const proposal = campaign.proposeResolution(
        context,
        stateAfter(context, state, endWith(r1)),
        { byId: { [r1]: [] }, none: [] },
      );

      expect(proposal).toEqual([]);
    });
  });

  it('proposes no experience when there is nothing to earn', () => {
    const resolutions: ScenarioResolutions = {
      byId: { [r1]: [{ kind: 'awardXp', to: 'each', amount: 0, victoryDisplay: true }] },
      none: [],
    };
    const { context, state } = table.start();

    const proposal = campaign.proposeResolution(
      context,
      stateAfter(context, state, endWith(r1)),
      resolutions,
    );

    expect(proposal).toEqual([]);
  });

  it('devours the lead and proposes no experience for them after it', () => {
    const resolutions: ScenarioResolutions = {
      byId: {
        [r1]: [
          { kind: 'markDevoured', to: 'lead' },
          { kind: 'awardXp', to: 'each', amount: 2 },
        ],
      },
      none: [],
    };
    const { context, state } = table.start();

    const proposal = campaign.proposeResolution(
      context,
      stateAfter(context, state, endWith(r1)),
      resolutions,
    );

    expect(proposal).toEqual([
      { kind: 'command', command: { type: 'MarkDevoured', code: aliceCode } },
      { kind: 'command', command: { type: 'AwardXp', code: bobCode, amount: 2 } },
    ]);
  });

  it.each<{ left: string; condition: LeftCondition; holds: boolean }>([
    { left: 'anyone resigned', condition: { kind: 'left', status: 'resigned' }, holds: true },
    { left: 'anyone defeated', condition: { kind: 'left', status: 'defeated' }, holds: true },
    {
      left: 'everyone defeated',
      condition: { kind: 'left', status: 'defeated', each: true },
      holds: false,
    },
  ])('reads $left as $holds once alice is defeated and bob resigned', ({ condition, holds }) => {
    const { context, state } = table.withTurnOf(bob).start();
    const aliceDefeated: Command = {
      type: 'TakeDamageAndHorror',
      investigatorId: alice,
      damage: 8,
      horror: 0,
    };

    const proposal = campaign.proposeResolution(
      context,
      stateAfter(context, state, aliceDefeated, resign(bob)),
      {
        byId: {},
        none: [
          {
            kind: 'when',
            condition,
            then: [{ kind: 'addChaosToken', token: 'skull' }],
          },
        ],
      },
    );

    expect(
      proposal?.some(
        (change) => change.kind === 'command' && change.command.type === 'AddChaosToken',
      ),
    ).toBe(holds);
  });

  it('reads everyone resigned as true once alice and bob both resign', () => {
    const { context, state } = table.withTurnOf(alice).start();

    const proposal = campaign.proposeResolution(
      context,
      stateAfter(context, state, resign(alice), startTurn(bob), resign(bob)),
      {
        byId: {},
        none: [
          {
            kind: 'when',
            condition: { kind: 'left', status: 'resigned', each: true },
            then: [{ kind: 'addChaosToken', token: 'skull' }],
          },
        ],
      },
    );

    expect(proposal).toContainEqual({
      kind: 'command',
      command: { type: 'AddChaosToken', token: 'skull' },
    });
  });

  it('kills only the investigators who did not resign', () => {
    const resolutions: ScenarioResolutions = {
      byId: { [r3]: [{ kind: 'markKilled', to: 'notResigned' }] },
      none: [],
    };
    const { context, state } = table.withTurnOf(bob).start();

    const proposal = campaign.proposeResolution(
      context,
      stateAfter(context, state, resign(bob), endWith(r3)),
      resolutions,
    );

    expect(proposal).toEqual([
      { kind: 'command', command: { type: 'MarkKilled', code: aliceCode } },
    ]);
  });

  it.each<{ bob: string; commands: Command[] }>([
    { bob: 'plays on to the end', commands: [endWith(r1)] },
    { bob: 'resigns', commands: [resign(bob)] },
  ])('kills only alice, who was defeated, when bob $bob', ({ commands }) => {
    const resolutions: ScenarioResolutions = {
      byId: { [r1]: [{ kind: 'markKilled', to: 'defeated' }] },
      none: [{ kind: 'markKilled', to: 'defeated' }],
    };
    const { context, state } = table.withTurnOf(bob).start();

    const proposal = campaign.proposeResolution(
      context,
      stateAfter(
        context,
        state,
        { type: 'DefeatInvestigator', investigatorId: alice },
        ...commands,
      ),
      resolutions,
    );

    expect(proposal).toEqual([
      { kind: 'command', command: { type: 'MarkKilled', code: aliceCode } },
    ]);
  });

  it.each([
    {
      step: 'the lead earns it',
      outcome: 'Lita for alice, the lead',
      earn: { kind: 'earnCard', to: 'lead', card: cardCode('lita') },
      change: {
        kind: 'command',
        command: { type: 'EarnCard', code: aliceCode, card: cardCode('lita') },
      },
    },
    {
      step: 'the players choose one of everyone to earn it',
      outcome: 'a choice of alice or bob for Lita',
      earn: { kind: 'earnCard', to: 'each', card: cardCode('lita'), choose: true },
      change: {
        kind: 'choice',
        options: [
          { type: 'EarnCard', code: aliceCode, card: cardCode('lita') },
          { type: 'EarnCard', code: bobCode, card: cardCode('lita') },
        ],
      },
    },
  ] as const)('proposes $outcome when $step', ({ earn, change }) => {
    const { context, state } = table.start();

    const proposal = campaign.proposeResolution(context, stateAfter(context, state, endWith(r1)), {
      byId: { [r1]: [earn] },
      none: [],
    });

    expect(proposal).toEqual([change]);
  });

  it('offers only bob, who resigned, to earn Lita', () => {
    const { context, state } = table.withTurnOf(bob).start();

    const proposal = campaign.proposeResolution(
      context,
      stateAfter(context, state, resign(bob), endWith(r3)),
      {
        byId: {
          [r3]: [{ kind: 'earnCard', to: 'resigned', card: cardCode('lita'), choose: true }],
        },
        none: [],
      },
    );

    expect(proposal).toEqual([
      { kind: 'choice', options: [{ type: 'EarnCard', code: bobCode, card: cardCode('lita') }] },
    ]);
  });

  it('offers no choice of who earns a card when nobody resigned', () => {
    const { context, state } = table.start();

    const proposal = campaign.proposeResolution(context, stateAfter(context, state, endWith(r1)), {
      byId: { [r1]: [{ kind: 'earnCard', to: 'resigned', card: cardCode('lita'), choose: true }] },
      none: [],
    });

    expect(proposal).toEqual([]);
  });

  it('gives no defeat trauma to an investigator the resolution kills', () => {
    const resolutions: ScenarioResolutions = {
      byId: { [r3]: [{ kind: 'markKilled', to: 'notResigned' }] },
      none: [],
    };
    const { context, state } = table.start();

    const proposal = campaign.proposeResolution(
      context,
      stateAfter(context, state, takeDamage(8, bob), endWith(r3)),
      resolutions,
    );

    expect(proposal).toEqual([
      { kind: 'command', command: { type: 'MarkKilled', code: aliceCode } },
      { kind: 'command', command: { type: 'MarkKilled', code: bobCode } },
    ]);
  });

  it('offers no trauma choice to an investigator the resolution kills', () => {
    const resolutions: ScenarioResolutions = {
      byId: { [r3]: [{ kind: 'markKilled', to: 'notResigned' }] },
      none: [],
    };
    const { context, state } = table.start();
    const defeatedByBoth: Command = {
      type: 'TakeDamageAndHorror',
      investigatorId: alice,
      damage: 8,
      horror: 6,
    };

    const proposal = campaign.proposeResolution(
      context,
      stateAfter(context, state, defeatedByBoth, endWith(r3)),
      resolutions,
    );

    expect(proposal).toEqual([
      { kind: 'command', command: { type: 'MarkKilled', code: aliceCode } },
      { kind: 'command', command: { type: 'MarkKilled', code: bobCode } },
    ]);
  });

  it('proposes nothing more for an investigator whose trauma reaches their limit', () => {
    const resolutions: ScenarioResolutions = {
      byId: {
        [r1]: [
          { kind: 'addTrauma', to: 'each', trauma: 'mental', amount: 2 },
          { kind: 'awardXp', to: 'each', amount: 5 },
        ],
      },
      none: [],
    };
    // Alice has 6 sanity on the log and 4 mental trauma already, so 2 more drive her insane.
    const log = makeCampaignLog({
      investigators: [
        { ...campaignMember('alice', 'Alice', 8, 6), mentalTrauma: 4 },
        campaignMember('bob', 'Bob', 8, 6),
      ],
    });
    const { context, state } = table.withCampaign(log).start();

    const proposal = campaign.proposeResolution(
      context,
      stateAfter(context, state, endWith(r1)),
      resolutions,
    );

    expect(proposal).toEqual([
      {
        kind: 'command',
        command: { type: 'AddTrauma', code: aliceCode, kind: 'mental', amount: 2 },
      },
      { kind: 'command', command: { type: 'AddTrauma', code: bobCode, kind: 'mental', amount: 2 } },
      { kind: 'command', command: { type: 'AwardXp', code: bobCode, amount: 5 } },
    ]);
  });

  describe('when alice and bob play as stand-ins for carol and alice, the team', () => {
    const evidence: ResolutionStep = {
      kind: 'record',
      key: 'evidenceLeftBehind',
      value: { kind: 'count', value: 3 },
    };
    const recordEvidence = {
      kind: 'command',
      command: {
        type: 'RecordStory',
        key: 'evidenceLeftBehind',
        value: { kind: 'count', value: 3 },
      },
    };
    // Alice is on the team too, but plays this scenario only as a stand-in.
    const log = makeCampaignLog({
      investigators: [
        campaignMember('carol', 'Carol', 7, 7),
        campaignMember('alice', 'Alice', 8, 6),
      ],
    });
    const standIns = table.withCampaign(log).withStandIns([aliceCode, bobCode]);

    it.each<[string, ResolutionStep]>([
      ['experience', { kind: 'awardXp', to: 'each', amount: 2 }],
      ['trauma', { kind: 'addTrauma', to: 'lead', trauma: 'mental', amount: 1 }],
      ['a fate', { kind: 'markInsane', to: 'lead' }],
      ['a story card', { kind: 'earnCard', to: 'lead', card: cardCode('lita') }],
    ])('writes the record but no %s for them', (_, step) => {
      const resolutions: ScenarioResolutions = { byId: { [r1]: [evidence, step] }, none: [] };
      const { context, state } = standIns.start();

      const proposal = campaign.proposeResolution(
        context,
        stateAfter(context, state, endWith(r1)),
        resolutions,
      );

      expect(proposal).toEqual([recordEvidence]);
    });

    it.each<[string, Command]>([
      ['by damage', takeDamage(8, bob)],
      [
        'by damage and horror at once',
        { type: 'TakeDamageAndHorror', investigatorId: bob, damage: 8, horror: 6 },
      ],
      [
        'by a card effect that kills',
        { type: 'DefeatInvestigator', investigatorId: bob, killed: true },
      ],
    ])('gives bob no trauma or fate for a defeat %s', (_, defeat) => {
      const resolutions: ScenarioResolutions = { byId: { [r1]: [evidence] }, none: [] };
      const { context, state } = standIns.start();

      const proposal = campaign.proposeResolution(
        context,
        stateAfter(context, state, defeat, endWith(r1)),
        resolutions,
      );

      expect(proposal).toEqual([recordEvidence]);
    });

    it('keeps an elder thing a card put into the bag for the campaign', () => {
      const resolutions: ScenarioResolutions = { byId: { [r1]: [evidence] }, none: [] };
      const { context, state } = standIns.start();

      const proposal = campaign.proposeResolution(
        context,
        stateAfter(
          context,
          state,
          { type: 'ChangeChaosBag', token: 'elderThing', change: 'add', lasts: 'campaign' },
          endWith(r1),
        ),
        resolutions,
      );

      expect(proposal).toEqual([
        { kind: 'command', command: { type: 'AddChaosToken', token: 'elderThing' } },
        recordEvidence,
      ]);
    });
  });

  it('proposes ending the campaign as the resolution says', () => {
    const resolutions: ScenarioResolutions = {
      byId: {},
      none: [{ kind: 'endCampaign', result: 'lost' }],
    };
    const { context, state } = table.withTurnOf(alice).start();

    const proposal = campaign.proposeResolution(
      context,
      stateAfter(context, state, resign(alice), startTurn(bob), resign(bob)),
      resolutions,
    );

    expect(proposal).toEqual([
      { kind: 'command', command: { type: 'EndCampaign', result: 'lost' } },
    ]);
  });

  it('runs the no-resolution steps once every investigator has left', () => {
    const resolutions: ScenarioResolutions = {
      byId: {},
      none: [{ kind: 'byHand', textKey: 'scenario.test.earnStoryAsset' }],
    };
    const { context, state } = table.withTurnOf(alice).start();

    const proposal = campaign.proposeResolution(
      context,
      stateAfter(context, state, resign(alice), startTurn(bob), resign(bob)),
      resolutions,
    );

    expect(proposal).toEqual([{ kind: 'byHand', textKey: 'scenario.test.earnStoryAsset' }]);
  });

  it('adds 1 physical trauma for a defeat by damage after the resolution steps', () => {
    const resolutions: ScenarioResolutions = {
      byId: { [r1]: [{ kind: 'awardXp', to: 'lead', amount: 1 }] },
      none: [],
    };
    const { context, state } = table.start();

    const proposal = campaign.proposeResolution(
      context,
      stateAfter(context, state, takeDamage(8, bob), endWith(r1)),
      resolutions,
    );

    expect(proposal).toEqual([
      { kind: 'command', command: { type: 'AwardXp', code: aliceCode, amount: 1 } },
      {
        kind: 'command',
        command: { type: 'AddTrauma', code: bobCode, kind: 'physical', amount: 1 },
      },
    ]);
  });

  it.each([
    [
      'by horror',
      takeHorror(6, alice),
      [
        {
          kind: 'command',
          command: { type: 'AddTrauma', code: aliceCode, kind: 'mental', amount: 1 },
        },
      ],
    ],
    [
      'by damage and horror at once, a choice for the player',
      { type: 'TakeDamageAndHorror', investigatorId: alice, damage: 8, horror: 6 },
      [
        {
          kind: 'choice',
          options: [
            { type: 'AddTrauma', code: aliceCode, kind: 'physical', amount: 1 },
            { type: 'AddTrauma', code: aliceCode, kind: 'mental', amount: 1 },
          ],
        },
      ],
    ],
    ['by a card effect that names none', { type: 'DefeatInvestigator', investigatorId: alice }, []],
    [
      'by a card effect that names physical trauma',
      { type: 'DefeatInvestigator', investigatorId: alice, trauma: 'physical' },
      [
        {
          kind: 'command',
          command: { type: 'AddTrauma', code: aliceCode, kind: 'physical', amount: 1 },
        },
      ],
    ],
  ] as const)('gives the trauma of a defeat %s', (_, defeat, trauma) => {
    const resolutions: ScenarioResolutions = { byId: { [r1]: [] }, none: [] };
    const { context, state } = table.start();

    const proposal = campaign.proposeResolution(
      context,
      stateAfter(context, state, defeat, endWith(r1)),
      resolutions,
    );

    expect(proposal).toEqual(trauma);
  });

  it('adds no trauma after a card ability defeated alice', () => {
    const resolutions: ScenarioResolutions = { byId: { [r1]: [] }, none: [] };
    const { context, state } = table.start();
    const defeated: Command = { type: 'DefeatInvestigator', investigatorId: alice };

    const proposal = campaign.proposeResolution(
      context,
      stateAfter(context, state, defeated, endWith(r1)),
      resolutions,
    );

    expect(proposal).toEqual([]);
  });

  it('marks alice killed, with no trauma, after a card effect killed her', () => {
    const resolutions: ScenarioResolutions = { byId: { [r1]: [] }, none: [] };
    const { context, state } = table.start();
    const killed: Command = { type: 'DefeatInvestigator', investigatorId: alice, killed: true };

    const proposal = campaign.proposeResolution(
      context,
      stateAfter(context, state, killed, endWith(r1)),
      resolutions,
    );

    expect(proposal).toEqual([
      { kind: 'command', command: { type: 'MarkKilled', code: aliceCode } },
    ]);
  });

  it.each([
    ['the game is still running', [] as Command[]],
    ['the scenario does not define the resolution', [endWith(r9)]],
  ])('proposes nothing while %s', (_, commands) => {
    const resolutions: ScenarioResolutions = { byId: { [r1]: [] }, none: [] };
    const { context, state } = table.start();

    const proposal = campaign.proposeResolution(
      context,
      stateAfter(context, state, ...commands),
      resolutions,
    );

    expect(proposal).toBeUndefined();
  });
});

describe('proposeResolution for a resolution that replays the scenario', () => {
  /** R2 replays the scenario and notes that act 2 was reached; R1 records the paths. */
  const resolutions: ScenarioResolutions = {
    byId: {
      [r1]: [{ kind: 'record', key: 'pathsKnown', value: { kind: 'count', value: 4 } }],
      [resolutionId('R2')]: [
        { kind: 'record', key: 'reachedActTwo', value: { kind: 'flag', value: true } },
        { kind: 'replay', keep: 'trauma' },
      ],
    },
    none: [],
  };
  const doubt = campaign.handWrittenRecord('Doubt');
  const log = makeCampaignLog({
    investigators: [campaignMember('alice', 'Alice', 8, 6), campaignMember('bob', 'Bob', 8, 6)],
  });

  it('proposes the replay after the resolution’s own record, leaving out the Doubt the players raised, the rope alice recorded and the elder thing the game added, but not alice’s trauma', () => {
    const { context, state } = table.withCampaign(log).start();

    const proposal = campaign.proposeResolution(
      context,
      stateAfter(
        context,
        state,
        { type: 'RecordCampaignStory', key: doubt, value: { kind: 'count', value: 2 } },
        { type: 'RecordSupply', investigatorId: alice, supply: supplyId('rope') },
        { type: 'SufferTrauma', investigatorId: alice, trauma: 'mental' },
        { type: 'ChangeChaosBag', token: 'elderThing', change: 'add', lasts: 'campaign' },
        endWith(resolutionId('R2')),
      ),
      resolutions,
    );

    expect(proposal).toEqual([
      {
        kind: 'command',
        command: { type: 'AddTrauma', code: aliceCode, kind: 'mental', amount: 1 },
      },
      {
        kind: 'command',
        command: {
          type: 'RecordStory',
          key: 'reachedActTwo',
          value: { kind: 'flag', value: true },
        },
      },
      {
        kind: 'command',
        command: { type: 'ReplayScenario', outcome: { kind: 'resolution', id: 'R2' } },
      },
    ]);
  });

  it('keeps the physical trauma of bob’s defeat by damage', () => {
    const { context, state } = table.withCampaign(log).start();

    const proposal = campaign.proposeResolution(
      context,
      stateAfter(context, state, takeDamage(8, bob), endWith(resolutionId('R2'))),
      resolutions,
    );

    expect(proposal).toContainEqual({
      kind: 'command',
      command: { type: 'AddTrauma', code: bobCode, kind: 'physical', amount: 1 },
    });
  });
});

describe('proposeResolution for a resolution the players picked', () => {
  const resolutions: ScenarioResolutions = {
    byId: {
      [r1]: [{ kind: 'record', key: 'houseStillStanding', value: { kind: 'flag', value: false } }],
      [r3]: [{ kind: 'record', key: 'houseStillStanding', value: { kind: 'flag', value: true } }],
    },
    none: [{ kind: 'addChaosToken', token: 'cultist' }],
  };

  it.each([
    [
      'R3',
      { kind: 'resolution', id: r3 } as const,
      { type: 'RecordStory', key: 'houseStillStanding', value: { kind: 'flag', value: true } },
    ],
    [
      'no resolution',
      { kind: 'noResolution' } as const,
      { type: 'AddChaosToken', token: 'cultist' },
    ],
  ])('proposes the steps of %s for a game that ended with R1', (_, outcome, command) => {
    const { context, state } = table.start();

    const proposal = campaign.proposeResolution(
      context,
      stateAfter(context, state, endWith(r1)),
      resolutions,
      outcome,
    );

    expect(proposal).toEqual([{ kind: 'command', command }]);
  });

  it('still adds the trauma of the defeats the game had', () => {
    const { context, state } = table.withTurnOf(alice).start();
    const ended = stateAfter(context, state, takeDamage(8, alice), startTurn(bob), resign(bob));

    const proposal = campaign.proposeResolution(context, ended, resolutions, {
      kind: 'resolution',
      id: r3,
    });

    expect(proposal?.at(-1)).toEqual({
      kind: 'command',
      command: { type: 'AddTrauma', code: aliceCode, kind: 'physical', amount: 1 },
    });
  });

  it('proposes nothing for a resolution the scenario does not define', () => {
    const { context, state } = table.start();

    const proposal = campaign.proposeResolution(
      context,
      stateAfter(context, state, endWith(r1)),
      resolutions,
      { kind: 'resolution', id: r9 },
    );

    expect(proposal).toBeUndefined();
  });
});

describe('askResolution for a resolution that asks whether the leader is good', () => {
  const r1Outcome = { kind: 'resolution', id: r1 } as const;
  /** R1 asks a question: yes ends the campaign, no records that the leader lied. */
  const resolutions: ScenarioResolutions = {
    byId: {
      [r1]: [
        { kind: 'addChaosToken', token: 'cultist' },
        {
          kind: 'decide',
          questionKey: 'resolution.isTheLeaderGood',
          options: [
            { labelKey: 'resolution.yes', steps: [{ kind: 'endCampaign', result: 'won' }] },
            {
              labelKey: 'resolution.no',
              steps: [
                { kind: 'record', key: 'theLeaderLied', value: { kind: 'flag', value: true } },
              ],
            },
          ],
        },
      ],
    },
    none: [],
  };

  it('asks the question before any answer', () => {
    const { context, state } = table.start();

    const proposal = campaign.askResolution(
      context,
      stateAfter(context, state, endWith(r1)),
      resolutions,
      r1Outcome,
      [],
    );

    expect(proposal).toEqual({
      kind: 'question',
      question: {
        questionKey: 'resolution.isTheLeaderGood',
        options: ['resolution.yes', 'resolution.no'],
      },
    });
  });

  it.each<{ answer: number; then: CampaignCommand }>([
    { answer: 0, then: { type: 'EndCampaign', result: 'won' } },
    {
      answer: 1,
      then: { type: 'RecordStory', key: 'theLeaderLied', value: { kind: 'flag', value: true } },
    },
  ])('proposes the steps before the question and those of answer $answer', ({ answer, then }) => {
    const { context, state } = table.start();

    const proposal = campaign.askResolution(
      context,
      stateAfter(context, state, endWith(r1)),
      resolutions,
      r1Outcome,
      [answer],
    );

    expect(proposal).toEqual({
      kind: 'changes',
      changes: [
        { kind: 'command', command: { type: 'AddChaosToken', token: 'cultist' } },
        { kind: 'command', command: then },
      ],
    });
  });

  it('adds the trauma of the game’s defeats after the answer’s steps', () => {
    const { context, state } = table.withTurnOf(alice).start();
    const ended = stateAfter(context, state, takeDamage(8, alice), startTurn(bob), endWith(r1));

    const proposal = campaign.askResolution(context, ended, resolutions, r1Outcome, [1]);

    expect(proposal?.kind === 'changes' && proposal.changes.at(-1)).toEqual({
      kind: 'command',
      command: { type: 'AddTrauma', code: aliceCode, kind: 'physical', amount: 1 },
    });
  });

  it('has proposeResolution refuse it, since it cannot ask', () => {
    const { context, state } = table.start();

    expect(() =>
      campaign.proposeResolution(context, stateAfter(context, state, endWith(r1)), resolutions),
    ).toThrow('Resolution R1 asks resolution.isTheLeaderGood: use askResolution');
  });
});

describe('resolutionIds', () => {
  it("lists a scenario's resolutions in the guide's order", () => {
    const resolutions = { byId: { [r1]: [], [resolutionId('R2')]: [], [r3]: [] }, none: [] };

    expect(campaign.resolutionIds(resolutions)).toEqual(['R1', 'R2', 'R3']);
  });
});

describe('sameOutcome', () => {
  it.each([
    ['R1 and R1', { kind: 'resolution', id: r1 }, { kind: 'resolution', id: r1 }, true],
    ['R1 and R3', { kind: 'resolution', id: r1 }, { kind: 'resolution', id: r3 }, false],
    ['R1 and no resolution', { kind: 'resolution', id: r1 }, { kind: 'noResolution' }, false],
    ['no resolution twice', { kind: 'noResolution' }, { kind: 'noResolution' }, true],
  ] as const)('%s: %s', (_, a, b, same) => {
    expect(campaign.sameOutcome(a, b)).toBe(same);
  });
});

describe('gameOutcome', () => {
  it('is the resolution the game ended with', () => {
    const { context, state } = table.start();

    expect(campaign.gameOutcome(stateAfter(context, state, endWith(r3)))).toEqual({
      kind: 'resolution',
      id: 'R3',
    });
  });

  it('is "no resolution" once every investigator has resigned', () => {
    const { context, state } = table.withTurnOf(alice).start();
    const ended = stateAfter(context, state, resign(alice), startTurn(bob), resign(bob));

    expect(campaign.gameOutcome(ended)).toEqual({ kind: 'noResolution' });
  });
});

describe('proposeResolution with steps that read the game', () => {
  const drew = cardCode('wolf_man_drew');
  const herman = cardCode('herman_collins');
  const maskedHunter = cardCode('the_masked_hunter');
  const firstAgenda = cardCode('predator_or_prey');
  const litaChantler = cardCode('lita_chantler');
  const alejandroVela = cardCode('alejandro_vela');
  /** At the first agenda: Drew was defeated, Herman is engaged with alice, the Masked Hunter is set aside. */
  const masksTable = table
    .withAgenda(instanceId('agenda_1'), blankAgenda('predator_or_prey', null))
    .withCard(instanceId('drew'), blankEnemy('wolf_man_drew', { name: 'Wolf-Man Drew' }), {
      kind: 'victoryDisplay',
    })
    .withCard(instanceId('herman'), blankEnemy('herman_collins', { name: 'Herman Collins' }), {
      kind: 'engaged',
      investigatorId: alice,
    })
    .withCard(
      instanceId('masked_hunter'),
      blankEnemy('the_masked_hunter', { name: 'The Masked Hunter' }),
      { kind: 'setAside' },
    );
  const proposalFor = (...steps: ResolutionStep[]) => {
    const { context, state } = masksTable.start();
    return campaign.proposeResolution(context, stateAfter(context, state, endWith(r1)), {
      byId: { [r1]: steps },
      none: [],
    });
  };
  const flagGhoulPriestDead = {
    kind: 'record',
    key: 'ghoulPriestStillAlive',
    value: { kind: 'flag', value: false },
  } as const;

  it.each([
    [
      'Drew is in the victory display',
      thereAre(eachInZone(victoryDisplay, { code: drew }), { min: 1 }),
      true,
    ],
    [
      'Herman, in play, is in the victory display',
      thereAre(eachInZone(victoryDisplay, { code: herman }), { min: 1 }),
      false,
    ],
    ['Herman is in play', thereAre(eachInPlay({ code: herman }), { min: 1 }), true],
    [
      'the Masked Hunter is set aside',
      thereAre(eachInZone(setAside, { code: maskedHunter }), { min: 1 }),
      true,
    ],
    [
      'the Masked Hunter, set aside, is in the Cultist deck',
      thereAre(eachInZone(scenarioDeck(scenarioDeckName('cultist')), { code: maskedHunter }), {
        min: 1,
      }),
      false,
    ],
    [
      'the Ghoul Priest, not in the game, is in the victory display or set aside',
      thereAre(eachInZone([victoryDisplay, setAside], { code: cardCode('ghoul_priest') }), {
        min: 1,
      }),
      false,
    ],
    [
      'the current agenda is agenda 1',
      { kind: 'currentCard', deck: 'agenda', codes: [firstAgenda] },
      true,
    ],
    [
      'the current agenda is agenda 2',
      { kind: 'currentCard', deck: 'agenda', codes: [cardCode('time_grows_short')] },
      false,
    ],
    [
      'agenda 2 is current or Drew is in the victory display',
      {
        kind: 'anyOf',
        conditions: [
          { kind: 'currentCard', deck: 'agenda', codes: [cardCode('time_grows_short')] },
          thereAre(eachInZone(victoryDisplay, { code: drew }), { min: 1 }),
        ],
      },
      true,
    ],
  ] satisfies [string, AbilityCondition, boolean][])(
    'takes the "then" steps only when %s',
    (_, condition, holds) => {
      const proposal = proposalFor({
        kind: 'when',
        condition,
        then: [flagGhoulPriestDead],
        otherwise: [{ kind: 'addChaosToken', token: 'cultist' }],
      });

      expect(proposal).toEqual([
        holds
          ? {
              kind: 'command',
              command: {
                type: 'RecordStory',
                key: 'ghoulPriestStillAlive',
                value: { kind: 'flag', value: false },
              },
            }
          : { kind: 'command', command: { type: 'AddChaosToken', token: 'cultist' } },
      ]);
    },
  );

  it.each<{ difficulty: Difficulty; holds: boolean }>([
    { difficulty: 'standard', holds: false },
    { difficulty: 'hard', holds: true },
  ])(
    'takes the "then" steps of "on Hard or Expert" only when played on Hard: $difficulty',
    ({ difficulty, holds }) => {
      const { context, state } = masksTable.start();
      const onDifficulty = { ...state, meta: { ...state.meta, difficulty } };

      const proposal = campaign.proposeResolution(
        context,
        stateAfter(context, onDifficulty, endWith(r1)),
        {
          byId: {
            [r1]: [
              {
                kind: 'when',
                condition: { kind: 'difficulty', in: ['hard', 'expert'] },
                then: [flagGhoulPriestDead],
              },
            ],
          },
          none: [],
        },
      );

      expect(proposal).toHaveLength(holds ? 1 : 0);
    },
  );

  it.each([
    [
      'the log says the house still stands',
      { kind: 'story', story: { kind: 'flag', key: 'houseStillStanding', value: true } },
      true,
    ],
    [
      'the log names 1 cultist who got away',
      { kind: 'story', story: { kind: 'atLeastNames', key: 'cultistsWhoGotAway', count: 1 } },
      false,
    ],
    ['Alice earned Lita Chantler', { kind: 'earnedCard', card: litaChantler }, true],
    ['anyone earned Alejandro Vela', { kind: 'earnedCard', card: alejandroVela }, false],
    ['anyone carries rope', { kind: 'supply', supply: supplyId('rope') }, true],
    ['anyone carries a map', { kind: 'supply', supply: supplyId('map') }, false],
  ] satisfies [string, AbilityCondition, boolean][])(
    'reads the campaign log: takes the "then" steps only when %s',
    (_, condition, holds) => {
      const houseStanding = makeCampaignLog({
        investigators: [
          { ...campaignMember('alice', 'Alice', 8, 6), earnedCards: [litaChantler] },
          { ...campaignMember('bob', 'Bob', 8, 6), supplies: { [supplyId('rope')]: 1 } },
        ],
        story: { houseStillStanding: { kind: 'flag', value: true } },
      });
      const { context, state } = table.withCampaign(houseStanding).start();

      const proposal = campaign.proposeResolution(
        context,
        stateAfter(context, state, endWith(r1)),
        {
          byId: { [r1]: [{ kind: 'when', condition, then: [flagGhoulPriestDead] }] },
          none: [],
        },
      );

      expect(proposal).toEqual(
        holds
          ? [
              {
                kind: 'command',
                command: {
                  type: 'RecordStory',
                  key: 'ghoulPriestStillAlive',
                  value: { kind: 'flag', value: false },
                },
              },
            ]
          : [],
      );
    },
  );

  it('offers a supply to any one investigator when the one who carries rope was defeated', () => {
    const rope = supplyId('rope');
    const key = supplyId('key');
    const aliceHasRope = makeCampaignLog({
      investigators: [
        { ...campaignMember('alice', 'Alice', 8, 6), supplies: { [rope]: 1 } },
        campaignMember('bob', 'Bob', 8, 6),
      ],
    });
    const { context, state } = table.withCampaign(aliceHasRope).withTurnOf(alice).start();
    const aliceDefeated = stateAfter(
      context,
      state,
      takeDamage(8, alice),
      startTurn(bob),
      endWith(r1),
    );

    const proposal = campaign.proposeResolution(context, aliceDefeated, {
      byId: {
        [r1]: [
          {
            kind: 'when',
            condition: { kind: 'supply', supply: rope },
            then: [{ kind: 'gainSupply', to: 'each', supply: key, choose: true }],
          },
        ],
      },
      none: [],
    });

    expect(proposal?.[0]).toEqual({
      kind: 'choice',
      options: [
        { type: 'GainSupplies', code: 'alice', supply: key, count: 1 },
        { type: 'GainSupplies', code: 'bob', supply: key, count: 1 },
      ],
    });
  });

  it('offers a supply only to the investigators the resolution leaves alive', () => {
    const key = supplyId('key');
    const aliceNearDeath = makeCampaignLog({
      investigators: [
        { ...campaignMember('alice', 'Alice', 8, 6), physicalTrauma: 7 },
        campaignMember('bob', 'Bob', 8, 6),
      ],
    });
    const { context, state } = table.withCampaign(aliceNearDeath).start();

    const proposal = campaign.proposeResolution(context, stateAfter(context, state, endWith(r1)), {
      byId: {
        [r1]: [
          { kind: 'addTrauma', to: 'each', trauma: 'physical', amount: 1 },
          { kind: 'gainSupply', to: 'each', supply: key, choose: true },
        ],
      },
      none: [],
    });

    expect(proposal?.at(-1)).toEqual({
      kind: 'choice',
      options: [{ type: 'GainSupplies', code: 'bob', supply: key, count: 1 }],
    });
  });

  it('offers a supply to nobody once the resolution killed everyone', () => {
    const { context, state } = table.withCampaign(makeCampaignLog({})).start();

    const proposal = campaign.proposeResolution(context, stateAfter(context, state, endWith(r1)), {
      byId: {
        [r1]: [
          { kind: 'markKilled', to: 'each' },
          { kind: 'gainSupply', to: 'each', supply: supplyId('key'), choose: true },
        ],
      },
      none: [],
    });

    expect(proposal).toEqual([
      { kind: 'command', command: { type: 'MarkKilled', code: aliceCode } },
      { kind: 'command', command: { type: 'MarkKilled', code: bobCode } },
    ]);
  });

  it('reads a standalone game as an empty campaign log', () => {
    const { context, state } = table.start();

    const proposal = campaign.proposeResolution(context, stateAfter(context, state, endWith(r1)), {
      byId: {
        [r1]: [
          {
            kind: 'when',
            condition: {
              kind: 'story',
              story: { kind: 'flag', key: 'houseStillStanding', value: false },
            },
            then: [{ kind: 'addChaosToken', token: 'cultist' }],
          },
        ],
      },
      none: [],
    });

    expect(proposal).toEqual([
      { kind: 'command', command: { type: 'AddChaosToken', token: 'cultist' } },
    ]);
  });

  it('finds no candidate for a picked reference, which only a window picks from', () => {
    const { context, state } = masksTable
      .withLocation(instanceId('cellar'), blankLocation('cellar'), { revealed: true, clues: 2 })
      .start();

    const proposal = campaign.proposeResolution(context, stateAfter(context, state, endWith(r1)), {
      byId: {
        [r1]: [
          {
            kind: 'when',
            condition: { kind: 'countOf', of: locationWithMost('clue'), min: 1 },
            then: [flagGhoulPriestDead],
          },
        ],
      },
      none: [],
    });

    expect(proposal).toEqual([]);
  });

  it('proposes nothing for a condition that fails without "otherwise" steps', () => {
    const proposal = proposalFor({
      kind: 'when',
      condition: thereAre(eachInZone(victoryDisplay, { code: herman }), { min: 1 }),
      then: [flagGhoulPriestDead],
    });

    expect(proposal).toEqual([]);
  });

  it('records the names of the cards whose condition holds, in step order', () => {
    const gotAway = [drew, herman, maskedHunter].map((code) => ({
      code,
      when: {
        kind: 'anyOf',
        conditions: [
          thereAre(eachInPlay({ code }), { min: 1 }),
          thereAre(eachInZone(setAside, { code }), { min: 1 }),
        ],
      } satisfies AbilityCondition,
    }));

    const proposal = proposalFor({
      kind: 'recordNames',
      key: 'cultistsWhoGotAway',
      names: gotAway,
    });

    expect(proposal).toEqual([
      {
        kind: 'command',
        command: {
          type: 'RecordStory',
          key: 'cultistsWhoGotAway',
          value: { kind: 'list', entries: ['Herman Collins', 'The Masked Hunter'] },
        },
      },
    ]);
  });

  it('records nothing when no name qualifies', () => {
    const proposal = proposalFor({
      kind: 'recordNames',
      key: 'cultistsWeInterrogated',
      names: [
        { code: herman, when: thereAre(eachInZone(victoryDisplay, { code: herman }), { min: 1 }) },
      ],
    });

    expect(proposal).toEqual([]);
  });
});

describe('proposeResolution recording how many broods escaped, with a cellar beside the study', () => {
  const brood = cardCode('brood');
  const broodCard = blankEnemy('brood');
  const cellar = instanceId('cellar');
  const resolutions: ScenarioResolutions = {
    byId: { [r1]: [{ kind: 'recordCopies', key: 'broodEscaped', card: { code: brood } }] },
    none: [],
  };
  /** A log that says 4 broods escaped in an earlier game. */
  const log = makeCampaignLog({
    investigators: [campaignMember('alice', 'Alice', 8, 6), campaignMember('bob', 'Bob', 8, 6)],
    story: { broodEscaped: { kind: 'count', value: 4 } },
  });

  it.each<{ where: string; zones: Zone[]; recorded: number }>([
    {
      where: 'one in the cellar and one set aside',
      zones: [atLocation(cellar), setAside],
      recorded: 2,
    },
    { where: 'one engaged with alice', zones: [engagedWith(alice)], recorded: 1 },
    {
      where: 'one set aside and two removed from the game',
      zones: [setAside, outOfGame, outOfGame],
      recorded: 1,
    },
    { where: 'two in the victory display', zones: [victoryDisplay, victoryDisplay], recorded: 0 },
  ])('replaces the count with $recorded for $where', ({ zones, recorded }) => {
    const { context, state } = zones
      .reduce(
        (builder, zone, i) => builder.withCard(instanceId(`brood_${i + 1}`), broodCard, zone),
        table.withLocation(cellar, blankLocation('cellar')).withCampaign(log),
      )
      .start();

    const proposal = campaign.proposeResolution(
      context,
      stateAfter(context, state, endWith(r1)),
      resolutions,
    );

    expect(proposal).toEqual([
      {
        kind: 'command',
        command: {
          type: 'RecordStory',
          key: 'broodEscaped',
          value: { kind: 'count', value: recorded },
        },
      },
    ]);
  });
});

describe('proposeResolution recording the damage on the harbinger, with a cellar beside the study', () => {
  const harbinger = cardCode('harbinger');
  const cellar = instanceId('cellar');
  const resolutions: ScenarioResolutions = {
    byId: {
      [r1]: [
        {
          kind: 'recordTokensOn',
          key: 'harbingerDamage',
          card: { code: harbinger },
          token: 'damage',
        },
      ],
    },
    none: [],
  };
  /** A log that says the harbinger had 2 damage on it when the last scenario ended. */
  const log = makeCampaignLog({
    investigators: [campaignMember('alice', 'Alice', 8, 6), campaignMember('bob', 'Bob', 8, 6)],
    story: { harbingerDamage: { kind: 'count', value: 2 } },
  });

  it.each<{ where: string; zone: Zone; damage: number; recorded: number }>([
    { where: 'set aside', zone: setAside, damage: 5, recorded: 5 },
    { where: 'set aside, unhurt', zone: setAside, damage: 0, recorded: 0 },
    { where: 'in the empty cellar', zone: atLocation(cellar), damage: 3, recorded: 3 },
    { where: 'engaged with alice', zone: engagedWith(alice), damage: 4, recorded: 4 },
    { where: 'in the pursuit area', zone: pursuit, damage: 2, recorded: 2 },
  ])(
    'replaces the damage with $recorded for the harbinger $where with $damage damage',
    ({ zone, damage, recorded }) => {
      const { context, state } = table
        .withLocation(cellar, blankLocation('cellar'))
        .withCard(instanceId('harbinger'), blankEnemy('harbinger', { health: fixed(10) }), zone, {
          tokens: { damage },
        })
        .withCampaign(log)
        .start();

      const proposal = campaign.proposeResolution(
        context,
        stateAfter(context, state, endWith(r1)),
        resolutions,
      );

      expect(proposal).toEqual([
        {
          kind: 'command',
          command: {
            type: 'RecordStory',
            key: 'harbingerDamage',
            value: { kind: 'count', value: recorded },
          },
        },
      ]);
    },
  );

  it.each<{ where: string; zone: Zone }>([
    { where: 'in the victory display', zone: victoryDisplay },
    { where: 'out of the game', zone: outOfGame },
  ])('keeps the 2 damage the log holds for the harbinger $where', ({ zone }) => {
    const { context, state } = table
      .withCard(instanceId('harbinger'), blankEnemy('harbinger'), zone, { tokens: { damage: 6 } })
      .withCampaign(log)
      .start();

    const proposal = campaign.proposeResolution(
      context,
      stateAfter(context, state, endWith(r1)),
      resolutions,
    );

    expect(proposal).toEqual([]);
  });
});

describe('proposeResolution with steps that read the cards beneath the act', () => {
  const elite = trait('Elite');
  const act = instanceId('act');
  const eliteSuspect = blankEnemy('elite_suspect', { traits: [elite] });
  const plainSuspect = blankEnemy('plain_suspect');
  /** Beneath the act, by its only copy, which a resolution still finds once the act left the game. */
  const beneathTheAct = beneath(onlyCopy(cardCode('act')));
  /**
   * The act is current, ending the game in R1 once it advances, with two Elite suspects and a
   * plain one face up beneath it and an Elite one face down, which nothing counts; one more Elite
   * suspect is beneath the study and one in the victory display.
   */
  const suspectsTable = table
    .withAct(act, blankAct('act', { abilities: [whenAdvanced(endScenario(r1))] }))
    .withCard(
      instanceId('questioned_a'),
      eliteSuspect,
      { kind: 'beneath', hostId: act },
      { faceUp: true },
    )
    .withCard(
      instanceId('questioned_b'),
      eliteSuspect,
      { kind: 'beneath', hostId: act },
      { faceUp: true },
    )
    .withCard(
      instanceId('questioned_plain'),
      plainSuspect,
      { kind: 'beneath', hostId: act },
      { faceUp: true },
    )
    .withCard(
      instanceId('unquestioned'),
      eliteSuspect,
      { kind: 'beneath', hostId: act },
      { faceUp: false },
    )
    .withCard(
      instanceId('hidden'),
      eliteSuspect,
      { kind: 'beneath', hostId: study },
      { faceUp: false },
    )
    .withCard(instanceId('defeated'), eliteSuspect, { kind: 'victoryDisplay' });
  const proposalFor = (...steps: ResolutionStep[]) => {
    const { context, state } = suspectsTable.start();
    return campaign.proposeResolution(context, stateAfter(context, state, endWith(r1)), {
      byId: { [r1]: steps },
      none: [],
    });
  };
  const scoured = { kind: 'record', key: 'scoured', value: { kind: 'flag', value: true } } as const;

  it.each([
    { where: 'beneath the act', zones: [beneathTheAct], atLeast: 2, holds: true },
    { where: 'beneath the act', zones: [beneathTheAct], atLeast: 3, holds: false },
    {
      where: 'beneath the act and in the victory display',
      zones: [beneathTheAct, victoryDisplay],
      atLeast: 3,
      holds: true,
    },
    { where: 'in the victory display', zones: [victoryDisplay], atLeast: 2, holds: false },
  ])('counts $atLeast Elite cards $where: $holds', ({ zones, atLeast, holds }) => {
    const proposal = proposalFor({
      kind: 'when',
      condition: thereAre(eachInZone(zones, { trait: elite }), { min: atLeast }),
      then: [scoured],
    });

    expect(proposal).toHaveLength(holds ? 1 : 0);
  });

  it('still finds them beneath the act once it advanced out of the game', () => {
    const threeBeneathTheAct = { printed: 0, victory: [], perCard: 3 };
    const { context, state } = suspectsTable.start();
    const advanced = stateAfter(context, state, { type: 'Advance', deck: 'act' });

    const proposal = campaign.proposeResolution(context, advanced, {
      byId: {
        [r1]: [
          {
            kind: 'when',
            condition: thereAre(eachInZone(outOfGame, { code: cardCode('act') }), { min: 1 }),
            then: [scoured],
          },
          {
            kind: 'awardXp',
            to: 'each',
            amount: 0,
            perCardIn: eachInZone(beneathTheAct),
          },
        ],
      },
      none: [],
    });

    expect(proposal).toEqual([
      {
        kind: 'command',
        command: { type: 'RecordStory', key: 'scoured', value: { kind: 'flag', value: true } },
      },
      {
        kind: 'command',
        command: { type: 'AwardXp', code: aliceCode, amount: 3, from: threeBeneathTheAct },
      },
      {
        kind: 'command',
        command: { type: 'AwardXp', code: bobCode, amount: 3, from: threeBeneathTheAct },
      },
    ]);
  });

  it('offers the values of a recorded choice as one choice, in order', () => {
    const proposal = proposalFor({
      kind: 'recordChoice',
      key: 'foundTheCult',
      values: [
        { kind: 'flag', value: true },
        { kind: 'flag', value: false },
      ],
    });

    expect(proposal).toEqual([
      {
        kind: 'choice',
        options: [
          { type: 'RecordStory', key: 'foundTheCult', value: { kind: 'flag', value: true } },
          { type: 'RecordStory', key: 'foundTheCult', value: { kind: 'flag', value: false } },
        ],
      },
    ]);
  });

  it('awards 1 experience more for each of the three cards beneath the act', () => {
    const proposal = proposalFor({
      kind: 'awardXp',
      to: 'each',
      amount: 1,
      perCardIn: eachInZone(beneathTheAct),
    });

    const from = { printed: 1, victory: [], perCard: 3 };
    expect(proposal).toEqual([
      { kind: 'command', command: { type: 'AwardXp', code: aliceCode, amount: 4, from } },
      { kind: 'command', command: { type: 'AwardXp', code: bobCode, amount: 4, from } },
    ]);
  });
});

describe('applyResolution', () => {
  /** Roland's campaign, at the scenario `newGame()` tables play, before the next one. */
  const atTheTablesScenario = startedCampaign({
    investigators: [roland.code],
    scenarioIds: [CUSTOM_SCENARIO, scenarioId('next_scenario')],
  });
  const awardRoland = { type: 'AwardXp', code: roland.code, amount: 3 } as const;

  it('applies the confirmed commands, records the played scenario and moves on', () => {
    const { context, state } = table.start();
    const ended = stateAfter(context, state, endWith(r1));

    const { log } = campaign.applyResolution(campaignContext, atTheTablesScenario, ended, [
      awardRoland,
    ]);

    expect(log.investigators[0]).toMatchObject({ code: roland.code, xpEarned: 3 });
    expect(log.playedScenarios).toEqual([
      { scenarioId: CUSTOM_SCENARIO, outcome: { kind: 'resolution', id: 'R1' } },
    ]);
    expect(log.position).toBe(1);
  });

  it("records the resolution the players picked instead of the game's", () => {
    const { context, state } = table.start();
    const ended = stateAfter(context, state, endWith(r1));

    const { log } = campaign.applyResolution(campaignContext, atTheTablesScenario, ended, [], {
      kind: 'resolution',
      id: r3,
    });

    expect(log.playedScenarios).toEqual([
      { scenarioId: CUSTOM_SCENARIO, outcome: { kind: 'resolution', id: 'R3' } },
    ]);
  });

  it('records "no resolution" when every investigator left', () => {
    const { context, state } = table.withTurnOf(alice).start();
    const ended = stateAfter(context, state, resign(alice), startTurn(bob), resign(bob));

    const { log } = campaign.applyResolution(campaignContext, atTheTablesScenario, ended, []);

    expect(log.playedScenarios).toEqual([
      { scenarioId: CUSTOM_SCENARIO, outcome: { kind: 'noResolution' } },
    ]);
  });

  it('keeps the scenario current when the players confirm a replay, recording the game as replayed', () => {
    const { context, state } = table.start();
    const ended = stateAfter(context, state, endWith(r1));

    const { log } = campaign.applyResolution(campaignContext, atTheTablesScenario, ended, [
      { type: 'ReplayScenario', outcome: { kind: 'resolution', id: r1 } },
    ]);

    expect(log.playedScenarios).toEqual([
      { scenarioId: CUSTOM_SCENARIO, outcome: { kind: 'resolution', id: 'R1' }, replayed: true },
    ]);
    expect(log.position).toBe(0);
  });

  it('rejects a game that is still running', () => {
    const { state } = table.start();

    expect(
      campaignRejectionOf(() =>
        campaign.applyResolution(campaignContext, atTheTablesScenario, state, [awardRoland]),
      ),
    ).toEqual({ code: 'scenarioNotEnded' });
  });

  it("rejects a game of another scenario than the campaign's current one", () => {
    const { context, state } = table.start();
    const ended = stateAfter(context, state, endWith(r1));
    const atNextScenario = startedCampaign({
      investigators: [roland.code],
      scenarioIds: [scenarioId('first'), CUSTOM_SCENARIO],
    });

    expect(
      campaignRejectionOf(() =>
        campaign.applyResolution(campaignContext, atNextScenario, ended, []),
      ),
    ).toEqual({ code: 'notCurrentScenario', scenarioId: CUSTOM_SCENARIO, current: 'first' });
  });

  it('rejects the whole resolution when one confirmed command is invalid', () => {
    const { context, state } = table.start();
    const ended = stateAfter(context, state, endWith(r1));

    expect(
      campaignRejectionOf(() =>
        campaign.applyResolution(campaignContext, atTheTablesScenario, ended, [
          awardRoland,
          { type: 'RemoveChaosToken', token: 'elderSign' },
        ]),
      ),
    ).toEqual({ code: 'chaosTokenNotInBag', token: 'elderSign' });
  });
});

describe('proposedCommands', () => {
  it('keeps the commands of a proposal in order and drops its by-hand steps', () => {
    const changes = [
      { kind: 'command', command: { type: 'AddChaosToken', token: 'cultist' } },
      { kind: 'byHand', textKey: 'scenario.test.upgradeDecks' },
      { kind: 'command', command: { type: 'AwardXp', code: aliceCode, amount: 2 } },
    ] as const;

    expect(campaign.proposedCommands(changes)).toEqual([
      { type: 'AddChaosToken', token: 'cultist' },
      { type: 'AwardXp', code: aliceCode, amount: 2 },
    ]);
  });

  it('takes the first option of a choice left unchanged', () => {
    const changes = [
      {
        kind: 'choice',
        options: [
          { type: 'AddTrauma', code: aliceCode, kind: 'physical', amount: 1 },
          { type: 'AddTrauma', code: aliceCode, kind: 'mental', amount: 1 },
        ],
      },
    ] as const;

    expect(campaign.proposedCommands(changes)).toEqual([
      { type: 'AddTrauma', code: aliceCode, kind: 'physical', amount: 1 },
    ]);
  });
});
