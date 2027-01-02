import { describe, expect, it } from 'vitest';
import {
  campaignContext,
  campaignRejectionOf,
  agnesMember,
  daisyMember,
  makeCampaignLog,
  rolandMember,
} from '../../test/utils';
import {
  campaign,
  campaignDefinitionId,
  cardCode,
  interludeId,
  resolutionId,
  scenarioId,
  supplyId,
  type CampaignCommand,
  type CampaignDefinition,
  type CampaignLog,
  type InvestigatorCode,
  type SupplyShop,
  type SupplyTarget,
  type InterludeDefinition,
  type InterludeId,
  type InterludeStep,
  type Difficulty,
} from '../index';

const firstScenario = scenarioId('first_scenario');
const secondScenario = scenarioId('second_scenario');
const theSurvivors = interludeId('the_survivors');
const thePrologue = interludeId('the_prologue');

/** An interlude after the first scenario with `steps`. */
function interludeOf(...steps: InterludeStep[]): InterludeDefinition {
  return { id: theSurvivors, afterScenario: firstScenario, steps };
}

/** Roland and Daisy's log, the first scenario played (with no resolution). */
const afterFirstScenario = makeCampaignLog({
  investigators: [rolandMember, daisyMember],
  playedScenarios: [{ scenarioId: firstScenario, outcome: { kind: 'noResolution' } }],
  position: 1,
});

/** Roland and Daisy's log, the first scenario's game ending in "replay this scenario". */
const afterReplayedFirstScenario = makeCampaignLog({
  investigators: [rolandMember, daisyMember],
  playedScenarios: [
    { scenarioId: firstScenario, outcome: { kind: 'noResolution' }, replayed: true },
  ],
  position: 0,
});

describe('findDueInterlude', () => {
  const definition: CampaignDefinition = {
    id: campaignDefinitionId('test_campaign'),
    scenarios: [firstScenario, secondScenario],
    chaosBag: { easy: [], standard: [], hard: [], expert: [] },
    interludes: [interludeOf()],
    log: { notes: [], sheets: [] },
  };

  it.each([
    ['before any scenario was played', makeCampaignLog(), undefined],
    ['after the scenario it follows', afterFirstScenario, theSurvivors],
    ['once it was played', { ...afterFirstScenario, playedInterludes: [theSurvivors] }, undefined],
    ['once the campaign is over', { ...afterFirstScenario, result: 'lost' as const }, undefined],
    ['after a game of the scenario that must be replayed', afterReplayedFirstScenario, undefined],
  ])('%s', (_, log, due) => {
    expect(campaign.findDueInterlude(definition, log)?.id).toBe(due);
  });

  it.each([
    ['before any scenario was played', makeCampaignLog(), thePrologue],
    ['after the first scenario', afterFirstScenario, undefined],
  ])('names a prologue %s', (_, log, due) => {
    const withPrologue: CampaignDefinition = {
      ...definition,
      interludes: [{ id: thePrologue, steps: [] }],
    };

    expect(campaign.findDueInterlude(withPrologue, log)?.id).toBe(due);
  });

  it.each([
    { interludes: [], opens: false },
    { interludes: [{ id: theSurvivors, afterScenario: firstScenario, steps: [] }], opens: false },
    { interludes: [{ id: thePrologue, steps: [] }], opens: true },
  ])('opens with a prologue: $opens for interludes $interludes', ({ interludes, opens }) => {
    expect(campaign.opensWithPrologue({ ...definition, interludes })).toBe(opens);
  });

  it.each<{ escaped: boolean; due: InterludeId | undefined }>([
    { escaped: true, due: theSurvivors },
    { escaped: false, due: undefined },
  ])(
    'offers an interlude played only if they escaped when escaped is $escaped',
    ({ escaped, due }) => {
      const onlyIfEscaped: CampaignDefinition = {
        ...definition,
        interludes: [
          {
            ...interludeOf(),
            when: { kind: 'story', story: { kind: 'flag', key: 'escaped', value: true } },
          },
        ],
      };
      const log = {
        ...afterFirstScenario,
        story: { escaped: { kind: 'flag' as const, value: escaped } },
      };

      expect(campaign.findDueInterlude(onlyIfEscaped, log)?.id).toBe(due);
    },
  );
});

