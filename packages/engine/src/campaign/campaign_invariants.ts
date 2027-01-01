import { duplicates, isNonNegativeInteger, isPositiveInteger } from '@arkham/util';
import {
  isStarted,
  findTraumaFate,
  type CampaignInvestigator,
  type CampaignLog,
  type StoryValue,
} from './campaign_log';

/** Most investigators a campaign team can have (1–4 players, see docs/rules.md "Campaign"). */
export const MAX_TEAM_SIZE = 4;

/**
 * Returns a list of invariant violations of a campaign log (empty = the log
 * is consistent): a started campaign has a team of 1–`MAX_TEAM_SIZE`, no
 * investigator code appears twice (current or former), every investigator
 * is consistent (`investigatorErrors`, no negative supplies), every story value is well-formed, the scenario position lies
 * within the scenario list and no interlude is played twice. `handleCommand` also uses it to vet
 * `AdjustCampaign` corrections.
 */
export function checkInvariants(log: CampaignLog): string[] {
  const everyone = [...log.investigators, ...log.formerInvestigators];
  return [
    ...teamErrors(log),
    ...duplicates(everyone.map((inv) => inv.code)).map(
      (code) => `investigator ${code} appears more than once`,
    ),
    ...everyone.flatMap(investigatorErrors),
    ...Object.entries(log.story).flatMap(([key, value]) =>
      isValidStoryValue(value) ? [] : [`story record ${key} is malformed`],
    ),
    ...positionErrors(log),
    ...duplicates(log.playedInterludes).map((id) => `interlude ${id} is played more than once`),
  ];
}

/**
 * Whether a story value is well-formed: a count is a non-negative integer, a list names no blank
 * entry and a crossable list names each entry once. A plain list may name one card twice, once per
 * copy: "the jungle watches" (Heart of the Elders, Part 1) lists each card worth vengeance in the
 * victory display, and Part 2 puts each entry's card back into it (`SetupStep` `listedIn`). A
 * crossable list's entries are crossed out by name, so each must be its own. Shared by the
 * invariants and `RecordStory` validation.
 */
export function isValidStoryValue(value: StoryValue): boolean {
  switch (value.kind) {
    case 'flag':
      return true;
    case 'count':
      return isNonNegativeInteger(value.value);
    case 'list':
      return value.entries.every((name) => name.trim() !== '');
    case 'crossableList':
      return namesAreValid(value.entries.map((entry) => entry.name));
  }
}

/** Why the campaign log refuses `RecordStory` of `value` under `key`, if it does. */
export type StoryRecordProblem = 'invalidStoryKey' | 'invalidStoryValue' | 'storyKindMismatch';

/**
 * Why `log` would refuse to record `value` under `key`, or undefined when it records it: a blank
 * key or one with spaces around it (a second record next to the trimmed one), a malformed value
 * (`isValidStoryValue`), or another kind than the record has. Shared by the campaign's
 * `RecordStory` and a game's `RecordCampaignStory`, so what a game accepts the resolution can
 * write.
 */
export function storyRecordProblem(
  log: CampaignLog,
  key: string,
  value: StoryValue,
): StoryRecordProblem | undefined {
  if (key.trim() === '' || key !== key.trim()) return 'invalidStoryKey';
  if (!isValidStoryValue(value)) return 'invalidStoryValue';
  const recorded = log.story[key];
  if (recorded && recorded.kind !== value.kind) return 'storyKindMismatch';
  return undefined;
}

function namesAreValid(names: readonly string[]): boolean {
  return duplicates(names).length === 0 && names.every((name) => name.trim() !== '');
}

function teamErrors(log: CampaignLog): string[] {
  if (!isStarted(log)) return [];
  const size = log.investigators.length;
  return size >= 1 && size <= MAX_TEAM_SIZE ? [] : [`team has ${size} investigators`];
}

/**
 * Violations for one investigator: counters are non-negative integers, at
 * most the earned XP is spent, health and sanity are positive, and trauma at
 * the limit means the investigator is no longer alive - the Rules Reference
 * makes that automatic, so a living investigator at the limit is a
 * bookkeeping error.
 */
function investigatorErrors(inv: CampaignInvestigator): string[] {
  const counters = {
    'physical trauma': inv.physicalTrauma,
    'mental trauma': inv.mentalTrauma,
    'earned XP': inv.xpEarned,
    'spent XP': inv.xpSpent,
  };
  return [
    ...Object.entries(counters)
      .filter(([, value]) => !isNonNegativeInteger(value))
      .map(([name, value]) => `investigator ${inv.code} has ${value} ${name}`),
    ...(inv.xpSpent > inv.xpEarned
      ? [`investigator ${inv.code} spent ${inv.xpSpent} of ${inv.xpEarned} XP`]
      : []),
    ...(isPositiveInteger(inv.health) && isPositiveInteger(inv.sanity)
      ? []
      : [`investigator ${inv.code} has health ${inv.health} and sanity ${inv.sanity}`]),
    ...Object.entries(inv.supplies ?? {})
      .filter(([, count]) => !isNonNegativeInteger(count ?? 0))
      .map(([supply, count]) => `investigator ${inv.code} carries ${count} ${supply}`),
    ...(inv.fate === 'alive' && (findTraumaFate(inv, 'physical') ?? findTraumaFate(inv, 'mental'))
      ? [`investigator ${inv.code} is alive with trauma at the limit`]
      : []),
  ];
}

function positionErrors(log: CampaignLog): string[] {
  const { position, scenarioIds } = log;
  return isNonNegativeInteger(position) && position <= scenarioIds.length
    ? []
    : [`scenario position ${position} is outside 0..${scenarioIds.length}`];
}
