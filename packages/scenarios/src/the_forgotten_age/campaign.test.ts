import {
  campaign,
  campaignId,
  resolutionId,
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
import { theUntamedWilds } from '../the_untamed_wilds/scenario';
import { theForgottenAge, FORGOTTEN_AGE_PROLOGUE, RESTLESS_NIGHTS } from './campaign';
import { FORGOTTEN_AGE_SUPPLIES, PROLOGUE_SHOP } from './supplies';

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
  it('plays The Untamed Wilds, then The Doom of Eztli', () => {
    const start = campaign.compileStart(theForgottenAge, {
      campaignId: campaignId('forgotten_age'),
      difficulty: 'standard',
      investigators: [roland.code],
    });

    expect(start.scenarioIds).toEqual(['the-untamed-wilds', 'the-doom-of-eztli']);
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