describe('proposeInterlude with supplies (Roland carries 2 provisions, Daisy 1, Agnes none)', () => {
  const provisions = supplyId('provisions');
  const expedition = makeCampaignLog({
    investigators: [
      { ...rolandMember, supplies: { [provisions]: 2 } },
      { ...daisyMember, supplies: { [provisions]: 1 } },
      agnesMember,
    ],
    playedScenarios: [{ scenarioId: firstScenario, outcome: { kind: 'noResolution' } }],
    position: 1,
  });
  const uses = (code: InvestigatorCode, count: number): CampaignCommand => ({
    type: 'UseSupplies',
    code,
    supply: provisions,
    count,
  });

  it('has roland and daisy cross off 1 provisions each, passing over agnes', () => {
    const proposal = campaign.proposeInterlude(
      expedition,
      interludeOf({ kind: 'useSupplies', to: 'each', supply: provisions, count: 'one' }),
      [],
    );

    expect(proposal).toEqual({
      kind: 'changes',
      changes: [
        { kind: 'command', command: uses(rolandMember.code, 1) },
        { kind: 'command', command: uses(daisyMember.code, 1) },
      ],
    });
  });

  it('crosses off one per investigator as a group: roland’s 2 and daisy’s 1 feed all three', () => {
    const proposal = campaign.proposeInterlude(
      expedition,
      interludeOf({
        kind: 'useSupplies',
        to: 'each',
        supply: provisions,
        count: 'perInvestigator',
        short: [{ kind: 'byHand', textKey: 'lowOnRations' }],
      }),
      [],
    );

    expect(proposal).toEqual({
      kind: 'changes',
      changes: [
        { kind: 'command', command: uses(rolandMember.code, 2) },
        { kind: 'command', command: uses(daisyMember.code, 1) },
      ],
    });
  });

  it('lets roland and daisy pick who of them feeds the two, from roland’s 2 and daisy’s 1', () => {
    const proposal = campaign.proposeInterlude(
      makeCampaignLog({
        investigators: [
          { ...rolandMember, supplies: { [provisions]: 2 } },
          { ...daisyMember, supplies: { [provisions]: 1 } },
        ],
        playedScenarios: [{ scenarioId: firstScenario, outcome: { kind: 'noResolution' } }],
        position: 1,
      }),
      interludeOf({
        kind: 'useSupplies',
        to: 'each',
        supply: provisions,
        count: 'perInvestigator',
        short: [{ kind: 'byHand', textKey: 'lowOnRations' }],
      }),
      [],
    );

    expect(proposal).toEqual({
      kind: 'changes',
      changes: [
        {
          kind: 'choice',
          options: [
            {
              type: 'UseGroupSupplies',
              supply: provisions,
              uses: [
                { code: rolandMember.code, count: 1 },
                { code: daisyMember.code, count: 1 },
              ],
            },
            {
              type: 'UseGroupSupplies',
              supply: provisions,
              uses: [{ code: rolandMember.code, count: 2 }],
            },
          ],
        },
      ],
    });
  });

  it('reads Low on Rations twice when roland’s 1 provisions is all three of them have', () => {
    const proposal = campaign.proposeInterlude(
      makeCampaignLog({
        investigators: [
          { ...rolandMember, supplies: { [provisions]: 1 } },
          daisyMember,
          agnesMember,
        ],
        playedScenarios: [{ scenarioId: firstScenario, outcome: { kind: 'noResolution' } }],
        position: 1,
      }),
      interludeOf({
        kind: 'useSupplies',
        to: 'each',
        supply: provisions,
        count: 'perInvestigator',
        short: [{ kind: 'byHand', textKey: 'lowOnRations' }],
      }),
      [],
    );

    expect(proposal).toEqual({
      kind: 'changes',
      changes: [
        { kind: 'command', command: uses(rolandMember.code, 1) },
        { kind: 'byHand', textKey: 'lowOnRations' },
        { kind: 'byHand', textKey: 'lowOnRations' },
      ],
    });
  });

  it('crosses off all of them: roland’s 2 and daisy’s 1', () => {
    const proposal = campaign.proposeInterlude(
      expedition,
      interludeOf({ kind: 'useSupplies', to: 'each', supply: provisions, count: 'all' }),
      [],
    );

    expect(proposal).toEqual({
      kind: 'changes',
      changes: [
        { kind: 'command', command: uses(rolandMember.code, 2) },
        { kind: 'command', command: uses(daisyMember.code, 1) },
      ],
    });
  });

  it('offers roland or daisy to use one, the players’ pick', () => {
    const proposal = campaign.proposeInterlude(
      expedition,
      interludeOf({
        kind: 'useSupplies',
        to: 'each',
        supply: provisions,
        count: 'one',
        choose: true,
      }),
      [],
    );

    expect(proposal).toEqual({
      kind: 'changes',
      changes: [
        { kind: 'choice', options: [uses(rolandMember.code, 1), uses(daisyMember.code, 1)] },
      ],
    });
  });

  it('opens a shop with 5 points for each living investigator of three', () => {
    const shop: SupplyShop = {
      points: [10, 7, 5, 4],
      offers: [{ supply: provisions, cost: 1, repeatable: true }],
    };
    const proposal = campaign.proposeInterlude(
      {
        ...expedition,
        investigators: [rolandMember, daisyMember, { ...agnesMember, fate: 'killed' }],
      },
      interludeOf({ kind: 'supplyShop', shop }),
      [],
    );

    expect(proposal).toEqual({
      kind: 'changes',
      changes: [
        { kind: 'supplyShop', code: rolandMember.code, shop, points: 5 },
        { kind: 'supplyShop', code: daisyMember.code, shop, points: 5 },
      ],
    });
  });

  it.each([
    { supply: provisions, then: 'eatsWell' },
    { supply: supplyId('map'), then: 'getsLost' },
  ])('takes the branch of "an investigator has $supply"', ({ supply, then }) => {
    const proposal = campaign.proposeInterlude(
      expedition,
      interludeOf({
        kind: 'when',
        condition: { kind: 'supply', supply },
        then: [{ kind: 'record', key: 'eatsWell', value: { kind: 'flag', value: true } }],
        otherwise: [{ kind: 'record', key: 'getsLost', value: { kind: 'flag', value: true } }],
      }),
      [],
    );

    expect(proposal).toEqual({
      kind: 'changes',
      changes: [
        {
          kind: 'command',
          command: { type: 'RecordStory', key: then, value: { kind: 'flag', value: true } },
        },
      ],
    });
  });

  it.each<{ to: SupplyTarget; hit: InvestigatorCode[] }>([
    { to: { carrying: provisions }, hit: [rolandMember.code, daisyMember.code] },
    { to: { lacking: provisions }, hit: [agnesMember.code] },
  ])('deals 1 mental trauma to those the target $to names, $hit', ({ to, hit }) => {
    const proposal = campaign.proposeInterlude(
      expedition,
      interludeOf({ kind: 'addTrauma', to, trauma: 'mental', amount: 1 }),
      [],
    );

    expect(proposal).toEqual({
      kind: 'changes',
      changes: hit.map((code) => ({
        kind: 'command',
        command: { type: 'AddTrauma', code, kind: 'mental', amount: 1 },
      })),
    });
  });

  it('lets agnes, without provisions, pick 1 physical or 1 mental trauma', () => {
    const proposal = campaign.proposeInterlude(
      expedition,
      interludeOf({
        kind: 'addTrauma',
        to: { lacking: provisions },
        trauma: 'physicalOrMental',
        amount: 1,
      }),
      [],
    );

    expect(proposal).toEqual({
      kind: 'changes',
      changes: [
        {
          kind: 'choice',
          options: [
            { type: 'AddTrauma', code: agnesMember.code, kind: 'physical', amount: 1 },
            { type: 'AddTrauma', code: agnesMember.code, kind: 'mental', amount: 1 },
          ],
        },
      ],
    });
  });

  it('lets the players pick roland or daisy, and physical or mental, for any one with provisions', () => {
    const proposal = campaign.proposeInterlude(
      expedition,
      interludeOf({
        kind: 'addTrauma',
        to: { carrying: provisions },
        trauma: 'physicalOrMental',
        amount: 1,
        choose: true,
      }),
      [],
    );

    expect(proposal).toEqual({
      kind: 'changes',
      changes: [
        {
          kind: 'choice',
          options: [
            { type: 'AddTrauma', code: rolandMember.code, kind: 'physical', amount: 1 },
            { type: 'AddTrauma', code: rolandMember.code, kind: 'mental', amount: 1 },
            { type: 'AddTrauma', code: daisyMember.code, kind: 'physical', amount: 1 },
            { type: 'AddTrauma', code: daisyMember.code, kind: 'mental', amount: 1 },
          ],
        },
      ],
    });
  });

  it('offers each living investigator as the pick: 2 experience with provisions, trauma without', () => {
    const proposal = campaign.proposeInterlude(
      {
        ...expedition,
        investigators: [
          { ...rolandMember, supplies: { [provisions]: 2 } },
          { ...daisyMember, fate: 'killed' },
          agnesMember,
        ],
      },
      interludeOf({
        kind: 'pickBySupply',
        supply: provisions,
        carrying: { kind: 'awardXp', amount: 2 },
        lacking: { kind: 'addTrauma', trauma: 'mental', amount: 1 },
      }),
      [],
    );

    expect(proposal).toEqual({
      kind: 'changes',
      changes: [
        {
          kind: 'choice',
          options: [
            { type: 'AwardXp', code: rolandMember.code, amount: 2 },
            { type: 'AddTrauma', code: agnesMember.code, kind: 'mental', amount: 1 },
          ],
        },
      ],
    });
  });
});

