import { describe, expect, it } from 'vitest';
import {
  agnes,
  skids,
  wendy,
  campaignContext,
  campaignRejectionOf,
  daisy,
  roland,
  startedCampaign,
} from '../../test/utils';
import { cardCode, investigatorCode, supplyId } from '../ids';
import { findInvestigator } from './campaign_log';
import { executeCommand, handleCommand } from './handle_campaign';

/** A card code of an investigator who is on no team in these tests. */
const notOnTeam = investigatorCode('not_on_team');

describe('AwardXp and SpendXp', () => {
  const team = { investigators: [roland.code, daisy.code] };

  it('award raises earned XP of that investigator only', () => {
    const log = startedCampaign(team, { type: 'AwardXp', code: roland.code, amount: 3 });
    expect(findInvestigator(log, roland.code)).toMatchObject({ xpEarned: 3, xpSpent: 0 });
    expect(findInvestigator(log, daisy.code)).toMatchObject({ xpEarned: 0, xpSpent: 0 });
  });

  it.each([
    {
      award: 'with where it came from',
      from: { printed: 2, victory: [{ card: cardCode('ghoul_priest'), points: 2 }], perCard: 0 },
    },
    { award: 'without where it came from', from: undefined },
  ])('keeps an award $award on its event', ({ from }) => {
    const log = startedCampaign(team);
    const award = { type: 'AwardXp', code: roland.code, amount: 4, ...(from && { from }) } as const;

    expect(handleCommand(campaignContext, log, award)).toEqual([
      { type: 'XpChanged', code: roland.code, account: 'earned', delta: 4, ...(from && { from }) },
    ]);
  });

  it('spending raises spent XP and keeps the earned total', () => {
    const log = startedCampaign(
      team,
      { type: 'AwardXp', code: roland.code, amount: 5 },
      { type: 'SpendXp', code: roland.code, amount: 2 },
    );
    expect(findInvestigator(log, roland.code)).toMatchObject({ xpEarned: 5, xpSpent: 2 });
  });

  it('allows spending exactly the available XP', () => {
    const log = startedCampaign(
      team,
      { type: 'AwardXp', code: roland.code, amount: 2 },
      { type: 'SpendXp', code: roland.code, amount: 2 },
    );
    expect(findInvestigator(log, roland.code)).toMatchObject({ xpEarned: 2, xpSpent: 2 });
  });

  it('rejects spending more than is available', () => {
    const log = startedCampaign(
      team,
      { type: 'AwardXp', code: roland.code, amount: 5 },
      { type: 'SpendXp', code: roland.code, amount: 4 },
    );
    expect(
      campaignRejectionOf(() =>
        handleCommand(campaignContext, log, { type: 'SpendXp', code: roland.code, amount: 2 }),
      ),
    ).toEqual({ code: 'notEnoughXp', investigatorCode: roland.code, available: 1, requested: 2 });
  });

  it.each([0, -1, 1.5, Number.NaN])('rejects the amount %s', (amount) => {
    const log = startedCampaign(team, { type: 'AwardXp', code: roland.code, amount: 5 });
    for (const type of ['AwardXp', 'SpendXp'] as const) {
      expect(
        campaignRejectionOf(() =>
          handleCommand(campaignContext, log, { type, code: roland.code, amount }),
        ),
      ).toEqual({
        code: 'invalidAmount',
        amount,
      });
    }
  });

  it('rejects an investigator who is not on the team', () => {
    expect(
      campaignRejectionOf(() =>
        handleCommand(campaignContext, startedCampaign(team), {
          type: 'AwardXp',
          code: notOnTeam,
          amount: 1,
        }),
      ),
    ).toEqual({ code: 'unknownInvestigator', investigatorCode: notOnTeam });
  });
});

