import {
  campaign,
  campaignId,
  resolutionId,
  type CampaignInvestigator,
  type CampaignLog,
  type ChaosToken,
  type Difficulty,
} from '@arkham/engine';
import {
  agnes,
  campaignContext,
  daisy,
  daisyMember,
  makeCampaignLog,
  roland,
  rolandMember,
  wendy,
} from '@arkham/engine/test/utils';
import { describe, expect, it } from 'vitest';
import { heartOfTheEldersPartOne } from '../heart_of_the_elders/part_one';
import { heartOfTheEldersPartTwo } from '../heart_of_the_elders/part_two';
import { theBoundaryBeyond } from '../the_boundary_beyond/scenario';
import { theDoomOfEztli } from '../the_doom_of_eztli/scenario';
import { threadsOfFate } from '../threads_of_fate/scenario';
import { UNTAMED_WILDS_CODES } from '../the_untamed_wilds/cards';
import { theUntamedWilds } from '../the_untamed_wilds/scenario';
import {
  EXPEDITIONS_END,
  FORGOTTEN_AGE_PROLOGUE,
  JUNGLE_BECKONS,
  RESTLESS_NIGHTS,
  RESUPPLY_POINT,
  SIX_PATHS_KNOWN,
  THE_DRIVE_SOUTH,
  theForgottenAge,
} from './campaign';
import { FORGOTTEN_AGE_SUPPLIES, PROLOGUE_SHOP, RESUPPLY_SHOP } from './supplies';

const supplies = FORGOTTEN_AGE_SUPPLIES;

/** A new Forgotten Age campaign on Standard with Roland (the lead) and Daisy. */
function newCampaign() {
  return campaign.executeCommand(
    campaignContext,
    campaign.createEmptyLog(),
    campaign.compileStart(theForgottenAge, {
      campaignId: campaignId('forgotten_age'),
      difficulty: 'standard',
      investigators: [roland.code, daisy.code],
    }),
  ).log;
}

describe('The Forgotten Age campaign definition', () => {
  it('plays The Untamed Wilds, The Doom of Eztli, Threads of Fate, The Boundary Beyond, then both parts of Heart of the Elders', () => {
    const start = campaign.compileStart(theForgottenAge, {
      campaignId: campaignId('forgotten_age'),
      difficulty: 'standard',
      investigators: [roland.code],
    });

    expect(start.scenarioIds).toEqual([
      'the-untamed-wilds',
      'the-doom-of-eztli',
      'threads-of-fate',
      'the-boundary-beyond',
      'heart-of-the-elders-part-1',
      'heart-of-the-elders-part-2',
    ]);
  });

  // prettier-ignore
  it.each<{ difficulty: Difficulty; bag: ChaosToken[] }>([
    { difficulty: 'easy', bag: ['+1', '+1', '0', '0', '0', '-1', '-1', '-2', '-3', 'skull', 'skull', 'elderThing', 'autoFail', 'elderSign'] },
    { difficulty: 'standard', bag: ['+1', '0', '0', '0', '-1', '-2', '-2', '-3', '-5', 'skull', 'skull', 'elderThing', 'autoFail', 'elderSign'] },
    { difficulty: 'hard', bag: ['+1', '0', '0', '-1', '-2', '-3', '-3', '-4', '-6', 'skull', 'skull', 'elderThing', 'autoFail', 'elderSign'] },
    { difficulty: 'expert', bag: ['0', '-1', '-2', '-2', '-3', '-3', '-4', '-4', '-6', '-8', 'skull', 'skull', 'elderThing', 'autoFail', 'elderSign'] },
  ])('fills the chaos bag of $difficulty as the campaign guide lists it', ({ difficulty, bag }) => {
    const start = campaign.compileStart(theForgottenAge, {
      campaignId: campaignId('forgotten_age'),
      difficulty,
      investigators: [roland.code],
    });

    expect(start.chaosBag).toEqual(bag);
  });

  it('reads the prologue before the first scenario', () => {
    expect(campaign.findDueInterlude(theForgottenAge, newCampaign())).toBe(FORGOTTEN_AGE_PROLOGUE);
  });

  it('opens the supply shop with 7 points each for roland and daisy, after the expedition leader', () => {
    const proposal = campaign.proposeInterlude(newCampaign(), FORGOTTEN_AGE_PROLOGUE, []);

    expect(proposal).toEqual({
      kind: 'changes',
      changes: [
        { kind: 'byHand', textKey: 'story.theForgottenAge.expeditionLeader' },
        { kind: 'supplyShop', code: roland.code, shop: PROLOGUE_SHOP, points: 7 },
        { kind: 'supplyShop', code: daisy.code, shop: PROLOGUE_SHOP, points: 7 },
      ],
    });
  });

  it.each([
    { team: 'roland', investigators: [roland], points: 10 },
    { team: 'roland and daisy', investigators: [roland, daisy], points: 7 },
    { team: 'roland, daisy and agnes', investigators: [roland, daisy, agnes], points: 5 },
    {
      team: 'roland, daisy, agnes and wendy',
      investigators: [roland, daisy, agnes, wendy],
      points: 4,
    },
  ])('grants $points supply points each to $team', ({ investigators, points }) => {
    const log = campaign.executeCommand(
      campaignContext,
      campaign.createEmptyLog(),
      campaign.compileStart(theForgottenAge, {
        campaignId: campaignId('forgotten_age'),
        difficulty: 'standard',
        investigators: investigators.map(({ code }) => code),
      }),
    ).log;

    const proposal = campaign.proposeInterlude(log, FORGOTTEN_AGE_PROLOGUE, []);

    expect(proposal).toMatchObject({
      changes: expect.arrayContaining(
        investigators.map(({ code }) => ({
          kind: 'supplyShop',
          code,
          shop: PROLOGUE_SHOP,
          points,
        })),
      ),
    });
  });
});

