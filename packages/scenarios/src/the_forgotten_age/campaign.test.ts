import { campaign, campaignId } from '@arkham/engine';
import { campaignContext, daisy, roland } from '@arkham/engine/test/utils';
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
  it('starts with The Untamed Wilds, its bag the campaign bag', () => {
    const start = campaign.compileStart(theForgottenAge, {
      campaignId: campaignId('forgotten_age'),
      difficulty: 'hard',
      investigators: [roland.code],
    });

    expect(start.scenarioIds).toEqual(['the-untamed-wilds']);
    expect(start.chaosBag).toContain('elderThing');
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
});
