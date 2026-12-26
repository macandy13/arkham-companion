import { describe, expect, it } from 'vitest';
import { supplyId } from '../ids';
import { campaignContext, roland, startedCampaign } from '../../test/utils';
import { findInvestigator } from './campaign_log';
import { executeCommands } from './handle_campaign';
import { correctionCommands, type InvestigatorTotals } from './investigator_corrections';

const rope = supplyId('rope');
const provisions = supplyId('provisions');

describe('correctionCommands (Roland: health 9, sanity 5; 4 XP earned, 1 spent; 2 physical trauma; carries 1 rope)', () => {
  const log = startedCampaign(
    { investigators: [roland.code] },
    { type: 'AwardXp', code: roland.code, amount: 4 },
    { type: 'SpendXp', code: roland.code, amount: 1 },
    { type: 'AddTrauma', code: roland.code, kind: 'physical', amount: 2 },
    { type: 'GainSupplies', code: roland.code, supply: rope, count: 1 },
  );
  const member = findInvestigator(log, roland.code)!;
  const unchanged: InvestigatorTotals = {
    xpEarned: 4,
    xpSpent: 1,
    physicalTrauma: 2,
    mentalTrauma: 0,
    supplies: { [rope]: 1 },
  };

  it('proposes nothing for an unchanged column', () => {
    expect(correctionCommands(member, unchanged)).toEqual([]);
  });

  it.each([
    {
      change: '2 more XP spent on upgrades',
      wanted: { ...unchanged, xpSpent: 3 },
      commands: [
        {
          type: 'AdjustCampaign',
          adjustment: { kind: 'xp', code: roland.code, account: 'spent', delta: 2 },
        },
      ],
    },
    {
      change: 'earned XP raised before the spent XP that needs it',
      wanted: { ...unchanged, xpEarned: 6, xpSpent: 6 },
      commands: [
        {
          type: 'AdjustCampaign',
          adjustment: { kind: 'xp', code: roland.code, account: 'earned', delta: 2 },
        },
        {
          type: 'AdjustCampaign',
          adjustment: { kind: 'xp', code: roland.code, account: 'spent', delta: 5 },
        },
      ],
    },
    {
      change: 'spent XP lowered before the earned XP below it',
      wanted: { ...unchanged, xpEarned: 0, xpSpent: 0 },
      commands: [
        {
          type: 'AdjustCampaign',
          adjustment: { kind: 'xp', code: roland.code, account: 'spent', delta: -1 },
        },
        {
          type: 'AdjustCampaign',
          adjustment: { kind: 'xp', code: roland.code, account: 'earned', delta: -4 },
        },
      ],
    },
    {
      change: 'mental trauma gained',
      wanted: { ...unchanged, mentalTrauma: 1 },
      commands: [{ type: 'AddTrauma', code: roland.code, kind: 'mental', amount: 1 }],
    },
    {
      change: 'physical trauma taken back',
      wanted: { ...unchanged, physicalTrauma: 1 },
      commands: [
        {
          type: 'AdjustCampaign',
          adjustment: { kind: 'trauma', code: roland.code, trauma: 'physical', delta: -1 },
        },
      ],
    },
    {
      change: 'the rope crossed off and 2 provisions written in',
      wanted: { ...unchanged, supplies: { [rope]: 0, [provisions]: 2 } },
      commands: [
        { type: 'UseSupplies', code: roland.code, supply: rope, count: 1 },
        { type: 'GainSupplies', code: roland.code, supply: provisions, count: 2 },
      ],
    },
  ])('proposes $change', ({ wanted, commands }) => {
    expect(correctionCommands(member, wanted)).toEqual(commands);
  });

  it.each([
    { change: 'all XP taken back', wanted: { ...unchanged, xpEarned: 0, xpSpent: 0 } },
    { change: 'earned and spent XP raised', wanted: { ...unchanged, xpEarned: 6, xpSpent: 6 } },
    {
      change: 'trauma and supplies changed',
      wanted: {
        ...unchanged,
        physicalTrauma: 0,
        mentalTrauma: 3,
        supplies: { [rope]: 0, [provisions]: 2 },
      },
    },
  ])('writes $change into the log as wanted', ({ wanted }) => {
    const corrected = executeCommands(campaignContext, log, correctionCommands(member, wanted)).log;
    const { xpEarned, xpSpent, physicalTrauma, mentalTrauma, supplies, fate } = findInvestigator(
      corrected,
      roland.code,
    )!;
    expect({ xpEarned, xpSpent, physicalTrauma, mentalTrauma, supplies, fate }).toEqual({
      ...wanted,
      fate: 'alive',
    });
  });

  it('drives Roland insane when his mental trauma reaches his sanity of 5', () => {
    const wanted = { ...unchanged, mentalTrauma: 5 };
    const corrected = executeCommands(campaignContext, log, correctionCommands(member, wanted)).log;
    expect(findInvestigator(corrected, roland.code)?.fate).toBe('insane');
  });

  it('writes a rope, then kills Roland at his health of 9 and still adds 2 mental trauma', () => {
    const wanted = {
      ...unchanged,
      physicalTrauma: 9,
      mentalTrauma: 2,
      supplies: { [rope]: 2 },
    };
    const corrected = executeCommands(campaignContext, log, correctionCommands(member, wanted)).log;
    expect(findInvestigator(corrected, roland.code)).toMatchObject({
      fate: 'killed',
      physicalTrauma: 9,
      mentalTrauma: 2,
      supplies: { [rope]: 2 },
    });
  });

  it('leaves Roland killed when the trauma that killed him is lowered by hand', () => {
    const killed = startedCampaign(
      { investigators: [roland.code] },
      { type: 'AddTrauma', code: roland.code, kind: 'physical', amount: 9 },
    );
    const fallen = findInvestigator(killed, roland.code)!;
    const wanted = { xpEarned: 0, xpSpent: 0, physicalTrauma: 8, mentalTrauma: 0, supplies: {} };
    const corrected = executeCommands(
      campaignContext,
      killed,
      correctionCommands(fallen, wanted),
    ).log;
    expect(findInvestigator(corrected, roland.code)).toMatchObject({
      fate: 'killed',
      physicalTrauma: 8,
    });
  });

  it('corrects the trauma of a killed Roland without AddTrauma, which only a living one takes', () => {
    const killed = startedCampaign(
      { investigators: [roland.code] },
      { type: 'MarkKilled', code: roland.code },
    );
    const fallen = findInvestigator(killed, roland.code)!;
    expect(
      correctionCommands(fallen, {
        xpEarned: 0,
        xpSpent: 0,
        physicalTrauma: 1,
        mentalTrauma: 0,
        supplies: {},
      }),
    ).toEqual([
      {
        type: 'AdjustCampaign',
        adjustment: { kind: 'trauma', code: roland.code, trauma: 'physical', delta: 1 },
      },
    ]);
  });
});