describe('proposeInterlude', () => {
  const mentalTraumaFor = (code: InvestigatorCode) => ({
    kind: 'command',
    command: { type: 'AddTrauma', code, kind: 'mental', amount: 1 },
  });

  it.each<{ blood: number; traumatized: InvestigatorCode[] }>([
    { blood: 12, traumatized: [rolandMember.code, daisyMember.code] },
    { blood: 11, traumatized: [] },
  ])(
    'gives each investigator 1 mental trauma only with exactly 12 blood tokens in the bag: $blood',
    ({ blood, traumatized }) => {
      const proposal = campaign.proposeInterlude(
        { ...afterFirstScenario, chaosBag: ['0', ...Array<'blood'>(blood).fill('blood')] },
        interludeOf({
          kind: 'when',
          condition: { kind: 'chaosBag', token: 'blood', count: 12 },
          then: [{ kind: 'addTrauma', to: 'each', trauma: 'mental', amount: 1 }],
        }),
        [],
      );

      expect(proposal).toEqual({ kind: 'changes', changes: traumatized.map(mentalTraumaFor) });
    },
  );

  it.each<{ before: string[]; added: string[][]; written: string[][] }>([
    { before: [], added: [['Journal']], written: [['Journal']] },
    { before: ['Flute'], added: [['Journal']], written: [['Flute', 'Journal']] },
    { before: ['Flute'], added: [['Flute']], written: [] },
    {
      before: ['Flute'],
      added: [['Journal'], ['Formulae']],
      written: [
        ['Flute', 'Journal'],
        ['Flute', 'Journal', 'Formulae'],
      ],
    },
  ])(
    'adds $added to the mementos list holding $before, writing $written',
    ({ before, added, written }) => {
      const log: CampaignLog = {
        ...afterFirstScenario,
        story: before.length > 0 ? { mementos: { kind: 'list', entries: before } } : {},
      };

      const proposal = campaign.proposeInterlude(
        log,
        interludeOf(
          ...added.map((names) => ({ kind: 'addToList' as const, key: 'mementos', names })),
        ),
        [],
      );

      expect(proposal).toEqual({
        kind: 'changes',
        changes: written.map((entries) => ({
          kind: 'command',
          command: { type: 'RecordStory', key: 'mementos', value: { kind: 'list', entries } },
        })),
      });
    },
  );

  it('turns the steps into campaign commands for each living investigator', () => {
    const proposal = campaign.proposeInterlude(
      { ...afterFirstScenario, investigators: [rolandMember, { ...daisyMember, fate: 'killed' }] },
      interludeOf(
        { kind: 'record', key: 'theSurvivorsMet', value: { kind: 'flag', value: true } },
        { kind: 'addChaosToken', token: 'elderThing' },
        { kind: 'awardXp', to: 'each', amount: 2 },
        { kind: 'addTrauma', to: 'each', trauma: 'mental', amount: 1 },
        { kind: 'byHand', textKey: 'interlude.shuffleDecks' },
      ),
      [],
    );

    expect(proposal).toEqual({
      kind: 'changes',
      changes: [
        {
          kind: 'command',
          command: {
            type: 'RecordStory',
            key: 'theSurvivorsMet',
            value: { kind: 'flag', value: true },
          },
        },
        { kind: 'command', command: { type: 'AddChaosToken', token: 'elderThing' } },
        { kind: 'command', command: { type: 'AwardXp', code: rolandMember.code, amount: 2 } },
        {
          kind: 'command',
          command: { type: 'AddTrauma', code: rolandMember.code, kind: 'mental', amount: 1 },
        },
        { kind: 'byHand', textKey: 'interlude.shuffleDecks' },
      ],
    });
  });

  it("takes a resolution's steps too: a story choice and the team driven insane", () => {
    const proposal = campaign.proposeInterlude(
      afterFirstScenario,
      interludeOf(
        {
          kind: 'recordChoice',
          key: 'sidedWith',
          values: [
            { kind: 'flag', value: true },
            { kind: 'flag', value: false },
          ],
        },
        { kind: 'markInsane', to: 'each' },
      ),
      [],
    );

    expect(proposal).toEqual({
      kind: 'changes',
      changes: [
        {
          kind: 'choice',
          options: [
            { type: 'RecordStory', key: 'sidedWith', value: { kind: 'flag', value: true } },
            { type: 'RecordStory', key: 'sidedWith', value: { kind: 'flag', value: false } },
          ],
        },
        { kind: 'command', command: { type: 'MarkInsane', code: rolandMember.code } },
        { kind: 'command', command: { type: 'MarkInsane', code: daisyMember.code } },
      ],
    });
  });

  it('offers a card one investigator earns as a choice between the living team', () => {
    const drMilan = cardCode('02080');

    const proposal = campaign.proposeInterlude(
      afterFirstScenario,
      interludeOf({ kind: 'earnCard', to: 'each', choose: true, card: drMilan }),
      [],
    );

    expect(proposal).toEqual({
      kind: 'changes',
      changes: [
        {
          kind: 'choice',
          options: [
            { type: 'EarnCard', code: rolandMember.code, card: drMilan },
            { type: 'EarnCard', code: daisyMember.code, card: drMilan },
          ],
        },
      ],
    });
  });

  it.each([
    ['when the log holds the flag', { rescuedTheProfessor: { kind: 'flag', value: true } }, 3],
    ['when it does not', {}, 1],
  ] as const)('reads the campaign log %s', (_, story, xp) => {
    const proposal = campaign.proposeInterlude(
      { ...afterFirstScenario, investigators: [rolandMember], story },
      interludeOf({
        kind: 'when',
        condition: {
          kind: 'story',
          story: { kind: 'flag', key: 'rescuedTheProfessor', value: true },
        },
        then: [{ kind: 'awardXp', to: 'each', amount: 3 }],
        otherwise: [{ kind: 'awardXp', to: 'each', amount: 1 }],
      }),
      [],
    );

    expect(proposal).toEqual({
      kind: 'changes',
      changes: [
        { kind: 'command', command: { type: 'AwardXp', code: rolandMember.code, amount: xp } },
      ],
    });
  });

  it.each([
    { team: 'Roland alone', investigators: [rolandMember], xp: 1 },
    {
      team: 'Roland and Daisy, killed and not yet replaced',
      investigators: [rolandMember, { ...daisyMember, fate: 'killed' as const }],
      xp: 3,
    },
  ])('counts every seat for "2 or more investigators": $team', ({ investigators, xp }) => {
    const proposal = campaign.proposeInterlude(
      { ...afterFirstScenario, investigators },
      interludeOf({
        kind: 'when',
        condition: { kind: 'players', atLeast: 2 },
        then: [{ kind: 'awardXp', to: 'each', amount: 3 }],
        otherwise: [{ kind: 'awardXp', to: 'each', amount: 1 }],
      }),
      [],
    );

    expect(proposal).toEqual({
      kind: 'changes',
      changes: [
        { kind: 'command', command: { type: 'AwardXp', code: rolandMember.code, amount: xp } },
      ],
    });
  });

  it.each<{ difficulty: Difficulty; xp: number }>([
    { difficulty: 'standard', xp: 1 },
    { difficulty: 'expert', xp: 3 },
  ])(
    'reads the campaign\'s difficulty for "on Hard or Expert": $difficulty',
    ({ difficulty, xp }) => {
      const proposal = campaign.proposeInterlude(
        { ...afterFirstScenario, investigators: [rolandMember], difficulty },
        interludeOf({
          kind: 'when',
          condition: { kind: 'difficulty', in: ['hard', 'expert'] },
          then: [{ kind: 'awardXp', to: 'each', amount: 3 }],
          otherwise: [{ kind: 'awardXp', to: 'each', amount: 1 }],
        }),
        [],
      );

      expect(proposal).toEqual({
        kind: 'changes',
        changes: [
          { kind: 'command', command: { type: 'AwardXp', code: rolandMember.code, amount: xp } },
        ],
      });
    },
  );

  describe('a decision of the players, with a second one behind its first option', () => {
    const decision = interludeOf({
      kind: 'decide',
      questionKey: 'interlude.whereToGo',
      options: [
        {
          labelKey: 'interlude.toTheTrain',
          steps: [
            {
              kind: 'decide',
              questionKey: 'interlude.whoStaysBehind',
              options: [
                { labelKey: 'interlude.nobody', steps: [] },
                { labelKey: 'interlude.theProfessor', steps: [] },
              ],
            },
            { kind: 'addChaosToken', token: 'cultist' },
          ],
        },
        { labelKey: 'interlude.toTheMuseum', steps: [{ kind: 'removeChaosToken', token: '-1' }] },
      ],
    });
    const log = { ...afterFirstScenario, investigators: [rolandMember] };

    it.each([
      [
        'asks the first question before any answer',
        [],
        {
          kind: 'question',
          question: {
            questionKey: 'interlude.whereToGo',
            options: ['interlude.toTheTrain', 'interlude.toTheMuseum'],
          },
        },
      ],
      [
        'asks the question behind the first answer next',
        [0],
        {
          kind: 'question',
          question: {
            questionKey: 'interlude.whoStaysBehind',
            options: ['interlude.nobody', 'interlude.theProfessor'],
          },
        },
      ],
      [
        'proposes the steps of both answers',
        [0, 1],
        {
          kind: 'changes',
          changes: [{ kind: 'command', command: { type: 'AddChaosToken', token: 'cultist' } }],
        },
      ],
      [
        'proposes the steps of the other option, which asks nothing more',
        [1],
        {
          kind: 'changes',
          changes: [{ kind: 'command', command: { type: 'RemoveChaosToken', token: '-1' } }],
        },
      ],
      [
        'asks again for an answer outside the options',
        [5],
        {
          kind: 'question',
          question: {
            questionKey: 'interlude.whereToGo',
            options: ['interlude.toTheTrain', 'interlude.toTheMuseum'],
          },
        },
      ],
    ] as const)('%s', (_, answers, proposal) => {
      expect(campaign.proposeInterlude(log, decision, answers)).toEqual(proposal);
    });
  });

  it('refuses a story condition that asks a record of another kind than the log holds', () => {
    const asksAFlag = interludeOf({
      kind: 'when',
      condition: { kind: 'story', story: { kind: 'flag', key: 'cultistsWhoGotAway', value: true } },
      then: [],
    });
    const holdsAList = {
      ...afterFirstScenario,
      story: { cultistsWhoGotAway: { kind: 'list', entries: ['Ruth Turner'] } } as const,
    };

    expect(campaignRejectionOf(() => campaign.proposeInterlude(holdsAList, asksAFlag, []))).toEqual(
      { code: 'storyConditionMismatch', key: 'cultistsWhoGotAway', condition: 'flag' },
    );
  });

  it('proposes nothing more for an investigator its trauma drives insane', () => {
    const nearlyInsane = { ...rolandMember, mentalTrauma: rolandMember.sanity - 1 };

    const proposal = campaign.proposeInterlude(
      { ...afterFirstScenario, investigators: [nearlyInsane] },
      interludeOf(
        { kind: 'addTrauma', to: 'each', trauma: 'mental', amount: 1 },
        { kind: 'awardXp', to: 'each', amount: 2 },
      ),
      [],
    );

    expect(proposal).toEqual({
      kind: 'changes',
      changes: [
        {
          kind: 'command',
          command: { type: 'AddTrauma', code: rolandMember.code, kind: 'mental', amount: 1 },
        },
      ],
    });
  });
});