describe('AddTrauma (Roland: health 9, sanity 5)', () => {
  it('adds trauma of the given kind and leaves the investigator alive below the limit', () => {
    const log = startedCampaign(
      { investigators: [roland.code] },
      { type: 'AddTrauma', code: roland.code, kind: 'physical', amount: 2 },
      { type: 'AddTrauma', code: roland.code, kind: 'mental', amount: 4 },
    );
    expect(findInvestigator(log, roland.code)).toMatchObject({
      physicalTrauma: 2,
      mentalTrauma: 4,
      fate: 'alive',
    });
  });

  it('physical trauma reaching health kills the investigator', () => {
    const log = startedCampaign(
      { investigators: [roland.code] },
      { type: 'AddTrauma', code: roland.code, kind: 'physical', amount: 9 },
    );
    expect(findInvestigator(log, roland.code)).toMatchObject({
      physicalTrauma: 9,
      fate: 'killed',
    });
  });

  it('mental trauma reaching sanity drives the investigator insane', () => {
    const log = startedCampaign(
      { investigators: [roland.code] },
      { type: 'AddTrauma', code: roland.code, kind: 'mental', amount: 3 },
      { type: 'AddTrauma', code: roland.code, kind: 'mental', amount: 2 },
    );
    expect(findInvestigator(log, roland.code)).toMatchObject({
      mentalTrauma: 5,
      fate: 'insane',
    });
  });

  it('produces the trauma event followed by the fate event at the limit', () => {
    const events = handleCommand(
      campaignContext,
      startedCampaign({ investigators: [roland.code] }),
      {
        type: 'AddTrauma',
        code: roland.code,
        kind: 'mental',
        amount: 5,
      },
    );
    expect(events).toEqual([
      { type: 'TraumaChanged', code: roland.code, kind: 'mental', delta: 5 },
      { type: 'InvestigatorFateChanged', code: roland.code, fate: 'insane' },
    ]);
  });

  it.each([0, -2, 0.5])('rejects the amount %s', (amount) => {
    expect(
      campaignRejectionOf(() =>
        handleCommand(campaignContext, startedCampaign({ investigators: [roland.code] }), {
          type: 'AddTrauma',
          code: roland.code,
          kind: 'physical',
          amount,
        }),
      ),
    ).toEqual({ code: 'invalidAmount', amount });
  });
});

describe('MarkKilled, MarkInsane and MarkDevoured', () => {
  it.each([
    { type: 'MarkKilled', fate: 'killed' },
    { type: 'MarkInsane', fate: 'insane' },
    { type: 'MarkDevoured', fate: 'devoured' },
  ] as const)('$type sets the fate to $fate', ({ type, fate }) => {
    const log = startedCampaign({ investigators: [roland.code] }, { type, code: roland.code });
    expect(findInvestigator(log, roland.code)?.fate).toBe(fate);
  });

  it('rejects an unknown investigator', () => {
    expect(
      campaignRejectionOf(() =>
        handleCommand(campaignContext, startedCampaign({ investigators: [roland.code] }), {
          type: 'MarkKilled',
          code: daisy.code,
        }),
      ),
    ).toEqual({ code: 'unknownInvestigator', investigatorCode: daisy.code });
  });
});

describe('EarnCard', () => {
  it('adds the story card to roland’s earned cards only', () => {
    const log = startedCampaign(
      { investigators: [roland.code, daisy.code] },
      { type: 'EarnCard', code: roland.code, card: cardCode('lita') },
    );

    expect(findInvestigator(log, roland.code)?.earnedCards).toEqual([cardCode('lita')]);
    expect(findInvestigator(log, daisy.code)?.earnedCards).toEqual([]);
  });

  it('lists a story card roland earns twice once', () => {
    const log = startedCampaign(
      { investigators: [roland.code] },
      { type: 'EarnCard', code: roland.code, card: cardCode('lita') },
      { type: 'EarnCard', code: roland.code, card: cardCode('lita') },
    );

    expect(findInvestigator(log, roland.code)?.earnedCards).toEqual([cardCode('lita')]);
  });
});

