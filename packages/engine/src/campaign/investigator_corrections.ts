import type { SupplyId } from '../ids';
import type { CampaignCommand } from './campaign_commands';
import { suppliesOf, type CampaignInvestigator, type TraumaKind } from './campaign_log';

/**
 * What the players want a team member's column of the campaign log to say after they corrected it
 * by hand on the log page: the XP totals, the trauma and, in a campaign with supplies, how many of
 * each supply they carry (a supply left out keeps its count). `correctionCommands` turns it into
 * the commands that get there.
 */
export interface InvestigatorTotals {
  readonly xpEarned: number;
  readonly xpSpent: number;
  readonly physicalTrauma: number;
  readonly mentalTrauma: number;
  readonly supplies: Readonly<Partial<Record<SupplyId, number>>>;
}

/**
 * The commands that change `member`'s entry in the log to `wanted`, none for what stays, so the
 * players' corrections go through the regular commands and the log's invariants still vet them.
 * XP changes are `AdjustCampaign` corrections, earned XP raised before spent XP and lowered after
 * it, so the spent XP never passes the earned in between. Trauma a living member gains is
 * `AddTrauma`, which kills them or drives them insane once it reaches their health or sanity, as
 * the Rules Reference makes automatic; any other trauma change is a correction. Supplies are
 * `GainSupplies` and `UseSupplies`, which only a living member has, so they come before the
 * trauma that may end them.
 */
export function correctionCommands(
  member: CampaignInvestigator,
  wanted: InvestigatorTotals,
): CampaignCommand[] {
  const { code } = member;
  const earned = xpCorrection(member, 'earned', wanted.xpEarned - member.xpEarned);
  const spent = xpCorrection(member, 'spent', wanted.xpSpent - member.xpSpent);
  const xp = wanted.xpEarned > member.xpEarned ? [...earned, ...spent] : [...spent, ...earned];
  const supplies = Object.entries(wanted.supplies).flatMap(
    ([key, count = 0]): CampaignCommand[] => {
      const supply = key as SupplyId;
      const delta = count - suppliesOf(member, supply);
      if (delta > 0) return [{ type: 'GainSupplies', code, supply, count: delta }];
      if (delta < 0) return [{ type: 'UseSupplies', code, supply, count: -delta }];
      return [];
    },
  );
  // Physical trauma that reaches health kills: the mental trauma after it is then a fallen
  // member's correction, which `AddTrauma` would refuse.
  const killed = member.fate === 'alive' && wanted.physicalTrauma >= member.health;
  return [
    ...xp,
    ...supplies,
    ...traumaCorrection(member, 'physical', wanted.physicalTrauma - member.physicalTrauma),
    ...traumaCorrection(
      killed ? { ...member, fate: 'killed' } : member,
      'mental',
      wanted.mentalTrauma - member.mentalTrauma,
    ),
  ];
}

function xpCorrection(
  member: CampaignInvestigator,
  account: 'earned' | 'spent',
  delta: number,
): CampaignCommand[] {
  if (delta === 0) return [];
  return [
    { type: 'AdjustCampaign', adjustment: { kind: 'xp', code: member.code, account, delta } },
  ];
}

function traumaCorrection(
  member: CampaignInvestigator,
  trauma: TraumaKind,
  delta: number,
): CampaignCommand[] {
  if (delta === 0) return [];
  if (delta > 0 && member.fate === 'alive')
    return [{ type: 'AddTrauma', code: member.code, kind: trauma, amount: delta }];
  return [
    { type: 'AdjustCampaign', adjustment: { kind: 'trauma', code: member.code, trauma, delta } },
  ];
}