describe('interludeConditionHolds (Roland carries a map, Daisy nothing)', () => {
  const map = supplyId('map');
  const torches = supplyId('torches');
  const expedition = makeCampaignLog({
    investigators: [{ ...rolandMember, supplies: { [map]: 1 } }, daisyMember],
    story: { braziersAreLit: { kind: 'flag', value: true } },
  });

  it.each([
    ['a supply someone carries', { kind: 'supply', supply: map } as const, true],
    ['a supply nobody carries', { kind: 'supply', supply: torches } as const, false],
    [
      'a yes flag in the log',
      { kind: 'story', story: { kind: 'flag', key: 'braziersAreLit', value: true } } as const,
      true,
    ],
    [
      'a flag the log lacks',
      { kind: 'story', story: { kind: 'flag', key: 'theWayIsShut', value: true } } as const,
      false,
    ],
  ])('answers %s', (_, condition, holds) => {
    expect(campaign.interludeConditionHolds(expedition, condition)).toBe(holds);
  });

  it('refuses a story condition on a record of another kind', () => {
    const asksAList = {
      kind: 'story',
      story: { kind: 'listsName', key: 'braziersAreLit', name: 'Ruth Turner' },
    } as const;

    expect(
      campaignRejectionOf(() => campaign.interludeConditionHolds(expedition, asksAList)),
    ).toEqual({ code: 'storyConditionMismatch', key: 'braziersAreLit', condition: 'listsName' });
  });
});

