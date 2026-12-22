import { campaign, campaignId, type ChaosToken, type Difficulty } from '@arkham/engine';
import { agnes, campaignContext, daisy, roland, wendy } from '@arkham/engine/test/utils';
import { describe, expect, it } from 'vitest';
import { theForgottenAge, FORGOTTEN_AGE_PROLOGUE } from './campaign';
import { PROLOGUE_SHOP } from './supplies';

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
  it('starts with The Untamed Wilds', () => {
    const start = campaign.compileStart(theForgottenAge, {
      campaignId: campaignId('forgotten_age'),
      difficulty: 'standard',
      investigators: [roland.code],
    });

    expect(start.scenarioIds).toEqual(['the-untamed-wilds']);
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
        { kind: 'byHand', textKey: 'campaign.theForgottenAge.prologue.expeditionLeader' },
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