describe('Restless Nights (Roland carries a blanket, binoculars and 1 provisions; Daisy nothing)', () => {
  const afterTheUntamedWilds: CampaignLog = makeCampaignLog({
    investigators: [
      {
        ...rolandMember,
        supplies: { [supplies.blanket]: 1, [supplies.binoculars]: 1, [supplies.provisions]: 1 },
      },
      daisyMember,
    ],
    playedScenarios: [
      { scenarioId: theUntamedWilds.id, outcome: { kind: 'resolution', id: resolutionId('R1') } },
    ],
    playedInterludes: [FORGOTTEN_AGE_PROLOGUE.id],
    position: 1,
  });

  it('is read after The Untamed Wilds', () => {
    expect(campaign.findDueInterlude(theForgottenAge, afterTheUntamedWilds)).toBe(RESTLESS_NIGHTS);
  });

  it('proposes daisy’s trauma, roland’s provisions, the lookout and the medicine by hand', () => {
    const proposal = campaign.proposeInterlude(afterTheUntamedWilds, RESTLESS_NIGHTS, []);

    expect(proposal).toEqual({
      kind: 'changes',
      changes: [
        {
          kind: 'choice',
          options: [
            { type: 'AddTrauma', code: daisy.code, kind: 'physical', amount: 1 },
            { type: 'AddTrauma', code: daisy.code, kind: 'mental', amount: 1 },
          ],
        },
        {
          kind: 'command',
          command: {
            type: 'UseSupplies',
            code: roland.code,
            supply: supplies.provisions,
            count: 1,
          },
        },
        { kind: 'byHand', textKey: 'story.theForgottenAge.lowOnRations' },
        {
          kind: 'choice',
          options: [
            { type: 'AwardXp', code: roland.code, amount: 2 },
            { type: 'AddTrauma', code: daisy.code, kind: 'mental', amount: 1 },
          ],
        },
        { kind: 'byHand', textKey: 'story.theForgottenAge.medicineAndPoison' },
      ],
    });
  });
});