describe('findDueInterlude for an interlude after whichever of two scenarios came second', () => {
  const armitagesFate = interludeId('armitages_fate');
  const definition: CampaignDefinition = {
    id: campaignDefinitionId('test_campaign'),
    scenarios: [firstScenario, secondScenario],
    chaosBag: { easy: [], standard: [], hard: [], expert: [] },
    interludes: [
      {
        id: armitagesFate,
        afterScenario: [firstScenario, secondScenario],
        when: {
          kind: 'allOf',
          conditions: [
            { kind: 'played', scenario: firstScenario },
            { kind: 'played', scenario: secondScenario },
          ],
        },
        steps: [],
      },
    ],
    log: { notes: [], sheets: [] },
  };

  it.each([
    { played: [firstScenario], due: undefined },
    { played: [secondScenario], due: undefined },
    { played: [firstScenario, secondScenario], due: armitagesFate },
    { played: [secondScenario, firstScenario], due: armitagesFate },
  ])('names $due after $played', ({ played, due }) => {
    const log = makeCampaignLog({
      playedScenarios: played.map((id) => ({
        scenarioId: id,
        outcome: { kind: 'noResolution' as const },
      })),
      position: played.length,
    });

    expect(campaign.findDueInterlude(definition, log)?.id).toBe(due);
  });
});

