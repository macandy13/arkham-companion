import { isPositiveInteger } from '@arkham/util';
import type { InvestigatorCode } from '../ids';
import type { CardDb } from '../cards';
import { investigatorCard } from '../investigator_cards';
import type {
  AddTrauma,
  AwardXp,
  EarnCard,
  GainSupplies,
  JoinCampaign,
  LeaveCampaign,
  ReplaceInvestigator,
  SpendXp,
  UseSupplies,
  UseGroupSupplies,
} from './campaign_commands';
import type { CampaignEvent } from './campaign_events';
import {
  countAvailableXp,
  findInvestigator,
  findTraumaFate,
  changeTrauma,
  suppliesOf,
  type CampaignInvestigator,
  type CampaignLog,
  type InvestigatorFate,
} from './campaign_log';
import { MAX_TEAM_SIZE } from './campaign_invariants';
import { CampaignCommandRejected } from './campaign_rejection';
import type { CampaignContext } from './handle_campaign';

/** `AwardXp`: more earned XP for a living team member. */
export function handleAwardXp(log: CampaignLog, command: AwardXp): CampaignEvent[] {
  requireAmount(command.amount);
  requireAlive(log, command.code);
  const { code, amount, from } = command;
  return [{ type: 'XpChanged', code, account: 'earned', delta: amount, ...(from && { from }) }];
}

/** `SpendXp`: records spent XP, at most what the investigator has available. */
export function handleSpendXp(log: CampaignLog, command: SpendXp): CampaignEvent[] {
  requireAmount(command.amount);
  const investigator = requireAlive(log, command.code);
  const available = countAvailableXp(investigator);
  if (command.amount > available)
    throw new CampaignCommandRejected({
      code: 'notEnoughXp',
      investigatorCode: command.code,
      available,
      requested: command.amount,
    });
  return [{ type: 'XpChanged', code: command.code, account: 'spent', delta: command.amount }];
}

/** `AddTrauma`: trauma for a living team member, who is killed or driven insane at the limit. */
export function handleAddTrauma(log: CampaignLog, command: AddTrauma): CampaignEvent[] {
  requireAmount(command.amount);
  const investigator = requireAlive(log, command.code);
  const traumaChanged: CampaignEvent = {
    type: 'TraumaChanged',
    code: command.code,
    kind: command.kind,
    delta: command.amount,
  };
  const fate = findTraumaFate(
    changeTrauma(investigator, command.kind, command.amount),
    command.kind,
  );
  return fate
    ? [traumaChanged, { type: 'InvestigatorFateChanged', code: command.code, fate }]
    : [traumaChanged];
}

/** `MarkKilled`/`MarkInsane`/`MarkDevoured`: a living team member meets `fate`. */
export function handleMarkFate(
  log: CampaignLog,
  code: InvestigatorCode,
  fate: Exclude<InvestigatorFate, 'alive'>,
): CampaignEvent[] {
  requireAlive(log, code);
  return [{ type: 'InvestigatorFateChanged', code, fate }];
}

/**
 * `EarnCard`: a story card for a living team member. Earning a card they already hold changes
 * nothing, so `earnedCards` lists each story card once.
 */
export function handleEarnCard(log: CampaignLog, command: EarnCard): CampaignEvent[] {
  const investigator = requireAlive(log, command.code);
  if (investigator.earnedCards.includes(command.card)) return [];
  return [{ type: 'CardEarned', code: command.code, card: command.card }];
}

/** `GainSupplies`: more of a supply for a living team member. */
export function handleGainSupplies(log: CampaignLog, command: GainSupplies): CampaignEvent[] {
  requireAmount(command.count);
  requireAlive(log, command.code);
  return [
    { type: 'SuppliesChanged', code: command.code, supply: command.supply, delta: command.count },
  ];
}

/** `UseSupplies`: a living team member crosses off some of a supply, at most what they carry. */
export function handleUseSupplies(log: CampaignLog, command: UseSupplies): CampaignEvent[] {
  requireAmount(command.count);
  const investigator = requireAlive(log, command.code);
  const carried = suppliesOf(investigator, command.supply);
  if (command.count > carried)
    throw new CampaignCommandRejected({
      code: 'notEnoughSupplies',
      investigatorCode: command.code,
      supply: command.supply,
      carried,
      requested: command.count,
    });
  return [
    { type: 'SuppliesChanged', code: command.code, supply: command.supply, delta: -command.count },
  ];
}

/**
 * `UseGroupSupplies`: each share crossed off as a `UseSupplies`; the shares name different
 * investigators, so each is checked against what that investigator carries.
 */