describe("Expedition's End", () => {
  const yes = { kind: 'flag', value: true } as const;
  const afterTheDoomOfEztli = (story: CampaignLog['story']): CampaignLog =>
    makeCampaignLog({
      investigators: [rolandMember, daisyMember],
      story,
      playedScenarios: [
        { scenarioId: theUntamedWilds.id, outcome: { kind: 'resolution', id: resolutionId('R1') } },
        { scenarioId: theDoomOfEztli.id, outcome: { kind: 'resolution', id: resolutionId('R1') } },
      ],
      playedInterludes: [FORGOTTEN_AGE_PROLOGUE.id, RESTLESS_NIGHTS.id],
      position: 2,
    });
  const investigatorsHaveTheRelic = afterTheDoomOfEztli({ investigatorsRecoveredTheRelic: yes });
  const alejandroHasTheRelic = afterTheDoomOfEztli({ alejandroRecoveredTheRelic: yes });
  const [museum, hide] = [0, 1];

  it('is read after The Doom of Eztli when the investigators recovered the relic', () => {
    expect(campaign.findDueInterlude(theForgottenAge, investigatorsHaveTheRelic)).toBe(
      EXPEDITIONS_END,
    );
  });

  it('is skipped when Alejandro recovered the relic', () => {
    expect(campaign.findDueInterlude(theForgottenAge, alejandroHasTheRelic)).toBeUndefined();
  });

  it('asks the lead investigator where the relic goes', () => {
    const proposal = campaign.proposeInterlude(investigatorsHaveTheRelic, EXPEDITIONS_END, []);

    expect(proposal).toMatchObject({
      kind: 'question',
      question: { questionKey: 'story.theForgottenAge.expeditionsEnd.relic' },
    });
  });

  it('gives the relic to the museum, with Alejandro and a tablet token', () => {
    const proposal = campaign.proposeInterlude(investigatorsHaveTheRelic, EXPEDITIONS_END, [
      museum,
    ]);

    expect(proposal).toEqual({
      kind: 'changes',
      changes: [
        {
          kind: 'command',
          command: { type: 'RecordStory', key: 'gaveRelicToAlejandro', value: yes },
        },
        {
          kind: 'command',
          command: { type: 'RecordStory', key: 'earnedAlejandrosTrust', value: yes },
        },
        {
          kind: 'choice',
          options: [
            { type: 'EarnCard', code: roland.code, card: UNTAMED_WILDS_CODES.alejandroVela },
            { type: 'EarnCard', code: daisy.code, card: UNTAMED_WILDS_CODES.alejandroVela },
          ],
        },
        { kind: 'command', command: { type: 'AddChaosToken', token: 'tablet' } },
      ],
    });
  });

  it('offers alejandro to nobody when roland already has him from The Untamed Wilds', () => {
    const rolandHasAlejandro: CampaignLog = {
      ...investigatorsHaveTheRelic,
      investigators: [
        { ...rolandMember, earnedCards: [UNTAMED_WILDS_CODES.alejandroVela] },
        daisyMember,
      ],
    };

    const proposal = campaign.proposeInterlude(rolandHasAlejandro, EXPEDITIONS_END, [museum]);

    expect(proposal).toEqual({
      kind: 'changes',
      changes: [
        {
          kind: 'command',
          command: { type: 'RecordStory', key: 'gaveRelicToAlejandro', value: yes },
        },
        {
          kind: 'command',
          command: { type: 'RecordStory', key: 'earnedAlejandrosTrust', value: yes },
        },
        { kind: 'command', command: { type: 'AddChaosToken', token: 'tablet' } },
      ],
    });
  });

  it.each([
    {
      roland: 'has earned him',
      rolandsCards: [UNTAMED_WILDS_CODES.alejandroVela],
      reminder: [
        { kind: 'byHand', textKey: 'story.theForgottenAge.expeditionsEnd.removeAlejandro' },
      ],
    },
    { roland: 'has not earned him', rolandsCards: [], reminder: [] },
  ])(
    'hides the relic with Harlan, Alejandro carrying on alone, reminding to remove him when roland $roland',
    ({ rolandsCards, reminder }) => {
      const log: CampaignLog = {
        ...investigatorsHaveTheRelic,
        investigators: [{ ...rolandMember, earnedCards: rolandsCards }, daisyMember],
      };

      const proposal = campaign.proposeInterlude(log, EXPEDITIONS_END, [hide]);

      expect(proposal).toEqual({
        kind: 'changes',
        changes: [
          {
            kind: 'command',
            command: { type: 'RecordStory', key: 'gaveRelicToHarlan', value: yes },
          },
          {
            kind: 'command',
            command: { type: 'RecordStory', key: 'alejandroOnHisOwn', value: yes },
          },
          ...reminder,
        ],
      });
    },
  );
});