describe('a prologue in which the players choose the first scenario', () => {
  const choosingPrologue: InterludeDefinition = {
    id: thePrologue,
    steps: [
      {
        kind: 'decide',
        questionKey: 'prologue.whichFirst',
        options: [
          { labelKey: 'prologue.first', steps: [{ kind: 'playNext', scenario: firstScenario }] },
          { labelKey: 'prologue.second', steps: [{ kind: 'playNext', scenario: secondScenario }] },
        ],
      },
    ],
  };
  const beforeAnyScenario = makeCampaignLog({ scenarioIds: [firstScenario, secondScenario] });

  it('proposes to play the second scenario next once the players pick it', () => {
    expect(campaign.proposeInterlude(beforeAnyScenario, choosingPrologue, [1])).toEqual({
      kind: 'changes',
      changes: [
        { kind: 'command', command: { type: 'PlayNextScenario', scenarioId: secondScenario } },
      ],
    });
  });

  it('plays the second scenario first, then the first one, once written', () => {
    const written = campaign.applyInterlude(campaignContext, beforeAnyScenario, choosingPrologue, [
      { type: 'PlayNextScenario', scenarioId: secondScenario },
    ]);

    expect(written.log.scenarioIds).toEqual([secondScenario, firstScenario]);
  });
});