describe('GainSupplies and UseSupplies', () => {
  const provisions = supplyId('provisions');
  /** Roland took 2 provisions; Daisy took none. */
  const rolandWithProvisions = () =>
    startedCampaign(
      { investigators: [roland.code, daisy.code] },
      { type: 'GainSupplies', code: roland.code, supply: provisions, count: 2 },
    );

  it('gives roland 2 provisions and daisy none', () => {
    const log = rolandWithProvisions();

    expect(findInvestigator(log, roland.code)?.supplies).toEqual({ provisions: 2 });
    expect(findInvestigator(log, daisy.code)?.supplies).toBeUndefined();
  });

  it('crosses off 1 of roland’s 2 provisions', () => {
    const log = executeCommand(campaignContext, rolandWithProvisions(), {
      type: 'UseSupplies',
      code: roland.code,
      supply: provisions,
      count: 1,
    }).log;

    expect(findInvestigator(log, roland.code)?.supplies).toEqual({ provisions: 1 });
  });

  it('crosses off the group’s split: 1 of roland’s provisions and 1 of daisy’s', () => {
    const bothCarry = executeCommand(campaignContext, rolandWithProvisions(), {
      type: 'GainSupplies',
      code: daisy.code,
      supply: provisions,
      count: 1,
    }).log;

    const log = executeCommand(campaignContext, bothCarry, {
      type: 'UseGroupSupplies',
      supply: provisions,
      uses: [
        { code: roland.code, count: 1 },
        { code: daisy.code, count: 1 },
      ],
    }).log;

    expect(findInvestigator(log, roland.code)?.supplies).toEqual({ provisions: 1 });
    expect(findInvestigator(log, daisy.code)?.supplies).toEqual({ provisions: 0 });
  });

  it.each([
    { split: 'no shares', uses: [] },
    {
      split: 'roland twice',
      uses: [
        { code: roland.code, count: 1 },
        { code: roland.code, count: 1 },
      ],
    },
  ])('refuses a group split of $split', ({ uses }) => {
    const command = { type: 'UseGroupSupplies', supply: provisions, uses } as const;

    expect(
      campaignRejectionOf(() => handleCommand(campaignContext, rolandWithProvisions(), command)),
    ).toEqual({ code: 'invalidSupplySplit', supply: provisions });
  });

  it.each([
    { who: 'roland, carrying 2', code: roland.code, carried: 2, requested: 3 },
    { who: 'daisy, carrying none', code: daisy.code, carried: 0, requested: 1 },
  ])('refuses $who to use $requested provisions', ({ code, carried, requested }) => {
    const command = { type: 'UseSupplies', code, supply: provisions, count: requested } as const;

    expect(
      campaignRejectionOf(() => handleCommand(campaignContext, rolandWithProvisions(), command)),
    ).toEqual({
      code: 'notEnoughSupplies',
      investigatorCode: code,
      supply: provisions,
      carried,
      requested,
    });
  });

  it.each([0, -1, 1.5])('refuses to give roland %s provisions', (count) => {
    const command = { type: 'GainSupplies', code: roland.code, supply: provisions, count } as const;

    expect(
      campaignRejectionOf(() => handleCommand(campaignContext, rolandWithProvisions(), command)),
    ).toEqual({ code: 'invalidAmount', amount: count });
  });
});

describe('eliminated investigators (Roland is killed, Daisy is insane)', () => {
  const log = startedCampaign(
    { investigators: [roland.code, daisy.code] },
    { type: 'MarkKilled', code: roland.code },
    { type: 'MarkInsane', code: daisy.code },
  );

  it.each([
    { code: roland.code, fate: 'killed' },
    { code: daisy.code, fate: 'insane' },
  ] as const)(
    '$code ($fate) cannot gain XP, spend XP, gain trauma, be marked again, earn a card or take supplies',
    ({ code, fate }) => {
      const commands = [
        { type: 'AwardXp', code, amount: 1 },
        { type: 'SpendXp', code, amount: 1 },
        { type: 'AddTrauma', code, kind: 'physical', amount: 1 },
        { type: 'MarkKilled', code },
        { type: 'MarkInsane', code },
        { type: 'EarnCard', code, card: cardCode('lita') },
        { type: 'GainSupplies', code, supply: supplyId('rope'), count: 1 },
      ] as const;
      for (const command of commands) {
        expect(campaignRejectionOf(() => handleCommand(campaignContext, log, command))).toEqual({
          code: 'investigatorEliminated',
          investigatorCode: code,
          fate,
        });
      }
    },
  );
});