describe('Resupply Point (Roland and Daisy after Threads of Fate)', () => {
  const afterThreadsOfFate: CampaignLog = makeCampaignLog({
    investigators: [rolandMember, daisyMember],
    playedScenarios: [
      { scenarioId: theUntamedWilds.id, outcome: { kind: 'resolution', id: resolutionId('R1') } },
      { scenarioId: theDoomOfEztli.id, outcome: { kind: 'resolution', id: resolutionId('R1') } },
      { scenarioId: threadsOfFate.id, outcome: { kind: 'resolution', id: resolutionId('R1') } },
    ],
    playedInterludes: [FORGOTTEN_AGE_PROLOGUE.id, RESTLESS_NIGHTS.id, EXPEDITIONS_END.id],
    position: 3,
  });

  it('is read after Threads of Fate', () => {
    expect(campaign.findDueInterlude(theForgottenAge, afterThreadsOfFate)).toBe(RESUPPLY_POINT);
  });

  it('sends everyone to the hospital by hand, then opens the shop with 5 points each', () => {
    const proposal = campaign.proposeInterlude(afterThreadsOfFate, RESUPPLY_POINT, []);

    expect(proposal).toEqual({
      kind: 'changes',
      changes: [
        { kind: 'byHand', textKey: 'story.theForgottenAge.resupplyPoint.hospital' },
        { kind: 'supplyShop', code: roland.code, shop: RESUPPLY_SHOP, points: 5 },
        { kind: 'supplyShop', code: daisy.code, shop: RESUPPLY_SHOP, points: 5 },
      ],
    });
  });

  it.each([
    { team: 'roland', investigators: [roland], points: 8 },
    { team: 'roland and daisy', investigators: [roland, daisy], points: 5 },
    { team: 'roland, daisy and agnes', investigators: [roland, daisy, agnes], points: 4 },
    {
      team: 'roland, daisy, agnes and wendy',
      investigators: [roland, daisy, agnes, wendy],
      points: 3,
    },
  ])('grants $points supply points each to $team', ({ investigators, points }) => {
    const log = campaign.executeCommand(
      campaignContext,
      campaign.createEmptyLog(),
      campaign.compileStart(theForgottenAge, {
        campaignId: campaignId('forgotten_age'),
        difficulty: 'standard',
        investigators: investigators.map(({ code }) => code),
      }),
    ).log;

    const proposal = campaign.proposeInterlude(log, RESUPPLY_POINT, []);

    expect(proposal).toMatchObject({
      changes: expect.arrayContaining(
        investigators.map(({ code }) => ({
          kind: 'supplyShop',
          code,
          shop: RESUPPLY_SHOP,
          points,
        })),
      ),
    });
  });

  it("offers the guide's list: provisions, medicine and gasoline more than once, the rest once", () => {
    expect(RESUPPLY_SHOP.offers).toEqual([
      { supply: supplies.provisions, cost: 1, repeatable: true },
      { supply: supplies.medicine, cost: 2, repeatable: true },
      { supply: supplies.gasoline, cost: 1, repeatable: true },
      { supply: supplies.blanket, cost: 2 },
      { supply: supplies.canteen, cost: 2 },
      { supply: supplies.compass, cost: 2 },
      { supply: supplies.binoculars, cost: 2 },
      { supply: supplies.chalk, cost: 2 },
      { supply: supplies.pocketknife, cost: 2 },
      { supply: supplies.pickaxe, cost: 2 },
    ]);
  });
});