describe('applyInterlude', () => {
  it('writes the confirmed commands and the interlude as played, each caused by it', () => {
    const written = campaign.applyInterlude(campaignContext, afterFirstScenario, interludeOf(), [
      { type: 'AwardXp', code: rolandMember.code, amount: 2 },
    ]);

    expect(written.log.playedInterludes).toEqual([theSurvivors]);
    expect(campaign.findInvestigator(written.log, rolandMember.code)?.xpEarned).toBe(2);
    expect(written.events.map((event) => event.type)).toEqual(['XpChanged', 'InterludePlayed']);
    expect(written.causes).toEqual([
      { kind: 'interlude', interludeId: theSurvivors },
      { kind: 'interlude', interludeId: theSurvivors },
    ]);
  });

  it('refuses an interlude that does not follow the last played scenario', () => {
    expect(
      campaignRejectionOf(() =>
        campaign.applyInterlude(campaignContext, makeCampaignLog(), interludeOf(), []),
      ),
    ).toEqual({ code: 'interludeNotDue', interludeId: theSurvivors });
  });

  it('writes a prologue before the first scenario: roland takes a rope', () => {
    const rope = supplyId('rope');
    const written = campaign.applyInterlude(
      campaignContext,
      makeCampaignLog(),
      { id: thePrologue, steps: [] },
      [{ type: 'GainSupplies', code: rolandMember.code, supply: rope, count: 1 }],
    );

    expect(campaign.findInvestigator(written.log, rolandMember.code)?.supplies).toEqual({
      rope: 1,
    });
    expect(written.log.playedInterludes).toEqual([thePrologue]);
  });

  it('refuses an interlude of a campaign that is over', () => {
    const lost = { ...afterFirstScenario, result: 'lost' as const };

    expect(
      campaignRejectionOf(() => campaign.applyInterlude(campaignContext, lost, interludeOf(), [])),
    ).toEqual({ code: 'interludeNotDue', interludeId: theSurvivors });
  });

  it('refuses an interlude after a game of its scenario that must be replayed', () => {
    expect(
      campaignRejectionOf(() =>
        campaign.applyInterlude(campaignContext, afterReplayedFirstScenario, interludeOf(), []),
      ),
    ).toEqual({ code: 'interludeNotDue', interludeId: theSurvivors });
  });

  it('refuses an interlude whose condition the log does not meet', () => {
    const onlyIfEscaped: InterludeDefinition = {
      ...interludeOf(),
      when: { kind: 'story', story: { kind: 'flag', key: 'escaped', value: true } },
    };

    expect(
      campaignRejectionOf(() =>
        campaign.applyInterlude(campaignContext, afterFirstScenario, onlyIfEscaped, []),
      ),
    ).toEqual({ code: 'interludeNotDue', interludeId: theSurvivors });
  });

  it('skips the second scenario straight to its Resolution 1, so none is left to play', () => {
    const pathsAreKnown: InterludeDefinition = {
      id: interludeId('paths_are_known'),
      afterScenario: firstScenario,
      skipsTo: resolutionId('R1'),
      steps: [],
    };

    const twoScenariosFirstPlayed = makeCampaignLog({
      scenarioIds: [firstScenario, secondScenario],
      playedScenarios: [{ scenarioId: firstScenario, outcome: { kind: 'noResolution' } }],
      position: 1,
    });

    const written = campaign.applyInterlude(
      campaignContext,
      twoScenariosFirstPlayed,
      pathsAreKnown,
      [],
    );

    expect(written.log.playedScenarios).toEqual([
      { scenarioId: firstScenario, outcome: { kind: 'noResolution' } },
      { scenarioId: secondScenario, outcome: { kind: 'resolution', id: resolutionId('R1') } },
    ]);
    expect(campaign.findCurrentScenarioId(written.log)).toBeUndefined();
    expect(written.log.playedInterludes).toEqual([interludeId('paths_are_known')]);
  });

  it('refuses an interlude played already', () => {
    const played = { ...afterFirstScenario, playedInterludes: [theSurvivors] };

    expect(
      campaignRejectionOf(() =>
        campaign.applyInterlude(campaignContext, played, interludeOf(), []),
      ),
    ).toEqual({ code: 'interludeAlreadyPlayed', interludeId: theSurvivors });
  });
});