describe('ReplaceInvestigator (Roland is killed, Daisy stays alive)', () => {
  const killedRoland = startedCampaign(
    { investigators: [roland.code, daisy.code] },
    { type: 'MarkKilled', code: roland.code },
  );

  it('puts the newcomer into the same seat and moves Roland to the former investigators', () => {
    const log = startedCampaign(
      { investigators: [roland.code, daisy.code] },
      { type: 'MarkKilled', code: roland.code },
      { type: 'ReplaceInvestigator', code: roland.code, by: agnes.code },
    );

    expect(log.investigators.map((member) => member.code)).toEqual([agnes.code, daisy.code]);
    expect(log.investigators[0]).toMatchObject({
      health: agnes.health,
      sanity: agnes.sanity,
      xpEarned: 0,
      physicalTrauma: 0,
      fate: 'alive',
    });
    expect(log.formerInvestigators.map((member) => [member.code, member.fate])).toEqual([
      [roland.code, 'killed'],
    ]);
  });

  it('starts agnes without the rope roland carried', () => {
    const log = startedCampaign(
      { investigators: [roland.code, daisy.code] },
      { type: 'GainSupplies', code: roland.code, supply: supplyId('rope'), count: 1 },
      { type: 'MarkKilled', code: roland.code },
      { type: 'ReplaceInvestigator', code: roland.code, by: agnes.code },
    );

    expect(findInvestigator(log, agnes.code)?.supplies).toBeUndefined();
  });

  it('rejects replacing an investigator who is still alive', () => {
    expect(
      campaignRejectionOf(() =>
        handleCommand(campaignContext, killedRoland, {
          type: 'ReplaceInvestigator',
          code: daisy.code,
          by: agnes.code,
        }),
      ),
    ).toEqual({ code: 'investigatorNotEliminated', investigatorCode: daisy.code });
  });

  it('rejects replacing someone who is not on the team', () => {
    expect(
      campaignRejectionOf(() =>
        handleCommand(campaignContext, killedRoland, {
          type: 'ReplaceInvestigator',
          code: notOnTeam,
          by: agnes.code,
        }),
      ),
    ).toEqual({ code: 'unknownInvestigator', investigatorCode: notOnTeam });
  });

  it('rejects a replacement who is a current team member', () => {
    expect(
      campaignRejectionOf(() =>
        handleCommand(campaignContext, killedRoland, {
          type: 'ReplaceInvestigator',
          code: roland.code,
          by: daisy.code,
        }),
      ),
    ).toEqual({ code: 'duplicateInvestigator', investigatorCode: daisy.code });
  });

  it('rejects a replacement who is a former investigator', () => {
    const replaced = startedCampaign(
      { investigators: [roland.code, daisy.code] },
      { type: 'MarkKilled', code: roland.code },
      { type: 'ReplaceInvestigator', code: roland.code, by: agnes.code },
      { type: 'MarkInsane', code: agnes.code },
    );
    expect(
      campaignRejectionOf(() =>
        handleCommand(campaignContext, replaced, {
          type: 'ReplaceInvestigator',
          code: agnes.code,
          by: roland.code,
        }),
      ),
    ).toEqual({ code: 'duplicateInvestigator', investigatorCode: roland.code });
  });

  it('rejects a replacement whose card is not in the context', () => {
    const notACard = investigatorCode('not_a_card');
    expect(
      campaignRejectionOf(() =>
        handleCommand(campaignContext, killedRoland, {
          type: 'ReplaceInvestigator',
          code: roland.code,
          by: notACard,
        }),
      ),
    ).toEqual({ code: 'unknownInvestigatorCard', investigatorCode: notACard });
  });
});