describe('The drive south (after Resupply Point)', () => {
  /** The log after Resupply Point, Roland carrying `rolandsGasoline` and Daisy `daisysGasoline`. */
  function afterResupplyPoint(rolandsGasoline: number, daisysGasoline: number): CampaignLog {
    return makeCampaignLog({
      investigators: [
        { ...rolandMember, supplies: { [supplies.gasoline]: rolandsGasoline } },
        { ...daisyMember, supplies: { [supplies.gasoline]: daisysGasoline } },
      ],
      playedScenarios: [
        { scenarioId: theUntamedWilds.id, outcome: { kind: 'resolution', id: resolutionId('R1') } },
        { scenarioId: theDoomOfEztli.id, outcome: { kind: 'resolution', id: resolutionId('R1') } },
        { scenarioId: threadsOfFate.id, outcome: { kind: 'resolution', id: resolutionId('R1') } },
      ],
      playedInterludes: [
        FORGOTTEN_AGE_PROLOGUE.id,
        RESTLESS_NIGHTS.id,
        EXPEDITIONS_END.id,
        RESUPPLY_POINT.id,
      ],
      position: 3,
    });
  }

  it('is read after Resupply Point', () => {
    expect(campaign.findDueInterlude(theForgottenAge, afterResupplyPoint(1, 0))).toBe(
      THE_DRIVE_SOUTH,
    );
  });

  it('lets the players pick whose gasoline to cross off when Roland and Daisy carry some', () => {
    expect(campaign.proposeInterlude(afterResupplyPoint(2, 1), THE_DRIVE_SOUTH, [])).toEqual({
      kind: 'changes',
      changes: [
        {
          kind: 'choice',
          options: [
            { type: 'UseSupplies', code: roland.code, supply: supplies.gasoline, count: 1 },
            { type: 'UseSupplies', code: daisy.code, supply: supplies.gasoline, count: 1 },
          ],
        },
      ],
    });
  });

  it('records that the investigators ran out of gas when nobody carries any', () => {
    expect(campaign.proposeInterlude(afterResupplyPoint(0, 0), THE_DRIVE_SOUTH, [])).toEqual({
      kind: 'changes',
      changes: [
        {
          kind: 'command',
          command: { type: 'RecordStory', key: 'outOfGas', value: { kind: 'flag', value: true } },
        },
      ],
    });
  });
});

describe('The Jungle Beckons (Roland and Daisy after The Boundary Beyond)', () => {
  /**
   * The log after The Boundary Beyond with Roland's and Daisy's supplies, `records` and a bag of
   * `cultists` cultist tokens.
   */
  function afterTheBoundaryBeyond({
    roland: rolandsSupplies = {},
    daisy: daisysSupplies = {},
    records = {},
    cultists = 0,
  }: {
    roland?: CampaignInvestigator['supplies'];
    daisy?: CampaignInvestigator['supplies'];
    records?: CampaignLog['story'];
    cultists?: number;
  }): CampaignLog {
    return makeCampaignLog({
      investigators: [
        { ...rolandMember, supplies: rolandsSupplies },
        { ...daisyMember, supplies: daisysSupplies },
      ],
      story: records,
      chaosBag: ['0', ...Array<ChaosToken>(cultists).fill('cultist')],
      playedScenarios: [
        {
          scenarioId: theBoundaryBeyond.id,
          outcome: { kind: 'resolution', id: resolutionId('R1') },
        },
      ],
    });
  }

  const yes = { kind: 'flag', value: true } as const;
  const faithRestored = {
    kind: 'command',
    command: { type: 'RecordStory', key: 'ichtacasFaithRestored', value: yes },
  };
  const addCultist = { kind: 'command', command: { type: 'AddChaosToken', token: 'cultist' } };

  it('is read after The Boundary Beyond', () => {
    expect(campaign.findDueInterlude(theForgottenAge, afterTheBoundaryBeyond({}))).toBe(
      JUNGLE_BECKONS,
    );
  });

  it('crosses off Roland’s gasoline, notes Daisy’s map and feeds both from Roland’s 2 provisions', () => {
    const log = afterTheBoundaryBeyond({
      roland: { [supplies.gasoline]: 1, [supplies.provisions]: 2 },
      daisy: { [supplies.map]: 1 },
    });

    expect(campaign.proposeInterlude(log, JUNGLE_BECKONS, [])).toEqual({
      kind: 'changes',
      changes: [
        {
          kind: 'choice',
          options: [
            { type: 'UseSupplies', code: roland.code, supply: supplies.gasoline, count: 1 },
          ],
        },
        {
          kind: 'command',
          command: { type: 'RecordStory', key: 'mappedOutTheWayForward', value: yes },
        },
        {
          kind: 'command',
          command: {
            type: 'UseSupplies',
            code: roland.code,
            supply: supplies.provisions,
            count: 2,
          },
        },
        { kind: 'byHand', textKey: 'story.theForgottenAge.medicineAndPoison' },
      ],
    });
  });

  it('records that the investigators ran out of gas and reads Low on Rations twice with no supplies at all', () => {
    expect(campaign.proposeInterlude(afterTheBoundaryBeyond({}), JUNGLE_BECKONS, [])).toEqual({
      kind: 'changes',
      changes: [
        {
          kind: 'command',
          command: { type: 'RecordStory', key: 'outOfGasInTheJungle', value: yes },
        },
        { kind: 'byHand', textKey: 'story.theForgottenAge.lowOnRations' },
        { kind: 'byHand', textKey: 'story.theForgottenAge.lowOnRations' },
        { kind: 'byHand', textKey: 'story.theForgottenAge.medicineAndPoison' },
      ],
    });
  });

  it('restores Ichtaca’s faith with 2 cultists, a bond and her confidence', () => {
    const log = afterTheBoundaryBeyond({
      cultists: 2,
      records: { forgedABondWithIchtaca: yes, ichtacaHasConfidence: yes },
    });

    expect(campaign.proposeInterlude(log, JUNGLE_BECKONS, [])).toMatchObject({
      kind: 'changes',
      changes: expect.arrayContaining([faithRestored, addCultist]),
    });
  });

  it.each<{ when: string; cultists: number; records: CampaignLog['story'] }>([
    {
      when: '1 cultist, a bond and her confidence',
      cultists: 1,
      records: { forgedABondWithIchtaca: yes, ichtacaHasConfidence: yes },
    },
    {
      when: '3 cultists and a bond but no confidence',
      cultists: 3,
      records: { forgedABondWithIchtaca: yes },
    },
    {
      when: '2 cultists and her confidence but no bond',
      cultists: 2,
      records: { ichtacaHasConfidence: yes },
    },
  ])('leaves Ichtaca’s faith and the bag alone with $when', ({ cultists, records }) => {
    const proposal = campaign.proposeInterlude(
      afterTheBoundaryBeyond({ cultists, records }),
      JUNGLE_BECKONS,
      [],
    );

    expect(proposal).toMatchObject({ changes: expect.not.arrayContaining([faithRestored]) });
    expect(proposal).toMatchObject({ changes: expect.not.arrayContaining([addCultist]) });
  });
});

