import type {
  CampaignChangeCause,
  CampaignEvent,
  CampaignInvestigator,
  InvestigatorCode,
  StoredCampaignEvent,
  XpEarnedFrom,
} from '@arkham/engine';
import { deepEqual, runsBy } from '@arkham/util';

/**
 * One step of the campaign log's history: the events of one undo group
 * (`StoredCampaignEvent.commandId`, what the log page's Undo takes back), with when it was stored
 * and why. A resolution or an interlude writes its whole list in one step; each tap on a − / +
 * bubble or a written line is a step of its own.
 */
export interface HistoryStep {
  /** The `commandId` of the step's undo group. */
  readonly id: string;
  /** When the step was stored (epoch ms, `StoredCampaignEvent.timestamp`). */
  readonly timestamp: number;
  /** Why it was written; absent for what the players wrote themselves. */
  readonly cause?: CampaignChangeCause;
  readonly events: readonly CampaignEvent[];
}

/**
 * The stored campaign log `stored` as steps (`HistoryStep`), oldest first. A step takes the cause
 * of its first event: the store keeps one cause for everything one resolution or interlude wrote.
 */
export function historySteps(stored: readonly StoredCampaignEvent[]): HistoryStep[] {
  return runsBy(stored, (event) => event.commandId).map(({ key, items }) => {
    const [first] = items;
    return {
      id: key,
      timestamp: first?.timestamp ?? 0,
      ...(first?.cause && { cause: first.cause }),
      events: items.map(({ event }) => event),
    };
  });
}

/**
 * The printed name of every investigator the campaign ever had, by code: the team it started with,
 * newcomers who replaced a fallen member and those who joined later. The history names people who
 * left the team as well, whom the current log no longer lists.
 */
export function investigatorNames(
  stored: readonly StoredCampaignEvent[],
): ReadonlyMap<InvestigatorCode, string> {
  const names = new Map<InvestigatorCode, string>();
  for (const { event } of stored)
    for (const { code, name } of seatedBy(event)) names.set(code, name);
  return names;
}

/** The investigators `event` seats on the team; none for every other event. */
function seatedBy(event: CampaignEvent): readonly CampaignInvestigator[] {
  switch (event.type) {
    case 'CampaignStarted':
      return event.investigators;
    case 'InvestigatorReplaced':
      return [event.by];
    case 'InvestigatorJoined':
      return [event.investigator];
    default:
      return [];
  }
}

/**
 * Experience several investigators earned alike in one go (a resolution's "each investigator
 * earns …"), so the history says it once for all of them instead of once each.
 */
export interface SharedXp {
  readonly codes: readonly InvestigatorCode[];
  readonly amount: number;
  readonly from?: XpEarnedFrom;
}

/**
 * The events of one step, each earned experience award merged with the awards right after it that
 * have the same amount and sources (`SharedXp`); every other event stays as it is.
 */
export function mergeSharedXp(
  events: readonly CampaignEvent[],
): readonly (CampaignEvent | SharedXp)[] {
  const merged: (CampaignEvent | SharedXp)[] = [];
  for (const event of events) {
    const last = merged.at(-1);
    if (event.type !== 'XpChanged' || event.account !== 'earned' || event.delta <= 0) {
      merged.push(event);
    } else if (
      last &&
      'codes' in last &&
      last.amount === event.delta &&
      deepEqual(last.from, event.from)
    ) {
      merged[merged.length - 1] = { ...last, codes: [...last.codes, event.code] };
    } else {
      merged.push({
        codes: [event.code],
        amount: event.delta,
        ...(event.from && { from: event.from }),
      });
    }
  }
  return merged;
}