describe('LeaveCampaign (Roland and Daisy on the team)', () => {
  const team = { investigators: [roland.code, daisy.code] };

  it('moves the leaving investigator to the former ones, trauma and XP kept', () => {
    const log = startedCampaign(
      team,
      { type: 'AwardXp', code: roland.code, amount: 3 },
      { type: 'AddTrauma', code: roland.code, kind: 'mental', amount: 1 },
      { type: 'LeaveCampaign', code: roland.code },
    );

    expect(log.investigators.map((member) => member.code)).toEqual([daisy.code]);
    expect(log.formerInvestigators).toEqual([
      expect.objectContaining({ code: roland.code, xpEarned: 3, mentalTrauma: 1, fate: 'alive' }),
    ]);
  });

  it('rejects the last investigator leaving, since a campaign needs a player', () => {
    const daisyAlone = startedCampaign(team, { type: 'LeaveCampaign', code: roland.code });

    expect(
      campaignRejectionOf(() =>
        handleCommand(campaignContext, daisyAlone, { type: 'LeaveCampaign', code: daisy.code }),
      ),
    ).toEqual({ code: 'lastInvestigator', investigatorCode: daisy.code });
  });

  it('rejects someone who is not on the team', () => {
    expect(
      campaignRejectionOf(() =>
        handleCommand(campaignContext, startedCampaign(team), {
          type: 'LeaveCampaign',
          code: notOnTeam,
        }),
      ),
    ).toEqual({ code: 'unknownInvestigator', investigatorCode: notOnTeam });
  });
});

describe('JoinCampaign (Roland left with 3 XP, Agnes was killed and her player left)', () => {
  const afterLeaving = startedCampaign(
    { investigators: [roland.code, daisy.code, agnes.code] },
    { type: 'AwardXp', code: roland.code, amount: 3 },
    { type: 'LeaveCampaign', code: roland.code },
    { type: 'MarkKilled', code: agnes.code },
    { type: 'LeaveCampaign', code: agnes.code },
  );

  it('seats a newcomer last, without trauma or XP', () => {
    const log = executeCommand(campaignContext, afterLeaving, {
      type: 'JoinCampaign',
      code: wendy.code,
    }).log;

    expect(log.investigators.map((member) => member.code)).toEqual([daisy.code, wendy.code]);
    expect(findInvestigator(log, wendy.code)).toMatchObject({
      health: wendy.health,
      sanity: wendy.sanity,
      xpEarned: 0,
      mentalTrauma: 0,
      fate: 'alive',
    });
  });

  it('brings Roland back with his XP, no longer among the former investigators', () => {
    const log = executeCommand(campaignContext, afterLeaving, {
      type: 'JoinCampaign',
      code: roland.code,
    }).log;

    expect(log.investigators.map((member) => member.code)).toEqual([daisy.code, roland.code]);
    expect(findInvestigator(log, roland.code)?.xpEarned).toBe(3);
    expect(log.formerInvestigators.map((member) => member.code)).toEqual([agnes.code]);
  });

  it.each([
    [
      'a current team member',
      daisy.code,
      { code: 'duplicateInvestigator', investigatorCode: daisy.code },
    ],
    [
      'a former investigator who was killed',
      agnes.code,
      { code: 'investigatorEliminated', investigatorCode: agnes.code, fate: 'killed' },
    ],
  ] as const)('rejects %s', (_, code, rejection) => {
    expect(
      campaignRejectionOf(() =>
        handleCommand(campaignContext, afterLeaving, { type: 'JoinCampaign', code }),
      ),
    ).toEqual(rejection);
  });

  it('rejects a fifth investigator', () => {
    const fullTeam = startedCampaign({
      investigators: [roland.code, daisy.code, agnes.code, wendy.code],
    });

    expect(
      campaignRejectionOf(() =>
        handleCommand(campaignContext, fullTeam, { type: 'JoinCampaign', code: skids.code }),
      ),
    ).toEqual({ code: 'teamFull' });
  });
});