describe('Six paths known (after The Jungle Beckons)', () => {
  /** The campaign after The Boundary Beyond and The Jungle Beckons, with `paths` known. */
  function afterTheJungleBeckons(paths: number): CampaignLog {
    return makeCampaignLog({
      scenarioIds: [theBoundaryBeyond.id, heartOfTheEldersPartOne.id, heartOfTheEldersPartTwo.id],
      playedScenarios: [
        {
          scenarioId: theBoundaryBeyond.id,
          outcome: { kind: 'resolution', id: resolutionId('R1') },
        },
      ],
      playedInterludes: [JUNGLE_BECKONS.id],
      story: { pathsKnown: { kind: 'count', value: paths } },
      position: 1,
    });
  }

  it('is read after The Jungle Beckons with 6 paths known', () => {
    expect(campaign.findDueInterlude(theForgottenAge, afterTheJungleBeckons(6))).toBe(
      SIX_PATHS_KNOWN,
    );
  });

  it('is skipped with 5 paths known, so Part 1 is played', () => {
    expect(campaign.findDueInterlude(theForgottenAge, afterTheJungleBeckons(5))).toBeUndefined();
  });

  it('only reminds the players to keep their decks and to decide on The Jungle Beckons’ effects, as nothing was played', () => {
    expect(campaign.proposeInterlude(afterTheJungleBeckons(6), SIX_PATHS_KNOWN, [])).toEqual({
      kind: 'changes',
      changes: [
        { kind: 'byHand', textKey: 'scenario.heartOfTheEldersPartOne.resolution.noDeckChanges' },
        { kind: 'byHand', textKey: 'story.theForgottenAge.sixPathsKnown.jungleBeckons' },
      ],
    });
  });

  it('counts Part 1 as won with Resolution 1, so Part 2 is next', () => {
    const written = campaign.applyInterlude(
      campaignContext,
      afterTheJungleBeckons(6),
      SIX_PATHS_KNOWN,
      [],
    );

    expect(written.log.playedScenarios.at(-1)).toEqual({
      scenarioId: 'heart-of-the-elders-part-1',
      outcome: { kind: 'resolution', id: 'R1' },
    });
    expect(campaign.findCurrentScenarioId(written.log)).toBe('heart-of-the-elders-part-2');
  });
});