describe('walkInterlude (Roland and Daisy after the first scenario)', () => {
  const flag = (key: string): InterludeStep => ({
    kind: 'record',
    key,
    value: { kind: 'flag', value: true },
  });
  const recorded = (key: string) => ({
    kind: 'command',
    command: { type: 'RecordStory', key, value: { kind: 'flag', value: true } },
  });
  const campOrRoad: InterludeStep = {
    kind: 'decide',
    questionKey: 'interlude.where',
    options: [
      { labelKey: 'interlude.camp', steps: [flag('madeCamp')] },
      { labelKey: 'interlude.road', steps: [flag('tookTheRoad')] },
    ],
  };
  const marchThenChoose = interludeOf(flag('marched'), campOrRoad, flag('arrived'));

  it('stops at the unanswered question, keeping the changes of the steps before it', () => {
    const walk = campaign.walkInterlude(afterFirstScenario, marchThenChoose, []);

    expect(walk).toEqual({
      changes: [recorded('marched')],
      stepEnds: [1, 1],
      answerEnds: [0, 0],
      question: { questionKey: 'interlude.where', options: ['interlude.camp', 'interlude.road'] },
    });
  });

  it('ends each top-level step where its changes and answers end once the question is answered', () => {
    const road = 1;

    const walk = campaign.walkInterlude(afterFirstScenario, marchThenChoose, [road]);

    expect(walk).toEqual({
      changes: [recorded('marched'), recorded('tookTheRoad'), recorded('arrived')],
      stepEnds: [1, 2, 3],
      answerEnds: [0, 1, 1],
    });
  });

  it('ends the steps within the changes that are left once an investigator is eliminated', () => {
    const daisyGoesInsane: InterludeStep = {
      kind: 'addTrauma',
      to: 'each',
      trauma: 'mental',
      amount: 1,
    };
    const insaneDaisy = {
      ...afterFirstScenario,
      investigators: [rolandMember, { ...daisyMember, mentalTrauma: 8 }],
    };

    const walk = campaign.walkInterlude(
      insaneDaisy,
      interludeOf(daisyGoesInsane, { kind: 'awardXp', to: 'each', amount: 2 }),
      [],
    );

    expect(walk).toEqual({
      changes: [
        {
          kind: 'command',
          command: { type: 'AddTrauma', code: rolandMember.code, kind: 'mental', amount: 1 },
        },
        {
          kind: 'command',
          command: { type: 'AddTrauma', code: daisyMember.code, kind: 'mental', amount: 1 },
        },
        { kind: 'command', command: { type: 'AwardXp', code: rolandMember.code, amount: 2 } },
      ],
      stepEnds: [2, 3],
      answerEnds: [0, 0],
    });
  });
});