export function handleUseGroupSupplies(
  log: CampaignLog,
  command: UseGroupSupplies,
): CampaignEvent[] {
  const codes = command.uses.map(({ code }) => code);
  if (codes.length === 0 || new Set(codes).size < codes.length)
    throw new CampaignCommandRejected({ code: 'invalidSupplySplit', supply: command.supply });
  return command.uses.flatMap(({ code, count }) =>
    handleUseSupplies(log, { type: 'UseSupplies', code, supply: command.supply, count }),
  );
}

/** `ReplaceInvestigator`: a newcomer takes the seat of a killed, insane or devoured team member. */
export function handleReplaceInvestigator(
  ctx: CampaignContext,
  log: CampaignLog,
  command: ReplaceInvestigator,
): CampaignEvent[] {
  const replaced = requireCampaignInvestigator(log, command.code);
  if (replaced.fate === 'alive')
    throw new CampaignCommandRejected({
      code: 'investigatorNotEliminated',
      investigatorCode: command.code,
    });
  // A campaign has one copy of each investigator, and an eliminated one may not return.
  const everyone = [...log.investigators, ...log.formerInvestigators];
  if (everyone.some((inv) => inv.code === command.by))
    throw new CampaignCommandRejected({
      code: 'duplicateInvestigator',
      investigatorCode: command.by,
    });
  return [
    {
      type: 'InvestigatorReplaced',
      code: command.code,
      by: newCampaignInvestigator(ctx.cards, command.by),
    },
  ];
}

/** `LeaveCampaign`: a team member's player leaves, the entry kept for a return. */
export function handleLeaveCampaign(log: CampaignLog, command: LeaveCampaign): CampaignEvent[] {
  requireCampaignInvestigator(log, command.code);
  if (log.investigators.length === 1)
    throw new CampaignCommandRejected({ code: 'lastInvestigator', investigatorCode: command.code });
  return [{ type: 'InvestigatorLeft', code: command.code }];
}

/** `JoinCampaign`: a newcomer, or a former team member who left alive, takes a free seat. */
export function handleJoinCampaign(
  ctx: CampaignContext,
  log: CampaignLog,
  command: JoinCampaign,
): CampaignEvent[] {
  if (log.investigators.length >= MAX_TEAM_SIZE)
    throw new CampaignCommandRejected({ code: 'teamFull' });
  if (findInvestigator(log, command.code))
    throw new CampaignCommandRejected({
      code: 'duplicateInvestigator',
      investigatorCode: command.code,
    });
  const former = log.formerInvestigators.find((each) => each.code === command.code);
  if (former && former.fate !== 'alive')
    throw new CampaignCommandRejected({
      code: 'investigatorEliminated',
      investigatorCode: command.code,
      fate: former.fate,
    });
  return [
    {
      type: 'InvestigatorJoined',
      investigator: former ?? newCampaignInvestigator(ctx.cards, command.code),
    },
  ];
}

/**
 * The campaign log entry of an investigator joining the campaign for the first time (at the
 * start, as a replacement or with `JoinCampaign`), from their card: no trauma, no XP, alive. Rejects a code
 * that is not an investigator card in `cards` and printed stats that are not positive integers.
 */
export function newCampaignInvestigator(
  cards: CardDb,
  code: InvestigatorCode,
): CampaignInvestigator {
  const card = investigatorCard(cards, code);
  if (!card)
    throw new CampaignCommandRejected({ code: 'unknownInvestigatorCard', investigatorCode: code });
  const { name, health, sanity } = card;
  if (!isPositiveInteger(health) || !isPositiveInteger(sanity))
    throw new CampaignCommandRejected({
      code: 'invalidInvestigatorStats',
      investigatorCode: code,
      health,
      sanity,
    });
  return {
    code,
    name,
    health,
    sanity,
    physicalTrauma: 0,
    mentalTrauma: 0,
    xpEarned: 0,
    xpSpent: 0,
    fate: 'alive',
    earnedCards: [],
  };
}

/** The current team member with `code`; rejects an unknown code. */
export function requireCampaignInvestigator(
  log: CampaignLog,
  code: InvestigatorCode,
): CampaignInvestigator {
  const investigator = findInvestigator(log, code);
  if (!investigator)
    throw new CampaignCommandRejected({ code: 'unknownInvestigator', investigatorCode: code });
  return investigator;
}

/** The living team member with `code`; killed and insane investigators can no longer take part. */
function requireAlive(log: CampaignLog, code: InvestigatorCode): CampaignInvestigator {
  const investigator = requireCampaignInvestigator(log, code);
  if (investigator.fate !== 'alive')
    throw new CampaignCommandRejected({
      code: 'investigatorEliminated',
      investigatorCode: code,
      fate: investigator.fate,
    });
  return investigator;
}

function requireAmount(amount: number): void {
  if (!isPositiveInteger(amount))
    throw new CampaignCommandRejected({ code: 'invalidAmount', amount });
}
